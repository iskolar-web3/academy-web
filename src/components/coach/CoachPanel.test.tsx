// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type CoachResult,
	type CoachState,
	coachBlockedReason,
} from "#/lib/coach/model";

const api = vi.hoisted(() => ({
	state: null as unknown,
	stateCalls: 0,
	run: vi.fn(),
}));

vi.mock("#/lib/coach/api", async () => {
	const { queryOptions } = await import("@tanstack/react-query");
	return {
		coachStateQuery: (projectId: string, enabled = true) =>
			queryOptions({
				queryKey: ["project", "coach", projectId],
				enabled,
				queryFn: async () => {
					api.stateCalls += 1;
					return api.state;
				},
			}),
		runCoachCheck: api.run,
	};
});

const { CoachPanel } = await import("./CoachPanel");

const RESULT: CoachResult = {
	checks: [
		{
			id: "purpose",
			status: "fix",
			issue: "The purpose doesn't say who it helps.",
			suggestion: "Name the classrooms it serves.",
		},
		{ id: "links", status: "ok", issue: "", suggestion: "" },
	],
	sponsorQuestions: ["How many classrooms have tried it?"],
	rewrites: { pitch: "", purpose: "Reach rural classrooms without internet." },
	returnedFixList: [],
};

function coachState(overrides: Partial<CoachState> = {}): CoachState {
	return {
		available: true,
		eligible: true,
		result: null,
		checkedAt: null,
		upToDate: false,
		remaining: { project: 8, today: 20 },
		retryAfterSeconds: 0,
		...overrides,
	};
}

function renderWith(ui: ReactNode) {
	const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

afterEach(() => {
	cleanup();
	api.run.mockReset();
});

describe("coachBlockedReason", () => {
	it("allows a first check", () => {
		expect(coachBlockedReason(coachState(), 0)).toBeNull();
	});

	it("blocks when checks run out or a wait is pending", () => {
		expect(
			coachBlockedReason(
				coachState({ remaining: { project: 0, today: 5 } }),
				0,
			),
		).toMatch(/This project has used today's checks/);
		expect(
			coachBlockedReason(
				coachState({ remaining: { project: 3, today: 0 } }),
				0,
			),
		).toMatch(/You have used today's checks/);
		expect(coachBlockedReason(coachState(), 12)).toBe(
			"You can check again in 12 s.",
		);
	});

	it("explains when the coach is off", () => {
		expect(coachBlockedReason(coachState({ available: false }), 0)).toMatch(
			/isn't available/,
		);
	});
});

describe("CoachPanel", () => {
	it("runs a check and shows the feedback", async () => {
		api.state = coachState();
		api.run.mockResolvedValue({
			message: "Check complete.",
			state: coachState({
				result: RESULT,
				upToDate: true,
				remaining: { project: 7, today: 19 },
				retryAfterSeconds: 20,
			}),
		});
		renderWith(<CoachPanel projectId="p1" />);

		fireEvent.click(
			await screen.findByRole("button", { name: /check my submission/i }),
		);

		expect(
			await screen.findByText("The purpose doesn't say who it helps."),
		).toBeTruthy();
		expect(screen.getByText("Name the classrooms it serves.")).toBeTruthy();
		// Passing checks are not shown.
		expect(screen.queryByText("Links")).toBeNull();
		expect(
			screen.getByText("Reach rural classrooms without internet."),
		).toBeTruthy();
		expect(screen.getByText("How many classrooms have tried it?")).toBeTruthy();
		expect(api.run).toHaveBeenCalledWith("p1");
	});

	it("hides the button when nothing changed since the last check", async () => {
		api.state = coachState({ result: RESULT, upToDate: true });
		renderWith(<CoachPanel projectId="p1" />);

		expect(
			await screen.findByText("The purpose doesn't say who it helps."),
		).toBeTruthy();
		expect(screen.queryByRole("button", { name: /check/i })).toBeNull();
	});

	it("says nothing to fix when every check passes", async () => {
		api.state = coachState({
			result: {
				...RESULT,
				checks: [{ id: "links", status: "ok", issue: "", suggestion: "" }],
			},
			upToDate: true,
		});
		renderWith(<CoachPanel projectId="p1" />);

		expect(await screen.findByText("Nothing to fix.")).toBeTruthy();
	});

	it("flags feedback made before the latest edit", async () => {
		api.state = coachState({ result: RESULT, upToDate: false });
		renderWith(<CoachPanel projectId="p1" />);

		expect(
			await screen.findByText("Project changed since this check."),
		).toBeTruthy();
		const button = screen.getByRole("button", { name: /check again/i });
		expect((button as HTMLButtonElement).disabled).toBe(false);
	});

	it("reloads the wait after a refused check", async () => {
		api.state = coachState();
		api.run.mockImplementation(async () => {
			api.state = coachState({ retryAfterSeconds: 20 });
			throw new Error("Wait a few seconds before checking again.");
		});
		renderWith(<CoachPanel projectId="p1" />);

		fireEvent.click(
			await screen.findByRole("button", { name: /check my submission/i }),
		);

		expect(await screen.findByText(/You can check again in/)).toBeTruthy();
		const button = screen.getByRole("button", { name: /check my submission/i });
		expect((button as HTMLButtonElement).disabled).toBe(true);
	});
	it("embedded and not yet shown: renders nothing and requests nothing", async () => {
		api.state = coachState();
		api.stateCalls = 0;
		const { container } = renderWith(
			<CoachPanel projectId="p1" embedded enabled={false} />,
		);

		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(container.innerHTML).toBe("");
		expect(api.stateCalls).toBe(0);
	});

	it("embedded and shown: renders the check button", async () => {
		api.state = coachState();
		renderWith(<CoachPanel projectId="p1" embedded />);

		expect(
			await screen.findByRole("button", { name: /check my submission/i }),
		).toBeTruthy();
	});
	it("in the submit window, saves first and checks the saved project", async () => {
		api.state = coachState();
		api.run.mockResolvedValue({
			message: "Check complete.",
			state: coachState({ result: RESULT, upToDate: true }),
		});
		const prepare = vi.fn(async () => "new-id");
		renderWith(<CoachPanel projectId={null} embedded prepare={prepare} />);

		fireEvent.click(
			await screen.findByRole("button", { name: /check my submission/i }),
		);

		expect(
			await screen.findByText("The purpose doesn't say who it helps."),
		).toBeTruthy();
		expect(prepare).toHaveBeenCalledTimes(1);
		expect(api.run).toHaveBeenCalledWith("new-id");
		// The form may hold unsaved edits, so the button stays.
		expect(screen.getByRole("button", { name: /check again/i })).toBeTruthy();
	});

	it("in the submit window, a failed save runs no check", async () => {
		const prepare = vi.fn(async () => {
			throw new Error("Could not save.");
		});
		renderWith(<CoachPanel projectId={null} embedded prepare={prepare} />);

		fireEvent.click(
			await screen.findByRole("button", { name: /check my submission/i }),
		);

		await screen.findByRole("button", { name: /check my submission/i });
		expect(prepare).toHaveBeenCalledTimes(1);
		expect(api.run).not.toHaveBeenCalled();
	});
	it("credits Claude", async () => {
		api.state = coachState();
		renderWith(<CoachPanel projectId="p1" />);

		const label = await screen.findByText(
			(_, el) =>
				el?.tagName === "SPAN" && el.textContent === "Powered by Claude",
		);
		expect(
			label.querySelector('img[src="/brand/claude-logo.svg"]'),
		).toBeTruthy();
	});
});

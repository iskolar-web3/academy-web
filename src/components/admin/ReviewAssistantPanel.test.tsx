// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
	ReviewAssistantResult,
	ReviewAssistantState,
} from "#/lib/review/model";

const api = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock("#/lib/review/api", async () => {
	const { queryOptions } = await import("@tanstack/react-query");
	return {
		reviewAssistantQuery: (id: string) =>
			queryOptions({
				queryKey: ["review", "assistant", id],
				queryFn: async () => null,
			}),
		runReviewAssistant: api.run,
	};
});

const { ReviewAssistantPanel } = await import("./ReviewAssistantPanel");

const RESULT: ReviewAssistantResult = {
	summary: [
		"An offline tutor app.",
		"For rural classrooms.",
		"A live demo exists.",
	],
	likelyIssues: [
		{
			severity: "high",
			issue: "Reach is not stated.",
			evidence: "The purpose names no schools.",
		},
	],
	draftReturnNote: "Please say which classrooms have used it.",
};

function assistantState(
	overrides: Partial<ReviewAssistantState> = {},
): ReviewAssistantState {
	return {
		available: true,
		eligible: true,
		result: null,
		checkedAt: null,
		upToDate: false,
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

describe("ReviewAssistantPanel", () => {
	it("prepares notes for the project", async () => {
		api.run.mockResolvedValue({
			message: "Review notes ready.",
			state: assistantState({ result: RESULT, upToDate: true }),
		});
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState()}
				onUseDraft={() => {}}
			/>,
		);

		fireEvent.click(
			screen.getByRole("button", { name: /prepare review notes/i }),
		);

		await vi.waitFor(() => expect(api.run).toHaveBeenCalled());
		expect(api.run.mock.calls[0]?.[0]).toBe("p1");
	});

	it("shows the notes and hands the draft to the note box", () => {
		const onUseDraft = vi.fn();
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({ result: RESULT, upToDate: true })}
				onUseDraft={onUseDraft}
			/>,
		);

		expect(screen.getByText("For rural classrooms.")).toBeTruthy();
		expect(screen.getByText("Reach is not stated.")).toBeTruthy();
		expect(screen.getByText("The purpose names no schools.")).toBeTruthy();
		// Up to date: nothing to re-run.
		expect(screen.queryByRole("button", { name: /prepare/i })).toBeNull();

		fireEvent.click(
			screen.getByRole("button", { name: /use as return note/i }),
		);
		expect(onUseDraft).toHaveBeenCalledWith(RESULT.draftReturnNote);
	});

	it("offers a re-run when the project changed", () => {
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({ result: RESULT, upToDate: false })}
				onUseDraft={() => {}}
			/>,
		);

		expect(screen.getByText(/changed since these notes/i)).toBeTruthy();
		expect(screen.getByRole("button", { name: /prepare again/i })).toBeTruthy();
	});

	it("keeps an out-of-date draft out of the note box", () => {
		const onUseDraft = vi.fn();
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({ result: RESULT, upToDate: false })}
				onUseDraft={onUseDraft}
			/>,
		);

		expect(screen.getByText(RESULT.draftReturnNote)).toBeTruthy();
		expect(
			screen.queryByRole("button", { name: /use as return note/i }),
		).toBeNull();
		expect(screen.getByText(/prepare again to use it/i)).toBeTruthy();
	});

	it("shows repeated lines from the model", () => {
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({
					result: {
						...RESULT,
						summary: ["Same line.", "Same line.", "Another line."],
					},
					upToDate: true,
				})}
				onUseDraft={() => {}}
			/>,
		);

		expect(screen.getAllByText("Same line.")).toHaveLength(2);
	});

	it("has no draft section when there are no issues", () => {
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({
					result: { ...RESULT, likelyIssues: [], draftReturnNote: "" },
					upToDate: true,
				})}
				onUseDraft={() => {}}
			/>,
		);

		expect(screen.getByText("No likely issues found.")).toBeTruthy();
		expect(screen.queryByText(/draft return note/i)).toBeNull();
	});

	it("credits Claude", () => {
		renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState()}
				onUseDraft={() => {}}
			/>,
		);

		const label = screen.getByText(
			(_, el) =>
				el?.tagName === "SPAN" && el.textContent === "Powered by Claude",
		);
		expect(
			label.querySelector('img[src="/brand/claude-logo.svg"]'),
		).toBeTruthy();
	});

	it("says so when the server has no key, and hides for ineligible projects", () => {
		const { rerender } = renderWith(
			<ReviewAssistantPanel
				projectId="p1"
				state={assistantState({ available: false })}
				onUseDraft={() => {}}
			/>,
		);
		expect(screen.getByText(/not configured/i)).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();

		rerender(
			<QueryClientProvider client={new QueryClient()}>
				<ReviewAssistantPanel
					projectId="p1"
					state={assistantState({ eligible: false })}
					onUseDraft={() => {}}
				/>
			</QueryClientProvider>,
		);
		expect(screen.queryByText("Review assistant")).toBeNull();
	});
});

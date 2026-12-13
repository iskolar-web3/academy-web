import { describe, expect, it } from "vitest";
import type { ReviewAssistantState } from "./model";
import { currentDraftNote, withDraftNote } from "./returnNote";

const DRAFT = "Please say which classrooms have used it.";

function state(upToDate: boolean): ReviewAssistantState {
	return {
		available: true,
		eligible: true,
		result: {
			summary: ["An app.", "For schools.", "A demo."],
			likelyIssues: [],
			draftReturnNote: DRAFT,
		},
		checkedAt: "2026-12-13T00:00:00Z",
		upToDate,
	};
}

describe("currentDraftNote", () => {
	it("gives the draft only for the saved submission", () => {
		expect(currentDraftNote(state(true))).toBe(DRAFT);
		expect(currentDraftNote(state(false))).toBe("");
		expect(currentDraftNote(undefined)).toBe("");
	});
});

describe("withDraftNote", () => {
	it("uses the draft when nothing is typed", () => {
		expect(withDraftNote("", DRAFT)).toBe(DRAFT);
		expect(withDraftNote("  \n", DRAFT)).toBe(DRAFT);
	});

	it("keeps a typed note and adds the draft after it", () => {
		expect(withDraftNote("Fix the demo link.\n", DRAFT)).toBe(
			`Fix the demo link.\n\n${DRAFT}`,
		);
	});

	it("does not add the draft twice", () => {
		const once = withDraftNote("Fix the demo link.", DRAFT);
		expect(withDraftNote(once, DRAFT)).toBe(once);
	});
});

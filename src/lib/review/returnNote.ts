import { RETURN_NOTE_MAX_CHARS, type ReviewAssistantState } from "./model";

/**
 * The Review Assistant's draft return note, but only when its notes match the saved
 * submission: a draft written for an older version never prefills the return note.
 */
export function currentDraftNote(
	state: ReviewAssistantState | null | undefined,
): string {
	return state?.upToDate ? (state.result?.draftReturnNote ?? "") : "";
}

/**
 * The return note after "Use as return note": the draft goes after anything the admin
 * already typed, and is not added twice.
 */
export function withDraftNote(note: string, draft: string): string {
	const typed = note.trim();
	if (!typed) {
		return draft;
	}
	if (typed.includes(draft.trim())) {
		return note;
	}
	return `${note.trimEnd()}\n\n${draft}`;
}

/** Whether the server would take this return note (it saves the trimmed text). */
export function fitsReturnNote(note: string): boolean {
	return note.trim().length <= RETURN_NOTE_MAX_CHARS;
}

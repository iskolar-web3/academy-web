# 20 — Review Assistant

**Status:** 🔨 In progress (panel done; live check with a real key pending) · **Date:** 2026-12-13 · **Repo(s):** web, server
**Traces to:** Review Assistant prompt + implementation notes (no PRD FR-ID yet); ADM-04 · **Commit/PR:** —

## Goal
Give the admin a prepared reading of a submission in the review modal: a three-line summary, the likely issues to verify with evidence, and a draft return note. The server runs the model (`claude-haiku-5-5`) and owns the rules; the admin decides. Server doc: `server/documentation/14-review-assistant.md`.

## What Was Built
| File | Functions·Components | Purpose |
|---|---|---|
| `src/lib/review/model.ts` | `reviewAssistantStateSchema`, `reviewAssistantResultSchema`, `ISSUE_SEVERITIES` | Parses the server's `ReviewAssistantState`. |
| `src/lib/review/api.ts` | `reviewAssistantQuery()`, `runReviewAssistant()` | `GET` / `POST /admin/review/:id/assistant`. The key sits under `["review", …]`, so a decision's invalidation refreshes it. |
| `src/hooks/review/useReviewAssistant.ts` | `useReviewAssistant()`, `useRunReviewAssistant()` | A successful run writes the new state into the cache; a failed one refetches it, since the server may have saved a result or changed what is available. |
| `src/components/admin/ReviewAssistantPanel.tsx` | `ReviewAssistantPanel` | "Review assistant" heading, "Prepare review notes" / "Prepare again" button (hidden while the notes match the project), summary, issues with a severity pill and the evidence, draft note with "Use as return note" (only while the notes match the project; out-of-date notes say "Prepare again to use it"). Lists are keyed by position, because the model's lines can repeat. Says when the server has no key; hidden for projects not awaiting review. |
| `src/components/admin/ReviewDecisionModal.tsx` | `openReturn()`, `applyDraft()` | Renders the panel under the automated evidence. "Use as return note" opens the return box and adds the draft after anything already typed (never twice); "Return to student" with an empty note box pre-fills the draft only when the notes are up to date. Either way the admin edits it and presses "Confirm return". Note box raised to 5 rows, capped at 1,000 characters (the server's limit) with a counter; a draft that would not fit after the typed text is refused with a toast instead of producing a note the server rejects. |
| `src/lib/review/returnNote.ts` | `currentDraftNote()`, `withDraftNote()`, `fitsReturnNote()` | Which draft may pre-fill, how it is added after typed text, and whether the result fits `RETURN_NOTE_MAX_CHARS`. |
| `src/lib/api.ts` | `readEnvelope()` | Shared by `apiFetch` and `apiUpload`. A body that isn't JSON (a gateway timeout page during a long run) becomes `HTTP <status>` instead of a JSON syntax error in the toast. |
| `src/components/coach/PoweredByClaude.tsx` | `PoweredByClaude` | Moved out of `CoachPanel.tsx` so both panels share the "Powered by ✳ Claude" attribution; the mark is `public/brand/claude-logo.svg`. |

## Decisions & Trade-offs
- **On demand.** Opening the modal reads the stored notes; the model runs only when the admin asks. Notes made by another admin for the same unchanged project show straight away.
- **The draft only ever lands in the note box.** It is never sent on its own; the existing confirm step stays the only way to return a project.
- **Never overwrite what the admin has typed.** "Return to student" pre-fills only an empty note box, and "Use as return note" adds the draft after the typed text instead of replacing it.
- **Out-of-date notes never reach the note box.** A draft written for an older version of the submission stays in the panel, marked out of date, with no "Use as return note" button. The first version still offered the button on stale notes, so an old draft could be sent about changes the student had already made.
- **No decision wording in the panel** ("You make the decision."), matching the server's rule that the assistant gives no verdict or score.
- **No API key on the web side.** The key lives only in the server's `ANTHROPIC_API_KEY_REVIEW_ASSISTANT`.

## Verification
| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ |
| `pnpm check` | ✅ |
| `vitest run src/components/admin/ReviewAssistantPanel.test.tsx` (run, render notes, hand draft to note box, hidden button when up to date, stale notice, no draft without issues, no key, ineligible) | ✅ 5 passed |
| AI assistant review fixes (2026-12-14): stale draft has no button, repeated lines render, `fitsReturnNote`, `readEnvelope` | ⏳ CI on the fix PR |
| `vitest run` (whole suite) | ✅ 62 passed |
| `vite build` | ✅ |
| Live run against the server with a real key | ⏳ pending key |

## Open Items
- Live run with a real key once the Console workspace and spend limit are set up.

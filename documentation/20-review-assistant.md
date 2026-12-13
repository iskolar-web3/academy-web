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
| `src/hooks/review/useReviewAssistant.ts` | `useReviewAssistant()`, `useRunReviewAssistant()` | A successful run writes the new state into the cache. |
| `src/components/admin/ReviewAssistantPanel.tsx` | `ReviewAssistantPanel` | "Review assistant" heading, "Prepare review notes" / "Prepare again" button (hidden while the notes match the project), summary, issues with a severity pill and the evidence, draft note with "Use as return note". Says when the server has no key; hidden for projects not awaiting review. |
| `src/components/admin/ReviewDecisionModal.tsx` | `openReturn()` | Renders the panel under the automated evidence. "Use as return note" opens the return box with the draft in it; "Return to student" with an empty note box pre-fills the draft too. Either way the admin edits it and presses "Confirm return". Note box raised to 5 rows. |
| `src/components/coach/PoweredByClaude.tsx` | `PoweredByClaude` | Moved out of `CoachPanel.tsx` so both panels share the "Powered by ✳ Claude" attribution; the mark is `public/brand/claude-logo.svg`. |

## Decisions & Trade-offs
- **On demand.** Opening the modal reads the stored notes; the model runs only when the admin asks. Notes made by another admin for the same unchanged project show straight away.
- **The draft only ever lands in the note box.** It is never sent on its own; the existing confirm step stays the only way to return a project.
- **Pre-fill only into an empty note box**, so it never overwrites what the admin has typed. "Use as return note" is an explicit choice and replaces the text.
- **No decision wording in the panel** ("You make the decision."), matching the server's rule that the assistant gives no verdict or score.
- **No API key on the web side.** The key lives only in the server's `ANTHROPIC_API_KEY_REVIEW_ASSISTANT`.

## Verification
| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ |
| `pnpm check` | ✅ |
| `vitest run src/components/admin/ReviewAssistantPanel.test.tsx` (run, render notes, hand draft to note box, hidden button when up to date, stale notice, no draft without issues, no key, ineligible) | ✅ 5 passed |
| `vitest run` (whole suite) | ✅ 62 passed |
| `vite build` | ✅ |
| Live run against the server with a real key | ⏳ pending key |

## Open Items
- Live run with a real key once the Console workspace and spend limit are set up.

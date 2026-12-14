# 19 — Submission Coach

**Status:** 🔨 In progress (panel done; live check with a real key pending) · **Date:** 2026-12-12 · **Repo(s):** web, server
**Traces to:** Submission Coach prompt + implementation notes (no PRD FR-ID yet) · **Commit/PR:** —

## Goal
Let a student get feedback on a draft or returned project before submitting it for review. The server runs the check (`claude-haiku-5-5`) and owns every limit; this page shows the result and mirrors the limits on the button. Server doc: `server/documentation/13-submission-coach.md`.

## What Was Built
| File | Functions·Components | Purpose |
|---|---|---|
| `src/lib/coach/model.ts` | `coachStateSchema`, `coachResultSchema`, `COACH_CHECK_LABELS`, `coachBlockedReason()` | Parses the server's `CoachState`; says why the button is disabled (coach off, unchanged since the last check, no checks left, wait running). |
| `src/lib/coach/api.ts` | `coachStateQuery()`, `runCoachCheck()` | `GET` / `POST /projects/:id/coach`. The query key sits under `["project", …]`, so every project mutation's invalidation refreshes it. |
| `src/hooks/coach/useCoach.ts` | `useCoachState()`, `useRunCoachCheck()` | A successful check writes the new state into the cache; a refused or failed one refetches it to pick up the new counts and wait. |
| `src/components/coach/CoachPanel.tsx` | `CoachPanel` | "Submission coach" heading and "Check my submission" / "Check again" button; the reviewer's note as an ordered fix list, only the checks that need a fix (issue + suggestion; "Nothing to fix." when all pass), suggested purpose and pitch with Copy, sponsor questions. The button is hidden while the project is unchanged since the last result; a one-line note marks feedback older than the last edit. Lists are keyed by position, because the model's lines (and, in results saved before the server deduplicated them, check ids) can repeat. |
| `src/routes/student/projects/$projectId/index.tsx` | `ProjectDetail` | Renders `CoachPanel` for `draft` and `returned` projects only. |
| `src/components/project/SubmitProjectModal.tsx` | `saveForCoach()`, `coachEligible` | Confirm step shows `CoachPanel embedded prepare={saveForCoach}` for new, draft and returned projects. `saveForCoach` saves the form (creating the draft on the first check), uploads a picked thesis PDF, and returns the id. Local autosave stops once the window has a server draft, so the local copy can't come back as a duplicate project. |
| `src/components/project/MyProjectCard.tsx` | `MyProjectCard` | Renders `CoachPanel embedded` under the returned note for `draft` and `returned` projects. The dashboard's only button for those statuses ("Continue draft" / "Resubmit") opens the edit form, so without this the coach was unreachable from the dashboard. `enabled={expanded}` keeps collapsed cards from requesting coach data. |

## Decisions & Trade-offs
- **No request body.** The server checks the saved project, so the panel has no input of its own; the student edits and saves as usual, then checks.
- **Button hidden while the project is unchanged** since the last result: the server would only return the cached answer.
- **Passing checks are not shown**, and there is no explanatory copy or checks-left count: the panel shows only what the student needs to act on.
- **Countdown runs in an effect** from `retryAfterSeconds` + `dataUpdatedAt`, so SSR and the first client render match.
- **No relative "checked 5 minutes ago"** time: it would differ between server and client render.
- **In the submit window, checking saves first.** The coach reads only saved projects, and a new project has no id until its first save. There the button is always offered, since the form can hold edits the server hasn't seen; an unchanged save is answered from the cache for free.
- **Not run automatically before "Submit project"**: that would spend a check the student didn't ask for.
- **No API key on the web side.** The key lives only in the server's `ANTHROPIC_API_KEY_SUBMISSION_COACH`.

## Verification
| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ |
| `biome check` on the changed files | ✅ |
| `vitest run src/components/coach` (blocked reasons; run and render feedback; disabled when unchanged; stale notice; refetch after a refused check; embedded panel loads only when shown; submit window saves then checks, failed save runs no check) | ✅ 13 passed |
| `vitest run` (whole suite) | ✅ 57 passed |
| `vite build` | ✅ |
| Live check against the server with a real key | ⏳ pending key |

## Open Items

- ~~Claude logo asset~~ — done 2026-12-13: `public/brand/claude-logo.svg` (the Claude mark already used by iskolar-main's `public/ecosystem/claude.svg`, filled Claude orange `#D97757`). `PoweredByClaude` (`src/components/coach/PoweredByClaude.tsx`, shared with the Review Assistant) renders "Powered by ✳ Claude". Use of the logo follows Anthropic's brand guidelines.
- Live check with a real key once the Console workspace and spend limit are set up.

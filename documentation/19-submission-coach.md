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
| `src/components/coach/CoachPanel.tsx` | `CoachPanel` | Card under the detail view: "Check my submission" / "Check again", checks left, the reviewer's note as an ordered fix list, each check (Looks good / Needs a fix + suggestion), suggested purpose and pitch with Copy, sponsor questions, and a notice when the project changed since the last check. |
| `src/routes/student/projects/$projectId/index.tsx` | `ProjectDetail` | Renders `CoachPanel` for `draft` and `returned` projects only. |
| `src/components/project/MyProjectCard.tsx` | `MyProjectCard` | Renders `CoachPanel embedded` under the returned note for `draft` and `returned` projects. The dashboard's only button for those statuses ("Continue draft" / "Resubmit") opens the edit form, so without this the coach was unreachable from the dashboard. `enabled={expanded}` keeps collapsed cards from requesting coach data. |

## Decisions & Trade-offs
- **No request body.** The server checks the saved project, so the panel has no input of its own; the student edits and saves as usual, then checks.
- **Button disabled while the project is unchanged** since the last result: the server would only return the cached answer.
- **Countdown runs in an effect** from `retryAfterSeconds` + `dataUpdatedAt`, so SSR and the first client render match.
- **No relative "checked 5 minutes ago"** time: it would differ between server and client render.
- **Not run automatically before "Submit for review"** — that would spend a check the student didn't ask for.
- **No API key on the web side.** The key lives only in the server's `ANTHROPIC_API_KEY_SUBMISSION_COACH`.

## Verification
| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ |
| `biome check` on the changed files | ✅ |
| `vitest run src/components/coach` (blocked reasons; run and render feedback; disabled when unchanged; stale notice; refetch after a refused check; embedded panel loads only when shown) | ✅ 10 passed |
| `vitest run` (whole suite) | ✅ 54 passed |
| `vite build` | ✅ |
| Live check against the server with a real key | ⏳ pending key |

## Open Items
- Live check with a real key once the Console workspace and spend limit are set up.

import { queryOptions } from "@tanstack/react-query";
import { type ApiEnvelope, apiFetch } from "#/lib/api";
import { type CoachState, coachStateSchema } from "#/lib/coach/model";

/**
 * Submission Coach API — the `coach` slice on academy-server (see that repo's
 * `documentation/13-submission-coach.md`). The server reads the SAVED project, so a check
 * sends no body: save first, then check.
 */

/** Latest result, checks left, and the wait before the next one. `GET /projects/:id/coach`. */
export function coachStateQuery(projectId: string, enabled = true) {
	return queryOptions({
		// Under ["project", …] so every project mutation's invalidation refreshes it too.
		queryKey: ["project", "coach", projectId] as const,
		enabled,
		queryFn: async (): Promise<CoachState> => {
			const res = await apiFetch<ApiEnvelope<unknown>>(
				`/projects/${projectId}/coach`,
			);
			return coachStateSchema.parse(res.data);
		},
	});
}

/**
 * Run a check. `POST /projects/:id/coach`. Resolves with the new state and the server's
 * message ("Check complete." or "No changes since your last check."); a refused or failed
 * check throws with the server's message.
 */
export async function runCoachCheck(
	projectId: string,
): Promise<{ message: string; state: CoachState }> {
	const res = await apiFetch<ApiEnvelope<unknown>>(
		`/projects/${projectId}/coach`,
		{ method: "POST" },
	);
	return { message: res.message, state: coachStateSchema.parse(res.data) };
}

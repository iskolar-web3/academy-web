import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coachStateQuery, runCoachCheck } from "#/lib/coach/api";

export function useCoachState(projectId: string, enabled = true) {
	return useQuery(coachStateQuery(projectId, enabled));
}

/**
 * Runs a check on the project id passed to `mutate` (the submit window only has one after
 * its first save). Success writes the new state straight into the cache.
 */
export function useRunCoachCheck() {
	const qc = useQueryClient();

	return useMutation({
		mutationFn: (projectId: string) => runCoachCheck(projectId),
		onSuccess: ({ state }, projectId) => {
			qc.setQueryData(coachStateQuery(projectId).queryKey, state);
		},
		// A refused or failed check still changes the counts and the wait.
		onError: (_error, projectId) =>
			qc.invalidateQueries({ queryKey: coachStateQuery(projectId).queryKey }),
	});
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coachStateQuery, runCoachCheck } from "#/lib/coach/api";

export function useCoachState(projectId: string, enabled = true) {
	return useQuery(coachStateQuery(projectId, enabled));
}

/** Runs a check; success writes the new state straight into the cache. */
export function useRunCoachCheck(projectId: string) {
	const qc = useQueryClient();
	const { queryKey } = coachStateQuery(projectId);

	return useMutation({
		mutationFn: () => runCoachCheck(projectId),
		onSuccess: ({ state }) => {
			qc.setQueryData(queryKey, state);
		},
		// A refused or failed check still changes the counts and the wait.
		onError: () => qc.invalidateQueries({ queryKey }),
	});
}

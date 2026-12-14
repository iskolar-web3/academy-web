import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reviewAssistantQuery, runReviewAssistant } from "#/lib/review/api";

/** Latest Review Assistant notes for a submission (admin review modal). */
export function useReviewAssistant(projectId: string) {
	return useQuery(reviewAssistantQuery(projectId));
}

/**
 * Prepares notes for the project id passed to `mutate`; success writes the new state into the
 * cache. A failure refetches it, because the server may have saved a result or changed what is
 * available (a limit, another admin's run) even when this call failed.
 */
export function useRunReviewAssistant() {
	const qc = useQueryClient();

	return useMutation({
		mutationFn: (projectId: string) => runReviewAssistant(projectId),
		onSuccess: ({ state }, projectId) => {
			qc.setQueryData(reviewAssistantQuery(projectId).queryKey, state);
		},
		onError: (_error, projectId) => {
			qc.invalidateQueries({
				queryKey: reviewAssistantQuery(projectId).queryKey,
			});
		},
	});
}

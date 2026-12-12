import { z } from "zod";

/**
 * Submission Coach wire shapes — mirror academy-server `src/coach/model.ts` (`CoachState`,
 * `coachResultSchema`). The server owns every limit; the client only displays them.
 */

export const COACH_CHECK_IDS = [
	"purpose",
	"pitch",
	"links",
	"team",
	"type",
	"sponsor_view",
] as const;
export type CoachCheckId = (typeof COACH_CHECK_IDS)[number];

export const COACH_CHECK_LABELS: Record<CoachCheckId, string> = {
	purpose: "Purpose",
	pitch: "Pitch",
	links: "Links",
	team: "Team",
	type: "Project type",
	sponsor_view: "Sponsor view",
};

export const coachCheckSchema = z.object({
	id: z.enum(COACH_CHECK_IDS),
	status: z.enum(["ok", "fix"]),
	issue: z.string(),
	suggestion: z.string(),
});
export type CoachCheck = z.infer<typeof coachCheckSchema>;

export const coachResultSchema = z.object({
	checks: z.array(coachCheckSchema),
	sponsorQuestions: z.array(z.string()),
	rewrites: z.object({ pitch: z.string(), purpose: z.string() }),
	returnedFixList: z.array(z.string()),
});
export type CoachResult = z.infer<typeof coachResultSchema>;

export const coachStateSchema = z.object({
	available: z.boolean(),
	eligible: z.boolean(),
	result: coachResultSchema.nullable(),
	checkedAt: z.string().nullable(),
	upToDate: z.boolean(),
	remaining: z.object({
		project: z.number().int(),
		today: z.number().int(),
	}),
	retryAfterSeconds: z.number().int(),
});
export type CoachState = z.infer<typeof coachStateSchema>;

/** Why the check button is disabled, or null when a check can start. */
export function coachBlockedReason(
	state: CoachState,
	secondsLeft: number,
): string | null {
	if (!state.available) {
		return "The coach isn't available right now.";
	}
	if (!state.eligible) {
		return "The coach works on drafts and returned projects.";
	}
	if (state.result && state.upToDate) {
		return "No changes since your last check. Edit and save the project to check again.";
	}
	if (state.remaining.project === 0) {
		return "This project has used today's checks.";
	}
	if (state.remaining.today === 0) {
		return "You have used today's checks.";
	}
	if (secondsLeft > 0) {
		return `You can check again in ${secondsLeft} s.`;
	}
	return null;
}

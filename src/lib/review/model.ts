import { z } from "zod";

/**
 * Review domain (P2) — types + schemas for the Academy Admin console. Queue items reuse the
 * project `Project` shape (a submitted/under-review project awaiting a decision), so the review
 * modal renders straight from the queue payload. A decision is pass/fail with no scoring
 * (FR-AD3); a **return** must carry actionable notes, an approve/reject need none.
 */

export const REVIEW_DECISIONS = ["approve", "return", "reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const MODERATION_ACTIONS = ["unpublish", "flag"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** The longest return note the server takes. */
export const RETURN_NOTE_MAX_CHARS = 1000;

/**
 * A review decision (ADM-04). Notes are required only on `return` — the sole resubmittable
 * outcome that needs feedback; approve publishes and reject is terminal.
 */
export const reviewDecisionSchema = z
	.object({
		decision: z.enum(REVIEW_DECISIONS),
		note: z.string().max(RETURN_NOTE_MAX_CHARS).optional(),
	})
	.refine((d) => d.decision !== "return" || (d.note?.trim().length ?? 0) > 0, {
		message: "Add a note so the student knows what to fix.",
		path: ["note"],
	});
export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;

export const moderationSchema = z.object({
	action: z.enum(MODERATION_ACTIONS),
});
export type ModerationInput = z.infer<typeof moderationSchema>;

/**
 * Platform metrics (ADM-06) — grouped KPI counts (Users · Projects · Engagement · Revenue), not
 * analytics (FR-AD5). The server owns labels/grouping; `delta` is a plain 7-day string
 * ("+3 this week"), never a chart. `peso` values are whole pesos.
 */
export const metricCardSchema = z.object({
	label: z.string(),
	value: z.number(),
	delta: z.string(),
	format: z.enum(["count", "peso"]),
});
export type MetricCard = z.infer<typeof metricCardSchema>;

export const metricSectionSchema = z.object({
	title: z.string(),
	cards: z.array(metricCardSchema),
});
export type MetricSection = z.infer<typeof metricSectionSchema>;

export const platformMetricsSchema = z.object({
	sections: z.array(metricSectionSchema),
});
export type PlatformMetrics = z.infer<typeof platformMetricsSchema>;

/**
 * Review Assistant wire shapes — mirror academy-server `src/review-assistant/model.ts`
 * (`ReviewAssistantState`, `reviewAssistantResultSchema`). The assistant prepares a project for
 * review (summary, likely issues, a draft return note); it never decides. The admin does.
 */
export const ISSUE_SEVERITIES = ["high", "medium", "low"] as const;
export type IssueSeverity = (typeof ISSUE_SEVERITIES)[number];

export const likelyIssueSchema = z.object({
	severity: z.enum(ISSUE_SEVERITIES),
	issue: z.string(),
	evidence: z.string(),
});
export type LikelyIssue = z.infer<typeof likelyIssueSchema>;

export const reviewAssistantResultSchema = z.object({
	summary: z.array(z.string()),
	likelyIssues: z.array(likelyIssueSchema),
	draftReturnNote: z.string(),
});
export type ReviewAssistantResult = z.infer<typeof reviewAssistantResultSchema>;

export const reviewAssistantStateSchema = z.object({
	available: z.boolean(),
	eligible: z.boolean(),
	result: reviewAssistantResultSchema.nullable(),
	checkedAt: z.string().nullable(),
	upToDate: z.boolean(),
});
export type ReviewAssistantState = z.infer<typeof reviewAssistantStateSchema>;

import { Sparkles } from "lucide-react";
import { useId } from "react";
import { PoweredByClaude } from "#/components/coach/PoweredByClaude";
import { Button } from "#/components/ui/button";
import { useRunReviewAssistant } from "#/hooks/review/useReviewAssistant";
import type {
	IssueSeverity,
	ReviewAssistantResult,
	ReviewAssistantState,
} from "#/lib/review/model";
import { toast } from "#/lib/toast";

const sectionLabel = "text-[13.5px] font-semibold text-content-heading";

const SEVERITY_PILL: Record<IssueSeverity, string> = {
	high: "status-pill--danger",
	medium: "status-pill--warning",
	low: "status-pill--neutral",
};

function AssistantResultView({
	result,
	upToDate,
	onUseDraft,
}: {
	result: ReviewAssistantResult;
	upToDate: boolean;
	onUseDraft: (note: string) => void;
}) {
	return (
		<div className="mt-3.5 grid gap-4">
			<div>
				<div className={sectionLabel}>Summary</div>
				<ul className="mt-1.5 space-y-0.5 text-[13.5px] text-content-heading">
					{result.summary.map((line, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: model text can repeat; the list never reorders.
						<li key={index}>{line}</li>
					))}
				</ul>
			</div>

			<div>
				<div className={sectionLabel}>To verify</div>
				{result.likelyIssues.length > 0 ? (
					<ul className="mt-2 grid gap-2">
						{result.likelyIssues.map((item, index) => (
							<li
								// biome-ignore lint/suspicious/noArrayIndexKey: model text can repeat; the list never reorders.
								key={index}
								className="rounded-[10px] border border-line bg-surface-card px-3 py-2.5"
							>
								<div className="flex items-start gap-2">
									<span
										className={`status-pill flex-none px-2 py-[2px] text-[10.5px] ${SEVERITY_PILL[item.severity]}`}
									>
										{item.severity}
									</span>
									<span className="text-[13.5px] text-content-heading">
										{item.issue}
									</span>
								</div>
								<p className="mt-1.5 border-line border-l-2 pl-2.5 text-[12.5px] text-content-soft leading-snug">
									{item.evidence}
								</p>
							</li>
						))}
					</ul>
				) : (
					<p className="mt-1.5 text-[13.5px] text-content-soft">
						No likely issues found.
					</p>
				)}
			</div>

			{result.draftReturnNote ? (
				<div className="rounded-[10px] border border-line bg-surface-card p-3">
					<div className="mb-1.5 flex items-center justify-between gap-2">
						<span className={sectionLabel}>Draft return note</span>
						{upToDate ? (
							<Button
								type="button"
								variant="secondary"
								size="sm"
								onClick={() => onUseDraft(result.draftReturnNote)}
							>
								Use as return note
							</Button>
						) : null}
					</div>
					{upToDate ? null : (
						<p className="mb-1.5 text-[12.5px] text-content-faint">
							Written before the latest changes. Prepare again to use it.
						</p>
					)}
					<p className="whitespace-pre-wrap text-[13.5px] text-content-heading leading-relaxed">
						{result.draftReturnNote}
					</p>
				</div>
			) : null}
		</div>
	);
}

/**
 * Review Assistant (admin review modal). Prepares the saved submission for review — a
 * three-line summary, issues to verify with evidence, and a draft return note the admin can
 * move into the note box, edit and send. It never decides; the server rejects any answer
 * that gives a verdict or a score.
 */
export function ReviewAssistantPanel({
	projectId,
	state,
	onUseDraft,
}: {
	projectId: string;
	state: ReviewAssistantState | undefined;
	onUseDraft: (note: string) => void;
}) {
	const headingId = useId();
	const run = useRunReviewAssistant();

	if (!state?.eligible) {
		return null;
	}

	const result = state.result;
	const stale = result !== null && !state.upToDate;
	// Unchanged since the last run: the server would only repeat it, so offer no button.
	const showButton = state.available && !(result && state.upToDate);

	return (
		<section
			aria-labelledby={headingId}
			className="rounded-[13px] border border-line bg-surface-sunken/60 p-3.5"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<h2
						id={headingId}
						className="text-[16px] text-content-heading leading-tight"
					>
						Review assistant
					</h2>
					<PoweredByClaude />
				</div>
				{showButton ? (
					<Button
						type="button"
						size="sm"
						disabled={run.isPending}
						onClick={() =>
							run.mutate(projectId, {
								onSuccess: ({ message }) => toast.success(message),
								onError: (error) => toast.error(error.message),
							})
						}
					>
						<Sparkles className="size-4" aria-hidden />
						{run.isPending
							? "Preparing…"
							: result
								? "Prepare again"
								: "Prepare review notes"}
					</Button>
				) : null}
			</div>

			<p className="mt-1.5 text-[12.5px] text-content-faint">
				{state.available
					? "A draft to check against the project. You make the decision."
					: "The review assistant is not configured on this server."}
			</p>

			{stale ? (
				<p className="mt-1 text-[12.5px] text-content-faint">
					The project or its checks changed since these notes.
				</p>
			) : null}

			{result ? (
				<AssistantResultView
					result={result}
					upToDate={state.upToDate}
					onUseDraft={onUseDraft}
				/>
			) : null}
		</section>
	);
}

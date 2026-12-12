import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "#/components/ui/button";
import { useCoachState, useRunCoachCheck } from "#/hooks/coach/useCoach";
import {
	COACH_CHECK_LABELS,
	type CoachCheck,
	type CoachResult,
	coachBlockedReason,
} from "#/lib/coach/model";
import { toast } from "#/lib/toast";
import { cn } from "#/lib/utils";

const sectionLabel =
	"font-mono text-[11px] uppercase tracking-[0.16em] text-content-faint";

/**
 * Seconds left before the server allows another check, counted down on the client. Starts
 * in an effect, never during render, so server and client render the same markup.
 */
function useCountdown(seconds: number, stamp: number): number {
	const [left, setLeft] = useState(0);

	useEffect(() => {
		if (seconds <= 0) {
			setLeft(0);
			return;
		}
		const deadline = stamp + seconds * 1000;
		const tick = () =>
			setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	}, [seconds, stamp]);

	return left;
}

function CheckRow({ check }: { check: CoachCheck }) {
	const ok = check.status === "ok";
	const Icon = ok ? CheckCircle2 : AlertTriangle;

	return (
		<li
			className={`flex gap-2.5 rounded-[10px] border px-3 py-2.5 ${ok ? "border-success-bd bg-success-bg/55" : "border-warning-bd bg-warning-bg/70"}`}
		>
			<Icon
				className={`mt-0.5 size-4 flex-none ${ok ? "text-success" : "text-warning"}`}
				aria-hidden
			/>
			<div className="min-w-0 flex-1">
				<div className="flex flex-wrap items-center gap-2">
					<span className="text-[13.5px] text-content-heading">
						{COACH_CHECK_LABELS[check.id]}
					</span>
					<span
						className={`status-pill px-2 py-[2px] text-[10.5px] ${ok ? "status-pill--success" : "status-pill--warning"}`}
					>
						{ok ? "Looks good" : "Needs a fix"}
					</span>
				</div>
				{check.issue ? (
					<p className="mt-1 text-[12.5px] leading-snug text-content-soft">
						{check.issue}
					</p>
				) : null}
				{!ok && check.suggestion ? (
					<p className="mt-1 text-[12.5px] leading-snug text-content-heading">
						Try: {check.suggestion}
					</p>
				) : null}
			</div>
		</li>
	);
}

function Rewrite({ label, text }: { label: string; text: string }) {
	const [copied, setCopied] = useState(false);

	return (
		<div className="rounded-[10px] border border-line bg-surface-sunken/60 p-3">
			<div className="mb-1.5 flex items-center justify-between gap-2">
				<span className={sectionLabel}>{label}</span>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					onClick={() => {
						void navigator.clipboard?.writeText(text).then(() => {
							setCopied(true);
							setTimeout(() => setCopied(false), 1500);
						});
					}}
				>
					{copied ? "Copied" : "Copy"}
				</Button>
			</div>
			<p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-content-heading">
				{text}
			</p>
		</div>
	);
}

function CoachResultView({ result }: { result: CoachResult }) {
	const rewrites = [
		{ label: "Suggested purpose", text: result.rewrites.purpose },
		{ label: "Suggested pitch", text: result.rewrites.pitch },
	].filter((rewrite) => rewrite.text);

	return (
		<div className="mt-5 grid gap-5">
			{result.returnedFixList.length > 0 ? (
				<div>
					<div className={sectionLabel}>From the reviewer's note</div>
					<ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px] text-content-heading">
						{result.returnedFixList.map((fix) => (
							<li key={fix}>{fix}</li>
						))}
					</ol>
				</div>
			) : null}

			{result.checks.length > 0 ? (
				<div>
					<div className={sectionLabel}>Checks</div>
					<ul className="mt-2 grid gap-2">
						{result.checks.map((check) => (
							<CheckRow key={check.id} check={check} />
						))}
					</ul>
				</div>
			) : null}

			{rewrites.length > 0 ? (
				<div className="grid gap-2">
					{rewrites.map((rewrite) => (
						<Rewrite key={rewrite.label} {...rewrite} />
					))}
				</div>
			) : null}

			{result.sponsorQuestions.length > 0 ? (
				<div>
					<div className={sectionLabel}>A sponsor might still ask</div>
					<ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-content-soft">
						{result.sponsorQuestions.map((question) => (
							<li key={question}>{question}</li>
						))}
					</ul>
				</div>
			) : null}
		</div>
	);
}

/**
 * Submission Coach (owner view of a draft or returned project). Checks the project as SAVED;
 * the server enforces the limits and the client only mirrors them on the button.
 *
 * `embedded` renders it as an inset panel (inside a dashboard project card) instead of a
 * page-level card; `enabled` holds the request until the panel is actually shown.
 */
export function CoachPanel({
	projectId,
	embedded = false,
	enabled = true,
}: {
	projectId: string;
	embedded?: boolean;
	enabled?: boolean;
}) {
	const headingId = useId();
	const {
		data: state,
		dataUpdatedAt,
		isPending,
		isError,
	} = useCoachState(projectId, enabled);
	const run = useRunCoachCheck(projectId);
	const secondsLeft = useCountdown(
		state?.retryAfterSeconds ?? 0,
		dataUpdatedAt,
	);

	const frame = embedded
		? "rounded-[13px] border border-line bg-surface-sunken/60 p-3.5"
		: "card-surface mx-auto mt-5 max-w-[1500px] rounded-[18px] p-5 sm:p-6";

	if (isError) {
		return (
			<section className={cn(frame, "text-[13.5px] text-content-soft")}>
				The submission coach couldn't load. Refresh to try again.
			</section>
		);
	}

	// Still loading, or held back by `enabled`.
	if (isPending) {
		return null;
	}

	const blocked = coachBlockedReason(state, secondsLeft);
	const stale = state.result !== null && !state.upToDate;

	return (
		<section aria-labelledby={headingId} className={frame}>
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0 max-w-[640px]">
					<div className="font-mono text-[11.5px] uppercase tracking-[0.18em] text-action/60">
						Submission coach
					</div>
					<h2
						id={headingId}
						className={cn(
							"mt-1 leading-tight text-content-heading",
							embedded ? "text-[16px]" : "text-[20px]",
						)}
					>
						Check your project before review
					</h2>
					<p className="mt-1.5 text-[13.5px] leading-relaxed text-content-soft">
						Feedback on your saved project. It suggests fixes; it doesn't decide
						whether your project is approved.
					</p>
				</div>
				<div className="flex flex-col items-end gap-1.5">
					<Button
						type="button"
						disabled={blocked !== null || run.isPending}
						onClick={() =>
							run.mutate(undefined, {
								onSuccess: ({ message }) => toast.success(message),
								onError: (error) => toast.error(error.message),
							})
						}
					>
						<Sparkles className="size-4" aria-hidden />
						{run.isPending
							? "Checking…"
							: state.result
								? "Check again"
								: "Check my submission"}
					</Button>
					<p className="text-right text-[12px] text-content-faint">
						{state.remaining.project} checks left for this project today
					</p>
				</div>
			</div>

			{blocked && !run.isPending ? (
				<p className="mt-3 text-[12.5px] text-content-faint">{blocked}</p>
			) : null}

			{stale ? (
				<div className="mt-4 rounded-[10px] border border-info-bd bg-info-bg/65 px-3 py-2.5 text-[12.5px] text-content-heading">
					You've changed the project since this check. Check again to update the
					feedback.
				</div>
			) : null}

			{state.result ? <CoachResultView result={state.result} /> : null}

			{state.result ? (
				<p className="mt-4 text-[11.5px] leading-relaxed text-content-faint">
					The coach only rephrases what you wrote. Check the facts before you
					use a suggestion.
				</p>
			) : null}
		</section>
	);
}

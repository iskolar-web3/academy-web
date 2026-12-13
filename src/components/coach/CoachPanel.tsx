import { AlertTriangle, Sparkles } from "lucide-react";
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

/** A check that needs a fix: what's wrong and what to do. Passing checks aren't shown. */
function FixRow({ check }: { check: CoachCheck }) {
	return (
		<li className="flex gap-2.5 rounded-[10px] border border-warning-bd bg-warning-bg/70 px-3 py-2.5">
			<AlertTriangle
				className="mt-0.5 size-4 flex-none text-warning"
				aria-hidden
			/>
			<div className="min-w-0 flex-1">
				<span className="text-[13.5px] text-content-heading">
					{COACH_CHECK_LABELS[check.id]}
				</span>
				{check.issue ? (
					<p className="mt-1 text-[12.5px] leading-snug text-content-soft">
						{check.issue}
					</p>
				) : null}
				{check.suggestion ? (
					<p className="mt-1 text-[12.5px] leading-snug text-content-heading">
						{check.suggestion}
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
	const fixes = result.checks.filter((check) => check.status === "fix");

	return (
		<div className="mt-4 grid gap-5">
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

			{fixes.length > 0 ? (
				<div>
					<div className={sectionLabel}>To fix</div>
					<ul className="mt-2 grid gap-2">
						{fixes.map((check) => (
							<FixRow key={check.id} check={check} />
						))}
					</ul>
				</div>
			) : result.returnedFixList.length === 0 ? (
				<p className="text-[13.5px] text-content-soft">Nothing to fix.</p>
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
 * Attribution for the model behind the coach. The mark is Anthropic's official Claude logo,
 * served from public/brand/ (not redrawn here); until that file exists the text stands alone.
 */
function PoweredByClaude() {
	const [logoFailed, setLogoFailed] = useState(false);

	return (
		<span className="inline-flex items-center gap-1.5 text-[11.5px] text-content-faint">
			Powered by Claude
			{logoFailed ? null : (
				<img
					src="/brand/claude-logo.svg"
					alt=""
					width={14}
					height={14}
					className="size-3.5"
					onError={() => setLogoFailed(true)}
				/>
			)}
		</span>
	);
}

/**
 * Submission Coach (owner view of a draft or returned project). Checks the project as SAVED;
 * the server enforces the limits and the client only mirrors them on the button.
 *
 * `embedded` renders it as an inset panel (dashboard card, submit window) instead of a
 * page-level card; `enabled` holds the request until the panel is actually shown.
 * `prepare` (the submit window) saves the form first and returns the project id, which may
 * not exist before that first save; with it the button is always offered, because the form
 * can hold edits the server hasn't seen.
 */
export function CoachPanel({
	projectId,
	embedded = false,
	enabled = true,
	prepare,
}: {
	projectId: string | null;
	embedded?: boolean;
	enabled?: boolean;
	prepare?: () => Promise<string>;
}) {
	const headingId = useId();
	const [preparing, setPreparing] = useState(false);
	// The id `prepare` returned: a new project has none until its first save.
	const [preparedId, setPreparedId] = useState<string | null>(null);
	const activeId = projectId ?? preparedId;
	const {
		data: state,
		dataUpdatedAt,
		isPending,
		isError,
	} = useCoachState(activeId ?? "", enabled && activeId !== null);
	const run = useRunCoachCheck();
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

	// Still loading, or held back by `enabled`. In the submit window the panel stays up while
	// a just-saved project's state loads, so it doesn't vanish mid-check.
	if (activeId !== null && isPending && !prepare) {
		return null;
	}

	const busy = preparing || run.isPending;
	const blocked = state ? coachBlockedReason(state, secondsLeft) : null;
	const result = state?.result ?? null;
	const stale = !prepare && result !== null && state?.upToDate === false;
	// Unchanged since the last check: the server would only repeat it, so offer no button.
	const unchanged = !prepare && result !== null && state?.upToDate === true;

	const check = async () => {
		let id = activeId;
		if (prepare) {
			setPreparing(true);
			try {
				id = await prepare();
				setPreparedId(id);
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : "Could not save the draft.",
				);
				return;
			} finally {
				setPreparing(false);
			}
		}
		if (!id) {
			return;
		}
		run.mutate(id, {
			onSuccess: ({ message }) => toast.success(message),
			onError: (error) => toast.error(error.message),
		});
	};

	return (
		<section aria-labelledby={headingId} className={frame}>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<h2
						id={headingId}
						className={cn(
							"leading-tight text-content-heading",
							embedded ? "text-[16px]" : "text-[20px]",
						)}
					>
						Submission coach
					</h2>
					<PoweredByClaude />
				</div>
				{unchanged ? null : (
					<Button
						type="button"
						size={embedded ? "sm" : "default"}
						disabled={blocked !== null || busy}
						onClick={check}
					>
						<Sparkles className="size-4" aria-hidden />
						{busy
							? "Checking…"
							: result
								? "Check again"
								: "Check my submission"}
					</Button>
				)}
			</div>

			{blocked && !unchanged && !busy ? (
				<p className="mt-2 text-[12.5px] text-content-faint">{blocked}</p>
			) : null}

			{stale ? (
				<p className="mt-2 text-[12.5px] text-content-faint">
					Project changed since this check.
				</p>
			) : null}

			{result ? <CoachResultView result={result} /> : null}
		</section>
	);
}

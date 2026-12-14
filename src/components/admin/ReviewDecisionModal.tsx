import { Check, Code, MonitorPlay, Play, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ReviewAssistantPanel } from "#/components/admin/ReviewAssistantPanel";
import { ReviewCheckPanel } from "#/components/project/ReviewCheckPanel";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogTitle,
} from "#/components/ui/dialog";
import { useReviewAssistant } from "#/hooks/review/useReviewAssistant";
import { useReviewDecision } from "#/hooks/review/useReviewDecision";
import { useReviewVerification } from "#/hooks/review/useReviewQueue";
import { BACKEND_URL } from "#/lib/api";
import { thesisPaperUrl } from "#/lib/project/api";
import {
	documentLabel,
	projectCover,
	requiresDocumentUpload,
} from "#/lib/project/helper";
import type { Project } from "#/lib/project/model";
import { PROJECT_TYPE_LABELS as TYPE_LABEL } from "#/lib/project/model";
import { RETURN_NOTE_MAX_CHARS } from "#/lib/review/model";
import {
	currentDraftNote,
	fitsReturnNote,
	withDraftNote,
} from "#/lib/review/returnNote";
import { toast } from "#/lib/toast";

/**
 * Admin review modal — a 1:1 port of the design-template ADMIN REVIEW MODAL: a 680px sheet
 * with a cover banner, the submission's pitch · purpose · tech · MVP gate links · team ·
 * ownership declarations, and the three pass/fail decision actions (Reject · Return · Approve).
 * A **return** reveals an inline note field (the one interaction state the static template
 * doesn't depict) because a return is only useful with actionable feedback (ADM-04). Closes on
 * ✕ / backdrop / Escape.
 *
 * The Review Assistant panel sits under the automated evidence. Its draft return note is only
 * ever a draft: "Use as return note" adds it to the note box (after anything the admin already
 * typed), and opening an empty return note starts from it only when the notes match the saved
 * submission. The admin edits it before confirming.
 */

const MVP_LINKS = [
	{ key: "demo", Icon: MonitorPlay, label: "Live demo" },
	{ key: "repo", Icon: Code, label: "Repository" },
	{ key: "video", Icon: Play, label: "Demo video" },
] as const;

const eyebrowText =
	"font-mono text-[11px] uppercase tracking-[0.2em] text-action/60";
const eyebrowRow = "mt-[18px] mb-2.5 flex items-center gap-2.5";

function initialsOf(name: string): string {
	const parts = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
	return (
		parts
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? "")
			.join("") || "?"
	);
}

export function ReviewDecisionModal({
	project,
	onClose,
}: {
	project: Project;
	onClose: () => void;
}) {
	const { decide } = useReviewDecision();
	const verification = useReviewVerification(project.id);
	const assistant = useReviewAssistant(project.id);
	const draftNote = currentDraftNote(assistant.data);
	const noteRef = useRef<HTMLTextAreaElement>(null);
	const noteCountId = useId();
	const [returning, setReturning] = useState(false);
	const [note, setNote] = useState("");
	const [noteError, setNoteError] = useState(false);
	const [imageSrc, setImageSrc] = useState<string | null>(null);

	useEffect(() => {
		if (!project.imageUrl) {
			setImageSrc(null);
			return;
		}

		const controller = new AbortController();
		let objectUrl: string | null = null;
		fetch(`${BACKEND_URL}${project.imageUrl}`, {
			credentials: "include",
			signal: controller.signal,
		})
			.then((response) => (response.ok ? response.blob() : null))
			.then((blob) => {
				if (!blob || controller.signal.aborted) {
					return;
				}
				objectUrl = URL.createObjectURL(blob);
				setImageSrc(objectUrl);
			})
			.catch(() => {});

		return () => {
			controller.abort();
			if (objectUrl) {
				URL.revokeObjectURL(objectUrl);
			}
		};
	}, [project.imageUrl]);

	const links = MVP_LINKS.map((l) => ({
		...l,
		href: project.links[l.key],
	})).filter((l) => l.href);

	// mutateAsync re-throws (unlike mutate), so these chains own their catch: surface the
	// server's envelope message (409 not-reviewable / 422 note / network) and keep the
	// modal open for a retry.
	const run = async (decision: "approve" | "reject") => {
		try {
			await decide.mutateAsync({ id: project.id, input: { decision } });
			toast.success(
				decision === "approve" ? "Approved & published" : "Rejected",
			);
			onClose();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Something went wrong.");
		}
	};

	const confirmReturn = async () => {
		if (!note.trim()) {
			setNoteError(true);
			return;
		}
		try {
			await decide.mutateAsync({
				id: project.id,
				input: { decision: "return", note: note.trim() },
			});
			toast.success("Returned to student");
			onClose();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Something went wrong.");
		}
	};

	const busy = decide.isPending;

	const openReturn = (prefill: string) => {
		setReturning(true);
		setNoteError(false);
		if (prefill) {
			setNote(prefill);
		}
		// After the note box renders.
		setTimeout(() => noteRef.current?.focus(), 0);
	};

	const applyDraft = (draft: string) => {
		const next = withDraftNote(note, draft);
		if (!fitsReturnNote(next)) {
			toast.error(
				`The draft doesn't fit after your note (${RETURN_NOTE_MAX_CHARS} characters at most). Shorten your note first.`,
			);
			openReturn("");
			return;
		}
		openReturn(next === note ? "" : next);
	};

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent
				aria-describedby={undefined}
				overlayClassName="z-[70] backdrop-blur-[5px]"
				className="isk-scroll z-[70] max-h-[90vh] w-[680px] max-w-[calc(100vw-3rem)] overflow-auto rounded-[22px]"
			>
				{/* Cover */}
				<div
					className="relative h-[120px] rounded-t-[22px]"
					style={{ background: projectCover(project.hue) }}
				>
					{imageSrc ? (
						<img
							src={imageSrc}
							alt={`${project.title} screenshot`}
							className="absolute inset-0 size-full rounded-t-[22px] object-cover"
						/>
					) : null}
					<DialogClose asChild>
						<button
							type="button"
							aria-label="Close"
							className="absolute top-3.5 right-3.5 z-10 flex size-8 items-center justify-center rounded-full border-none text-white transition-opacity hover:opacity-70"
						>
							<X className="size-[15px]" aria-hidden />
						</button>
					</DialogClose>
					<div className="absolute bottom-3.5 left-6 z-10 flex gap-2">
						<span className="rounded-[7px] bg-[rgba(17,24,39,0.34)] px-[11px] py-[5px] font-mono text-[12px] text-white">
							{TYPE_LABEL[project.type]}
						</span>
					</div>
				</div>

				{/* Body */}
				<div className="px-[26px] pt-[22px] pb-[26px]">
					<DialogTitle className="text-[24px]">{project.title}</DialogTitle>
					<div className="mt-1 font-mono text-[12.5px] text-content-faint">
						{project.school || "iSkolar Academy"}, submitted{" "}
						{project.updatedDays === 0
							? "today"
							: `${project.updatedDays}d ago`}
					</div>

					{project.pitch.trim() ? (
						<>
							<div className={eyebrowRow}>
								<span className={eyebrowText}>Pitch</span>
							</div>
							<div className="text-[15px] text-content-strong leading-[1.55]">
								{project.pitch}
							</div>
						</>
					) : null}

					<div className={eyebrowRow}>
						<span className={eyebrowText}>Purpose</span>
					</div>
					<div className="text-[14.5px] text-content-strong leading-[1.6]">
						{project.purpose || "No purpose provided"}
					</div>

					{project.tech.length > 0 ? (
						<>
							<div className={eyebrowRow}>
								<span className={eyebrowText}>Tech stack</span>
							</div>
							<div className="flex flex-wrap gap-[7px]">
								{project.tech.map((t) => (
									<span key={t} className="chip chip--category">
										{t}
									</span>
								))}
							</div>
						</>
					) : null}

					<div className={eyebrowRow}>
						<span className={eyebrowText}>MVP gate</span>
					</div>
					<div className="flex flex-col gap-2.5">
						{links.length > 0 ? (
							links.map(({ key, Icon, label, href }) => (
								<a
									key={key}
									href={href}
									target="_blank"
									rel="noreferrer"
									className="flex items-center gap-2.5 rounded-[10px] border border-info-bd px-[13px] py-[11px] text-[14px] text-content-heading transition-colors hover:bg-surface-sunken"
								>
									<Icon className="size-[17px] text-action" aria-hidden />
									<span className="min-w-0 flex-1">{label}</span>
								</a>
							))
						) : (
							<p className="text-[13px] text-content-soft">No MVP links.</p>
						)}
					</div>

					<div className="mt-[18px]">
						<ReviewCheckPanel
							project={project}
							title="Automated evidence"
							checks={verification.data}
						/>
					</div>

					<div className="mt-[18px]">
						<ReviewAssistantPanel
							projectId={project.id}
							state={assistant.data}
							onUseDraft={applyDraft}
						/>
					</div>

					{project.isTeam && project.members.length > 0 ? (
						<>
							<div className={eyebrowRow}>
								<span className={eyebrowText}>Team</span>
							</div>
							<div className="flex flex-col gap-2.5">
								{project.members.map((m) => (
									<div key={m.id} className="flex items-center gap-[11px]">
										<span className="flex size-9 flex-none items-center justify-center rounded-[9px] bg-action text-[13px] text-white">
											{initialsOf(m.name)}
										</span>
										<div className="text-[14.5px] text-content-heading">
											{m.name}
											{m.contribution ? (
												<span className="text-[12.5px] text-content-faint">
													{" "}
													, {m.contribution}
												</span>
											) : null}
										</div>
									</div>
								))}
							</div>
						</>
					) : null}

					{project.ownership.declared ? (
						<div className="mt-[18px] flex flex-col gap-2">
							<div className="flex items-center gap-2.5 text-[13px] text-content-strong">
								<Check
									className="size-[19px] flex-none text-success"
									aria-hidden
								/>
								Declared original student work, properly credited &amp;
								licensed.
							</div>
							<div className="flex items-center gap-2.5 text-[13px] text-content-strong">
								<Check
									className="size-[19px] flex-none text-success"
									aria-hidden
								/>
								Consented to Academy review and public showcase.
							</div>
							{requiresDocumentUpload(project.type) &&
							project.ownership.thesisPaperName ? (
								<a
									href={thesisPaperUrl(project.id)}
									target="_blank"
									rel="noreferrer"
									className="text-[13px] text-action underline"
								>
									View {documentLabel(project.type)}:{" "}
									{project.ownership.thesisPaperName}
								</a>
							) : null}
						</div>
					) : null}

					{/* Return note (revealed by "Return to student") */}
					{returning ? (
						<div className="mt-5 rounded-[12px] border border-line bg-surface-sunken p-3.5">
							<div className="mb-2 font-mono text-[11px] text-content-muted uppercase tracking-[0.16em]">
								Return note{" "}
								<span className="text-danger" aria-hidden="true">
									*
								</span>
							</div>
							<textarea
								ref={noteRef}
								value={note}
								onChange={(e) => {
									setNote(e.target.value);
									if (noteError) {
										setNoteError(false);
									}
								}}
								rows={5}
								maxLength={RETURN_NOTE_MAX_CHARS}
								aria-describedby={noteCountId}
								placeholder="Tell the student exactly what to fix before resubmitting."
								className="w-full resize-none rounded-[10px] border border-line bg-surface-card px-[13px] py-2.5 text-[14px] text-content-heading outline-none transition-colors focus:border-action"
							/>
							<div className="mt-1.5 flex items-start justify-between gap-3">
								{noteError ? (
									<p className="text-[12.5px] text-danger">
										Add a note so the student knows what to fix.
									</p>
								) : (
									<span />
								)}
								<p
									id={noteCountId}
									className="flex-none text-[12px] text-content-faint tabular-nums"
								>
									{note.length} / {RETURN_NOTE_MAX_CHARS}
								</p>
							</div>
						</div>
					) : null}

					{/* Decision actions */}
					<div className="mt-6 flex flex-col-reverse gap-2.5 border-[#eef1fa] border-t pt-5 sm:flex-row">
						{returning ? (
							<>
								<Button
									variant="secondary"
									size="lg"
									disabled={busy}
									onClick={() => {
										setReturning(false);
										setNote("");
										setNoteError(false);
									}}
								>
									Cancel
								</Button>
								<Button
									size="lg"
									disabled={busy}
									onClick={confirmReturn}
									className="flex-1"
								>
									{busy ? "Returning…" : "Confirm return"}
								</Button>
							</>
						) : (
							<>
								<Button
									variant="destructive"
									size="lg"
									disabled={busy}
									onClick={() => run("reject")}
								>
									Reject
								</Button>
								<Button
									variant="secondary"
									size="lg"
									disabled={busy}
									onClick={() => openReturn(note.trim() ? "" : draftNote)}
								>
									Return to student
								</Button>
								<Button
									size="lg"
									disabled={busy}
									onClick={() => run("approve")}
									className="flex-1"
								>
									{busy ? "Publishing…" : "Approve & publish"}
								</Button>
							</>
						)}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

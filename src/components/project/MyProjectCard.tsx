import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { CoachPanel } from "#/components/coach/CoachPanel";
import { ProjectPipeline } from "#/components/project/ProjectPipeline";
import { ReviewCheckPanel } from "#/components/project/ReviewCheckPanel";
import { Button } from "#/components/ui/button";
import { ConfirmActionDialog } from "#/components/ui/ConfirmActionDialog";
import { useProjectImageSrc } from "#/hooks/project/useProjectImageSrc";
import { useProjectVerification } from "#/hooks/project/useProjectVerification";
import { deleteDraft } from "#/lib/project/api";
import {
	dashboardAction,
	editWaitLabel,
	nextActions,
	projectCover,
	statusChipClass,
	statusMeta,
} from "#/lib/project/helper";
import type { Project } from "#/lib/project/model";
import { toast } from "#/lib/toast";
import { cn } from "#/lib/utils";

/**
 * Owned-project card for the student dashboard. Collapsed it is one compact row — a
 * rounded cover tile (the project image, or its hue gradient with an initial), title,
 * category/updated line, status badge and a chevron. Clicking the row expands the
 * details: lifecycle pipeline, returned note, the Submission Coach (drafts and returned
 * projects), submission tracker and contextual actions.
 */
export function MyProjectCard({ project }: { project: Project }) {
	const [expanded, setExpanded] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const detailsId = useId();
	const queryClient = useQueryClient();
	const remove = useMutation({
		mutationFn: (id: string) => deleteDraft(id),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["project"] }),
	});
	const verification = useProjectVerification(
		project.id,
		project.status !== "draft",
	);
	const status = statusMeta(project.status);
	const imageSrc = useProjectImageSrc(project.imageUrl);
	const action = dashboardAction(project.status);
	// Submitted / in-review / published projects keep a read-only primary action, so their
	// details edit (limited to once per day) gets its own button.
	const canEditDetails =
		action.kind !== "edit" && nextActions(project.status).includes("edit");
	const when =
		project.updatedDays === 0 ? "today" : `${project.updatedDays}d ago`;

	return (
		<div
			className={cn(
				"card-surface overflow-hidden rounded-2xl transition-shadow",
				expanded && "shadow-card",
			)}
		>
			<button
				type="button"
				onClick={() => setExpanded((open) => !open)}
				aria-expanded={expanded}
				aria-controls={detailsId}
				className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-surface-sunken/60"
			>
				{imageSrc ? (
					<img
						src={imageSrc}
						alt=""
						className="size-14 flex-none rounded-xl object-cover"
					/>
				) : (
					<span
						className="flex size-14 flex-none items-center justify-center rounded-xl text-[22px] text-white"
						style={{ background: projectCover(project.hue) }}
						aria-hidden
					>
						{project.title.trim().charAt(0).toUpperCase() || "•"}
					</span>
				)}
				<span className="min-w-0 flex-1">
					<span className="block truncate text-[17px] leading-tight text-content-heading">
						{project.title}
					</span>
					<span className="mt-1 block truncate font-mono text-[12.5px] text-content-faint">
						{project.category || "Uncategorized"}, updated {when}
					</span>
				</span>
				<span
					className={`flex-none rounded-md px-[11px] py-1 font-mono text-[11.5px] ${statusChipClass(project.status)}`}
				>
					{status.label}
				</span>
				<ChevronDown
					className={cn(
						"size-5 flex-none text-content-faint transition-transform duration-200",
						expanded && "rotate-180",
					)}
					aria-hidden
				/>
			</button>

			<div
				id={detailsId}
				inert={!expanded}
				className={cn(
					"grid transition-[grid-template-rows] duration-200 ease-out",
					expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
				)}
			>
				<div className="min-h-0 overflow-hidden">
					<div className="border-[#eef1fa] border-t px-5 pt-1 pb-[18px]">
						{project.status !== "published" ? (
							<ProjectPipeline status={project.status} />
						) : null}

						{project.returnedNote ? (
							<div className="mt-3 rounded-[10px] border border-danger-bd bg-danger-bg px-3 py-2.5 text-[13px] leading-relaxed text-danger">
								⚠ {project.returnedNote}
							</div>
						) : null}

						{project.status === "draft" || project.status === "returned" ? (
							<div className="mt-3">
								<CoachPanel
									projectId={project.id}
									embedded
									enabled={expanded}
								/>
							</div>
						) : null}

						<div className="mt-3">
							<ReviewCheckPanel
								project={project}
								title="Submission tracker"
								checks={verification.data}
							/>
						</div>

						<div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 border-[#eef1fa] border-t pt-3.5">
							{project.status === "published" ? (
								<span className="mr-auto text-[13.5px] text-action">
									♥ {project.upvotes} upvotes
								</span>
							) : null}
							{project.status === "draft" ? (
								<Button
									variant="destructive"
									onClick={() => setDeleteOpen(true)}
									className="h-[38px] px-[18px] text-[13.5px]"
								>
									Delete draft
								</Button>
							) : null}
							{canEditDetails && project.nextEditInHours !== null ? (
								<span
									aria-disabled="true"
									title="Submitted projects can be edited once per day."
									className="btn btn-secondary h-[38px] cursor-not-allowed px-[18px] text-[13.5px] opacity-60"
								>
									Edit {editWaitLabel(project.nextEditInHours)}
								</span>
							) : canEditDetails ? (
								<Link
									to="/student/projects/$projectId/edit"
									params={{ projectId: project.id }}
									className="btn btn-secondary h-[38px] px-[18px] text-[13.5px]"
								>
									Edit details
								</Link>
							) : null}
							<Link
								to={
									action.kind === "edit"
										? "/student/projects/$projectId/edit"
										: "/student/projects/$projectId"
								}
								params={{ projectId: project.id }}
								className="btn btn-secondary h-[38px] px-[18px] text-[13.5px]"
							>
								{action.label}
							</Link>
						</div>
					</div>
				</div>
			</div>

			{project.status === "draft" ? (
				<ConfirmActionDialog
					open={deleteOpen}
					onClose={() => setDeleteOpen(false)}
					title="Delete draft"
					description={`Delete “${project.title}”? This cannot be undone.`}
					confirmLabel="Delete draft"
					busy={remove.isPending}
					onConfirm={() =>
						remove.mutate(project.id, {
							onSuccess: () => {
								setDeleteOpen(false);
								toast.success("Draft deleted");
							},
							onError: (error) => toast.error(error.message),
						})
					}
				/>
			) : null}
		</div>
	);
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { useState } from "react";
import { StudentProfileCard } from "#/components/account/StudentProfileCard";
import { GrantReviewPanel } from "#/components/grant/GrantReviewPanel";
import { AppPageLayout } from "#/components/layout/AppPageLayout";
import { IncomingInvites } from "#/components/project/IncomingInvites";
import { MyProjectCard } from "#/components/project/MyProjectCard";
import { SubmitProjectModal } from "#/components/project/SubmitProjectModal";
import { useProfilePanel } from "#/hooks/account/useProfilePanel";
import { useMyGrants } from "#/hooks/grant/useMyGrants";
import { useMyProjects } from "#/hooks/project/useMyProjects";
import { formatPeso, grantStatusMeta } from "#/lib/grant/helper";
import { dashboardStats } from "#/lib/project/helper";

export const Route = createFileRoute("/student/home")({
	component: StudentHome,
});

function StudentHome() {
	const panel = useProfilePanel();
	const { data: projects = [], isLoading } = useMyProjects();
	const { data: myGrants = [] } = useMyGrants();
	const stats = dashboardStats(projects);
	const [submitOpen, setSubmitOpen] = useState(false);

	return (
		<AppPageLayout
			left={
				panel ? (
					<StudentProfileCard profile={panel} />
				) : (
					<div className="h-64 animate-pulse rounded-[14px] bg-surface-card" />
				)
			}
		>
			<div>
				<header className="mb-6 border-line border-b pb-6">
					<div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
						<div className="max-w-[680px]">
							<h1 className="text-[30px] leading-tight text-content-heading">
								Your Academy workbench
							</h1>
							<p className="mt-2 text-[15px] leading-relaxed text-content-soft">
								Keep project submissions, research grants, and review evidence
								in one place.
							</p>
						</div>
						<div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
							<button
								type="button"
								onClick={() => setSubmitOpen(true)}
								className="btn btn-primary h-11 w-full px-4 text-[14px] sm:w-auto"
							>
								<Plus className="size-4" aria-hidden />
								Submit project
							</button>
							<Link
								to="/student/grants/new"
								className="btn btn-secondary h-11 w-full px-4 text-[14px] sm:w-auto"
							>
								<FileText className="size-4" aria-hidden />
								Request grant
							</Link>
						</div>
					</div>
				</header>

				<div className="mb-5 grid grid-cols-2 overflow-hidden rounded-[14px] border border-line bg-surface-card shadow-card sm:grid-cols-4">
					{stats.map((stat) => (
						<div
							key={stat.label}
							className="border-line border-b px-4 py-4 odd:border-r nth-[n+3]:border-b-0 sm:border-b-0 sm:px-5 sm:py-4 sm:not-last:border-r"
						>
							<div className="text-[25px] leading-none text-content-heading">
								{stat.value}
							</div>
							<div className="mt-2 font-mono text-[11px] text-content-faint">
								{stat.label}
							</div>
						</div>
					))}
				</div>

				<IncomingInvites />

				{isLoading ? (
					<div className="rounded-[14px] border border-line bg-surface-card p-5 text-[14px] text-content-soft">
						Loading projects...
					</div>
				) : projects.length > 0 ? (
					<section className="flex flex-col gap-4">
						<div className="flex items-end justify-between gap-4">
							<div>
								<div className="font-mono text-[11px] uppercase text-action/65">
									My projects
								</div>
							</div>
						</div>
						{projects.map((project) => (
							<MyProjectCard key={project.id} project={project} />
						))}
					</section>
				) : null}

				{myGrants.length > 0 ? (
					<section className="mt-8">
						<div className="mb-3.5">
							<div className="font-mono text-[11px] uppercase text-action/65">
								My grants
							</div>
							<p className="mt-1 text-[13.5px] text-content-soft">
								Grant reviews check proposals, citations, endorsements,
								similarity, and ethics. MVP reviews are separate.
							</p>
						</div>
						<div className="flex flex-col gap-4">
							{myGrants.map((grant) => (
								<Link
									key={grant.id}
									to="/grants/$grantId"
									params={{ grantId: grant.id }}
									className="card-surface block rounded-[14px] p-5 transition-colors hover:bg-surface-tint"
								>
									<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
										<span className="text-[15.5px] text-content-heading">
											{grant.title}
										</span>
										<div className="flex items-center gap-4">
											<span className="text-[15px] text-content-heading">
												{formatPeso(grant.raised)}
											</span>
											<span
												className={`rounded-[6px] border px-2.5 py-1 font-mono text-[11.5px] ${grantStatusMeta(grant.status).className}`}
											>
												{grantStatusMeta(grant.status).label}
											</span>
										</div>
									</div>
									<GrantReviewPanel grant={grant} title="Grant tracker" />
								</Link>
							))}
						</div>
					</section>
				) : null}
			</div>

			{submitOpen ? (
				<SubmitProjectModal onClose={() => setSubmitOpen(false)} />
			) : null}
		</AppPageLayout>
	);
}

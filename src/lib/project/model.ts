import { z } from "zod";

/**
 * Project domain — types + schemas (real; not blocked). The MVP gate lives here as the
 * single source of truth: the draft/form schema is lax, the submit gate is strict.
 */

export const PROJECT_STATUSES = [
	"draft",
	"submitted",
	"under_review",
	"returned",
	"published",
	"withdrawn",
	"rejected",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_TYPES = ["idea", "thesis_capstone", "startup"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

/** Human label for a project type — the single source the picker, cards, and review queue share. */
export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
	idea: "Prototype project",
	thesis_capstone: "Academic project",
	startup: "Startup",
};

export const CATEGORIES = [
	"EdTech",
	"FinTech",
	"HealthTech",
	"AgriTech",
	"CleanTech",
	"AI/ML",
	"Civic",
	"Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type MemberConsent =
	| "not_required"
	| "pending"
	| "accepted"
	| "declined";

export interface ProjectMember {
	id: string;
	name: string;
	contribution: string;
	/** null = a non-user credit (name only); a value = a linked iSkolar user. */
	linkedUserId: string | null;
	consent: MemberConsent;
}

export interface ProjectLinks {
	demo: string;
	repo: string;
	video: string;
}

export interface ProjectOwnership {
	declared: boolean;
	/** File name only in the client-only build (real upload → Lumen vault in P1 server). */
	thesisPaperName: string | null;
}

export interface Project {
	id: string;
	imageUrl?: string | null;
	title: string;
	category: Category | "";
	type: ProjectType;
	pitch: string;
	purpose: string;
	tech: string[];
	links: ProjectLinks;
	status: ProjectStatus;
	isTeam: boolean;
	members: ProjectMember[];
	ownership: ProjectOwnership;
	returnedNote: string | null;
	/** Deterministic "updated N days ago" (SSR-safe — no Date in render). */
	updatedDays: number;
	/**
	 * Hours until the details can be edited again — once a project is submitted its details
	 * can be edited once per 24h. `null` = editable now (SSR-safe: server-computed, no Date).
	 */
	nextEditInHours: number | null;
	/** Display fields (server-owned): upvotes, cover hue, and uploader details. */
	upvotes: number;
	hue: number;
	school: string;
	ownerName: string;
	/**
	 * Verified Builder badge (P5, ADM-07) — additive, admin-granted, never gates anything.
	 * Correction: earlier code stood this in with `status === "published"` (`ProjectDetailView`)
	 * and a hardcoded `true` (`discover/model.ts`'s landing-teaser mapper) — both wrong, since
	 * a badge is a separate, selectively-granted signal, not automatic from publishing.
	 */
	verified: boolean;
}

/** The fields a create/update accepts (status + lifecycle/display metadata are server-owned). */
export type ProjectInput = Omit<
	Project,
	| "id"
	| "status"
	| "returnedNote"
	| "updatedDays"
	| "nextEditInHours"
	| "upvotes"
	| "hue"
	| "school"
	| "ownerName"
	| "verified"
	| "imageUrl"
>;

const urlOrEmpty = z.union([z.url(), z.literal("")]);

/**
 * Form/draft schema — lax. A draft can be saved with just a title; URLs may be blank.
 * The strict MVP gate is applied separately at submit time (see `SubmitProjectModal`).
 */
/** Wire schema for a `Project` returned by academy-server (parsed in `lib/project/api.ts`). */
export const projectSchema = z.object({
	id: z.string(),
	imageUrl: z.string().nullable().default(null),
	title: z.string(),
	category: z.enum(CATEGORIES).or(z.literal("")),
	type: z.enum(PROJECT_TYPES),
	pitch: z.string(),
	purpose: z.string(),
	tech: z.array(z.string()),
	links: z.object({
		demo: z.string(),
		repo: z.string(),
		video: z.string(),
	}),
	status: z.enum(PROJECT_STATUSES),
	isTeam: z.boolean(),
	members: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			contribution: z.string(),
			linkedUserId: z.string().nullable(),
			consent: z.enum(["not_required", "pending", "accepted", "declined"]),
		}),
	),
	ownership: z.object({
		declared: z.boolean(),
		thesisPaperName: z.string().nullable(),
	}),
	returnedNote: z.string().nullable(),
	updatedDays: z.number(),
	nextEditInHours: z.number().nullable().default(null),
	upvotes: z.number(),
	hue: z.number(),
	school: z.string(),
	ownerName: z.string().default("Project uploader"),
	verified: z.boolean(),
});

export const projectListSchema = z.array(projectSchema);

export const projectFormSchema = z.object({
	title: z.string().min(2, "Title is too short").max(120),
	category: z.enum(CATEGORIES).or(z.literal("")),
	type: z.enum(PROJECT_TYPES),
	pitch: z.string().max(300),
	purpose: z.string().max(1000),
	techText: z.string().max(300),
	links: z.object({ demo: urlOrEmpty, repo: urlOrEmpty, video: urlOrEmpty }),
	isTeam: z.boolean(),
	members: z.array(
		z.object({
			// Lax at the schema level (empty rows are dropped on save); the submit gate
			// enforces completeness for team projects.
			name: z.string().max(80),
			contribution: z.string().max(200),
			linked: z.boolean(),
			// Real iSkolar user id from the teammate picker. Optional so older local
			// drafts (which only had `linked`) still parse.
			linkedUserId: z.string().nullable().optional(),
		}),
	),
	ownershipDeclared: z.boolean(),
	thesisPaperName: z.string(),
});
export type ProjectFormValues = z.infer<typeof projectFormSchema>;

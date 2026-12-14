import { AcademyRole } from "#/lib/auth/model";

/**
 * Shared HTTP layer. Cross-cutting (root `lib/`, not a domain slice) — every domain's
 * `api.ts` calls through `apiFetch`. TODO(P0/server): finalize the response envelope and
 * the §3 token contract before relying on this in production.
 */

const PUBLIC_BACKEND_URL =
	import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const INTERNAL_BACKEND_URL =
	import.meta.env.VITE_BACKEND_URL_INTERNAL || PUBLIC_BACKEND_URL;

export const BACKEND_URL = import.meta.env.SSR
	? INTERNAL_BACKEND_URL
	: PUBLIC_BACKEND_URL;

export interface ApiEnvelope<T> {
	message: string;
	data: T;
}

/**
 * Reads the response body. A body that isn't JSON (a gateway or proxy error page, a cut-off
 * response) becomes `HTTP <status>` when the request failed, instead of a JSON syntax error
 * the user can't act on.
 */
export async function readEnvelope<T>(res: Response): Promise<T> {
	const text = await res.text();
	let body: unknown = null;
	try {
		body = text ? JSON.parse(text) : null;
	} catch {
		if (!res.ok) {
			throw new Error(`HTTP ${res.status}`);
		}
		throw new Error("The server sent a response the app could not read.");
	}
	if (!res.ok) {
		const message = (body as { message?: unknown } | null)?.message;
		throw new Error(
			typeof message === "string" ? message : `HTTP ${res.status}`,
		);
	}
	return body as T;
}

/** Base fetch wrapper — always sends the iSkolar SSO cookie. */
export async function apiFetch<T>(
	path: string,
	init?: RequestInit,
): Promise<T> {
	const res = await fetch(`${BACKEND_URL}${path}`, {
		credentials: "include",
		...init,
		headers: { "Content-Type": "application/json", ...init?.headers },
	});
	return readEnvelope<T>(res);
}

/**
 * Multipart upload wrapper — a sibling of `apiFetch` for file uploads (document/thesis/etc.).
 * No `Content-Type` header: the browser sets the multipart boundary. Same envelope parsing
 * and error surfacing as `apiFetch`.
 */
export async function apiUpload<T>(
	path: string,
	formData: FormData,
): Promise<T> {
	const res = await fetch(`${BACKEND_URL}${path}`, {
		method: "POST",
		credentials: "include",
		body: formData,
	});
	return readEnvelope<T>(res);
}

/** Post-auth landing path for a role (null → onboarding). Used by guards + login. */
export function getDefaultPathOfRole(role: AcademyRole | null): string {
	switch (role) {
		case AcademyRole.Student:
			return "/student/home";
		case AcademyRole.Sponsor:
			return "/sponsor/home";
		case AcademyRole.Admin:
			return "/admin/dashboard";
		default:
			return "/role-select";
	}
}

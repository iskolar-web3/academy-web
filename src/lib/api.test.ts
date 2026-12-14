import { describe, expect, it } from "vitest";
import { readEnvelope } from "#/lib/api";

function response(body: string, status: number): Response {
	return new Response(body, { status });
}

describe("readEnvelope", () => {
	it("returns the envelope of a good response", async () => {
		const body = { message: "ok", data: { id: 1 } };
		const res = response(JSON.stringify(body), 200);
		await expect(readEnvelope(res)).resolves.toEqual(body);
	});

	it("uses the server's message when a request fails", async () => {
		const res = response(JSON.stringify({ message: "Too soon." }), 429);
		await expect(readEnvelope(res)).rejects.toThrow("Too soon.");
	});

	it("names the status when a gateway sends a page instead of JSON", async () => {
		const res = response("<html>504 Gateway Time-out</html>", 504);
		await expect(readEnvelope(res)).rejects.toThrow("HTTP 504");
	});

	it("says the answer couldn't be read when a good status has no JSON", async () => {
		const res = response("<html></html>", 200);
		await expect(readEnvelope(res)).rejects.toThrow(/could not read/);
	});

	it("reads an empty body as null", async () => {
		await expect(readEnvelope(response("", 200))).resolves.toBeNull();
	});
});

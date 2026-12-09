import { describe, expect, test } from "vitest";
import { validateProjectImage } from "./fileHandling";

// Lumen stores JPEG and PNG only, so the picker must refuse WebP before upload.
describe("validateProjectImage", () => {
	test("rejects WebP", () => {
		const file = new File([new Uint8Array(8)], "a.webp", {
			type: "image/webp",
		});
		expect(validateProjectImage(file)).toBe(
			"Image must be a JPEG or PNG file.",
		);
	});

	test("accepts PNG", () => {
		const file = new File([new Uint8Array(8)], "a.png", { type: "image/png" });
		expect(validateProjectImage(file)).toBeNull();
	});
});

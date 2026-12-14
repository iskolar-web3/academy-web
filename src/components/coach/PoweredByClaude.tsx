import { useState } from "react";

/**
 * "Powered by ✳ Claude" attribution for the model behind the Submission Coach (students) and
 * the Review Assistant (admins). The mark is the Claude logo served from
 * public/brand/claude-logo.svg (not redrawn here); if it fails to load, the text reads
 * "Powered by Claude" on its own.
 */
export function PoweredByClaude() {
	const [logoFailed, setLogoFailed] = useState(false);

	return (
		<span className="inline-flex items-center gap-1 text-[11.5px] text-content-faint">
			{/* Trailing space keeps "Powered by Claude" readable for screen readers; flex hides it. */}
			<span>Powered by </span>
			{logoFailed ? null : (
				<img
					src="/brand/claude-logo.svg"
					alt=""
					width={14}
					height={14}
					className="ml-0.5 size-3.5"
					onError={() => setLogoFailed(true)}
				/>
			)}
			<span className="text-content-soft">Claude</span>
		</span>
	);
}

import { usePlatformMetrics } from "#/hooks/metrics/usePlatformMetrics";
import { formatPeso } from "#/lib/grant/helper";
import type { MetricCard } from "#/lib/review/model";

/** Grouped KPI cards from `GET /admin/metrics` (Users · Projects · Engagement · Revenue). */

function formatValue(m: MetricCard): string {
	return m.format === "peso"
		? formatPeso(m.value)
		: m.value.toLocaleString("en-US");
}

export function MetricsPanel() {
	const { data, isLoading, isError } = usePlatformMetrics();
	const sections = data?.sections ?? [];

	if (isLoading) {
		return (
			<p className="mb-7 text-[14px] text-content-soft">Loading metrics…</p>
		);
	}
	if (isError) {
		return (
			<p className="mb-7 text-[14px] text-danger">Couldn’t load metrics.</p>
		);
	}

	return (
		<div className="space-y-8">
			{sections.map((section) => (
				<section key={section.title}>
					<div className="mb-3 text-[13px] text-content-heading">
						{section.title}
					</div>
					<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
						{section.cards.map((m) => (
							<div
								key={m.label}
								className="rounded-[14px] border border-line bg-surface-card p-[18px]"
							>
								<div className="mb-2.5 font-mono text-[12.5px] text-content-faint">
									{m.label}
								</div>
								<div className="flex flex-wrap items-baseline gap-x-2.5">
									<span className="text-[28px] text-content-heading">
										{formatValue(m)}
									</span>
									{m.delta ? (
										<span className="text-[13px] text-success">{m.delta}</span>
									) : null}
								</div>
							</div>
						))}
					</div>
				</section>
			))}
		</div>
	);
}

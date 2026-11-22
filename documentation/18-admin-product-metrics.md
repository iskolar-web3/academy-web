# 18 — Admin Product Metrics

**Status:** 🔨 In progress · **Date:** 2026-11-22 · **Repo(s):** web, server
**Traces to:** PRD FR-AD5 · ADM-06 · **Commit/PR:** —

## Goal
Admin Metrics tab shows grouped product KPIs (Users · Projects · Engagement · Revenue). Server doc: `server/documentation/12-admin-product-metrics.md`.

## What Was Built
| File | Functions·Components | Purpose |
|---|---|---|
| `src/lib/review/model.ts` | `metricCardSchema`, `metricSectionSchema`, `platformMetricsSchema` | Parse `{ sections }`; cards carry `format: "count" \| "peso"`. |
| `src/components/admin/MetricsPanel.tsx` | `MetricsPanel` | One heading + 3-up card grid per section, existing card styling. |

## Decisions & Trade-offs
- Same card visuals as before; section headings reuse the Grants tab heading style.
- Values formatted with fixed `en-US` locale (SSR-safe); peso via `formatPeso`.

## Verification
- `pnpm typecheck`, `biome check` pass.

## Open Items
- None.

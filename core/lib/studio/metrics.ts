import { BLOCK_TYPES } from "../blocks/model.ts";

const events = ["picker_opened", "block_inserted", "reorder_completed", "draft_recovered", "draft_undone", "upload_failed", "proposal_applied", "publish_started", "publish_completed", "publish_failed"] as const;
export type StudioMetric = typeof events[number];

/** No identity, document content, URLs, filenames, error text or arbitrary properties. */
export function studioMetricPayload(event: unknown, raw: Record<string, unknown> = {}) {
  if (!events.includes(event as StudioMetric)) return null;
  const properties: Record<string, string | number> = {};
  if (typeof raw.blockType === "string" && BLOCK_TYPES.includes(raw.blockType as typeof BLOCK_TYPES[number])) properties.blockType = raw.blockType;
  if (typeof raw.count === "number" && Number.isFinite(raw.count)) properties.count = Math.max(0, Math.min(10_000, Math.floor(raw.count)));
  if (typeof raw.durationMs === "number" && Number.isFinite(raw.durationMs)) properties.durationMs = Math.max(0, Math.min(86_400_000, Math.floor(raw.durationMs)));
  return { name: `studio_${event}`, properties };
}

export function trackStudioEvent(event: StudioMetric, raw: Record<string, unknown> = {}) {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return;
  const metric = studioMetricPayload(event, raw);
  if (!metric) return;
  void import("@vercel/analytics").then(({ track }) => track(metric.name, metric.properties)).catch(() => {});
}

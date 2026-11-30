import type { HistoryPoint } from "@/lib/history-shared";

export type LoadStats = {
  peak: number;
  low: number;
  average: number;
  zeroMinutes: number;
};

export function summarize(
  points: HistoryPoint[],
  bucketMinutes: number,
): LoadStats | null {
  if (points.length === 0) return null;

  let peak = -Infinity;
  let low = Infinity;
  let weighted = 0;
  let samples = 0;
  let zeroBuckets = 0;

  for (const point of points) {
    peak = Math.max(peak, point.max);
    low = Math.min(low, point.min);
    weighted += point.avg * point.samples;
    samples += point.samples;
    if (point.max === 0) zeroBuckets += 1;
  }

  return {
    peak,
    low,
    average: samples ? weighted / samples : 0,
    zeroMinutes: zeroBuckets * bucketMinutes,
  };
}

export function sumSeries(series: Record<string, HistoryPoint[]>) {
  const totals = new Map<string, number>();

  for (const points of Object.values(series)) {
    for (const { t, avg } of points) {
      totals.set(t, (totals.get(t) ?? 0) + avg);
    }
  }

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, value]) => ({ t, value }));
}

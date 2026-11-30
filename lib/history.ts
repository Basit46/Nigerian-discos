import type { Model, PipelineStage } from "mongoose";
import { connectDB } from "@/lib/db";
import Reading from "@/lib/models/Reading";
import GencoReading from "@/lib/models/GencoReading";

export const ENTITY_KINDS = ["disco", "genco"] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

type Unit = "minute" | "hour" | "day";

const RANGES = {
  "24h": { ms: 864e5, unit: "minute", binSize: 30 },
  "7d": { ms: 7 * 864e5, unit: "hour", binSize: 1 },
  "30d": { ms: 30 * 864e5, unit: "hour", binSize: 6 },
  "90d": { ms: 90 * 864e5, unit: "day", binSize: 1 },
  "1y": { ms: 365 * 864e5, unit: "day", binSize: 1 },
} as const satisfies Record<
  string,
  { ms: number; unit: Unit; binSize: number }
>;

export type HistoryRange = keyof typeof RANGES;
export const HISTORY_RANGES = Object.keys(RANGES) as HistoryRange[];

export const TIMEZONE = "Africa/Lagos";

export type HistoryPoint = {
  t: string;
  avg: number;
  min: number;
  max: number;
  samples: number;
};

export type LatestReading = {
  name: string;
  loadMw: number;
  fetchedAt: string;
};

const source: Record<EntityKind, { model: Model<unknown>; field: string }> = {
  disco: { model: Reading, field: "disco" },
  genco: { model: GencoReading, field: "genco" },
};

const round = (value: number) => Math.round(value * 100) / 100;

export const isEntityKind = (value: unknown): value is EntityKind =>
  ENTITY_KINDS.includes(value as EntityKind);

export const isHistoryRange = (value: unknown): value is HistoryRange =>
  typeof value === "string" && Object.hasOwn(RANGES, value);

export async function resolveName(
  kind: EntityKind,
  name: string,
): Promise<string | null> {
  await connectDB();

  const { model, field } = source[kind];
  const names = (await model.distinct(field)).filter(
    (n): n is string => typeof n === "string",
  );
  const target = name.trim().toLowerCase();

  return names.find((n) => n.toLowerCase() === target) ?? null;
}

export async function getHistory(
  kind: EntityKind,
  name: string,
  range: HistoryRange,
  now = new Date(),
): Promise<HistoryPoint[]> {
  await connectDB();

  const { model, field } = source[kind];
  const { ms, unit, binSize } = RANGES[range];

  const pipeline: PipelineStage[] = [
    {
      $match: {
        [field]: name,
        fetchedAt: { $gte: new Date(now.getTime() - ms), $lte: now },
      },
    },
    {
      $group: {
        _id: {
          $dateTrunc: { date: "$fetchedAt", unit, binSize, timezone: TIMEZONE },
        },
        avg: { $avg: "$loadMw" },
        min: { $min: "$loadMw" },
        max: { $max: "$loadMw" },
        samples: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];

  const rows = await model.aggregate<{
    _id: Date;
    avg: number;
    min: number;
    max: number;
    samples: number;
  }>(pipeline);

  return rows.map(({ _id, avg, min, max, samples }) => ({
    t: _id.toISOString(),
    avg: round(avg),
    min: round(min),
    max: round(max),
    samples,
  }));
}

export async function getLatest(kind: EntityKind): Promise<LatestReading[]> {
  await connectDB();

  const { model, field } = source[kind];

  const latest = await model
    .findOne({}, { fetchedAt: 1 })
    .sort({ fetchedAt: -1 })
    .lean<{ fetchedAt: Date } | null>();

  if (!latest) return [];

  const rows = await model
    .find(
      { fetchedAt: latest.fetchedAt },
      { [field]: 1, loadMw: 1, fetchedAt: 1 },
    )
    .sort({ loadMw: -1 })
    .lean<Record<string, unknown>[]>();

  return rows.map((row) => ({
    name: String(row[field]),
    loadMw: Number(row.loadMw),
    fetchedAt: latest.fetchedAt.toISOString(),
  }));
}

import type { Model, PipelineStage } from "mongoose";
import { connectDB } from "@/lib/db";
import Reading from "@/lib/models/Reading";
import GencoReading from "@/lib/models/GencoReading";
import {
  RANGES,
  TIMEZONE,
  type EntityKind,
  type HistoryPoint,
  type HistoryRange,
  type LatestReading,
} from "@/lib/history-shared";

const source: Record<EntityKind, { model: Model<unknown>; field: string }> = {
  disco: { model: Reading, field: "disco" },
  genco: { model: GencoReading, field: "genco" },
};

type BucketRow = {
  _id: { name: string; t: Date };
  avg: number;
  min: number;
  max: number;
  samples: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

const toPoint = ({ _id, avg, min, max, samples }: BucketRow): HistoryPoint => ({
  t: _id.t.toISOString(),
  avg: round(avg),
  min: round(min),
  max: round(max),
  samples,
});

async function aggregateBuckets(
  kind: EntityKind,
  range: HistoryRange,
  now: Date,
  name?: string,
): Promise<BucketRow[]> {
  await connectDB();

  const { model, field } = source[kind];
  const { ms, unit, binSize } = RANGES[range];

  const pipeline: PipelineStage[] = [
    {
      $match: {
        ...(name === undefined ? {} : { [field]: name }),
        fetchedAt: { $gte: new Date(now.getTime() - ms), $lte: now },
      },
    },
    {
      $group: {
        _id: {
          name: "$" + field,
          t: {
            $dateTrunc: {
              date: "$fetchedAt",
              unit,
              binSize,
              timezone: TIMEZONE,
            },
          },
        },
        avg: { $avg: "$loadMw" },
        min: { $min: "$loadMw" },
        max: { $max: "$loadMw" },
        samples: { $sum: 1 },
      },
    },
    { $sort: { "_id.t": 1 } },
  ];

  return model.aggregate<BucketRow>(pipeline);
}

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
  const rows = await aggregateBuckets(kind, range, now, name);
  return rows.map(toPoint);
}

export async function getHistoryForAll(
  kind: EntityKind,
  range: HistoryRange,
  now = new Date(),
): Promise<Record<string, HistoryPoint[]>> {
  const rows = await aggregateBuckets(kind, range, now);

  return rows.reduce<Record<string, HistoryPoint[]>>((series, row) => {
    (series[row._id.name] ??= []).push(toPoint(row));
    return series;
  }, {});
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

export const ENTITY_KINDS = ["disco", "genco"] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

type Unit = "minute" | "hour" | "day";

const UNIT_MINUTES: Record<Unit, number> = { minute: 1, hour: 60, day: 1440 };

export const RANGES = {
  "24h": { label: "24H", ms: 864e5, unit: "minute", binSize: 30 },
  "7d": { label: "7D", ms: 7 * 864e5, unit: "hour", binSize: 1 },
  "30d": { label: "30D", ms: 30 * 864e5, unit: "hour", binSize: 6 },
  "90d": { label: "90D", ms: 90 * 864e5, unit: "day", binSize: 1 },
  "1y": { label: "1Y", ms: 365 * 864e5, unit: "day", binSize: 1 },
} as const satisfies Record<
  string,
  { label: string; ms: number; unit: Unit; binSize: number }
>;

export type HistoryRange = keyof typeof RANGES;
export const HISTORY_RANGES = Object.keys(RANGES) as HistoryRange[];

export const TIMEZONE = "Africa/Lagos";

export const bucketMinutes = (range: HistoryRange) =>
  UNIT_MINUTES[RANGES[range].unit] * RANGES[range].binSize;

export type HistoryPoint = {
  t: string;
  avg: number;
  min: number;
  max: number;
  samples: number;
};

export type HistoryResponse = {
  kind: EntityKind;
  name: string;
  range: HistoryRange;
  timezone: string;
  bucketMinutes: number;
  points: HistoryPoint[];
};

export type HistorySeriesResponse = {
  kind: EntityKind;
  range: HistoryRange;
  timezone: string;
  bucketMinutes: number;
  series: Record<string, HistoryPoint[]>;
};

export type LatestReading = {
  name: string;
  loadMw: number;
  fetchedAt: string;
};

export const isEntityKind = (value: unknown): value is EntityKind =>
  ENTITY_KINDS.includes(value as EntityKind);

export const isHistoryRange = (value: unknown): value is HistoryRange =>
  typeof value === "string" && Object.hasOwn(RANGES, value);

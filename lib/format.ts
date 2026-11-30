import { TIMEZONE, type HistoryRange } from "@/lib/history-shared";

const mwFormatter = new Intl.NumberFormat("en-NG", {
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat("en-NG", {
  style: "percent",
  maximumFractionDigits: 1,
});

const timeFormatters: Record<HistoryRange | "clock", Intl.DateTimeFormat> = {
  clock: new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }),
  "24h": new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }),
  "7d": new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }),
  "30d": new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
  }),
  "90d": new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
  }),
  "1y": new Intl.DateTimeFormat("en-NG", {
    timeZone: TIMEZONE,
    month: "short",
    year: "2-digit",
  }),
};

const tooltipFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: TIMEZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export const parseMw = (raw: string | number | undefined) => {
  if (typeof raw === "number") return raw;
  const value = Number.parseFloat((raw ?? "").replace(/,/g, ""));
  return Number.isFinite(value) ? value : 0;
};

export const formatMw = (value: number) => mwFormatter.format(value);

export const formatPercent = (value: number) => percentFormatter.format(value);

export const formatTick = (iso: string, range: HistoryRange) =>
  timeFormatters[range].format(new Date(iso));

export const formatClock = (date: Date | string) =>
  timeFormatters.clock.format(new Date(date));

export const formatTooltipTime = (iso: string) =>
  tooltipFormatter.format(new Date(iso));

export const formatDuration = (minutes: number) => {
  if (minutes <= 0) return "0m";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = Math.round(minutes % 60);
  return [days && `${days}d`, hours && `${hours}h`, !days && mins && `${mins}m`]
    .filter(Boolean)
    .join(" ");
};

export const shortDiscoName = (name: string) => name.replace(/\s+disco$/i, "");

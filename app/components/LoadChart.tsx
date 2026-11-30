"use client";

import {
  Area,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  type TooltipContentProps,
} from "recharts";
import { formatMw, formatTick, formatTooltipTime } from "@/lib/format";
import type { HistoryPoint, HistoryRange } from "@/lib/history-shared";

type ChartDatum = HistoryPoint & { band: [number, number] };

type LoadChartProps = {
  points: HistoryPoint[];
  range: HistoryRange;
  color?: string;
};

const ChartTooltip = ({
  active,
  payload,
}: TooltipContentProps<number, string>) => {
  const datum = payload?.[0]?.payload as ChartDatum | undefined;
  if (!active || !datum) return null;

  return (
    <div className="bg-black text-white px-2.5 py-2 text-[11px] leading-relaxed shadow-xl">
      <p className="text-white/60">{formatTooltipTime(datum.t)}</p>
      <p className="text-[13px] font-semibold">{formatMw(datum.avg)} MW avg</p>
      {datum.min !== datum.max && (
        <p className="text-white/60">
          {formatMw(datum.min)} to {formatMw(datum.max)} MW
        </p>
      )}
    </div>
  );
};

const INK = "#111111";

const LoadChart = ({ points, range, color = INK }: LoadChartProps) => {
  const data: ChartDatum[] = points.map((p) => ({
    ...p,
    band: [p.min, p.max],
  }));
  const showBand = range !== "24h";

  return (
    <ResponsiveContainer width="100%" height={220}>
      <ComposedChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
      >
        <CartesianGrid vertical={false} stroke="#000" strokeOpacity={0.06} />
        <XAxis
          dataKey="t"
          tickFormatter={(t: string) => formatTick(t, range)}
          tick={{ fontSize: 10, fill: "#6b7280" }}
          tickLine={false}
          axisLine={{ stroke: "#000", strokeOpacity: 0.15 }}
          minTickGap={28}
        />
        <YAxis
          tickFormatter={(v: number) => formatMw(v)}
          tick={{ fontSize: 10, fill: "#6b7280" }}
          tickLine={false}
          axisLine={false}
          width={48}
          domain={[0, "auto"]}
        />
        <Tooltip
          content={ChartTooltip}
          cursor={{
            stroke: "#000",
            strokeOpacity: 0.25,
            strokeDasharray: "3 3",
          }}
        />
        {showBand && (
          <Area
            dataKey="band"
            stroke="none"
            fill={color}
            fillOpacity={0.3}
            activeDot={false}
            isAnimationActive={false}
          />
        )}
        <Line
          dataKey="avg"
          stroke={INK}
          strokeWidth={1.5}
          dot={false}
          activeDot={{ r: 3.5, stroke: "#fff", strokeWidth: 1.5, fill: INK }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
};

export default LoadChart;

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { LucideArrowUpRight, LucideTowerControl } from "lucide-react";
import { useHistorySeries, useLatest } from "@/lib/queries";
import { formatClock, formatMw, formatPercent } from "@/lib/format";
import { sumSeries } from "@/lib/stats";
import { describeGenco, utilisation } from "@/lib/gencos";
import { FUELS, type Fuel } from "@/constant/gencos";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import Sparkline from "../components/Sparkline";
import SectionNav from "../components/SectionNav";
import { Card, LiveDot, PanelShell } from "../components/Panel";

type Filter = Fuel | "all" | "offline";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "gas", label: FUELS.gas.label },
  { value: "hydro", label: FUELS.hydro.label },
  { value: "solar", label: FUELS.solar.label },
  { value: "offline", label: "Offline" },
];

const Gencos = () => {
  const [filter, setFilter] = useState<Filter>("all");
  const { data, isLoading } = useLatest("genco");
  const { data: history } = useHistorySeries("genco", "24h");

  const gencos = useMemo(
    () =>
      (data?.readings ?? []).map((r) => ({
        ...describeGenco(r.name),
        mw: r.loadMw,
      })),
    [data],
  );

  const total = gencos.reduce((sum, g) => sum + g.mw, 0);
  const online = gencos.filter((g) => g.mw > 0).length;

  const mix = useMemo(
    () =>
      (Object.keys(FUELS) as Fuel[])
        .map((fuel) => ({
          fuel,
          mw: gencos
            .filter((g) => g.fuel === fuel)
            .reduce((sum, g) => sum + g.mw, 0),
        }))
        .filter((m) => m.mw > 0),
    [gencos],
  );

  const totalTrend = useMemo(
    () => (history ? sumSeries(history.series).map((p) => p.value) : []),
    [history],
  );

  const visible = gencos.filter((g) =>
    filter === "all"
      ? true
      : filter === "offline"
        ? g.mw === 0
        : g.fuel === filter,
  );

  const asOf = data?.readings[0]?.fetchedAt;

  return (
    <PanelShell>
      <header className="space-y-2">
        <Link href="/" aria-label="Home">
          <LucideTowerControl size={24} />
        </Link>
        <h1 className="font-semibold text-[30px] leading-tight">
          Nigeria <br /> GENCOs data
        </h1>
        <p className="flex items-center gap-2 text-[11px] text-gray-500">
          <LiveDot />
          {asOf
            ? `Grid reading at ${formatClock(asOf)} WAT`
            : "Waiting for the first grid reading"}
        </p>
      </header>

      <div className="mt-5">
        <SectionNav />
      </div>

      <Card className="mt-6 space-y-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-gray-500">
            Generation now
          </p>
          <div className="mt-1 flex items-end justify-between gap-3">
            {isLoading ? (
              <Skeleton className="h-8 w-32 rounded-none" />
            ) : (
              <p className="text-[28px] font-semibold leading-none tabular-nums">
                {formatMw(total)}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  MW
                </span>
              </p>
            )}
            <Sparkline
              values={totalTrend}
              width={120}
              height={36}
              className="text-black"
            />
          </div>
          <p className="mt-2 text-[11px] text-gray-500">
            {online} of {gencos.length} stations online · last 24 hours
          </p>
        </div>

        {total > 0 && (
          <div>
            <div className="flex h-2 w-full overflow-hidden">
              {mix.map(({ fuel, mw }) => (
                <span
                  key={fuel}
                  style={{
                    width: `${(mw / total) * 100}%`,
                    background: FUELS[fuel].color,
                  }}
                />
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
              {mix.map(({ fuel, mw }) => (
                <span key={fuel} className="flex items-center gap-1.5">
                  <span
                    className="size-2"
                    style={{ background: FUELS[fuel].color }}
                  />
                  {FUELS[fuel].label} {formatPercent(mw / total)}
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>

      <div
        role="tablist"
        aria-label="Filter stations"
        className="mt-6 flex flex-wrap gap-1.5"
      >
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "border px-2.5 py-1 text-[11px] tracking-wider transition-colors",
              filter === value
                ? "border-black bg-black text-white"
                : "border-black/15 text-gray-600 hover:bg-gray-100",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="mt-4 grid gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="w-full h-[46px] rounded-none" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-6 text-[12px] text-gray-500">
          No stations match this filter.
        </p>
      ) : (
        <ol className="mt-3">
          {visible.map((g) => {
            const share = utilisation(g.mw, g.station);
            const trend = history?.series[g.gridName]?.map((p) => p.avg) ?? [];

            return (
              <li key={g.gridName}>
                <Link
                  href={`/gencos/${encodeURIComponent(g.gridName)}`}
                  className="group grid grid-cols-[1fr_auto_auto] items-center gap-x-3 py-2.5 px-1 border-b border-black/10 text-sm hover:bg-gray-50"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: FUELS[g.fuel].color }}
                    />
                    <span className="truncate">{g.displayName}</span>
                    <LucideArrowUpRight className="size-3.5 shrink-0 text-gray-400 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <Sparkline
                    values={trend}
                    color={g.mw === 0 ? "#dc2626" : "#111111"}
                  />
                  <span className="w-[72px] text-right tabular-nums">
                    {formatMw(g.mw)}
                    <span className="ml-1 text-[11px] text-gray-500">MW</span>
                  </span>
                  <span className="col-span-3 mt-1.5 flex items-center gap-2 pl-[18px]">
                    <span className="h-[3px] flex-1 bg-black/5">
                      {share !== null && (
                        <span
                          className="block h-full"
                          style={{
                            width: `${share * 100}%`,
                            background: FUELS[g.fuel].color,
                          }}
                        />
                      )}
                    </span>
                    <span className="w-[96px] text-right text-[10px] text-gray-500 tabular-nums">
                      {g.station
                        ? `of ${formatMw(g.station.installedMw)} MW`
                        : "capacity unknown"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-6 text-[11px] leading-relaxed text-gray-500">
        Output is power sent out by each station, read from niggrid.org every 30
        minutes. The bar shows output against installed capacity.
      </p>
    </PanelShell>
  );
};

export default Gencos;

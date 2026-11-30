"use client";

import { useMemo } from "react";
import Link from "next/link";
import { LucideArrowUpRight, LucideTowerControl } from "lucide-react";
import { splitDiscos, useGetDiscos, useHistorySeries } from "@/lib/queries";
import {
  formatClock,
  formatMw,
  formatPercent,
  parseMw,
  shortDiscoName,
} from "@/lib/format";
import { sumSeries } from "@/lib/stats";
import { Skeleton } from "@/components/ui/skeleton";
import Sparkline from "./components/Sparkline";
import { Card, LiveDot, PanelShell } from "./components/Panel";
import SectionNav from "./components/SectionNav";

const Home = () => {
  const { data = [], isLoading, dataUpdatedAt } = useGetDiscos();
  const { data: history } = useHistorySeries("disco", "24h");

  const { discos, total } = useMemo(() => {
    const { discos } = splitDiscos(data);
    const rows = discos
      .map((d) => ({ ...d, mw: parseMw(d.load) }))
      .sort((a, b) => b.mw - a.mw);
    return { discos: rows, total: rows.reduce((sum, d) => sum + d.mw, 0) };
  }, [data]);

  const totalTrend = useMemo(
    () => (history ? sumSeries(history.series).map((p) => p.value) : []),
    [history],
  );

  return (
    <PanelShell>
      <header className="space-y-2">
        <LucideTowerControl size={24} />
        <h1 className="font-semibold text-[30px] leading-tight">
          Nigeria <br /> DISCOs data
        </h1>
        <p className="flex items-center gap-2 text-[11px] text-gray-500">
          <LiveDot />
          {dataUpdatedAt
            ? `Live from the national grid · ${formatClock(new Date(dataUpdatedAt))} WAT`
            : "Connecting to the national grid"}
        </p>
      </header>

      <div className="mt-5">
        <SectionNav />
      </div>

      <Card className="mt-6">
        <p className="text-[11px] uppercase tracking-wider text-gray-500">
          Total allocation now
        </p>
        <div className="mt-1 flex items-end justify-between gap-3">
          {isLoading ? (
            <Skeleton className="h-8 w-32 rounded-none" />
          ) : (
            <p className="text-[28px] font-semibold leading-none tabular-nums">
              {formatMw(total)}
              <span className="ml-1 text-sm font-normal text-gray-500">MW</span>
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
          Across 11 DISCOs · last 24 hours
        </p>
      </Card>

      {isLoading ? (
        <div className="mt-6 grid gap-3">
          {Array.from({ length: 11 }).map((_, i) => (
            <Skeleton key={i} className="w-full h-[46px] rounded-none" />
          ))}
        </div>
      ) : (
        <ol className="mt-6">
          {discos.map((d, i) => {
            const share = total ? d.mw / total : 0;
            const trend = history?.series[d.discoName]?.map((p) => p.avg) ?? [];

            return (
              <li key={d.discoName}>
                <Link
                  href={`/${encodeURIComponent(d.discoName)}`}
                  className="group grid grid-cols-[18px_1fr_auto_auto] items-center gap-x-3 py-2.5 px-1 border-b border-black/10 text-sm hover:bg-gray-50"
                >
                  <span className="text-[11px] text-gray-400 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0"
                      style={{ background: d.color }}
                    />
                    <span className="truncate">
                      {shortDiscoName(d.discoName)}
                    </span>
                    <LucideArrowUpRight className="size-3.5 shrink-0 text-gray-400 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <Sparkline
                    values={trend}
                    className="text-black"
                    color={d.mw === 0 ? "#dc2626" : "#111111"}
                  />
                  <span className="w-[72px] text-right tabular-nums">
                    {formatMw(d.mw)}
                    <span className="ml-1 text-[11px] text-gray-500">MW</span>
                  </span>
                  <span className="col-start-2 col-span-3 mt-1.5 flex items-center gap-2">
                    <span className="h-[3px] flex-1 bg-black/5">
                      <span
                        className="block h-full"
                        style={{
                          width: `${share * 100}%`,
                          background: d.color,
                        }}
                      />
                    </span>
                    <span className="w-[42px] text-right text-[10px] text-gray-500 tabular-nums">
                      {formatPercent(share)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-6 text-[11px] leading-relaxed text-gray-500">
        Load is the power allocated to each DISCO by the System Operator, read
        from niggrid.org every 30 minutes.
      </p>
    </PanelShell>
  );
};

export default Home;

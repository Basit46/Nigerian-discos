"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LucideChevronLeft, LucideTowerControl } from "lucide-react";
import { useHistory, useLatest } from "@/lib/queries";
import { formatDuration, formatMw, formatPercent } from "@/lib/format";
import { summarize } from "@/lib/stats";
import { describeGenco, utilisation } from "@/lib/gencos";
import { FUELS, STATIONS_SOURCE } from "@/constant/gencos";
import { RANGES, type HistoryRange } from "@/lib/history-shared";
import { Skeleton } from "@/components/ui/skeleton";
import LoadChart from "../../components/LoadChart";
import RangeTabs from "../../components/RangeTabs";
import { Card, LiveDot, PanelShell, Stat } from "../../components/Panel";

const GencoDetails = () => {
  const { gencoId } = useParams<{ gencoId: string }>();
  const gridName = decodeURIComponent(gencoId);
  const genco = describeGenco(gridName);
  const { station } = genco;
  const color = FUELS[genco.fuel].color;

  const [range, setRange] = useState<HistoryRange>("24h");
  const latest = useLatest("genco");
  const history = useHistory("genco", gridName, range);

  const reading = latest.data?.readings.find(
    (r) => r.name.toLowerCase() === gridName.toLowerCase(),
  );
  const mw = reading?.loadMw ?? 0;
  const share = utilisation(mw, station);
  const points = history.data?.points ?? [];
  const stats = history.data
    ? summarize(points, history.data.bucketMinutes)
    : null;

  const facts = station
    ? [
        ["Fuel", FUELS[station.fuel].label],
        ["Technology", station.technology],
        ["Installed capacity", `${formatMw(station.installedMw)} MW`],
        ["Units", station.units],
        ["Location", `${station.location}, ${station.state} State`],
        ["Ownership", station.ownership],
        ["Commissioned", station.commissioned],
      ].filter((fact): fact is [string, string] => Boolean(fact[1]))
    : [];

  return (
    <PanelShell>
      <header className="space-y-2">
        <Link href="/" aria-label="Home">
          <LucideTowerControl size={24} />
        </Link>
        <Link
          href="/gencos"
          className="mt-10 inline-flex items-center gap-1 text-[12px] text-gray-500 hover:text-black"
        >
          <LucideChevronLeft className="size-4" />
          All GENCOs
        </Link>
        <h1 className="mt-2 flex items-center gap-2.5 font-semibold text-[24px] leading-tight">
          <span className="size-3 rounded-full" style={{ background: color }} />
          {genco.displayName}
        </h1>
        <p className="text-[11px] text-gray-500">Grid label: {gridName}</p>
      </header>

      {latest.isLoading ? (
        <div className="mt-6 space-y-8">
          <Skeleton className="w-full h-[90px] rounded-none" />
          <Skeleton className="w-full h-[320px] rounded-none" />
          <Skeleton className="w-full h-[200px] rounded-none" />
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          <Card>
            <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-gray-500">
              <LiveDot />
              Output now
            </p>
            <div className="mt-1 flex items-end justify-between gap-3">
              <p className="text-[28px] font-semibold leading-none tabular-nums">
                {formatMw(mw)}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  MW
                </span>
              </p>
              {share !== null && (
                <p className="text-right text-[11px] text-gray-500">
                  <span className="block text-[15px] font-semibold text-black tabular-nums">
                    {formatPercent(share)}
                  </span>
                  of capacity
                </p>
              )}
            </div>
            {share !== null && (
              <div className="mt-3 h-1.5 bg-black/5">
                <span
                  className="block h-full"
                  style={{ width: `${share * 100}%`, background: color }}
                />
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">Output history</h2>
              <span className="text-[11px] text-gray-500">MW · WAT</span>
            </div>

            <RangeTabs value={range} onChange={setRange} />

            <div className="bg-white px-1 pt-2" aria-busy={history.isFetching}>
              {history.isLoading ? (
                <Skeleton className="h-[220px] w-full rounded-none" />
              ) : points.length ? (
                <LoadChart points={points} range={range} color={color} />
              ) : (
                <p className="flex h-[220px] items-center justify-center text-[12px] text-gray-500">
                  No readings in the last {RANGES[range].label}
                </p>
              )}
            </div>

            {stats && (
              <div className="grid grid-cols-2 gap-px bg-black/10">
                <Stat label="Peak" value={formatMw(stats.peak)} unit="MW" />
                <Stat
                  label="Average"
                  value={formatMw(stats.average)}
                  unit="MW"
                />
                <Stat
                  label="Capacity factor"
                  value={
                    station
                      ? formatPercent(stats.average / station.installedMw)
                      : "n/a"
                  }
                />
                <Stat
                  label="Time offline"
                  value={formatDuration(stats.zeroMinutes)}
                />
              </div>
            )}
          </Card>

          <Card>
            <h2 className="font-medium">Station details</h2>
            {station ? (
              <>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  {facts.map(([label, value]) => (
                    <div key={label} className="contents">
                      <dt className="text-gray-500">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-[11px] text-gray-500">
                  Source:{" "}
                  <a
                    href={STATIONS_SOURCE}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-black"
                  >
                    List of power stations in Nigeria
                  </a>
                  {station.locationSource && (
                    <>
                      {" · "}
                      <a
                        href={station.locationSource}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-black"
                      >
                        coordinates
                      </a>
                    </>
                  )}
                  {station.approximateLocation &&
                    " · Map position is approximate"}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-gray-600">
                We don&apos;t have details for this station yet.
              </p>
            )}
          </Card>
        </div>
      )}
    </PanelShell>
  );
};

export default GencoDetails;

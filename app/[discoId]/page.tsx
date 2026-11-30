"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LucideChevronLeft, LucideTowerControl } from "lucide-react";
import { useGetDisco, useHistory } from "@/lib/queries";
import {
  formatDuration,
  formatMw,
  parseMw,
  shortDiscoName,
} from "@/lib/format";
import { summarize } from "@/lib/stats";
import { RANGES, type HistoryRange } from "@/lib/history-shared";
import { Skeleton } from "@/components/ui/skeleton";
import LoadChart from "../components/LoadChart";
import RangeTabs from "../components/RangeTabs";
import { Card, LiveDot, PanelShell, Stat } from "../components/Panel";

const DiscoDetails = () => {
  const { discoId } = useParams<{ discoId: string }>();
  const name = decodeURIComponent(discoId);
  const shortName = shortDiscoName(name);

  const [range, setRange] = useState<HistoryRange>("24h");
  const { data: disco, isLoading } = useGetDisco(name);
  const history = useHistory("disco", name, range);

  const points = history.data?.points ?? [];
  const stats = history.data
    ? summarize(points, history.data.bucketMinutes)
    : null;
  const color = disco?.color ?? "#111111";

  return (
    <PanelShell>
      <header className="space-y-2">
        <Link href="/" aria-label="Home">
          <LucideTowerControl size={24} />
        </Link>
        <Link
          href="/"
          className="mt-10 inline-flex items-center gap-1 text-[12px] text-gray-500 hover:text-black"
        >
          <LucideChevronLeft className="size-4" />
          All DISCOs
        </Link>
        <h1 className="mt-2 flex items-center gap-2.5 font-semibold text-[24px] leading-tight">
          <span className="size-3" style={{ background: color }} />
          {shortName} DISCO
        </h1>
      </header>

      {isLoading ? (
        <div className="mt-6 space-y-8">
          <Skeleton className="w-full h-[90px] rounded-none" />
          <Skeleton className="w-full h-[320px] rounded-none" />
          <Skeleton className="w-full h-[150px] rounded-none" />
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          <Card>
            <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-gray-500">
              <LiveDot />
              Live load
            </p>
            <p className="mt-1 text-[28px] font-semibold leading-none tabular-nums">
              {formatMw(parseMw(disco?.load))}
              <span className="ml-1 text-sm font-normal text-gray-500">MW</span>
            </p>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">Load history</h2>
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
                <Stat label="Lowest" value={formatMw(stats.low)} unit="MW" />
                <Stat
                  label="Time at 0 MW"
                  value={formatDuration(stats.zeroMinutes)}
                />
              </div>
            )}
          </Card>

          <Card className="flex flex-col gap-4 text-sm">
            <div>
              <p>Phone number</p>
              <p className="text-gray-600">{disco?.phoneNumber}</p>
            </div>
            <div>
              <p>Email</p>
              <a
                href={`mailto:${disco?.email}`}
                className="text-gray-600 hover:underline break-all"
              >
                {disco?.email}
              </a>
            </div>
            <div>
              <p>Website</p>
              <a
                href={disco?.website}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline"
              >
                Visit Website
              </a>
            </div>
          </Card>

          <Card>
            <h2 className="font-medium">Zones Covered</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {disco?.zones?.map((z) => (
                <span
                  key={z.zoneName}
                  className="bg-white px-2 py-1 text-sm font-medium text-slate-700 border border-slate-200"
                >
                  {z.zoneName}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}
    </PanelShell>
  );
};

export default DiscoDetails;

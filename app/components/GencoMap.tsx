"use client";

import Link from "next/link";
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from "react-simple-maps";
import { FUELS, stations, type Fuel } from "@/constant/gencos";
import { formatMw } from "@/lib/format";
import type { Genco } from "@/lib/gencos";

export type MappedGenco = Genco & { mw: number };

const radius = (mw: number, installedMw: number) =>
  4 + Math.sqrt(Math.max(mw, installedMw * 0.05)) * 0.55;

const GencoMap = ({ gencos }: { gencos: MappedGenco[] }) => {
  const byStation = new Map(
    gencos.filter((g) => g.station).map((g) => [g.station!.id, g]),
  );

  return (
    <div className="relative w-full h-fit">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 2800, center: [8.5, 8] }}
      >
        <Geographies geography="/nigeria.json">
          {({ geographies }) =>
            geographies.map((geo) => (
              <Geography
                key={geo.rsmKey}
                geography={geo}
                fill=""
                stroke="#C0C0C0"
                strokeWidth={0.3}
                style={{
                  default: { outline: "none" },
                  hover: { outline: "none" },
                  pressed: { outline: "none" },
                }}
              />
            ))
          }
        </Geographies>

        {gencos.length > 0 &&
          stations.map((station) => {
            const genco = byStation.get(station.id);
            const mw = genco?.mw ?? 0;
            const color = FUELS[station.fuel].color;
            const r = radius(mw, station.installedMw);
            const label = `${station.name}: ${formatMw(mw)} of ${formatMw(station.installedMw)} MW`;

            const marker = (
              <Marker coordinates={station.coordinates}>
                <title>{label}</title>
                <circle
                  r={r}
                  fill={mw > 0 ? color : "transparent"}
                  fillOpacity={0.55}
                  stroke={color}
                  strokeWidth={1}
                />
              </Marker>
            );

            return genco ? (
              <Link
                key={station.id}
                href={`/gencos/${encodeURIComponent(genco.gridName)}`}
                aria-label={label}
              >
                {marker}
              </Link>
            ) : (
              <g key={station.id}>{marker}</g>
            );
          })}
      </ComposableMap>

      <div className="absolute bottom-3 right-3 flex gap-3 text-[11px] text-white/70">
        {(Object.keys(FUELS) as Fuel[]).map((fuel) => (
          <span key={fuel} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full"
              style={{ background: FUELS[fuel].color }}
            />
            {FUELS[fuel].label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border border-white/70" />
          Offline
        </span>
      </div>
    </div>
  );
};

export default GencoMap;

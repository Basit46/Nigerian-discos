import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { FeatureCollection, Geometry } from "geojson";
import { FUELS, stations } from "@/constant/gencos";
import { formatMw, parseMw, shortDiscoName } from "@/lib/format";
import type { Genco } from "@/lib/gencos";
import type { Disco } from "@/types";
import {
  NO_SUPPLY_COLOR,
  loadColor,
  loadStrength,
  type Shading,
} from "./scale";

export type CoverageProps = {
  disco: string;
  states: string[];
  approximate: boolean;
};

export type Coverage = FeatureCollection<Geometry, CoverageProps>;

export type Area = { mw: number; color: string };

export type MappedGenco = Genco & { mw: number };

export type MapFocus = { center: [number, number]; zoom: number } | null;

export type MapLayers =
  | { mode: "disco"; discos: Disco[]; selected: string | null }
  | { mode: "genco"; gencos: MappedGenco[]; focus: MapFocus };

export type PlottedStation = {
  id: string;
  name: string;
  coordinates: [number, number];
  installedMw: number;
  color: string;
  gridName: string | null;
  mw: number;
};

export const DISCO_METERS_PER_MW = 160;

export const STATION_METERS_PER_MW = 160;

export const discoPath = (disco: string) => `/${encodeURIComponent(disco)}`;

export const gencoPath = (gridName: string) =>
  `/gencos/${encodeURIComponent(gridName)}`;

export const useCoverage = () =>
  useQuery<Coverage>({
    queryKey: ["geo", "disco-coverage"],
    queryFn: async () => {
      const res = await fetch("/geo/disco-coverage.json");
      if (!res.ok) throw new Error(`Coverage request failed: ${res.status}`);
      return res.json();
    },
    staleTime: Infinity,
  });

export const useAreas = (discos: Disco[]) =>
  useMemo(() => {
    const areas = new Map<string, Area>(
      discos.map((d) => [
        d.discoName,
        { mw: parseMw(d.load), color: d.color ?? NO_SUPPLY_COLOR },
      ]),
    );
    const peak = Math.max(0, ...[...areas.values()].map((a) => a.mw));
    return { areas, peak };
  }, [discos]);

export const paintArea = (
  area: Area | undefined,
  shading: Shading,
  peak: number,
) => {
  if (!area) return { color: NO_SUPPLY_COLOR, opacity: 0.62 };
  if (area.mw <= 0) return { color: NO_SUPPLY_COLOR, opacity: 1 };
  return shading === "disco"
    ? { color: area.color, opacity: loadStrength(area.mw, peak) }
    : { color: loadColor(area.mw), opacity: 0.62 };
};

export const discoTooltip = (
  { disco, states, approximate }: CoverageProps,
  area?: Area,
) =>
  `<div class="font-mono text-[11px] text-black"><strong>${shortDiscoName(disco)} DisCo</strong><br/>${
    area ? `${formatMw(area.mw)} MW` : "No reading"
  }<br/><span style="color:#6b7280">${states.join(", ")}${
    approximate ? "<br/>Edges approximate" : ""
  }</span></div>`;

export const usePlottedStations = (gencos: MappedGenco[]) =>
  useMemo<PlottedStation[]>(() => {
    const byStation = new Map(
      gencos.flatMap((g) => (g.station ? [[g.station.id, g] as const] : [])),
    );
    return stations.map((station) => {
      const genco = byStation.get(station.id);
      return {
        id: station.id,
        name: station.name,
        coordinates: station.coordinates,
        installedMw: station.installedMw,
        color: FUELS[station.fuel].color,
        gridName: genco?.gridName ?? null,
        mw: genco?.mw ?? 0,
      };
    });
  }, [gencos]);

const sizing = ({ mw, installedMw }: PlottedStation) =>
  Math.sqrt(Math.max(mw, installedMw * 0.05));

export const markerRadius = (station: PlottedStation) =>
  5 + sizing(station) * 0.6;

export const columnRadius = (station: PlottedStation) =>
  3_000 + sizing(station) * 450;

export const stationTooltip = ({ name, mw, installedMw }: PlottedStation) =>
  `<span class="font-mono text-[11px] text-black"><strong>${name}</strong> · ${formatMw(mw)} of ${formatMw(installedMw)} MW</span>`;

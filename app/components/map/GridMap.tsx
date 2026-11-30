"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import L, {
  type LatLngBounds,
  type LatLngBoundsExpression,
  type LatLngTuple,
  type PathOptions,
} from "leaflet";
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { FUELS, stations, type Fuel } from "@/constant/gencos";
import { formatMw, parseMw, shortDiscoName } from "@/lib/format";
import type { Genco } from "@/lib/gencos";
import { cn } from "@/lib/utils";
import type { Disco } from "@/types";
import {
  LOAD_BANDS,
  NO_SUPPLY_COLOR,
  NO_SUPPLY_FILL,
  NO_SUPPLY_PATTERN,
  STRENGTH_RANGE,
  loadColor,
  loadStrength,
  type Shading,
} from "./scale";

export type MappedGenco = Genco & { mw: number };

export type MapFocus = { center: [number, number]; zoom: number } | null;

type GridMapProps =
  | { mode: "disco"; discos: Disco[]; selected: string | null }
  | { mode: "genco"; gencos: MappedGenco[]; focus: MapFocus };

type Target =
  | { kind: "point"; center: LatLngTuple; zoom: number }
  | { kind: "bounds"; bounds: LatLngBounds }
  | null;

type CoverageProps = {
  disco: string;
  states: string[];
  approximate: boolean;
};
type Coverage = FeatureCollection<Geometry, CoverageProps>;

const NIGERIA: LatLngBoundsExpression = [
  [4.1, 2.6],
  [13.9, 14.7],
];

const MAX_BOUNDS: LatLngBoundsExpression = [
  [-20, -40],
  [35, 55],
];

const DESKTOP_QUERY = "(min-width: 1024px)";

const ATTRIBUTION = [
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  'Boundaries: <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY 4.0)',
].join(" · ");

const toLatLng = ([lng, lat]: [number, number] | number[]): LatLngTuple => [
  lat,
  lng,
];

const isDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;

const panelEdge = () =>
  isDesktop()
    ? (document
        .querySelector<HTMLElement>("[data-panel]")
        ?.getBoundingClientRect().right ?? 0) + 24
    : 16;

const Viewport = ({ target }: { target: Target }) => {
  const map = useMap();

  useEffect(() => {
    const left = panelEdge();
    const padding = {
      paddingTopLeft: [left, 24] as [number, number],
      paddingBottomRight: [24, 24] as [number, number],
      duration: 0.8,
    };

    if (target?.kind === "bounds") {
      map.flyToBounds(target.bounds, padding);
      return;
    }

    if (target?.kind === "point") {
      const shift = isDesktop() ? left / 2 : 0;
      const projected = map.project(target.center, target.zoom);
      map.flyTo(
        map.unproject(projected.subtract([shift, 0]), target.zoom),
        target.zoom,
        { duration: 0.8 },
      );
      return;
    }

    map.flyToBounds(NIGERIA, padding);
  }, [map, target]);

  return null;
};

const useCoverage = () =>
  useQuery<Coverage>({
    queryKey: ["geo", "disco-coverage"],
    queryFn: async () => {
      const res = await fetch("/geo/disco-coverage.json");
      if (!res.ok) throw new Error(`Coverage request failed: ${res.status}`);
      return res.json();
    },
    staleTime: Infinity,
  });

type Area = { mw: number; color: string };

const DiscoCoverage = ({
  discos,
  selected,
  shading,
}: {
  discos: Disco[];
  selected: string | null;
  shading: Shading;
}) => {
  const router = useRouter();
  const { data: coverage } = useCoverage();

  const areas = useMemo(
    () =>
      new Map<string, Area>(
        discos.map((d) => [
          d.discoName,
          { mw: parseMw(d.load), color: d.color ?? NO_SUPPLY_COLOR },
        ]),
      ),
    [discos],
  );

  const peak = useMemo(
    () => Math.max(0, ...[...areas.values()].map((a) => a.mw)),
    [areas],
  );

  const selectedKey = selected?.toLowerCase() ?? null;

  const target = useMemo<Target>(() => {
    const feature = coverage?.features.find(
      (f) => f.properties.disco.toLowerCase() === selectedKey,
    );
    return feature
      ? { kind: "bounds", bounds: L.geoJSON(feature).getBounds() }
      : null;
  }, [coverage, selectedKey]);

  if (!coverage) return <Viewport target={null} />;

  const fill = (area?: Area) => {
    if (!area) return { fillColor: NO_SUPPLY_COLOR, fillOpacity: 0.62 };
    if (area.mw <= 0) return { fillColor: NO_SUPPLY_FILL, fillOpacity: 1 };
    return shading === "disco"
      ? { fillColor: area.color, fillOpacity: loadStrength(area.mw, peak) }
      : { fillColor: loadColor(area.mw), fillOpacity: 0.62 };
  };

  const style = (feature?: Feature<Geometry, CoverageProps>): PathOptions => {
    const disco = feature?.properties.disco ?? "";
    const area = areas.get(disco);
    const isSelected = disco.toLowerCase() === selectedKey;
    const dimmed = selectedKey !== null && !isSelected;
    const { fillColor, fillOpacity } = fill(area);

    return {
      color: isSelected ? "#000000" : "#ffffff",
      weight: isSelected ? 2.5 : 1,
      fillColor,
      fillOpacity: dimmed ? fillOpacity * 0.4 : fillOpacity,
      dashArray: area?.mw === 0 ? "4 4" : undefined,
    };
  };

  const areaKey = [...areas]
    .map(([name, { mw, color }]) => `${name}:${mw}:${color}`)
    .join("|");

  return (
    <>
      <GeoJSON
        key={`${areaKey}#${selectedKey}#${shading}`}
        data={coverage}
        style={style}
        onEachFeature={(feature: Feature<Geometry, CoverageProps>, layer) => {
          const { disco, states, approximate } = feature.properties;
          const mw = areas.get(disco)?.mw;
          layer.bindTooltip(
            `<div class="font-mono"><strong>${shortDiscoName(disco)} DisCo</strong><br/>${
              mw === undefined ? "No reading" : `${formatMw(mw)} MW`
            }<br/><span style="color:#6b7280">${states.join(", ")}${
              approximate ? "<br/>Edges approximate" : ""
            }</span></div>`,
            { sticky: true, direction: "top" },
          );
          layer.on({
            click: () => router.push(`/${encodeURIComponent(disco)}`),
            mouseover: (e) => e.target.setStyle({ weight: 2.5, color: "#000" }),
            mouseout: (e) => e.target.setStyle(style(feature)),
          });
        }}
      />
      <Viewport target={target} />
    </>
  );
};

const radius = (mw: number, installedMw: number) =>
  5 + Math.sqrt(Math.max(mw, installedMw * 0.05)) * 0.6;

const GencoMarkers = ({
  gencos,
  focus,
}: {
  gencos: MappedGenco[];
  focus: MapFocus;
}) => {
  const router = useRouter();
  const byStation = useMemo(
    () =>
      new Map(
        gencos.flatMap((g) => (g.station ? [[g.station.id, g] as const] : [])),
      ),
    [gencos],
  );

  const target = useMemo<Target>(
    () =>
      focus
        ? { kind: "point", center: toLatLng(focus.center), zoom: focus.zoom }
        : null,
    [focus],
  );

  return (
    <>
      {stations.map((station) => {
        const genco = byStation.get(station.id);
        const mw = genco?.mw ?? 0;
        const color = FUELS[station.fuel].color;

        return (
          <CircleMarker
            key={station.id}
            center={toLatLng(station.coordinates)}
            radius={radius(mw, station.installedMw)}
            pathOptions={{
              color,
              weight: 1.5,
              fillColor: color,
              fillOpacity: mw > 0 ? 0.55 : 0,
            }}
            eventHandlers={{
              click: () =>
                genco &&
                router.push(`/gencos/${encodeURIComponent(genco.gridName)}`),
            }}
          >
            <Tooltip direction="top">
              <span className="font-mono">
                <strong>{station.name}</strong> · {formatMw(mw)} of{" "}
                {formatMw(station.installedMw)} MW
              </span>
            </Tooltip>
          </CircleMarker>
        );
      })}
      <Viewport target={target} />
    </>
  );
};

const HatchSwatch = () => (
  <svg className="size-3 border border-dashed border-gray-500" aria-hidden>
    <rect width="100%" height="100%" fill={NO_SUPPLY_FILL} />
  </svg>
);

const SHADINGS: { value: Shading; label: string }[] = [
  { value: "disco", label: "Disco" },
  { value: "load", label: "Load" },
];

const ShadingToggle = ({
  value,
  onChange,
}: {
  value: Shading;
  onChange: (value: Shading) => void;
}) => (
  <div
    role="radiogroup"
    aria-label="Map colours"
    className="flex border border-black"
  >
    {SHADINGS.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={value === option.value}
        onClick={() => onChange(option.value)}
        className={cn(
          "px-2 py-0.5 text-[10px] uppercase tracking-wider",
          value === option.value ? "bg-black text-white" : "hover:bg-black/5",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const DiscoLegend = ({
  shading,
  onShadingChange,
}: {
  shading: Shading;
  onShadingChange: (value: Shading) => void;
}) => (
  <>
    <div className="mb-2 flex items-center justify-between gap-4">
      <p className="text-[10px] uppercase tracking-wider text-gray-500">
        {shading === "disco" ? "Stronger = more load" : "Live load, MW"}
      </p>
      <ShadingToggle value={shading} onChange={onShadingChange} />
    </div>
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-1">
        <HatchSwatch />0
      </span>
      {shading === "disco" ? (
        <span className="flex items-center gap-1.5">
          <span
            className="h-3 w-24"
            style={{
              background: `linear-gradient(to right, rgb(0 0 0 / ${STRENGTH_RANGE[0]}), rgb(0 0 0 / ${STRENGTH_RANGE[1]}))`,
            }}
          />
          Peak DISCO
        </span>
      ) : (
        LOAD_BANDS.map((band) => (
          <span key={band.label} className="flex items-center gap-1">
            <span className="size-3" style={{ background: band.color }} />
            {band.label}
          </span>
        ))
      )}
    </div>
  </>
);

const GencoLegend = () => (
  <div className="flex items-center gap-3">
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
      <span className="size-2.5 rounded-full border border-black/60" />
      Offline
    </span>
  </div>
);

const NoSupplyPattern = () => (
  <svg className="absolute size-0" aria-hidden>
    <defs>
      <pattern
        id={NO_SUPPLY_PATTERN}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="6" height="6" fill="#e5e7eb" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="#9ca3af" strokeWidth="2" />
      </pattern>
    </defs>
  </svg>
);

const ZoomControl = () => {
  const map = useMap();

  useEffect(() => {
    const control = L.control.zoom({ position: "bottomright" }).addTo(map);
    return () => {
      control.remove();
    };
  }, [map]);

  return null;
};

const GridMap = (props: GridMapProps) => {
  const [shading, setShading] = useState<Shading>("disco");

  return (
    <div className="relative size-full">
      <NoSupplyPattern />
      <MapContainer
        bounds={NIGERIA}
        zoomControl={false}
        minZoom={5}
        maxBounds={MAX_BOUNDS}
        className="size-full bg-neutral-200"
      >
        <TileLayer
          attribution={ATTRIBUTION}
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <ZoomControl />
        {props.mode === "disco" ? (
          <DiscoCoverage
            discos={props.discos}
            selected={props.selected}
            shading={shading}
          />
        ) : (
          <GencoMarkers gencos={props.gencos} focus={props.focus} />
        )}
      </MapContainer>
      <div className="pointer-events-auto absolute right-14 bottom-6 z-[1000] bg-white/95 px-3 py-2 font-mono text-[11px] text-black shadow-lg">
        {props.mode === "disco" ? (
          <DiscoLegend shading={shading} onShadingChange={setShading} />
        ) : (
          <GencoLegend />
        )}
      </div>
    </div>
  );
};

export default GridMap;

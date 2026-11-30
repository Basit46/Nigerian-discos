"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo } from "react";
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
import type { Disco } from "@/types";
import { LOAD_BANDS, NO_SUPPLY_COLOR, loadColor } from "./scale";

export type MappedGenco = Genco & { mw: number };

export type MapFocus = { center: [number, number]; zoom: number } | null;

type GridMapProps =
  | { mode: "disco"; discos: Disco[]; selected: string | null }
  | { mode: "genco"; gencos: MappedGenco[]; focus: MapFocus };

type Target =
  | { kind: "point"; center: LatLngTuple; zoom: number }
  | { kind: "bounds"; bounds: LatLngBounds }
  | null;

type CoverageProps = { disco: string; states: string[] };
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

const DiscoCoverage = ({
  discos,
  selected,
}: {
  discos: Disco[];
  selected: string | null;
}) => {
  const router = useRouter();
  const { data: coverage } = useCoverage();

  const loads = useMemo(
    () => new Map(discos.map((d) => [d.discoName, parseMw(d.load)])),
    [discos],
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

  const style = (feature?: Feature<Geometry, CoverageProps>): PathOptions => {
    const disco = feature?.properties.disco ?? "";
    const mw = loads.get(disco);
    const isSelected = disco.toLowerCase() === selectedKey;
    const dimmed = selectedKey !== null && !isSelected;

    return {
      color: isSelected ? "#000000" : "#ffffff",
      weight: isSelected ? 2.5 : 1,
      fillColor: mw === undefined ? NO_SUPPLY_COLOR : loadColor(mw),
      fillOpacity: dimmed ? 0.25 : 0.62,
      dashArray: mw === 0 ? "4 4" : undefined,
    };
  };

  const loadKey = [...loads].map(([k, v]) => `${k}:${v}`).join("|");

  return (
    <>
      <GeoJSON
        key={`${loadKey}#${selectedKey}`}
        data={coverage}
        style={style}
        onEachFeature={(feature: Feature<Geometry, CoverageProps>, layer) => {
          const { disco, states } = feature.properties;
          const mw = loads.get(disco);
          layer.bindTooltip(
            `<div class="font-mono"><strong>${shortDiscoName(disco)} DisCo</strong><br/>${
              mw === undefined ? "No reading" : `${formatMw(mw)} MW`
            }<br/><span style="color:#6b7280">${states.join(", ")}</span></div>`,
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

const Legend = ({ mode }: { mode: GridMapProps["mode"] }) => (
  <div className="pointer-events-auto absolute right-14 bottom-6 z-[1000] bg-white/95 px-3 py-2 font-mono text-[11px] text-black shadow-lg">
    {mode === "disco" ? (
      <>
        <p className="mb-1.5 text-[10px] uppercase tracking-wider text-gray-500">
          Live load, MW
        </p>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1">
            <span
              className="size-3 border border-dashed border-gray-500"
              style={{ background: NO_SUPPLY_COLOR }}
            />
            0
          </span>
          {LOAD_BANDS.map((band) => (
            <span key={band.label} className="flex items-center gap-1">
              <span className="size-3" style={{ background: band.color }} />
              {band.label}
            </span>
          ))}
        </div>
      </>
    ) : (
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
    )}
  </div>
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

const GridMap = (props: GridMapProps) => (
  <div className="relative size-full">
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
        <DiscoCoverage discos={props.discos} selected={props.selected} />
      ) : (
        <GencoMarkers gencos={props.gencos} focus={props.focus} />
      )}
    </MapContainer>
    <Legend mode={props.mode} />
  </div>
);

export default GridMap;

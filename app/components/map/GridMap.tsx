"use client";

import "leaflet/dist/leaflet.css";
import { Fragment, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import L, { type LatLngBoundsExpression, type LatLngTuple } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import { FUELS, stations } from "@/constant/gencos";
import { formatMw } from "@/lib/format";
import type { Genco } from "@/lib/gencos";
import type { Disco } from "@/types";

export type MappedGenco = Genco & { mw: number };

export type MapFocus = { center: [number, number]; zoom: number } | null;

type GridMapProps =
  | { mode: "disco"; discos: Disco[]; focus: MapFocus }
  | { mode: "genco"; gencos: MappedGenco[]; focus: MapFocus };

const NIGERIA: LatLngBoundsExpression = [
  [4.1, 2.6],
  [13.9, 14.7],
];

const DESKTOP_QUERY = "(min-width: 1024px)";

const toLatLng = ([lng, lat]: [number, number] | number[]): LatLngTuple => [
  lat,
  lng,
];

const squareIcon = (color: string, size: number, border = "#ffffff") =>
  L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;background:${color};border:1px solid ${border};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
  });

const panelPadding = (): [number, number] => {
  if (!window.matchMedia(DESKTOP_QUERY).matches) return [16, 16];
  const panel = document.querySelector<HTMLElement>("[data-panel]");
  return [(panel?.getBoundingClientRect().right ?? 0) + 24, 24];
};

const Viewport = ({ focus }: { focus: MapFocus }) => {
  const map = useMap();

  useEffect(() => {
    const [left, top] = panelPadding();

    if (focus) {
      const offsetX = window.matchMedia(DESKTOP_QUERY).matches ? left / 2 : 0;
      const target = map.project(toLatLng(focus.center), focus.zoom);
      map.flyTo(
        map.unproject(target.subtract([offsetX, 0]), focus.zoom),
        focus.zoom,
        { duration: 0.8 },
      );
      return;
    }

    map.flyToBounds(NIGERIA, {
      paddingTopLeft: [left, top],
      paddingBottomRight: [24, 24],
      duration: 0.8,
    });
  }, [map, focus]);

  return null;
};

const DiscoMarkers = ({ discos }: { discos: Disco[] }) => {
  const icons = useMemo(
    () =>
      new Map(
        discos.map((d) => [
          d.discoName,
          {
            hub: squareIcon(d.color ?? "#111111", 18),
            zone: squareIcon(d.color ?? "#111111", 9),
          },
        ]),
      ),
    [discos],
  );

  return discos.map((d) => {
    const icon = icons.get(d.discoName)!;

    return (
      <Fragment key={d.discoName}>
        {d.zones?.map((zone) => (
          <Marker
            key={zone.zoneName}
            position={toLatLng(zone.zoneCoordinates)}
            icon={icon.zone}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              {zone.zoneName} · {d.disco}
            </Tooltip>
          </Marker>
        ))}
        <Marker
          position={toLatLng(d.coordinates)}
          icon={icon.hub}
          zIndexOffset={500}
        >
          <Popup closeButton={false}>
            <div className="w-[220px] space-y-2 font-mono text-black">
              <p className="text-[15px] font-semibold leading-tight">
                {d.discoName}
              </p>
              <p className="text-[12px] font-semibold tabular-nums">
                {d.load} MW
              </p>
              <div className="flex flex-wrap gap-1">
                {d.zones?.map((zone) => (
                  <span
                    key={zone.zoneName}
                    className="border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700"
                  >
                    {zone.zoneName}
                  </span>
                ))}
              </div>
              <Link
                href={`/${encodeURIComponent(d.discoName)}`}
                className="inline-block text-[12px] text-blue-600 hover:underline"
              >
                View load history
              </Link>
            </div>
          </Popup>
        </Marker>
      </Fragment>
    );
  });
};

const radius = (mw: number, installedMw: number) =>
  5 + Math.sqrt(Math.max(mw, installedMw * 0.05)) * 0.6;

const GencoMarkers = ({ gencos }: { gencos: MappedGenco[] }) => {
  const router = useRouter();
  const byStation = useMemo(
    () =>
      new Map(
        gencos.flatMap((g) => (g.station ? [[g.station.id, g] as const] : [])),
      ),
    [gencos],
  );

  return stations.map((station) => {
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
  });
};

const GridMap = (props: GridMapProps) => (
  <MapContainer
    bounds={NIGERIA}
    zoomControl={false}
    minZoom={5}
    maxBounds={[
      [1, -2],
      [17, 19],
    ]}
    className="size-full bg-neutral-200"
  >
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      maxZoom={19}
    />
    <ZoomControl />
    <Viewport focus={props.focus} />
    {props.mode === "disco" ? (
      <DiscoMarkers discos={props.discos} />
    ) : (
      <GencoMarkers gencos={props.gencos} />
    )}
  </MapContainer>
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

export default GridMap;

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import { FUELS, stations } from "@/constant/gencos";
import { formatMw } from "@/lib/format";
import type { Genco } from "@/lib/gencos";
import { moveTo, type Target } from "./camera";
import {
  firstSymbolLayer,
  isRemoved,
  useGridMap,
  useLatestRef,
} from "./context";
import { circle } from "./geometry";
import { createTooltip } from "./tooltip";

export type MappedGenco = Genco & { mw: number };

export type MapFocus = { center: [number, number]; zoom: number } | null;

const POINTS = "genco-points";
const COLUMNS = "genco-columns";
const MARKERS = "genco-markers";
const EXTRUSION = "genco-extrusion";
const INTERACTIVE = [MARKERS, EXTRUSION];

const METERS_PER_MW = 160;

const markerRadius = (mw: number, installedMw: number) =>
  5 + Math.sqrt(Math.max(mw, installedMw * 0.05)) * 0.6;

const columnRadius = (mw: number, installedMw: number) =>
  3_000 + Math.sqrt(Math.max(mw, installedMw * 0.05)) * 450;

const tooltipHtml = (name: string, mw: number, installedMw: number) =>
  `<span class="font-mono text-[11px] text-black"><strong>${name}</strong> · ${formatMw(mw)} of ${formatMw(installedMw)} MW</span>`;

const GencoColumns = ({
  gencos,
  focus,
}: {
  gencos: MappedGenco[];
  focus: MapFocus;
}) => {
  const { map, tilted } = useGridMap();
  const router = useRouter();

  const byStation = useMemo(
    () =>
      new Map(
        gencos.flatMap((g) => (g.station ? [[g.station.id, g] as const] : [])),
      ),
    [gencos],
  );

  const plotted = useMemo(
    () =>
      stations.map((station) => {
        const genco = byStation.get(station.id);
        const mw = genco?.mw ?? 0;
        return {
          id: station.id,
          name: station.name,
          coordinates: station.coordinates,
          installedMw: station.installedMw,
          color: FUELS[station.fuel].color,
          gridName: genco?.gridName ?? null,
          mw,
        };
      }),
    [byStation],
  );

  const points = useMemo<FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: plotted.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: p.coordinates },
        properties: {
          id: p.id,
          color: p.color,
          mw: p.mw,
          radius: markerRadius(p.mw, p.installedMw),
          fillOpacity: p.mw > 0 ? 0.55 : 0,
        },
      })),
    }),
    [plotted],
  );

  const columns = useMemo<FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: plotted
        .filter((p) => p.mw > 0)
        .map((p) => ({
          type: "Feature",
          geometry: circle(p.coordinates, columnRadius(p.mw, p.installedMw)),
          properties: {
            id: p.id,
            color: p.color,
            height: p.mw * METERS_PER_MW,
          },
        })),
    }),
    [plotted],
  );

  const target = useMemo<Target>(
    () =>
      focus ? { kind: "point", center: focus.center, zoom: focus.zoom } : null,
    [focus],
  );

  const lookup = useLatestRef({ plotted, router });

  useEffect(() => {
    const before = firstSymbolLayer(map);
    const empty: FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };

    map.addSource(POINTS, { type: "geojson", data: empty });
    map.addSource(COLUMNS, { type: "geojson", data: empty });
    map.addLayer(
      {
        id: EXTRUSION,
        type: "fill-extrusion",
        source: COLUMNS,
        layout: { visibility: "none" },
        paint: {
          "fill-extrusion-color": ["get", "color"],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-opacity": 0.9,
        },
      },
      before,
    );
    map.addLayer(
      {
        id: MARKERS,
        type: "circle",
        source: POINTS,
        paint: {
          "circle-radius": ["get", "radius"],
          "circle-color": ["get", "color"],
          "circle-opacity": ["get", "fillOpacity"],
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 1.5,
          "circle-pitch-alignment": "map",
        },
      },
      before,
    );

    const tooltip = createTooltip(map);
    const stationAt = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties.id as string | undefined;
      return lookup.current.plotted.find((p) => p.id === id);
    };

    const onMove = (event: MapLayerMouseEvent) => {
      const station = stationAt(event);
      if (!station) return;
      map.getCanvas().style.cursor = station.gridName ? "pointer" : "";
      tooltip.show(
        station.coordinates,
        tooltipHtml(station.name, station.mw, station.installedMw),
      );
    };

    const onLeave = () => {
      map.getCanvas().style.cursor = "";
      tooltip.hide();
    };

    const onClick = (event: MapLayerMouseEvent) => {
      const gridName = stationAt(event)?.gridName;
      if (gridName) {
        lookup.current.router.push(`/gencos/${encodeURIComponent(gridName)}`);
      }
    };

    for (const layer of INTERACTIVE) {
      map.on("mousemove", layer, onMove);
      map.on("mouseleave", layer, onLeave);
      map.on("click", layer, onClick);
    }

    return () => {
      for (const layer of INTERACTIVE) {
        map.off("mousemove", layer, onMove);
        map.off("mouseleave", layer, onLeave);
        map.off("click", layer, onClick);
      }
      tooltip.hide();
      if (isRemoved(map)) return;
      map.getCanvas().style.cursor = "";
      [MARKERS, EXTRUSION].forEach((id) => map.removeLayer(id));
      [POINTS, COLUMNS].forEach((id) => map.removeSource(id));
    };
  }, [map, lookup]);

  useEffect(() => {
    map.getSource<GeoJSONSource>(POINTS)?.setData(points);
    map.getSource<GeoJSONSource>(COLUMNS)?.setData(columns);
  }, [map, points, columns]);

  useEffect(() => {
    map.setLayoutProperty(EXTRUSION, "visibility", tilted ? "visible" : "none");
    map.setFilter(MARKERS, tilted ? ["==", ["get", "mw"], 0] : null);
  }, [map, tilted]);

  useEffect(() => {
    moveTo(map, target, tilted);
  }, [map, target, tilted]);

  return null;
};

export default GencoColumns;

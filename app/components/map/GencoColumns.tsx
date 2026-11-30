import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import { moveTo, type Target } from "./camera";
import {
  firstSymbolLayer,
  isRemoved,
  useGridMap,
  useLatestRef,
} from "./context";
import {
  STATION_METERS_PER_MW,
  columnRadius,
  gencoPath,
  markerRadius,
  stationTooltip,
  usePlottedStations,
  type MapFocus,
  type MappedGenco,
} from "./data";
import { circle } from "./geometry";
import { createTooltip } from "./tooltip";

const POINTS = "genco-points";
const COLUMNS = "genco-columns";
const MARKERS = "genco-markers";
const EXTRUSION = "genco-extrusion";
const INTERACTIVE = [MARKERS, EXTRUSION];

const GencoColumns = ({
  gencos,
  focus,
}: {
  gencos: MappedGenco[];
  focus: MapFocus;
}) => {
  const { map, tilted } = useGridMap();
  const router = useRouter();

  const plotted = usePlottedStations(gencos);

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
          radius: markerRadius(p),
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
          geometry: circle(p.coordinates, columnRadius(p)),
          properties: {
            id: p.id,
            color: p.color,
            height: p.mw * STATION_METERS_PER_MW,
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
      tooltip.show(station.coordinates, stationTooltip(station));
    };

    const onLeave = () => {
      map.getCanvas().style.cursor = "";
      tooltip.hide();
    };

    const onClick = (event: MapLayerMouseEvent) => {
      const gridName = stationAt(event)?.gridName;
      if (gridName) {
        lookup.current.router.push(gencoPath(gridName));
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

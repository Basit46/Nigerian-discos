"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Cartesian2, CesiumWidget, Entity } from "cesium";
import type { Geometry, Position } from "geojson";
import type { Disco } from "@/types";
import { NIGERIA, panelPadding } from "./camera";
import { loadCesium, type CesiumModule } from "./cesium";
import {
  DISCO_METERS_PER_MW,
  STATION_METERS_PER_MW,
  columnRadius,
  discoPath,
  discoTooltip,
  gencoPath,
  paintArea,
  stationTooltip,
  useAreas,
  useCoverage,
  usePlottedStations,
  type MapFocus,
  type MapLayers,
  type MappedGenco,
} from "./data";
import { METERS_PER_DEGREE, boundsOf, type Box } from "./geometry";
import { fade, type Shading } from "./scale";

type Globe = { cesium: CesiumModule; widget: CesiumWidget };

type Pickable = { tooltip: string; href: string | null };

const PITCH = -0.8;
const FIELD_OF_VIEW = Math.PI / 3;
const FLIGHT_SECONDS = 1.6;
const OVERVIEW_SPREAD = 1.1;
const COLUMN_SCALE = 2.5;
const FOCUS_RADIUS = 250_000;
const NO_SUPPLY_SLAB = 2_000;

const ionToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;

const flyAround = (
  { cesium, widget }: Globe,
  [lng, lat]: [number, number],
  radius: number,
) => {
  const { left, right } = panelPadding();
  const width = widget.canvas.clientWidth || 1;
  const visible = Math.max(0.35, (width - left - right) / width);
  const range = (radius * 2.6) / visible;
  const spanMeters = 2 * range * Math.tan(FIELD_OF_VIEW / 2);
  const shiftMeters = (spanMeters * (left - right)) / 2 / width;
  const shiftLng =
    shiftMeters / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180));

  widget.camera.flyToBoundingSphere(
    new cesium.BoundingSphere(
      cesium.Cartesian3.fromDegrees(lng - shiftLng, lat),
      radius,
    ),
    {
      offset: new cesium.HeadingPitchRange(0, PITCH, range),
      duration: FLIGHT_SECONDS,
    },
  );
};

const flyToBox = (
  globe: Globe,
  [[west, south], [east, north]]: Box,
  spread = 1,
) => {
  const { Cartesian3 } = globe.cesium;
  const radius =
    (Cartesian3.distance(
      Cartesian3.fromDegrees(west, south),
      Cartesian3.fromDegrees(east, north),
    ) /
      2) *
    spread;
  flyAround(globe, [(west + east) / 2, (south + north) / 2], radius);
};

const polygonsOf = (geometry: Geometry): Position[][][] => {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
};

const hierarchyOf = (cesium: CesiumModule, [outer, ...holes]: Position[][]) =>
  new cesium.PolygonHierarchy(
    cesium.Cartesian3.fromDegreesArray(outer.flat()),
    holes.map(
      (hole) =>
        new cesium.PolygonHierarchy(
          cesium.Cartesian3.fromDegreesArray(hole.flat()),
        ),
    ),
  );

const pickableOf = (cesium: CesiumModule, entity: Entity) =>
  entity.properties?.getValue(cesium.JulianDate.now()) as Pickable | undefined;

const GlobeDiscos = ({
  globe,
  discos,
  selected,
  shading,
}: {
  globe: Globe;
  discos: Disco[];
  selected: string | null;
  shading: Shading;
}) => {
  const { data: coverage } = useCoverage();
  const { areas, peak } = useAreas(discos);
  const selectedKey = selected?.toLowerCase() ?? null;

  useEffect(() => {
    if (!coverage) return;
    const { cesium, widget } = globe;
    const { Color } = cesium;
    const source = new cesium.CustomDataSource("discos");

    for (const feature of coverage.features) {
      const { disco } = feature.properties;
      const area = areas.get(disco);
      const dimmed =
        selectedKey !== null && disco.toLowerCase() !== selectedKey;
      const { color } = paintArea(area, shading, peak);
      const noSupply = area?.mw === 0;

      const material = noSupply
        ? new cesium.StripeMaterialProperty({
            evenColor: Color.fromCssColorString("#e5e7eb"),
            oddColor: Color.fromCssColorString("#9ca3af"),
            repeat: 80,
          })
        : new cesium.ColorMaterialProperty(
            Color.fromCssColorString(
              dimmed ? fade(color, 0.6) : color,
            ).withAlpha(dimmed ? 0.55 : 0.9),
          );

      for (const rings of polygonsOf(feature.geometry)) {
        source.entities.add({
          properties: {
            tooltip: discoTooltip(feature.properties, area),
            href: discoPath(disco),
          } satisfies Pickable,
          polygon: {
            hierarchy: hierarchyOf(cesium, rings),
            height: 0,
            extrudedHeight: noSupply
              ? NO_SUPPLY_SLAB
              : (area?.mw ?? 0) * DISCO_METERS_PER_MW,
            material,
          },
        });
      }
    }

    void widget.dataSources.add(source);
    return () => {
      if (!widget.isDestroyed()) widget.dataSources.remove(source, true);
    };
  }, [globe, coverage, areas, peak, shading, selectedKey]);

  useEffect(() => {
    const feature = coverage?.features.find(
      (f) => f.properties.disco.toLowerCase() === selectedKey,
    );
    if (feature) flyToBox(globe, boundsOf(feature.geometry));
    else flyToBox(globe, NIGERIA, OVERVIEW_SPREAD);
  }, [globe, coverage, selectedKey]);

  return null;
};

const GlobeStations = ({
  globe,
  gencos,
  focus,
}: {
  globe: Globe;
  gencos: MappedGenco[];
  focus: MapFocus;
}) => {
  const plotted = usePlottedStations(gencos);

  useEffect(() => {
    const { cesium, widget } = globe;
    const { Cartesian3, Color } = cesium;
    const source = new cesium.CustomDataSource("stations");

    for (const station of plotted) {
      const [lng, lat] = station.coordinates;
      const color = Color.fromCssColorString(station.color);
      const properties: Pickable = {
        tooltip: stationTooltip(station),
        href: station.gridName ? gencoPath(station.gridName) : null,
      };

      if (station.mw > 0) {
        const height = station.mw * STATION_METERS_PER_MW;
        const radius = columnRadius(station) * COLUMN_SCALE;
        source.entities.add({
          properties,
          position: Cartesian3.fromDegrees(lng, lat, height / 2),
          cylinder: {
            length: height,
            topRadius: radius,
            bottomRadius: radius,
            material: color.withAlpha(0.9),
          },
        });
      } else {
        source.entities.add({
          properties,
          position: Cartesian3.fromDegrees(lng, lat),
          point: {
            pixelSize: 7,
            color: Color.TRANSPARENT,
            outlineColor: color,
            outlineWidth: 2,
          },
        });
      }
    }

    void widget.dataSources.add(source);
    return () => {
      if (!widget.isDestroyed()) widget.dataSources.remove(source, true);
    };
  }, [globe, plotted]);

  useEffect(() => {
    if (focus) flyAround(globe, focus.center, FOCUS_RADIUS);
    else flyToBox(globe, NIGERIA, OVERVIEW_SPREAD);
  }, [globe, focus]);

  return null;
};

const GlobeView = ({
  layers,
  shading,
}: {
  layers: MapLayers;
  shading: Shading;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [globe, setGlobe] = useState<Globe | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let widget: CesiumWidget | null = null;
    let cancelled = false;

    loadCesium()
      .then((cesium) => {
        if (cancelled || !container.current) return;
        if (ionToken) cesium.Ion.defaultAccessToken = ionToken;

        widget = new cesium.CesiumWidget(container.current, {
          baseLayer: new cesium.ImageryLayer(
            new cesium.OpenStreetMapImageryProvider({
              url: "https://tile.openstreetmap.org/",
            }),
          ),
          terrain: ionToken ? cesium.Terrain.fromWorldTerrain() : undefined,
          scene3DOnly: true,
        });
        setGlobe({ cesium, widget });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      setGlobe(null);
      widget?.destroy();
    };
  }, []);

  useEffect(() => {
    if (!globe) return;
    const { cesium, widget } = globe;
    const handler = new cesium.ScreenSpaceEventHandler(widget.canvas);

    const pickAt = (position: Cartesian2) => {
      const picked = widget.scene.pick(position);
      return picked?.id instanceof cesium.Entity
        ? pickableOf(cesium, picked.id)
        : undefined;
    };

    handler.setInputAction(({ endPosition }: { endPosition: Cartesian2 }) => {
      const target = pickAt(endPosition);
      const element = tooltip.current;
      widget.canvas.style.cursor = target?.href ? "pointer" : "";
      if (!element) return;
      if (!target) {
        element.hidden = true;
        return;
      }
      element.innerHTML = target.tooltip;
      element.style.transform = `translate(${endPosition.x + 14}px, ${endPosition.y + 14}px)`;
      element.hidden = false;
    }, cesium.ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction(({ position }: { position: Cartesian2 }) => {
      const href = pickAt(position)?.href;
      if (href) router.push(href);
    }, cesium.ScreenSpaceEventType.LEFT_CLICK);

    return () => handler.destroy();
  }, [globe, router]);

  return (
    <div className="relative size-full overflow-hidden bg-neutral-900">
      <div ref={container} className="size-full" />
      <div
        ref={tooltip}
        hidden
        className="pointer-events-none absolute top-0 left-0 z-10 max-w-[280px] bg-white px-2.5 py-1.5 shadow-lg"
      />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center font-mono text-[11px] text-white/70">
          The globe could not load. Switch back to Plain or 3D.
        </p>
      )}
      {globe &&
        (layers.mode === "disco" ? (
          <GlobeDiscos
            globe={globe}
            discos={layers.discos}
            selected={layers.selected}
            shading={shading}
          />
        ) : (
          <GlobeStations
            globe={globe}
            gencos={layers.gencos}
            focus={layers.focus}
          />
        ))}
    </div>
  );
};

export default GlobeView;

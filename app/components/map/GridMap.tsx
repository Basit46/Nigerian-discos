"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Map as MapLibre,
  NavigationControl,
  setWorkerUrl,
  type RasterDEMSourceSpecification,
  type StyleSpecification,
} from "maplibre-gl";
import type { Disco } from "@/types";
import { MAX_BOUNDS, NIGERIA, panelPadding } from "./camera";
import { MapContext, firstSymbolLayer } from "./context";
import DiscoCoverage from "./DiscoCoverage";
import GencoColumns, { type MapFocus, type MappedGenco } from "./GencoColumns";
import { HATCH_IMAGE, hatchImage } from "./hatch";
import { DiscoLegend, GencoLegend, NoSupplyPattern } from "./Legend";
import type { Shading } from "./scale";
import { TiltControl } from "./TiltControl";

export type { MapFocus, MappedGenco };

setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

type GridMapProps =
  | { mode: "disco"; discos: Disco[]; selected: string | null }
  | { mode: "genco"; gencos: MappedGenco[]; focus: MapFocus };

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e5e5e5" },
    },
  ],
};

const TERRAIN_TILES =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

const TERRAIN = "terrain-dem";
const HILLSHADE_SOURCE = "hillshade-dem";
const HILLSHADE = "hillshade";
const TERRAIN_EXAGGERATION = 1.5;

const ATTRIBUTION = [
  'Boundaries: <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY 4.0)',
  'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen, AWS</a>',
];

const demSource: RasterDEMSourceSpecification = {
  type: "raster-dem",
  tiles: [TERRAIN_TILES],
  tileSize: 256,
  maxzoom: 14,
  encoding: "terrarium",
};

const prepare = (map: MapLibre) => {
  map.addImage(HATCH_IMAGE, hatchImage());
  map.addSource(TERRAIN, demSource);
  map.addSource(HILLSHADE_SOURCE, demSource);
  map.addLayer(
    {
      id: HILLSHADE,
      type: "hillshade",
      source: HILLSHADE_SOURCE,
      layout: { visibility: "none" },
      paint: { "hillshade-exaggeration": 0.35 },
    },
    firstSymbolLayer(map),
  );
};

const GridMap = (props: GridMapProps) => {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [shading, setShading] = useState<Shading>("disco");
  const [tilted, setTilted] = useState(false);
  const tilt = useMemo(() => new TiltControl(() => setTilted((t) => !t)), []);

  useEffect(() => {
    const instance = new MapLibre({
      container: container.current!,
      style: STYLE_URL,
      bounds: NIGERIA,
      fitBoundsOptions: { padding: panelPadding() },
      maxBounds: MAX_BOUNDS,
      minZoom: 3.5,
      maxPitch: 70,
      attributionControl: { customAttribution: ATTRIBUTION },
    });

    let styled = false;
    instance.once("style.load", () => {
      styled = true;
    });
    instance.on("error", () => {
      if (!styled) {
        styled = true;
        instance.setStyle(FALLBACK_STYLE);
      }
    });

    instance.addControl(
      new NavigationControl({ visualizePitch: true }),
      "bottom-right",
    );
    instance.addControl(tilt, "bottom-right");

    instance.once("load", () => {
      prepare(instance);
      setMap(instance);
    });

    return () => {
      setMap(null);
      instance.remove();
    };
  }, [tilt]);

  useEffect(() => {
    tilt.setTilted(tilted);
    if (!map) return;

    map.setTerrain(
      tilted ? { source: TERRAIN, exaggeration: TERRAIN_EXAGGERATION } : null,
    );
    map.setLayoutProperty(HILLSHADE, "visibility", tilted ? "visible" : "none");

    if (tilted) {
      map.dragRotate.enable();
      map.touchPitch.enable();
      map.touchZoomRotate.enableRotation();
    } else {
      map.dragRotate.disable();
      map.touchPitch.disable();
      map.touchZoomRotate.disableRotation();
    }
  }, [map, tilt, tilted]);

  const context = useMemo(() => (map ? { map, tilted } : null), [map, tilted]);

  return (
    <div className="relative size-full">
      <NoSupplyPattern />
      <div ref={container} className="size-full bg-neutral-200" />
      {context && (
        <MapContext value={context}>
          {props.mode === "disco" ? (
            <DiscoCoverage
              discos={props.discos}
              selected={props.selected}
              shading={shading}
            />
          ) : (
            <GencoColumns gencos={props.gencos} focus={props.focus} />
          )}
        </MapContext>
      )}
      <div className="pointer-events-auto absolute top-3 left-3 z-10 lg:top-auto lg:left-auto lg:right-14 lg:bottom-6 bg-white/95 px-3 py-2 font-mono text-[11px] text-black shadow-lg">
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

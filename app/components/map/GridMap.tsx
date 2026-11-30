"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { MapFocus, MapLayers, MappedGenco } from "./data";
import { DiscoLegend, GencoLegend, NoSupplyPattern } from "./Legend";
import MapLibreView from "./MapLibreView";
import type { Shading } from "./scale";
import Segmented from "./Segmented";

export type { MapFocus, MappedGenco };

type View = "plain" | "3d" | "globe";

const VIEWS = [
  { value: "plain", label: "Plain" },
  { value: "3d", label: "3D" },
  { value: "globe", label: "Globe" },
] as const;

const GlobeView = dynamic(() => import("./GlobeView"), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center bg-neutral-900 font-mono text-[11px] text-white/70">
      Loading globe…
    </div>
  ),
});

const GridMap = (layers: MapLayers) => {
  const [shading, setShading] = useState<Shading>("disco");
  const [view, setView] = useState<View>("plain");

  return (
    <div className="relative size-full">
      <NoSupplyPattern />
      {view === "globe" ? (
        <GlobeView layers={layers} shading={shading} />
      ) : (
        <MapLibreView
          layers={layers}
          shading={shading}
          tilted={view === "3d"}
        />
      )}
      <Segmented
        label="Map view"
        options={VIEWS}
        value={view}
        onChange={setView}
        className="pointer-events-auto absolute top-3 right-3 z-10 font-mono shadow-lg"
      />
      <div className="pointer-events-auto absolute top-12 left-3 z-10 bg-white/95 px-3 py-2 font-mono text-[11px] text-black shadow-lg lg:top-auto lg:right-14 lg:bottom-6 lg:left-auto">
        {layers.mode === "disco" ? (
          <DiscoLegend shading={shading} onShadingChange={setShading} />
        ) : (
          <GencoLegend />
        )}
      </div>
    </div>
  );
};

export default GridMap;

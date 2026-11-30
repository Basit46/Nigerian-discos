import { createContext, useContext, useEffect, useRef } from "react";
import type { Map as MapLibre } from "maplibre-gl";

type GridMapContext = { map: MapLibre; tilted: boolean };

export const MapContext = createContext<GridMapContext | null>(null);

export const useGridMap = () => {
  const context = useContext(MapContext);
  if (!context) throw new Error("useGridMap must be used inside GridMap");
  return context;
};

export const useLatestRef = <T>(value: T) => {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
};

export const firstSymbolLayer = (map: MapLibre) =>
  map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;

export const isRemoved = (map: MapLibre) => map._removed;

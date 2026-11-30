import type {
  LngLatBoundsLike,
  LngLatLike,
  Map as MapLibre,
} from "maplibre-gl";
import type { Box } from "./geometry";

type Padding = { top: number; right: number; bottom: number; left: number };

export type Target =
  | { kind: "point"; center: LngLatLike; zoom: number }
  | { kind: "bounds"; bounds: LngLatBoundsLike }
  | null;

export const NIGERIA: Box = [
  [2.6, 4.1],
  [14.7, 13.9],
];

export const MAX_BOUNDS: LngLatBoundsLike = [
  [-40, -20],
  [55, 35],
];

const DESKTOP_QUERY = "(min-width: 1024px)";

const FLAT = { pitch: 0, bearing: 0 };

const TILTED = { pitch: 55, bearing: -12 };

const DURATION = 800;

const MAX_FIT_ZOOM = 9;

export const panelPadding = (): Padding => {
  if (!window.matchMedia(DESKTOP_QUERY).matches) {
    return { top: 16, right: 16, bottom: 16, left: 16 };
  }
  const panelRight =
    document.querySelector<HTMLElement>("[data-panel]")?.getBoundingClientRect()
      .right ?? 0;
  return { top: 24, right: 24, bottom: 24, left: panelRight + 24 };
};

export const moveTo = (map: MapLibre, target: Target, tilted: boolean) => {
  const camera = tilted ? TILTED : FLAT;
  const padding = panelPadding();

  if (target?.kind === "point") {
    map.flyTo({
      center: target.center,
      zoom: target.zoom,
      offset: [
        (padding.left - padding.right) / 2,
        (padding.top - padding.bottom) / 2,
      ],
      duration: DURATION,
      ...camera,
    });
    return;
  }

  map.fitBounds(target?.bounds ?? NIGERIA, {
    padding,
    maxZoom: MAX_FIT_ZOOM,
    duration: DURATION,
    ...camera,
  });
};

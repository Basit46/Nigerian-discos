import { Popup, type LngLatLike, type Map as MapLibre } from "maplibre-gl";

export const createTooltip = (map: MapLibre) => {
  const popup = new Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 12,
    maxWidth: "280px",
    className: "grid-tooltip",
  });

  return {
    show: (lngLat: LngLatLike, html: string) =>
      popup.setLngLat(lngLat).setHTML(html).addTo(map),
    hide: () => popup.remove(),
  };
};

import type { LngLatBoundsLike } from "maplibre-gl";
import type { Geometry, Polygon, Position } from "geojson";

const METERS_PER_DEGREE = 111_320;

const positions = (geometry: Geometry): Position[] => {
  switch (geometry.type) {
    case "Point":
      return [geometry.coordinates];
    case "MultiPoint":
    case "LineString":
      return geometry.coordinates;
    case "MultiLineString":
    case "Polygon":
      return geometry.coordinates.flat();
    case "MultiPolygon":
      return geometry.coordinates.flat(2);
    case "GeometryCollection":
      return geometry.geometries.flatMap(positions);
  }
};

export const boundsOf = (geometry: Geometry): LngLatBoundsLike => {
  const points = positions(geometry);
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
};

export const circle = (
  [lng, lat]: [number, number],
  radiusMeters: number,
  steps = 32,
): Polygon => {
  const dLat = radiusMeters / METERS_PER_DEGREE;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (2 * Math.PI * (i % steps)) / steps;
    return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)];
  });
  return { type: "Polygon", coordinates: [ring] };
};

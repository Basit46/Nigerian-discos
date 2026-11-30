import { stations, type Fuel, type Station } from "@/constant/gencos";

export const normalizeGridName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const fuelFromLabel = (name: string): Fuel => {
  const label = name.toLowerCase();
  if (label.includes("hydro")) return "hydro";
  if (label.includes("solar")) return "solar";
  return "gas";
};

export const findStation = (gridName: string): Station | undefined => {
  const key = normalizeGridName(gridName);
  return stations.find((s) => s.match.test(key));
};

export type Genco = {
  gridName: string;
  displayName: string;
  fuel: Fuel;
  station?: Station;
};

const titleCase = (value: string) =>
  value.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

export const describeGenco = (gridName: string): Genco => {
  const station = findStation(gridName);
  return {
    gridName,
    displayName:
      station?.name ?? titleCase(gridName.replace(/\(.*?\)/g, "").trim()),
    fuel: station?.fuel ?? fuelFromLabel(gridName),
    station,
  };
};

export const utilisation = (mw: number, station?: Station) =>
  station && station.installedMw > 0
    ? Math.min(mw / station.installedMw, 1)
    : null;

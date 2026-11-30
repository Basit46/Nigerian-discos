export const NO_SUPPLY_COLOR = "#d1d5db";

export const LOAD_BANDS = [
  { min: 0, label: "<100", color: "#fde68a" },
  { min: 100, label: "100+", color: "#fbbf24" },
  { min: 250, label: "250+", color: "#f97316" },
  { min: 400, label: "400+", color: "#dc2626" },
  { min: 550, label: "550+", color: "#7f1d1d" },
] as const;

export const loadColor = (mw: number) =>
  mw <= 0
    ? NO_SUPPLY_COLOR
    : LOAD_BANDS.findLast((band) => mw >= band.min)!.color;

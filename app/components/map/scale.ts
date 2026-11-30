export type Shading = "disco" | "load";

export const NO_SUPPLY_COLOR = "#d1d5db";

export const NO_SUPPLY_PATTERN = "no-supply-hatch";

export const NO_SUPPLY_FILL = `url(#${NO_SUPPLY_PATTERN})`;

export const LOAD_BANDS = [
  { min: 0, label: "<100", color: "#fde68a" },
  { min: 100, label: "100+", color: "#fbbf24" },
  { min: 250, label: "250+", color: "#f97316" },
  { min: 400, label: "400+", color: "#dc2626" },
  { min: 550, label: "550+", color: "#7f1d1d" },
] as const;

export const STRENGTH_RANGE = [0.2, 0.8] as const;

export const loadColor = (mw: number) =>
  mw <= 0
    ? NO_SUPPLY_COLOR
    : LOAD_BANDS.findLast((band) => mw >= band.min)!.color;

export const loadStrength = (mw: number, peak: number) => {
  const [min, max] = STRENGTH_RANGE;
  return peak > 0 ? min + (max - min) * Math.min(mw / peak, 1) : min;
};

export const fade = (hex: string, amount: number) => {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels
    .map((c) =>
      Math.round(c + (255 - c) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

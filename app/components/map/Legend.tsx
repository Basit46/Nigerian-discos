import { cn } from "@/lib/utils";
import { FUELS, type Fuel } from "@/constant/gencos";
import {
  LOAD_BANDS,
  NO_SUPPLY_FILL,
  NO_SUPPLY_PATTERN,
  STRENGTH_RANGE,
  type Shading,
} from "./scale";

const HatchSwatch = () => (
  <svg className="size-3 border border-dashed border-gray-500" aria-hidden>
    <rect width="100%" height="100%" fill={NO_SUPPLY_FILL} />
  </svg>
);

const SHADINGS: { value: Shading; label: string }[] = [
  { value: "disco", label: "Disco" },
  { value: "load", label: "Load" },
];

const ShadingToggle = ({
  value,
  onChange,
}: {
  value: Shading;
  onChange: (value: Shading) => void;
}) => (
  <div
    role="radiogroup"
    aria-label="Map colours"
    className="flex border border-black"
  >
    {SHADINGS.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={value === option.value}
        onClick={() => onChange(option.value)}
        className={cn(
          "px-2 py-0.5 text-[10px] uppercase tracking-wider",
          value === option.value ? "bg-black text-white" : "hover:bg-black/5",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export const DiscoLegend = ({
  shading,
  onShadingChange,
}: {
  shading: Shading;
  onShadingChange: (value: Shading) => void;
}) => (
  <>
    <div className="mb-2 flex items-center justify-between gap-4">
      <p className="text-[10px] uppercase tracking-wider text-gray-500">
        {shading === "disco" ? "Stronger = more load" : "Live load, MW"}
      </p>
      <ShadingToggle value={shading} onChange={onShadingChange} />
    </div>
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-1">
        <HatchSwatch />0
      </span>
      {shading === "disco" ? (
        <span className="flex items-center gap-1.5">
          <span
            className="h-3 w-24"
            style={{
              background: `linear-gradient(to right, rgb(0 0 0 / ${STRENGTH_RANGE[0]}), rgb(0 0 0 / ${STRENGTH_RANGE[1]}))`,
            }}
          />
          Peak DISCO
        </span>
      ) : (
        LOAD_BANDS.map((band) => (
          <span key={band.label} className="flex items-center gap-1">
            <span className="size-3" style={{ background: band.color }} />
            {band.label}
          </span>
        ))
      )}
    </div>
  </>
);

export const GencoLegend = () => (
  <div className="flex items-center gap-3">
    {(Object.keys(FUELS) as Fuel[]).map((fuel) => (
      <span key={fuel} className="flex items-center gap-1.5">
        <span
          className="size-2.5 rounded-full"
          style={{ background: FUELS[fuel].color }}
        />
        {FUELS[fuel].label}
      </span>
    ))}
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-full border border-black/60" />
      Offline
    </span>
  </div>
);

export const NoSupplyPattern = () => (
  <svg className="absolute size-0" aria-hidden>
    <defs>
      <pattern
        id={NO_SUPPLY_PATTERN}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="6" height="6" fill="#e5e7eb" />
        <line x1="0" y1="0" x2="0" y2="6" stroke="#9ca3af" strokeWidth="2" />
      </pattern>
    </defs>
  </svg>
);

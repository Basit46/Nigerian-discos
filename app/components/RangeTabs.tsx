import { cn } from "@/lib/utils";
import {
  HISTORY_RANGES,
  RANGES,
  type HistoryRange,
} from "@/lib/history-shared";

type RangeTabsProps = {
  value: HistoryRange;
  onChange: (range: HistoryRange) => void;
};

const RangeTabs = ({ value, onChange }: RangeTabsProps) => (
  <div
    role="tablist"
    aria-label="History range"
    className="grid grid-cols-5 border border-black/15 text-[11px]"
  >
    {HISTORY_RANGES.map((range) => (
      <button
        key={range}
        role="tab"
        type="button"
        aria-selected={value === range}
        onClick={() => onChange(range)}
        className={cn(
          "py-1.5 tracking-wider transition-colors not-last:border-r border-black/15",
          value === range
            ? "bg-black text-white"
            : "text-gray-600 hover:bg-gray-100",
        )}
      >
        {RANGES[range].label}
      </button>
    ))}
  </div>
);

export default RangeTabs;

import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: string };

const Segmented = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className={cn("flex border border-black bg-white text-black", className)}
  >
    {options.map((option) => (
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

export default Segmented;

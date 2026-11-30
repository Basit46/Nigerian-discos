import { LucidePlus } from "lucide-react";
import { cn } from "@/lib/utils";

export const PanelShell = ({ children }: { children: React.ReactNode }) => (
  <aside
    data-panel
    className="pointer-events-auto pb-7 py-3 px-4 w-full lg:w-[38%] xl:w-[32%] h-full bg-white text-black overflow-y-auto scrollbar-hide shadow-2xl shadow-black/30"
  >
    {children}
  </aside>
);

export const Card = ({
  children,
  className,
  corners = true,
}: {
  children: React.ReactNode;
  className?: string;
  corners?: boolean;
}) => (
  <section className={cn("relative bg-gray-100 px-3 py-3", className)}>
    {children}
    {corners && (
      <span aria-hidden className="pointer-events-none absolute -inset-2 m-0">
        <LucidePlus className="absolute top-0 left-0 size-4 text-gray-700" />
        <LucidePlus className="absolute top-0 right-0 size-4 text-gray-700" />
        <LucidePlus className="absolute bottom-0 left-0 size-4 text-gray-700" />
        <LucidePlus className="absolute right-0 bottom-0 size-4 text-gray-700" />
      </span>
    )}
  </section>
);

export const Stat = ({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) => (
  <div className="bg-white px-2.5 py-2">
    <p className="text-[10px] uppercase tracking-wider text-gray-500">
      {label}
    </p>
    <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
      {value}
      {unit && (
        <span className="ml-1 text-[11px] font-normal text-gray-500">
          {unit}
        </span>
      )}
    </p>
  </div>
);

export const LiveDot = () => (
  <span className="relative flex size-2">
    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
  </span>
);

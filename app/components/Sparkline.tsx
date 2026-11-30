import { useId } from "react";

type SparklineProps = {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  className?: string;
};

const Sparkline = ({
  values,
  color = "currentColor",
  width = 72,
  height = 22,
  className,
}: SparklineProps) => {
  const gradientId = useId();

  if (values.length < 2) {
    return (
      <svg width={width} height={height} className={className} aria-hidden>
        <line
          x1={0}
          x2={width}
          y1={height - 1}
          y2={height - 1}
          stroke="currentColor"
          strokeOpacity={0.15}
          strokeDasharray="2 3"
        />
      </svg>
    );
  }

  const max = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const y = (v: number) => height - 1 - (v / max) * (height - 3);
  const line = values
    .map(
      (v, i) => `${i ? "L" : "M"}${(i * step).toFixed(2)} ${y(v).toFixed(2)}`,
    )
    .join("");

  return (
    <svg width={width} height={height} className={className} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.25} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d={`${line}L${width} ${height}L0 ${height}Z`}
        fill={`url(#${gradientId})`}
      />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.25}
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default Sparkline;

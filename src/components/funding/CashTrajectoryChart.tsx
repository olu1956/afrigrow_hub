"use client";

import { formatCashAmount } from "@/lib/funding/business-risk";

type ChartCurrency = { code: string; symbol: string; locale: string };

type SeriesPoint = {
  label: string;
  values: Record<string, number>;
};

type CashTrajectoryChartProps = {
  title: string;
  points: SeriesPoint[];
  lines: { key: string; label: string; color: string; dashed?: boolean }[];
  currency: ChartCurrency;
};

function buildPath(
  values: number[],
  min: number,
  max: number,
  width: number,
  height: number,
  padX: number,
  padY: number,
): string {
  if (values.length === 0) return "";
  const span = max - min || 1;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  return values
    .map((value, index) => {
      const x = padX + (values.length === 1 ? innerW / 2 : (index / (values.length - 1)) * innerW);
      const y = padY + innerH - ((value - min) / span) * innerH;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function CashTrajectoryChart({
  title,
  points,
  lines,
  currency,
}: CashTrajectoryChartProps) {
  const width = 640;
  const height = 260;
  const padX = 48;
  const padY = 18;
  const allValues = points.flatMap((point) => lines.map((line) => point.values[line.key] ?? 0));
  const min = Math.min(0, ...allValues);
  const max = Math.max(0, ...allValues);
  const zeroY =
    padY + (height - padY * 2) - ((0 - min) / (max - min || 1)) * (height - padY * 2);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted">
        {lines.map((line) => (
          <span key={line.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: line.color }} />
            {line.label}
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title}
        className="h-64 w-full"
      >
        <line
          x1={padX}
          x2={width - padX}
          y1={zeroY}
          y2={zeroY}
          stroke="#be123c"
          strokeDasharray="4 4"
          strokeOpacity="0.55"
        />
        {lines.map((line) => (
          <path
            key={line.key}
            d={buildPath(
              points.map((point) => point.values[line.key] ?? 0),
              min,
              max,
              width,
              height,
              padX,
              padY,
            )}
            fill="none"
            stroke={line.color}
            strokeWidth={line.dashed ? 1.75 : 2.4}
            strokeDasharray={line.dashed ? "5 4" : undefined}
          />
        ))}
        <text x={4} y={padY + 4} className="fill-muted" fontSize="10">
          {formatCashAmount(max, currency, true)}
        </text>
        <text x={4} y={height - 6} className="fill-muted" fontSize="10">
          {formatCashAmount(min, currency, true)}
        </text>
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{points[0]?.label ?? "M0"}</span>
        <span>{points[points.length - 1]?.label ?? ""}</span>
      </div>
    </div>
  );
}

type MarginBarChartProps = {
  points: { quarter: string; operatingMarginPct: number }[];
  color: string;
};

export function MarginBarChart({ points, color }: MarginBarChartProps) {
  const maxAbs = Math.max(1, ...points.map((point) => Math.abs(point.operatingMarginPct)));

  return (
    <div className="flex h-40 items-end justify-between gap-2">
      {points.map((point) => {
        const height = Math.round((Math.abs(point.operatingMarginPct) / maxAbs) * 100);
        const positive = point.operatingMarginPct >= 0;
        return (
          <div key={point.quarter} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] font-semibold text-muted">
              {point.operatingMarginPct}%
            </span>
            <div className="flex h-24 w-full items-end">
              <div
                className="w-full rounded-t-md"
                style={{
                  height: `${Math.max(8, height)}%`,
                  backgroundColor: positive ? color : "#be123c",
                }}
                role="img"
                aria-label={`${point.quarter}: ${point.operatingMarginPct}%`}
              />
            </div>
            <span className="text-[10px] text-muted">{point.quarter}</span>
          </div>
        );
      })}
    </div>
  );
}

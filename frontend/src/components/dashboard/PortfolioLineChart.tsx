"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { formatCompactInr, formatInrCurrency } from "@/lib/utils";

export interface ChartDataPoint {
  label: string;
  value: number;
  detail?: string;
}

interface PortfolioLineChartProps {
  title: string;
  subtitle: string;
  headlineValue: number;
  trendLabel?: string;
  headlineMeta?: string;
  seriesLabel: string;
  points: ChartDataPoint[];
  timeframes?: { key: string; label: string }[];
  activeTimeframe?: string;
  onTimeframeChange?: (timeframe: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  footerUpdatedText?: string;
  loading?: boolean;
}

export function PortfolioLineChart({
  title,
  subtitle,
  headlineValue,
  trendLabel,
  headlineMeta,
  seriesLabel,
  points,
  timeframes,
  activeTimeframe,
  onTimeframeChange,
  emptyTitle = "No timeline data yet",
  emptyDescription = "Activity will chart automatically once records are recorded.",
  footerUpdatedText = "Updated live from backend",
  loading = false,
}: PortfolioLineChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    const width = 680;
    const height = 210;
    const padLeft = 58;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 34;

    if (points.length === 0) {
      return null;
    }

    const values = points.map((p) => Math.max(0, p.value));
    const maxRaw = Math.max(...values, 0);
    const maxVal = maxRaw > 0 ? maxRaw * 1.15 : 100000;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    const coords = points.map((pt, index) => {
      const x =
        points.length === 1
          ? padLeft + plotWidth / 2
          : padLeft + (index / (points.length - 1)) * plotWidth;
      const ratio = maxVal > 0 ? Math.max(0, pt.value) / maxVal : 0;
      const y = padTop + plotHeight - ratio * plotHeight;
      return { x, y, point: pt };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");

    const baselineY = padTop + plotHeight;
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : "";

    const yTicks = [0, 0.33, 0.66, 1].map((fraction) => ({
      y: padTop + plotHeight - fraction * plotHeight,
      value: Math.round(maxVal * fraction),
    }));

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      baselineY,
      coords,
      linePath,
      areaPath,
      yTicks,
    };
  }, [points]);

  const activePoint =
    hoveredIndex !== null && chartGeometry?.coords[hoveredIndex]
      ? chartGeometry.coords[hoveredIndex]
      : chartGeometry?.coords[chartGeometry.coords.length - 1] ?? null;

  return (
    <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-bold text-[#172B4D]">{title}</h3>
            <p className="text-[12.5px] text-[#8993A4] mt-0.5">{subtitle}</p>
          </div>

          {timeframes && timeframes.length > 0 && onTimeframeChange && (
            <div className="inline-flex items-center rounded-xl border border-[#E9EDF4] bg-[#F8FAFD] p-1 gap-0.5">
              {timeframes.map((tf) => {
                const isActive = tf.key === activeTimeframe;
                return (
                  <button
                    key={tf.key}
                    type="button"
                    onClick={() => onTimeframeChange(tf.key)}
                    className={`px-2.5 py-1 rounded-lg text-[12px] font-semibold transition-colors ${
                      isActive
                        ? "bg-white text-[#172B4D] shadow-xs border border-[#E9EDF4]"
                        : "text-[#6B778C] hover:text-[#172B4D]"
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
          {loading ? (
            <div className="h-8 w-36 bg-[#F5F7FC] rounded-lg animate-pulse" />
          ) : (
            <>
              <span className="text-[28px] font-bold text-[#172B4D] tracking-tight tabular-nums">
                {formatInrCurrency(headlineValue)}
              </span>
              {trendLabel && (
                <span className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-[#36A58A]">
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.3} />
                  {trendLabel}
                </span>
              )}
              {headlineMeta && (
                <span className="text-[12.5px] text-[#8993A4]">{headlineMeta}</span>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="h-[210px] rounded-2xl bg-[#F8FAFD] animate-pulse" />
        ) : !chartGeometry || points.every((p) => p.value === 0) && points.length <= 1 ? (
          <div className="h-[200px] rounded-2xl border border-dashed border-[#E9EDF4] bg-[#FAFBFD] flex flex-col items-center justify-center text-center px-6">
            <p className="text-[14px] font-semibold text-[#172B4D]">{emptyTitle}</p>
            <p className="text-[12.5px] text-[#8993A4] mt-1 max-w-sm">{emptyDescription}</p>
          </div>
        ) : (
          <div className="relative">
            {hoveredIndex !== null && activePoint && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-[#E9EDF4] bg-[#F8FAFD] px-3 py-1 text-[12px]">
                <span className="font-semibold text-[#172B4D]">{activePoint.point.label}</span>
                <span className="text-[#3563E9] font-bold tabular-nums">
                  {formatInrCurrency(activePoint.point.value)}
                </span>
                {activePoint.point.detail && (
                  <span className="text-[#8993A4]">· {activePoint.point.detail}</span>
                )}
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              className="w-full h-[200px] overflow-visible select-none"
              role="img"
              aria-label={title}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id="growmoreAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3563E9" stopOpacity="0.20" />
                  <stop offset="100%" stopColor="#3563E9" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {chartGeometry.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={chartGeometry.padLeft}
                    y1={tick.y}
                    x2={chartGeometry.width - chartGeometry.padRight}
                    y2={tick.y}
                    stroke="#EEF2F8"
                    strokeDasharray={idx === 0 ? undefined : "3 3"}
                    strokeWidth="1"
                  />
                  <text
                    x={chartGeometry.padLeft - 10}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-[#8993A4] text-[10.5px] font-medium"
                  >
                    {formatCompactInr(tick.value)}
                  </text>
                </g>
              ))}

              <path d={chartGeometry.areaPath} fill="url(#growmoreAreaFill)" />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke="#3563E9"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {chartGeometry.coords.map((coord, idx) => {
                const isLast = idx === chartGeometry.coords.length - 1;
                const isHovered = hoveredIndex === idx;
                return (
                  <g key={`${coord.point.label}-${idx}`}>
                    {(isLast || isHovered) && (
                      <circle
                        cx={coord.x}
                        cy={coord.y}
                        r={isHovered ? 5.5 : 4.5}
                        fill="#FFFFFF"
                        stroke="#3563E9"
                        strokeWidth="2.4"
                      />
                    )}
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={14}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(idx)}
                    />
                    {(points.length <= 7 ||
                      idx === 0 ||
                      idx === points.length - 1 ||
                      idx % Math.ceil(points.length / 6) === 0) && (
                      <text
                        x={coord.x}
                        y={chartGeometry.height - 8}
                        textAnchor="middle"
                        className="fill-[#8993A4] text-[10.5px] font-medium"
                      >
                        {coord.point.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-[#F1F4F9] flex items-center justify-between text-[12px] text-[#8993A4]">
        <span className="inline-flex items-center gap-2 font-medium text-[#5E6C84]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#3563E9]" />
          {seriesLabel}
        </span>
        <span>{footerUpdatedText}</span>
      </div>
    </div>
  );
}

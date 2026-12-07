"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface AllocationSegment {
  label: string;
  value: number;
  percentage: number;
  color: string;
}

interface PortfolioAllocationDonutProps {
  title: string;
  subtitle: string;
  centerPrimary: string | number;
  centerSecondary: string;
  segments: AllocationSegment[];
  footerLinkHref?: string;
  footerLinkLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
}

const DEFAULT_PALETTE = ["#3563E9", "#8872E8", "#43B5B7", "#D1D9E6", "#E5AE55"];

export function buildAllocationPalette(index: number): string {
  return DEFAULT_PALETTE[index % DEFAULT_PALETTE.length];
}

export function PortfolioAllocationDonut({
  title,
  subtitle,
  centerPrimary,
  centerSecondary,
  segments,
  footerLinkHref,
  footerLinkLabel = "View portfolio",
  emptyTitle = "No allocation yet",
  emptyDescription = "Sector distribution appears once active allocations are present.",
  loading = false,
}: PortfolioAllocationDonutProps) {
  const radius = 58;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const nonZeroSegments = segments.filter((s) => s.percentage > 0 || s.value > 0);
  let cumulativeOffset = 0;

  return (
    <div className="bg-white rounded-[18px] border border-[#E9EDF4] p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex flex-col justify-between h-full w-full min-w-0 overflow-hidden">
      <div className="w-full min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-bold text-[#172B4D]">{title}</h3>
            <p className="text-[12.5px] text-[#8993A4] mt-0.5">{subtitle}</p>
          </div>
        </div>

        {loading ? (
          <div className="my-8 flex items-center justify-center">
            <div className="h-40 w-40 rounded-full bg-[#F5F7FC] animate-pulse" />
          </div>
        ) : nonZeroSegments.length === 0 ? (
          <div className="my-6 rounded-2xl border border-dashed border-[#E9EDF4] bg-[#FAFBFD] py-10 px-4 text-center">
            <p className="text-[13.5px] font-semibold text-[#172B4D]">{emptyTitle}</p>
            <p className="text-[12px] text-[#8993A4] mt-1">{emptyDescription}</p>
          </div>
        ) : (
          <div className="my-6 w-full min-w-0 flex flex-col sm:flex-row xl:flex-col 2xl:flex-row items-center gap-6">
            <div className="relative h-40 w-40 sm:h-44 sm:w-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="block h-full w-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#EEF2F8"
                  strokeWidth={strokeWidth}
                />
                {nonZeroSegments.map((seg, idx) => {
                  const fraction = Math.max(0, Math.min(100, seg.percentage)) / 100;
                  const arcLength = fraction * circumference;
                  const dashArray = `${arcLength.toFixed(2)} ${circumference.toFixed(2)}`;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += arcLength;
                  return (
                    <circle
                      key={`${seg.label}-${idx}`}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={seg.color || buildAllocationPalette(idx)}
                      strokeWidth={strokeWidth}
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[24px] font-bold text-[#172B4D] leading-none tabular-nums">
                  {centerPrimary}
                </span>
                <span className="text-[11.5px] text-[#8993A4] mt-1 font-medium">
                  {centerSecondary}
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2.5">
              {nonZeroSegments.map((seg, idx) => (
                <div
                  key={`${seg.label}-${idx}`}
                  title={seg.label}
                  className="flex items-start justify-between gap-3 w-full min-w-0"
                >
                  <span className="inline-flex items-start gap-2 text-[13px] text-[#5E6C84] min-w-0 flex-1">
                    <span
                      className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color || buildAllocationPalette(idx) }}
                    />
                    <span className="break-words line-clamp-2 leading-snug">
                      {seg.label}
                    </span>
                  </span>
                  <span className="text-[13px] font-bold text-[#172B4D] tabular-nums shrink-0">
                    {Math.round(seg.percentage)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {footerLinkHref && (
        <div className="pt-3 border-t border-[#F1F4F9] text-center">
          <Link
            href={footerLinkHref}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#3563E9] hover:text-[#2851C8] transition-colors"
          >
            <span>{footerLinkLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}

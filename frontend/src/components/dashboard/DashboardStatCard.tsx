"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type StatCardTone = "blue" | "purple" | "green" | "amber";

const ICON_TONE_CLASSES: Record<StatCardTone, string> = {
  blue: "bg-[#EEF3FF] text-[#3563E9]",
  purple: "bg-[#F3F0FF] text-[#8872E8]",
  green: "bg-[#EAF8F4] text-[#36A58A]",
  amber: "bg-[#FDF6E9] text-[#E5AE55]",
};

interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trendLabel?: string;
  trendPositive?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  tone?: StatCardTone;
  href?: string;
  loading?: boolean;
}

export function DashboardStatCard({
  title,
  value,
  subtitle,
  trendLabel,
  trendPositive = true,
  icon: Icon,
  tone = "blue",
  href,
  loading = false,
}: DashboardStatCardProps) {
  if (loading) {
    return (
      <div className="rounded-[18px] border border-[#E9EDF4] bg-white p-5 sm:p-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-24 rounded bg-slate-200" />
          <div className="h-10 w-10 rounded-xl bg-slate-100" />
        </div>
        <div className="mt-4 h-8 w-28 rounded bg-slate-200" />
        <div className="mt-3 h-3 w-36 rounded bg-slate-100" />
      </div>
    );
  }

  const cardInner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-[#8993A4]">{title}</span>
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ICON_TONE_CLASSES[tone]}`}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>

      <p className="mt-3 text-[28px] sm:text-[32px] font-bold tracking-tight text-[#172B4D] leading-none">
        {value}
      </p>

      {(trendLabel || subtitle) && (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          {trendLabel && (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                trendPositive ? "text-[#36A58A]" : "text-rose-600"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              {trendLabel}
            </span>
          )}
          {subtitle && <span className="text-[#8993A4] truncate">{subtitle}</span>}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-[18px] border border-[#E9EDF4] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)] transition-all hover:border-[#3563E9]/40 hover:shadow-[0_6px_20px_rgba(53,99,233,0.06)]"
      >
        {cardInner}
      </Link>
    );
  }

  return (
    <div className="rounded-[18px] border border-[#E9EDF4] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
      {cardInner}
    </div>
  );
}

export default DashboardStatCard;

"use client";

import Link from "next/link";

interface DashboardMetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  loading?: boolean;
}

export default function DashboardMetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  href,
  loading = false,
}: DashboardMetricCardProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-24 rounded bg-slate-200" />
          <div className="h-8 w-8 rounded-lg bg-slate-100" />
        </div>
        <div className="mt-3.5 h-7 w-20 rounded bg-slate-200" />
        <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
      </div>
    );
  }

  const cardBody = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{title}</span>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 border border-slate-200/80 text-slate-600">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {subtitle && <p className="mt-1.5 text-xs text-slate-500 truncate">{subtitle}</p>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-slate-50/40"
      >
        {cardBody}
      </Link>
    );
  }

  return <div className="rounded-xl border border-slate-200 bg-white p-5">{cardBody}</div>;
}

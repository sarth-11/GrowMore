"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#3563E9] mb-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3563E9]" />
            {eyebrow}
          </div>
        )}
        <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[#172B4D] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[#6B778C] max-w-2xl">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

const STATUS_STYLE_MAP: Record<string, string> = {
  active: "bg-[#EAF8F4] text-[#288A71] border-[#CBECE2]",
  live: "bg-[#EAF8F4] text-[#288A71] border-[#CBECE2]",
  funding: "bg-[#EAF8F4] text-[#288A71] border-[#CBECE2]",
  approved: "bg-[#EAF8F4] text-[#288A71] border-[#CBECE2]",
  accepted: "bg-[#EAF8F4] text-[#288A71] border-[#CBECE2]",
  allocated: "bg-[#EEF3FF] text-[#3563E9] border-[#D6E2FF]",
  sent_to_merchant_banker: "bg-[#EEF3FF] text-[#3563E9] border-[#D6E2FF]",
  validated: "bg-[#EEF3FF] text-[#3563E9] border-[#D6E2FF]",
  recorded: "bg-[#EEF3FF] text-[#3563E9] border-[#D6E2FF]",
  pending: "bg-[#FDF6E9] text-[#B7791F] border-[#F6DFB5]",
  pending_redirect: "bg-[#FDF6E9] text-[#B7791F] border-[#F6DFB5]",
  pending_admin_review: "bg-[#FDF6E9] text-[#B7791F] border-[#F6DFB5]",
  under_review: "bg-[#FDF6E9] text-[#B7791F] border-[#F6DFB5]",
  draft: "bg-[#F4F5F7] text-[#5E6C84] border-[#E2E5EB]",
  closed: "bg-[#F4F5F7] text-[#5E6C84] border-[#E2E5EB]",
  funded: "bg-[#EEF3FF] text-[#3563E9] border-[#D6E2FF]",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StatusBadge({
  status,
  showDot = false,
}: {
  status: string;
  showDot?: boolean;
}) {
  const key = status.trim().toLowerCase().replace(/\s+/g, "_");
  const classes =
    STATUS_STYLE_MAP[key] || "bg-[#F4F5F7] text-[#42526E] border-[#E9EDF4]";
  const label = status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[18px] border border-rose-200 bg-white p-5 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#172B4D]">Unable to load data</p>
            <p className="mt-0.5 text-xs text-[#6B778C]">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EDF4] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B4D] hover:bg-[#F5F7FC] cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[20px] border border-dashed border-[#D7DFEE] bg-white px-6 py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#3563E9]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#172B4D]">{title}</h3>
      <p className="mt-1.5 text-xs sm:text-sm text-[#8993A4] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

"use client";

import { Mail, ShieldCheck } from "lucide-react";

interface ProfileFieldRow {
  label: string;
  value: string;
}

interface RoleProfileViewProps {
  displayName: string;
  email: string;
  roleLabel: string;
  verificationBadge?: string;
  fields: ProfileFieldRow[];
  actionSlot?: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function RoleProfileView({
  displayName,
  email,
  roleLabel,
  verificationBadge,
  fields,
  actionSlot,
}: RoleProfileViewProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Left Avatar Summary Card */}
      <div className="rounded-[18px] border border-[#E9EDF4] bg-white p-6 flex flex-col items-center text-center justify-center shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
        <div className="h-24 w-24 rounded-full bg-[#EEF3FF] border-2 border-[#DCE5FB] text-[#3563E9] flex items-center justify-center text-2xl font-bold">
          {getInitials(displayName || email)}
        </div>

        <span className="mt-4 inline-flex rounded-full border border-[#E9EDF4] bg-[#F8FAFD] px-3 py-0.5 text-xs font-semibold text-[#172B4D]">
          {roleLabel}
        </span>

        {verificationBadge && (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#E6F7F2] border border-[#BFEAD9] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D886B]">
            <ShieldCheck className="h-3 w-3" />
            {verificationBadge}
          </span>
        )}

        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-[#6B778C] break-all">
          <Mail className="h-3.5 w-3.5 text-[#8993A4] shrink-0" />
          <span>{email || "Not provided"}</span>
        </div>
      </div>

      {/* Right Profile Information Card */}
      <div className="lg:col-span-2 rounded-[18px] border border-[#E9EDF4] bg-white p-6 shadow-[0_2px_10px_rgba(23,43,77,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#172B4D]">Profile Information</h2>
            <p className="text-xs text-[#8993A4] mt-0.5">View your profile information</p>
          </div>
          {actionSlot}
        </div>

        <div className="space-y-4">
          {fields.map((field) => (
            <div key={field.label}>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                {field.label}
              </label>
              <div className="w-full rounded-xl border border-[#E9EDF4] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#172B4D]">
                {field.value || "Not provided"}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

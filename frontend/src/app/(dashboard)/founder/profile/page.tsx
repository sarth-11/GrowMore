"use client";

import React from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";

import { ErrorBanner } from "@/components/dashboard/CommonStates";
import RoleProfileView from "@/components/shared/RoleProfileView";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { formatDisplayDate } from "@/lib/utils";

export default function FounderProfilePage() {
  const {
    founderUser,
    startupProfile,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Profile / Settings
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Review your authenticated founder account identity and startup association.
          </p>
        </div>

        <Link
          href="/founder/startup"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] self-start sm:self-auto"
        >
          <Building2 className="h-4 w-4 text-[#3563E9]" />
          <span>Manage startup</span>
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      <RoleProfileView
        displayName={founderUser?.name || "Founder"}
        email={founderUser?.email || ""}
        roleLabel="Founder"
        verificationBadge={
          founderUser?.is_verified || founderUser?.email_verified
            ? "Email Verified"
            : "Account Active"
        }
        fields={[
          { label: "Full Name", value: founderUser?.name || "Not provided" },
          { label: "Email Address", value: founderUser?.email || "Not provided" },
          { label: "Phone Number", value: founderUser?.phone || "Not provided" },
          {
            label: "Linked Startup",
            value: startupProfile?.brand_name || "Not registered yet",
          },
          {
            label: "Startup Verification",
            value: startupProfile?.verification_status || "Pending setup",
          },
          {
            label: "Member Since",
            value: founderUser?.created_at
              ? formatDisplayDate(founderUser.created_at)
              : "—",
          },
        ]}
      />
    </div>
  );
}

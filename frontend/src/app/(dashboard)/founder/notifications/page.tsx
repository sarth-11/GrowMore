"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, FileCheck2, Megaphone, ShieldCheck } from "lucide-react";

import { EmptyStateCard, ErrorBanner } from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { formatDisplayDateTime } from "@/lib/utils";

export default function FounderNotificationsPage() {
  const {
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    markNotificationRead,
    errorMessage,
    refreshFounderDashboard,
  } = useFounderWorkspace();

  const [filter, setFilter] = useState<"all" | "unread" | "commitment" | "campaign" | "compliance">("all");

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === "unread") return item.unread;
      if (filter !== "all") return item.category === filter;
      return true;
    });
  }, [notifications, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Notifications
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Live updates on your startup verification, fundraising campaigns, and new investor commitments.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          disabled={unreadNotificationsCount === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] disabled:opacity-50 transition-colors self-start sm:self-auto"
        >
          <CheckCheck className="h-4 w-4 text-[#3563E9]" />
          <span>Mark all read ({unreadNotificationsCount})</span>
        </button>
      </div>

      {errorMessage && (
        <ErrorBanner message={errorMessage} onRetry={refreshFounderDashboard} />
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: `All (${notifications.length})` },
          { key: "unread", label: `Unread (${unreadNotificationsCount})` },
          { key: "commitment", label: "Commitments" },
          { key: "campaign", label: "Campaigns" },
          { key: "compliance", label: "Verification" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as typeof filter)}
            className={`px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
              filter === tab.key
                ? "bg-[#3563E9] text-white"
                : "bg-white border border-[#E9EDF4] text-[#5E6C84] hover:text-[#172B4D]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={Bell}
              title="No notifications to show"
              description="Founder activity updates for your startup profile, campaigns, and backers will appear here."
            />
          </div>
        ) : (
          <div className="divide-y divide-[#F1F4F9]">
            {filtered.map((item) => {
              const Icon =
                item.category === "compliance"
                  ? ShieldCheck
                  : item.category === "campaign"
                  ? Megaphone
                  : FileCheck2;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => markNotificationRead(item.id)}
                  className={`p-5 flex items-start justify-between gap-4 transition-colors hover:bg-[#FAFBFD] ${
                    item.unread ? "bg-[#F8FAFF]" : ""
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        item.category === "compliance"
                          ? "bg-[#E6F7F2] text-[#1D886B]"
                          : item.category === "campaign"
                          ? "bg-[#F3EFFE] text-[#7C5DFA]"
                          : "bg-[#EEF3FF] text-[#3563E9]"
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[14px] font-semibold text-[#172B4D]">
                          {item.title}
                        </p>
                        {item.unread && (
                          <span className="h-2 w-2 rounded-full bg-[#3563E9] shrink-0" />
                        )}
                      </div>
                      <p className="text-[13px] text-[#5E6C84] mt-0.5">{item.message}</p>
                      <p className="text-[11.5px] text-[#8993A4] mt-1">
                        {formatDisplayDateTime(item.timestamp)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

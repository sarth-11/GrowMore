"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Compass, TrendingUp, Wallet } from "lucide-react";

import {
  EmptyStateCard,
  ErrorBanner,
  StatusBadge,
} from "@/components/dashboard/CommonStates";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { formatDisplayDate, formatInrCurrency } from "@/lib/utils";
import {
  fetchFounderOutgoingInvestments,
  FounderOutgoingInvestment,
} from "@/services/founder/founderDashboardService";

export default function StartupInvestmentsPage() {
  const { hydrated, authorized } = useFounderWorkspace();

  const [investments, setInvestments] = useState<FounderOutgoingInvestment[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOutgoingInvestments = useCallback(async () => {
    if (!hydrated || !authorized) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const records = await fetchFounderOutgoingInvestments();
      setInvestments(records);
    } catch (err: unknown) {
      setErrorMessage(
        getApiErrorMessage(err, "Unable to load your startup's outgoing investments.")
      );
    } finally {
      setLoading(false);
    }
  }, [hydrated, authorized]);

  useEffect(() => {
    void loadOutgoingInvestments();
  }, [loadOutgoingInvestments]);

  const summary = useMemo(() => {
    const distinctTargets = new Set<string>();
    let totalDeployed = 0;

    for (const item of investments) {
      const targetKey = item.startup?._id || item.campaign_id || item._id;
      distinctTargets.add(targetKey);
      totalDeployed += Number(item.amount_committed || 0);
    }

    return {
      totalCompanies: distinctTargets.size,
      totalCapitalDeployed: totalDeployed,
    };
  }, [investments]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[#172B4D] tracking-tight">
            Startup&apos;s Investments
          </h1>
          <p className="text-[13.5px] text-[#6B778C] mt-1">
            Track the companies and campaigns your startup has invested in.
          </p>
        </div>

        <Link
          href="/campaigns"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors self-start sm:self-auto"
        >
          <Compass className="h-4 w-4 text-[#3563E9]" />
          <span>Browse live campaigns</span>
        </Link>
      </div>

      {errorMessage && (
        <ErrorBanner
          message={errorMessage}
          onRetry={() => void loadOutgoingInvestments()}
        />
      )}

      {/* Compact Summary Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-[18px] border border-[#E9EDF4] bg-white p-5 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex items-center justify-between gap-4">
          <div>
            <p className="text-[12.5px] font-medium text-[#6B778C]">
              Total Companies Invested In
            </p>
            {loading ? (
              <div className="mt-2 h-8 w-20 rounded-lg bg-[#F5F7FC] animate-pulse" />
            ) : (
              <p className="mt-1.5 text-[28px] font-bold text-[#172B4D] tracking-tight tabular-nums">
                {summary.totalCompanies}
              </p>
            )}
          </div>
          <div className="h-11 w-11 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-[18px] border border-[#E9EDF4] bg-white p-5 shadow-[0_2px_10px_rgba(23,43,77,0.03)] flex items-center justify-between gap-4">
          <div>
            <p className="text-[12.5px] font-medium text-[#6B778C]">
              Total Capital Deployed (₹)
            </p>
            {loading ? (
              <div className="mt-2 h-8 w-36 rounded-lg bg-[#F5F7FC] animate-pulse" />
            ) : (
              <p className="mt-1.5 text-[28px] font-bold text-[#172B4D] tracking-tight tabular-nums">
                {formatInrCurrency(summary.totalCapitalDeployed)}
              </p>
            )}
          </div>
          <div className="h-11 w-11 rounded-xl bg-[#EEF3FF] text-[#3563E9] flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Companies Invested In Table */}
      <div className="bg-white rounded-[18px] border border-[#E9EDF4] shadow-[0_2px_10px_rgba(23,43,77,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F1F4F9] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-bold text-[#172B4D]">
              Companies Invested In
            </h2>
            <p className="text-[12.5px] text-[#8993A4] mt-0.5">
              Commitments placed by your account into other GrowMore fundraising rounds
            </p>
          </div>
          {!loading && investments.length > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EEF3FF] text-[#3563E9] text-[12px] font-semibold">
              {investments.length}{" "}
              {investments.length === 1 ? "investment" : "investments"}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-[#F5F7FC] animate-pulse"
              />
            ))}
          </div>
        ) : investments.length === 0 ? (
          <div className="p-6">
            <EmptyStateCard
              icon={TrendingUp}
              title="No Investments Yet"
              description="Companies you invest in on GrowMore will appear here"
              action={
                <Link
                  href="/campaigns"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#DCE3EF] bg-white text-[13px] font-semibold text-[#172B4D] hover:bg-[#F8FAFD] transition-colors"
                >
                  <Compass className="h-4 w-4 text-[#3563E9]" />
                  <span>Browse Live Campaigns</span>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1F4F9] bg-[#FAFBFD] text-[11.5px] uppercase tracking-wider text-[#8993A4] font-semibold">
                  <th className="py-3.5 px-6">Startup / Brand Name</th>
                  <th className="py-3.5 px-4">Campaign / Product</th>
                  <th className="py-3.5 px-4">Sector</th>
                  <th className="py-3.5 px-4">Amount Invested</th>
                  <th className="py-3.5 px-4">Expected Equity</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Mock AIF Ref</th>
                  <th className="py-3.5 px-6 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F9] text-[13.5px]">
                {investments.map((item) => {
                  const brandName =
                    item.startup?.brand_name || "Registered Startup";
                  const stage = item.startup?.stage;
                  const sector = item.startup?.sector || "Unlisted";
                  const campaignName =
                    item.campaign?.product_name ||
                    item.campaign?.title ||
                    `Campaign #${item.campaign_id.slice(-6)}`;

                  return (
                    <tr
                      key={item._id}
                      className="hover:bg-[#FAFBFD] transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-[#172B4D]">{brandName}</p>
                        {stage && (
                          <p className="text-[11.5px] text-[#8993A4]">{stage}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {item.campaign_id ? (
                          <Link
                            href={`/campaigns/${item.campaign_id}`}
                            className="font-medium text-[#3563E9] hover:text-[#2851C8] hover:underline"
                          >
                            {campaignName}
                          </Link>
                        ) : (
                          <span className="text-[#172B4D]">{campaignName}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84]">{sector}</td>
                      <td className="py-3.5 px-4 font-bold text-[#172B4D] tabular-nums">
                        {formatInrCurrency(item.amount_committed)}
                      </td>
                      <td className="py-3.5 px-4 text-[#5E6C84] tabular-nums">
                        {Number(item.expected_equity || 0).toFixed(2)}%
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12px] text-[#5E6C84]">
                        {item.mock_aif_ref || "—"}
                      </td>
                      <td className="py-3.5 px-6 text-right text-[#5E6C84] whitespace-nowrap">
                        {item.commitment_date
                          ? formatDisplayDate(item.commitment_date)
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { MultiStepCampaignForm } from "@/components/founder/MultiStepCampaignForm";
import { useFounderWorkspace } from "@/contexts/FounderWorkspaceContext";

function CreateCampaignContent() {
  const searchParams = useSearchParams();
  const draftParam = searchParams.get("draft");
  const { drafts } = useFounderWorkspace();

  const initialDraft = useMemo(
    () => (draftParam ? drafts.find((d) => d.id === draftParam) ?? null : null),
    [draftParam, drafts]
  );

  return <MultiStepCampaignForm initialDraft={initialDraft} />;
}

export default function FounderCreateCampaignPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto h-[520px] rounded-[20px] bg-white border border-[#E9EDF4] animate-pulse" />
      }
    >
      <CreateCampaignContent />
    </Suspense>
  );
}

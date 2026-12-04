"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";

import FileUploadCard from "@/components/auth/FileUploadCard";
import OnboardingProgressStepper from "@/components/auth/OnboardingProgressStepper";
import Button from "@/components/ui/Button";
import api, { getApiErrorMessage } from "@/lib/api";

const ONBOARDING_STORAGE_KEY = "growmore-individual-onboarding";
const ALLOWED_DOCUMENT_TYPES = ".pdf,.jpg,.jpeg,.png";
const ALLOWED_FORMAT_TEXT = "PDF, JPG, PNG (Max 5 MB)";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface UploadedDocumentSummary {
  _id: string;
  document_type: "aadhaar" | "pan" | string;
  original_filename: string;
  content_type: string;
  file_size: number;
  verification_status: string;
}

interface OnboardingRegistrationSummary {
  _id: string;
  name: string;
  email: string;
  company_name?: string;
  designation?: string;
  employee_id?: string;
  email_verified: boolean;
  registration_status: string;
  kyc_status: string;
  aadhaar_document_id?: string | null;
  pan_document_id?: string | null;
}

interface StoredOnboardingState {
  registrationId?: string;
  email?: string;
  uploadToken?: string;
}

function readStoredOnboarding(): StoredOnboardingState {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(ONBOARDING_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredOnboardingState) : {};
  } catch {
    return {};
  }
}

function DocumentUploadContent() {
  const searchParams = useSearchParams();
  const [storedSession, setStoredSession] = useState<StoredOnboardingState>({});

  const [registration, setRegistration] = useState<OnboardingRegistrationSummary | null>(null);
  const [aadhaarServerDoc, setAadhaarServerDoc] = useState<UploadedDocumentSummary | null>(null);
  const [panServerDoc, setPanServerDoc] = useState<UploadedDocumentSummary | null>(null);

  const [aadhaarFile, setAadhaarFile] = useState<File | null>(null);
  const [panFile, setPanFile] = useState<File | null>(null);

  const [aadhaarProgress, setAadhaarProgress] = useState(0);
  const [panProgress, setPanProgress] = useState(0);
  const [uploadingAadhaar, setUploadingAadhaar] = useState(false);
  const [uploadingPan, setUploadingPan] = useState(false);

  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [submittingFinal, setSubmittingFinal] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<string | null>(null);

  useEffect(() => {
    setStoredSession(readStoredOnboarding());
  }, []);

  const registrationId =
    searchParams.get("registration_id") || storedSession.registrationId || "";
  const uploadToken = storedSession.uploadToken || "";

  const loadOnboardingStatus = useCallback(async () => {
    if (!registrationId) {
      setLoadingStatus(false);
      setStatusError("Registration session not found. Please start or verify your registration first.");
      return;
    }

    setLoadingStatus(true);
    setStatusError(null);
    try {
      const response = await api.get(
        `/auth/register/investor/individual/${registrationId}/status`,
        {
          headers: uploadToken ? { "X-Upload-Token": uploadToken } : undefined,
        }
      );
      const data = response.data?.data;
      setRegistration(data?.registration ?? null);
      setAadhaarServerDoc(data?.aadhaar_document ?? null);
      setPanServerDoc(data?.pan_document ?? null);

      if (data?.registration?.registration_status === "pending_admin_review") {
        setSubmittedConfirmation(
          "Your registration has been submitted successfully. Your documents and information are awaiting administrator verification. You will receive access after approval."
        );
      }
    } catch (err: unknown) {
      setStatusError(
        getApiErrorMessage(err, "Unable to verify onboarding session. Please verify your email OTP first.")
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [registrationId, uploadToken]);

  useEffect(() => {
    void loadOnboardingStatus();
  }, [loadOnboardingStatus]);

  async function handleDocumentUpload(documentType: "aadhaar" | "pan", file: File | null) {
    if (!file) {
      toast.error(`Please select a valid ${documentType.toUpperCase()} document first.`);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error("File size must not exceed 5 MB.");
      return;
    }
    if (!registrationId) {
      toast.error("Registration identifier missing.");
      return;
    }

    const setUploading = documentType === "aadhaar" ? setUploadingAadhaar : setUploadingPan;
    const setProgress = documentType === "aadhaar" ? setAadhaarProgress : setPanProgress;

    setUploading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("registration_id", registrationId);
      formData.append("document_type", documentType);
      formData.append("file", file);

      const response = await api.post("/kyc/upload", formData, {
        headers: uploadToken ? { "X-Upload-Token": uploadToken } : undefined,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && progressEvent.total > 0) {
            const pct = Math.round((progressEvent.loaded / progressEvent.total) * 100);
            setProgress(Math.min(100, pct));
          }
        },
      });

      const uploadedDoc = response.data?.data as UploadedDocumentSummary;
      if (documentType === "aadhaar") {
        setAadhaarServerDoc(uploadedDoc);
        setAadhaarFile(null);
      } else {
        setPanServerDoc(uploadedDoc);
        setPanFile(null);
      }
      setProgress(100);
      toast.success(`${documentType.toUpperCase()} document uploaded securely.`);
    } catch (err: unknown) {
      setProgress(0);
      toast.error(
        getApiErrorMessage(err, `Failed to upload ${documentType.toUpperCase()} document.`)
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleFinalSubmission() {
    if (!aadhaarServerDoc || !panServerDoc) {
      toast.error("Please upload both Aadhaar and PAN documents before submitting.");
      return;
    }
    if (!registrationId) {
      toast.error("Registration session missing.");
      return;
    }

    setSubmittingFinal(true);
    try {
      const response = await api.post(
        `/auth/register/investor/individual/${registrationId}/submit`,
        {},
        {
          headers: uploadToken ? { "X-Upload-Token": uploadToken } : undefined,
        }
      );

      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(ONBOARDING_STORAGE_KEY);
      }

      const confirmationMessage =
        response.data?.message ||
        "Your registration has been submitted successfully. Your documents and information are awaiting administrator verification. You will receive access after approval.";
      setSubmittedConfirmation(confirmationMessage);
      toast.success("Application submitted for administrator review.");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Unable to complete final registration submission."));
    } finally {
      setSubmittingFinal(false);
    }
  }

  if (submittedConfirmation) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white border border-[#E2E8F0] p-8 sm:p-10 shadow-sm text-center">
          <OnboardingProgressStepper currentStep={4} />
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#17294D]">
            Application Under Administrator Review
          </h1>
          <p className="mt-3 text-sm text-[#46536A] leading-relaxed max-w-xl mx-auto">
            {submittedConfirmation}
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-600 space-y-1">
            <p>
              <strong className="text-slate-900">Status:</strong>{" "}
              <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-800">
                pending_admin_review
              </span>
            </p>
            {registration?.email && (
              <p>
                <strong className="text-slate-900">Applicant Email:</strong> {registration.email}
              </p>
            )}
            <p className="pt-1 text-slate-500">
              Investor dashboard access remains locked until an administrator approves your submitted KYC documents.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/">
              <Button variant="outline" size="sm">
                Return to Home
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm">Go to Sign In</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const canSubmitApplication = Boolean(aadhaarServerDoc && panServerDoc && registration?.email_verified);

  return (
    <div className="min-h-screen bg-[#F8FAF9] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-10 shadow-sm">
        <OnboardingProgressStepper currentStep={3} />

        <div className="border-b border-[#E2E8F0] pb-4 mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#17294D]">
            Identity & KYC Document Upload
          </h1>
          <p className="mt-1.5 text-sm text-[#46536A]">
            Upload clear copies of your Aadhaar and PAN documents. Uploaded documents are stored privately for administrator review only.
          </p>
        </div>

        {loadingStatus ? (
          <div className="space-y-4 animate-pulse py-6">
            <div className="h-24 rounded-2xl bg-slate-100" />
            <div className="h-24 rounded-2xl bg-slate-100" />
          </div>
        ) : statusError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Onboarding Session Required
                </h2>
                <p className="mt-1 text-xs text-slate-600">{statusError}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => void loadOnboardingStatus()} className="gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                  <Link href="/signup?role=investor">
                    <Button size="sm">Back to Registration</Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {registration && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Applicant: <strong className="text-slate-900">{registration.name}</strong> ({registration.email})
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Email Verified
                </span>
              </div>
            )}

            {/* Aadhaar Document Section */}
            <div className="rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#17294D]">1. Aadhaar Document</h2>
                  <p className="text-xs text-slate-500">
                    Upload a clear PDF, JPG, or PNG scan/photo of your Aadhaar document (max 5 MB).
                  </p>
                </div>
                {aadhaarServerDoc && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Uploaded: {aadhaarServerDoc.original_filename}
                  </span>
                )}
              </div>

              <FileUploadCard
                id="aadhaar-document"
                label="Aadhaar File"
                description="Front & back Aadhaar copy for administrator KYC verification"
                accept={ALLOWED_DOCUMENT_TYPES}
                allowedExtensionsText={ALLOWED_FORMAT_TEXT}
                file={aadhaarFile}
                onFileSelect={setAadhaarFile}
                required
              />

              {uploadingAadhaar && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Uploading Aadhaar document...</span>
                    <span>{aadhaarProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${aadhaarProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant={aadhaarServerDoc && !aadhaarFile ? "outline" : "primary"}
                  loading={uploadingAadhaar}
                  disabled={!aadhaarFile || uploadingAadhaar}
                  onClick={() => void handleDocumentUpload("aadhaar", aadhaarFile)}
                  className="gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {aadhaarServerDoc ? "Replace Aadhaar Document" : "Upload Aadhaar Document"}
                </Button>
              </div>
            </div>

            {/* PAN Document Section */}
            <div className="rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#17294D]">2. PAN Document</h2>
                  <p className="text-xs text-slate-500">
                    Upload a clear PDF, JPG, or PNG scan/photo of your PAN card (max 5 MB).
                  </p>
                </div>
                {panServerDoc && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Uploaded: {panServerDoc.original_filename}
                  </span>
                )}
              </div>

              <FileUploadCard
                id="pan-document"
                label="PAN File"
                description="PAN card copy matching your registered investor name"
                accept={ALLOWED_DOCUMENT_TYPES}
                allowedExtensionsText={ALLOWED_FORMAT_TEXT}
                file={panFile}
                onFileSelect={setPanFile}
                required
              />

              {uploadingPan && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Uploading PAN document...</span>
                    <span>{panProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${panProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant={panServerDoc && !panFile ? "outline" : "primary"}
                  loading={uploadingPan}
                  disabled={!panFile || uploadingPan}
                  onClick={() => void handleDocumentUpload("pan", panFile)}
                  className="gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {panServerDoc ? "Replace PAN Document" : "Upload PAN Document"}
                </Button>
              </div>
            </div>

            {/* Final Submission */}
            <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-xs text-slate-500">
                {canSubmitApplication
                  ? "Both Aadhaar and PAN documents are uploaded. Submit your application for administrator verification."
                  : "Upload both Aadhaar and PAN documents to enable final submission."}
              </p>
              <Button
                type="button"
                loading={submittingFinal}
                disabled={!canSubmitApplication || submittingFinal}
                onClick={() => void handleFinalSubmission()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shrink-0"
              >
                Submit Complete Application
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function IndividualInvestorDocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <DocumentUploadContent />
    </Suspense>
  );
}

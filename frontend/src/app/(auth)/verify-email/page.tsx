"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowRight, CheckCircle2, Clock, Mail, RefreshCw } from "lucide-react";

import OnboardingProgressStepper from "@/components/auth/OnboardingProgressStepper";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import api, { getApiErrorMessage } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

const OTP_DURATION_SECONDS = 120;
const ONBOARDING_STORAGE_KEY = "growmore-individual-onboarding";

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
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

function VerifyEmailContent() {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(OTP_DURATION_SECONDS);
  const [storedSession, setStoredSession] = useState<StoredOnboardingState>({});

  const { user, setAuth } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    setStoredSession(readStoredOnboarding());
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const intervalId = setInterval(() => {
      setSecondsLeft((previous) => (previous <= 1 ? 0 : previous - 1));
    }, 1000);
    return () => clearInterval(intervalId);
  }, [secondsLeft]);

  const email = (searchParams.get("email") || storedSession.email || user?.email || "").trim().toLowerCase();
  const registrationId = searchParams.get("registration_id") || storedSession.registrationId || "";
  const isIndividualFlow =
    searchParams.get("flow") === "individual_investor" || Boolean(registrationId);

  async function handleVerify() {
    if (!email) {
      toast.error("Email address is missing. Please restart registration.");
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error("Please enter the 6-digit numeric OTP.");
      return;
    }
    if (secondsLeft <= 0) {
      toast.error("OTP has expired. Please request a new OTP.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/auth/verify-email", {
        email,
        otp: otp.trim(),
        ...(registrationId ? { registration_id: registrationId } : {}),
      });
      const responseData = response.data?.data;
      toast.success(response.data?.message || "Email verified successfully!");

      if (
        responseData?.requires_document_upload ||
        responseData?.registration_status === "pending_document_upload"
      ) {
        const verifiedRegistrationId =
          responseData.registration_id || responseData.registration?._id || registrationId;
        const uploadToken = responseData.upload_token || "";

        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(
            ONBOARDING_STORAGE_KEY,
            JSON.stringify({
              registrationId: verifiedRegistrationId,
              email,
              uploadToken,
            })
          );
        }

        const nextParams = new URLSearchParams({
          registration_id: verifiedRegistrationId,
        });
        router.push(`/investor/onboarding/documents?${nextParams.toString()}`);
        return;
      }

      if (responseData?.user && responseData?.token) {
        setAuth(responseData.user, responseData.token);
        const role = responseData.user.role;
        router.push(role === "founder" ? "/founder" : role === "investor" ? "/investor" : "/admin/dashboard");
      } else {
        router.push("/login");
      }
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Invalid or expired OTP. Please try again.");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email && !registrationId) {
      toast.error("Registration details not found. Please register again.");
      return;
    }
    setResending(true);
    try {
      const response = await api.post("/auth/resend-otp", {
        ...(email ? { email } : {}),
        ...(registrationId ? { registration_id: registrationId } : {}),
      });
      setSecondsLeft(response.data?.data?.expires_in_seconds || OTP_DURATION_SECONDS);
      setOtp("");
      toast.success(response.data?.message || "A new OTP has been sent to your email.");
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Failed to resend OTP. Please try again.");
      toast.error(msg);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10 bg-[#F8FAF9]">
      <div className={`w-full ${isIndividualFlow ? "max-w-2xl" : "max-w-md"} rounded-3xl bg-white p-8 sm:p-10 shadow-sm border border-[#E2E8F0] text-center`}>
        {isIndividualFlow && <OnboardingProgressStepper currentStep={2} />}

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
          <Mail className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#17294D]">
          Verify your email
        </h1>
        <p className="mt-2 text-sm text-[#46536A]">
          We sent a 6-digit verification code to
        </p>
        <p className="font-semibold text-emerald-800 text-sm mt-0.5 break-all">
          {email || "your registered email"}
        </p>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          <Clock className="h-3.5 w-3.5 text-emerald-600" />
          {secondsLeft > 0 ? (
            <span>Code expires in {formatTimer(secondsLeft)}</span>
          ) : (
            <span className="text-rose-600">OTP expired — please resend a new code</span>
          )}
        </div>

        <div className="mt-6 max-w-md mx-auto flex flex-col gap-4 text-left">
          <Input
            id="otp"
            label="Enter 6-Digit OTP"
            placeholder="123456"
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
            maxLength={6}
            className="tracking-widest font-mono text-center text-lg"
          />

          <Button
            loading={loading}
            disabled={secondsLeft <= 0 || otp.trim().length !== 6}
            onClick={() => void handleVerify()}
            className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm"
          >
            Verify Email
            <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
            <span>Didn&apos;t receive code?</span>
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={resending}
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${resending ? "animate-spin" : ""}`} />
              {resending ? "Sending..." : "Resend OTP"}
            </button>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>Secured by GrowMore Auth Engine</span>
          </div>
          <Link href="/signup?role=investor" className="text-emerald-700 hover:underline font-medium">
            Back to Registration
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}

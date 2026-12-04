"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { useAuthStore } from "@/store/authStore";
import {
  completeAdminSignup,
  getAdminAuthErrorMessage,
  requestAdminSignupOtp,
  verifyAdminSignupOtp,
} from "@/lib/adminAuthApi";
import toast from "react-hot-toast";

const OTP_DURATION_SECONDS = 120;

type SignupStep = "details" | "otp" | "password";

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AdminSignupPage() {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);

  const [step, setStep] = useState<SignupStep>("details");

  // Step 1 fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  // Step 2 OTP state
  const [otp, setOtp] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Step 3 password state (ephemeral registration_token kept in component state only)
  const [registrationToken, setRegistrationToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (hydrated && token && user?.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [hydrated, token, user, router]);

  // Live 2:00 countdown timer while on OTP step
  useEffect(() => {
    if (step !== "otp" || secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [step, secondsLeft]);

  function validateDetails(): boolean {
    const errs: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = "Full name must be at least 2 characters.";
    }
    if (!email.trim()) {
      errs.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function validatePasswords(): boolean {
    const errs: Record<string, string> = {};
    if (!password) {
      errs.password = "Password is required.";
    } else if (password.length < 8) {
      errs.password = "Password must be at least 8 characters.";
    } else if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password) ||
      !/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/'~`]/.test(password)
    ) {
      errs.password =
        "Password must include uppercase, lowercase, a number, and a special character.";
    }
    if (!confirmPassword) {
      errs.confirmPassword = "Please confirm your password.";
    } else if (password !== confirmPassword) {
      errs.confirmPassword = "Passwords do not match.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleRequestOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (loading || resending) return;

    setServerError("");
    if (!validateDetails()) return;

    const isResend = step === "otp";
    if (isResend) {
      setResending(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await requestAdminSignupOtp({
        full_name: fullName,
        email,
      });

      const expiresIn =
        res.data?.expires_in ?? res.data?.expires_in_seconds ?? OTP_DURATION_SECONDS;
      setOtp("");
      setSecondsLeft(expiresIn);
      setStep("otp");
      toast.success(res.message || "Verification OTP sent successfully.");
    } catch (err: unknown) {
      const msg = getAdminAuthErrorMessage(err, "Unable to send verification OTP.");
      setServerError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setResending(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (loading || resending) return;

    setServerError("");

    if (secondsLeft <= 0) {
      setServerError("OTP expired. Please request a new one.");
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrors({ otp: "Please enter the 6-digit numeric OTP." });
      return;
    }

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const verifyRes = await verifyAdminSignupOtp({
        email: normalizedEmail,
        otp,
      });

      const regToken = verifyRes.data?.registration_token;
      if (!regToken) {
        throw new Error("Verification did not return a valid registration session.");
      }

      setRegistrationToken(regToken);
      setErrors({});
      setStep("password");
      toast.success(verifyRes.message || "OTP verified. Set your password to complete registration.");
    } catch (err: unknown) {
      const msg = getAdminAuthErrorMessage(err, "Invalid or expired OTP.");
      setServerError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteRegistration(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    setServerError("");
    if (!validatePasswords()) return;

    if (!registrationToken) {
      setServerError("Verified registration session expired. Please request a new OTP.");
      setStep("details");
      return;
    }

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const completeRes = await completeAdminSignup({
        email: normalizedEmail,
        registration_token: registrationToken,
        password,
        confirm_password: confirmPassword,
        full_name: fullName,
      });

      setRegistrationToken("");
      setPassword("");
      setConfirmPassword("");
      setOtp("");

      toast.success(completeRes.message || "Administrator account created successfully. Please sign in.");
      router.push(`/admin/login?email=${encodeURIComponent(normalizedEmail)}`);
    } catch (err: unknown) {
      const msg = getAdminAuthErrorMessage(err, "Unable to complete administrator registration.");
      setServerError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const isExpired = step === "otp" && secondsLeft === 0;

  const headingTitle =
    step === "details"
      ? "Create Admin Account"
      : step === "otp"
      ? "Verify Administrator Email"
      : "Set Admin Password";

  const headingSubtitle =
    step === "details"
      ? "Register the initial verified administrator account for GrowMore"
      : step === "otp"
      ? `Enter the 6-digit code sent to ${email.trim().toLowerCase()}`
      : "Create a strong password to complete administrator registration";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 mb-4 shadow-2xs">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 border border-blue-200 mb-3 block mx-auto w-fit">
          Administrator Onboarding · 2-Minute Email OTP
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{headingTitle}</h1>
        <p className="mt-1 text-sm text-slate-500">{headingSubtitle}</p>
      </div>

      {/* Card */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">
          {/* Stepper Indicator */}
          <div className="mb-6 grid grid-cols-3 gap-2 text-[11px] font-semibold">
            <div
              className={`rounded-lg py-1.5 px-1 text-center border ${
                step === "details"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-blue-50 text-blue-700 border-blue-200"
              }`}
            >
              1. Admin Details
            </div>
            <div
              className={`rounded-lg py-1.5 px-1 text-center border ${
                step === "otp"
                  ? "bg-blue-600 text-white border-blue-600"
                  : step === "password"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-slate-50 text-slate-400 border-slate-200"
              }`}
            >
              2. Verify OTP
            </div>
            <div
              className={`rounded-lg py-1.5 px-1 text-center border ${
                step === "password"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 text-slate-400 border-slate-200"
              }`}
            >
              3. Password
            </div>
          </div>

          {serverError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {step === "details" && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              {/* Full Name */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-name"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="admin-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.fullName) setErrors((p) => ({ ...p, fullName: "" }));
                      if (serverError) setServerError("");
                    }}
                    placeholder="Ananya Sharma"
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-hidden ${
                      errors.fullName
                        ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                        : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                    }`}
                  />
                </div>
                {errors.fullName && <p className="text-xs text-rose-600">{errors.fullName}</p>}
              </div>

              {/* Email */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-signup-email"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="admin-signup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                      if (serverError) setServerError("");
                    }}
                    placeholder="admin@growmore.in"
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-hidden ${
                      errors.email
                        ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                        : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                    }`}
                  />
                </div>
                {errors.email && <p className="text-xs text-rose-600">{errors.email}</p>}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  loading={loading}
                  disabled={loading}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2"
                >
                  Request OTP
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              {/* Countdown Timer Banner */}
              <div
                className={`rounded-xl border p-3.5 flex items-center justify-between text-xs ${
                  isExpired
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : "bg-blue-50 border-blue-200 text-blue-800"
                }`}
              >
                <div className="flex items-center gap-2 font-medium">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>
                    {isExpired ? "OTP expired (2-minute limit reached)" : "Code expires in"}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold">{formatTimer(secondsLeft)}</span>
              </div>

              {/* 6-Digit OTP Input */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-otp"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  6-Digit Verification OTP
                </label>
                <input
                  id="admin-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  disabled={isExpired || loading}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setOtp(digits);
                    if (errors.otp) setErrors((p) => ({ ...p, otp: "" }));
                    if (serverError) setServerError("");
                  }}
                  placeholder="••••••"
                  className={`h-12 w-full rounded-xl border bg-white px-4 text-center font-mono text-xl font-bold tracking-[0.45em] text-slate-900 placeholder-slate-300 transition-all focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-400 ${
                    errors.otp
                      ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                      : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                  }`}
                />
                {errors.otp && <p className="text-xs text-rose-600">{errors.otp}</p>}
              </div>

              <Button
                type="submit"
                loading={loading}
                disabled={isExpired || otp.length !== 6 || loading || resending}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Verify OTP
              </Button>

              {/* Resend OTP & Edit Details */}
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  disabled={loading || resending}
                  onClick={() => {
                    setStep("details");
                    setSecondsLeft(0);
                    setServerError("");
                    setOtp("");
                  }}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-medium cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Edit details
                </button>

                <button
                  type="button"
                  disabled={resending || loading}
                  onClick={() => handleRequestOtp()}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
                  {resending ? "Sending..." : "Resend OTP"}
                </button>
              </div>
            </form>
          )}

          {step === "password" && (
            <form onSubmit={handleCompleteRegistration} className="space-y-4">
              {/* Password */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-signup-password"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="admin-signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                      if (serverError) setServerError("");
                    }}
                    placeholder="Min. 8 chars with upper, lower, number & symbol"
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-hidden ${
                      errors.password
                        ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                        : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-600">{errors.password}</p>}
              </div>

              {/* Confirm Password */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="admin-confirm-password"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-700"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="admin-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) {
                        setErrors((p) => ({ ...p, confirmPassword: "" }));
                      }
                      if (serverError) setServerError("");
                    }}
                    placeholder="Re-enter password"
                    className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-hidden ${
                      errors.confirmPassword
                        ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                        : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-xs text-rose-600">{errors.confirmPassword}</p>
                )}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  loading={loading}
                  disabled={loading}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Admin Registration
                </Button>
              </div>
            </form>
          )}

          {/* Footer link */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2 text-xs text-slate-500">
            <p>
              Already have a verified admin account?{" "}
              <Link
                href="/admin/login"
                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
              >
                Admin Sign In
              </Link>
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to GrowMore
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

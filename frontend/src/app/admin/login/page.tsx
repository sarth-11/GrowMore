"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import { useAuthStore } from "@/store/authStore";
import { adminLogin, getAdminAuthErrorMessage } from "@/lib/adminAuthApi";
import toast from "react-hot-toast";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useAuthHydrated();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    const paramEmail = searchParams.get("email");
    if (paramEmail && !email) {
      setEmail(paramEmail);
    }
  }, [searchParams, email]);

  useEffect(() => {
    if (hydrated && token && user?.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [hydrated, token, user, router]);

  function validate(): boolean {
    const errs: { email?: string; password?: string } = {};
    if (!email.trim()) {
      errs.email = "Administrator email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }

    if (!password) {
      errs.password = "Password is required.";
    } else if (password.length < 6) {
      errs.password = "Password must be at least 6 characters.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await adminLogin({
        email: email.trim().toLowerCase(),
        password,
      });

      const loggedUser = res.data?.user;
      const jwtToken = res.data?.token;

      if (!loggedUser || !jwtToken || loggedUser.role !== "admin") {
        throw new Error("Access denied. Administrator privileges required.");
      }

      setAuth(loggedUser, jwtToken);
      toast.success("Signed in to GrowMore Admin Console");
      router.push("/admin/dashboard");
    } catch (err: unknown) {
      const msg = getAdminAuthErrorMessage(err, "Invalid administrator credentials");
      setServerError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 mb-4 shadow-2xs">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 border border-blue-200 mb-3 block mx-auto w-fit">
          Restricted Access · Platform Governance
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          GrowMore Admin Console
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Sign in with your authorized administrator credentials
        </p>
      </div>

      {/* Login Card */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">
          {serverError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-email"
                className="text-xs font-semibold uppercase tracking-wider text-slate-700"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  id="admin-email"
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

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-password"
                className="text-xs font-semibold uppercase tracking-wider text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                    if (serverError) setServerError("");
                  }}
                  placeholder="••••••••"
                  className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 transition-all focus:outline-hidden ${
                    errors.password
                      ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                      : "border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 transition-colors"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-rose-600">{errors.password}</p>}
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                loading={loading}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2"
              >
                Sign In to Console
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-3 text-xs text-slate-500">
            <p className="text-center">
              First-time admin?{" "}
              <Link
                href="/admin/signup"
                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
              >
                Register with OTP
              </Link>
            </p>
            <div className="flex items-center justify-between pt-1">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-blue-600 transition-colors font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to GrowMore
              </Link>
              <span>RBAC Protected</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}

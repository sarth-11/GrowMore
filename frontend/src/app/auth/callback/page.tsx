"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import api, { getApiErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);

  useEffect(() => {
    const token = searchParams.get("token");
    const error = searchParams.get("error");

    if (error) {
      toast.error(decodeURIComponent(error));
      router.push("/login");
      return;
    }

    if (!token) {
      toast.error("Authentication token missing.");
      router.push("/login");
      return;
    }

    // Set authorization header and fetch user info
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;

    api
      .get("/auth/me")
      .then((res) => {
        const user = res.data?.data;
        if (user) {
          setAuth(user, token);
          toast.success(`Welcome to GrowMore, ${user.name || "Investor"}!`);
          const target =
            user.role === "founder"
              ? "/founder"
              : user.role === "investor"
              ? "/investor"
              : "/admin";
          router.push(target);
        } else {
          toast.error("Failed to retrieve profile");
          router.push("/login");
        }
      })
      .catch((err) => {
        console.error("OAuth profile fetch error:", err);
        toast.error(getApiErrorMessage(err, "Authentication session error"));
        router.push("/login");
      });
  }, [router, searchParams, setAuth]);

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col items-center justify-center px-4">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-8 shadow-sm text-center max-w-sm w-full">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        <h2 className="text-lg font-bold text-[#17294D]">
          Authenticating with GrowMore
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Securing your session and redirecting to your dashboard...
        </p>
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}

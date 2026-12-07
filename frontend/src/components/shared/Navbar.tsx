"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Menu, X } from "lucide-react";

import GrowMoreLogo from "@/components/GrowMoreLogo";
import Button from "@/components/ui/Button";
import { useAuthHydrated } from "@/hooks/useAuthHydrated";
import api from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

function NavbarContent() {
  const { user, clearAuth } = useAuthStore();
  const hydrated = useAuthHydrated();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDashboardRoute =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/founder") ||
    (pathname?.startsWith("/investor") && !pathname?.includes("/onboarding/"));

  if (isDashboardRoute) {
    return null;
  }

  if (!hydrated) {
    return (
      <header className="sticky top-0 z-50 h-20 bg-white/95 backdrop-blur-md border-b border-[#E3E8F0]" />
    );
  }

  async function handleLogout() {
    try {
      await api.post("/auth/logout");
    } catch {
      // Clear local session even if server logout call fails
    }
    clearAuth();
    router.push("/login");
    toast.success("Logged out");
  }

  const dashboardHref =
    user?.role === "founder"
      ? "/founder"
      : user?.role === "investor"
        ? "/investor"
        : "/admin/dashboard";

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E3E8F0] transition-all">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand / Logo */}
        <div className="flex items-center gap-10">
          <GrowMoreLogo href="/" badgeText="Seed" />

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-[#46536A]">
            <Link
              href="/"
              className="text-[#17294D] hover:text-[#2457C5] transition-colors font-semibold"
            >
              Home
            </Link>
            <a href="#how-it-works" className="hover:text-[#2457C5] transition-colors">
              How It Works
            </a>
            <a href="#why-growmore" className="hover:text-[#2457C5] transition-colors">
              Why GrowMore
            </a>
            <a href="#trust" className="hover:text-[#2457C5] transition-colors">
              Verification
            </a>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                href={dashboardHref}
                className="text-sm font-medium text-[#46536A] hover:text-[#17294D] px-3 py-2"
              >
                Dashboard
              </Link>
              <span className="text-sm text-[#64718A] capitalize font-medium bg-[#F5F7FB] px-2.5 py-1 rounded-md border border-[#E3E8F0]">
                {user.name}
              </span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm" className="text-[#46536A] hover:text-[#17294D]">
                  Login
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-[#46536A] hover:text-[#17294D] hover:bg-[#F5F7FB]"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E3E8F0] bg-white px-4 pt-3 pb-6 space-y-3">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-semibold text-[#17294D] hover:bg-[#F5F7FB]"
          >
            Home
          </Link>
          <a
            href="#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-[#46536A] hover:bg-[#F5F7FB]"
          >
            How It Works
          </a>
          <a
            href="#why-growmore"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-[#46536A] hover:bg-[#F5F7FB]"
          >
            Why GrowMore
          </a>
          <a
            href="#trust"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-[#46536A] hover:bg-[#F5F7FB]"
          >
            Verification
          </a>

          <div className="pt-4 border-t border-[#E3E8F0] flex flex-col gap-2">
            {user ? (
              <>
                <Link href={dashboardHref} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Dashboard
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleLogout();
                  }}
                  className="w-full"
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

export default function Navbar() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-50 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200" />
      }
    >
      <NavbarContent />
    </Suspense>
  );
}

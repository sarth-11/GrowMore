import Link from "next/link";
import { TrendingUp, ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-[#17294D] text-[#EAF0FF] border-t border-white/10 pt-16 pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-12 border-b border-white/10">
          
          {/* Col 1: Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2457C5] text-white font-bold">
                <TrendingUp className="h-5 w-5" />
              </div>
              <span className="text-2xl font-bold tracking-tight text-white">
                GrowMore
              </span>
            </Link>
            <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
              India's transparent early-stage startup investment and allocation simulation platform. Connecting visionary founders with qualified angel investors.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400 pt-2">
              <ShieldCheck className="h-4 w-4 text-[#2457C5]" />
              Administrative Verification & Secure Workflows
            </div>
          </div>

          {/* Col 2: Platform */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/campaigns" className="hover:text-white transition-colors">
                  Explore Campaigns
                </Link>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#why-growmore" className="hover:text-white transition-colors">
                  Why GrowMore
                </a>
              </li>
              <li>
                <a href="#trust" className="hover:text-white transition-colors">
                  Verification Process
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: For Users */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Get Started
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/register?role=investor" className="hover:text-white transition-colors">
                  Join as Investor
                </Link>
              </li>
              <li>
                <Link href="/register?role=founder" className="hover:text-white transition-colors">
                  Raise as Founder
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Account Login
                </Link>
              </li>
              <li>
                <Link href="/verify-email" className="hover:text-white transition-colors">
                  Verify Email
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal / Compliance */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
              Legal & Disclosures
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <span className="cursor-pointer hover:text-white transition-colors">
                  Terms of Service
                </span>
              </li>
              <li>
                <span className="cursor-pointer hover:text-white transition-colors">
                  Privacy Policy
                </span>
              </li>
              <li>
                <span className="cursor-pointer hover:text-white transition-colors">
                  Risk Disclosure
                </span>
              </li>
              <li>
                <span className="cursor-pointer hover:text-white transition-colors">
                  Simulated Allocation Notice
                </span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar: Copyright & Admin Link */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>© 2026 GrowMore Technologies Private Limited. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-4">
            <span>
              Designed for transparent startup fundraising &amp; simulated commitment workflows.
            </span>
            <span className="hidden sm:inline text-white/20">·</span>
            <Link
              href="/admin/login"
              className="text-slate-400 hover:text-white transition-colors underline-offset-4 hover:underline"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { TrendingUp } from "lucide-react";

interface GrowMoreLogoProps {
  href?: string;
  collapsed?: boolean;
  badgeText?: string;
  dark?: boolean;
  onClick?: () => void;
  className?: string;
}

export function GrowMoreLogo({
  href = "/",
  collapsed = false,
  badgeText,
  dark = false,
  onClick,
  className = "",
}: GrowMoreLogoProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`group inline-flex items-center gap-2.5 min-w-0 ${className}`.trim()}
    >
      <span
        className={`rounded-xl p-2 flex items-center justify-center shrink-0 transition-colors duration-200 ${
          dark
            ? "bg-blue-600 text-white group-hover:bg-blue-500"
            : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white"
        }`}
      >
        <TrendingUp className="w-5 h-5 transition-colors duration-200" />
      </span>

      {!collapsed && (
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className={`text-xl font-bold tracking-tight transition-colors duration-200 truncate ${
              dark
                ? "text-white group-hover:text-blue-300"
                : "text-slate-900 group-hover:text-blue-600"
            }`}
          >
            GrowMore
          </span>
          {badgeText && (
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors duration-200 ${
                dark
                  ? "bg-white/10 text-blue-200 border border-white/15"
                  : "bg-blue-50 text-blue-700 border border-blue-200 group-hover:bg-blue-100"
              }`}
            >
              {badgeText}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}

export default GrowMoreLogo;

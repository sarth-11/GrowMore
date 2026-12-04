"use client";

import { cn } from "@/lib/utils";
import {
  type ButtonHTMLAttributes,
  forwardRef,
} from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "navy";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

const variants = {
  primary:
    "bg-[#2457C5] text-white hover:bg-[#1D46A3] shadow-sm border border-transparent font-medium",
  secondary:
    "bg-[#17294D] text-white hover:bg-[#111F3A] shadow-sm border border-transparent font-medium",
  navy:
    "bg-[#17294D] text-white hover:bg-[#2457C5] shadow-sm border border-transparent font-medium",
  outline:
    "border border-[#E3E8F0] bg-white text-[#17294D] hover:bg-[#F5F7FB] hover:border-[#CBD5E1] font-medium shadow-2xs",
  ghost:
    "border border-transparent bg-transparent text-[#46536A] hover:bg-[#EAF0FF] hover:text-[#2457C5] font-medium",
  danger:
    "bg-red-600 text-white hover:bg-red-700 border border-transparent font-medium",
};

const sizes = {
  sm: "px-3.5 py-1.5 text-xs rounded-md",
  md: "px-4 py-2 text-sm rounded-lg",
  lg: "px-6 py-3 text-base rounded-lg",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium cursor-pointer",
        "transition-all duration-150 ease-in-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457C5] focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        "active:scale-[0.98]",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
);

Button.displayName = "Button";

export default Button;

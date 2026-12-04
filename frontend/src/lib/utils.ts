import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const CRORE_THRESHOLD = 10_000_000;
const LAKH_THRESHOLD = 100_000;

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatCompactInr(amount: number): string {
  const numericAmount = Number.isFinite(amount) ? amount : 0;
  if (numericAmount >= CRORE_THRESHOLD) {
    return `₹${(numericAmount / CRORE_THRESHOLD).toFixed(2)} Cr`;
  }
  if (numericAmount >= LAKH_THRESHOLD) {
    return `₹${(numericAmount / LAKH_THRESHOLD).toFixed(2)} L`;
  }
  return `₹${numericAmount.toLocaleString("en-IN")}`;
}

export function formatInrCurrency(amount: number): string {
  const numericAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(numericAmount);
}

export function calculateFundingProgress(raisedAmount: number, targetAmount: number): number {
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return 0;
  }
  const safeRaised = Number.isFinite(raisedAmount) ? Math.max(0, raisedAmount) : 0;
  return Math.min(Math.round((safeRaised / targetAmount) * 100), 100);
}

export function formatDisplayDate(dateValue?: string | null): string {
  if (!dateValue) {
    return "—";
  }
  const parsedDate = new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) {
    return dateValue;
  }
  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDisplayDateTime(dateValue?: string | null): string {
  if (!dateValue) {
    return "—";
  }
  const parsedDate = new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) {
    return dateValue;
  }
  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

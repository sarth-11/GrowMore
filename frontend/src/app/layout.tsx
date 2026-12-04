import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/shared/Navbar";
import { Toaster } from "react-hot-toast";

const geist = Geist({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GrowMore – Equity Crowdfunding for Indian Startups",
  description:
    "Connect founders with investors on India's early-stage equity crowdfunding platform.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={geist.className}>
        <Navbar />
        <main className="min-h-screen bg-slate-50">{children}</main>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}

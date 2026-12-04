"use client";

import { usePathname } from "next/navigation";
import AdminLayout from "@/components/admin/layout/AdminLayout";

const PUBLIC_OR_REDIRECT_ADMIN_PATHS = new Set(["/admin", "/admin/login", "/admin/signup"]);

export default function AdminSectionLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (PUBLIC_OR_REDIRECT_ADMIN_PATHS.has(pathname)) {
    return <>{children}</>;
  }

  return <AdminLayout>{children}</AdminLayout>;
}

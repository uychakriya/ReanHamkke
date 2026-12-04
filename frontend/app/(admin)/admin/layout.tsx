import type { Metadata } from "next";
import { AdminShell } from "@/components/shell/admin-shell";

export const metadata: Metadata = { title: "Admin Portal" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

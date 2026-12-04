"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { AdminTopbarActions } from "./topbar";
import { AppShell, SidebarFooterCard, type NavSection } from "./app-shell";
import { RequireAuth } from "./route-guard";

const sections: NavSection[] = [
  { items: [{ key: "dashboard", href: "/admin", label: "Dashboard", match: (p) => p === "/admin" }] },
  { heading: "People", items: [{ key: "users", href: "/admin/users", label: "Users" }] },
  {
    heading: "Content",
    items: [
      { key: "languages", href: "/admin/languages", label: "Languages and levels" },
      { key: "paths", href: "/admin/learning-paths", label: "Learning paths" },
      { key: "courses", href: "/admin/courses", label: "Courses" },
      { key: "lessons", href: "/admin/lessons", label: "Lessons" },
      { key: "quizzes", href: "/admin/quizzes", label: "Exercises and quizzes" },
      { key: "vocabulary", href: "/admin/vocabulary", label: "Vocabulary" },
      { key: "books", href: "/admin/books", label: "Books" },
      { key: "media", href: "/admin/media", label: "Media library" },
    ],
  },
  {
    heading: "System",
    items: [
      { key: "ai", href: "/admin/ai", label: "AI configuration" },
      { key: "notifications", href: "/admin/notifications", label: "Email notifications" },
      { key: "reports", href: "/admin/reports", label: "Reports" },
    ],
  },
];

function AdminFooter() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <SidebarFooterCard>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-[13px]">
          <p className="truncate font-bold text-ink">Admin: {user?.displayName}</p>
          <Link href="/dashboard" className="focus-ring rounded text-text hover:text-ink hover:underline">
            View Learner Portal →
          </Link>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
          className="focus-ring -mr-1 grid size-7 shrink-0 place-items-center rounded-lg text-text-muted hover:bg-pale hover:text-ink"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="size-3.5" aria-hidden />
        </button>
      </div>
    </SidebarFooterCard>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth role="ADMIN">
      <AppShell
        sections={sections}
        logoHref="/admin"
        logoSubtitle="Admin Portal"
        footer={<AdminFooter />}
        topBar={<AdminTopbarActions />}
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}

"use client";

import Link from "next/link";
import { BookOpen, CircleCheck, CreditCard, FileText, House, Library, LogOut, Newspaper } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { LearnerTopbarActions } from "./topbar";
import { TutorLauncher, TutorPanel } from "@/components/tutor/tutor-panel";
import { TutorProvider } from "@/components/tutor/tutor-provider";
import { AppShell, SidebarFooterCard, type NavSection } from "./app-shell";
import { RequireAuth } from "./route-guard";

const sections: NavSection[] = [
  {
    items: [
      { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: House },
      {
        key: "paths",
        href: "/learning-paths",
        label: "Learning paths",
        icon: BookOpen,
        match: (p) => p.startsWith("/learning-paths") || p.startsWith("/courses"),
      },
      { key: "grammar", href: "/grammar", label: "Grammar", labelKo: "문법", icon: FileText },
      { key: "vocabulary", href: "/vocabulary", label: "Vocabulary", labelKo: "어휘", icon: CreditCard },
      { key: "reading", href: "/reading", label: "Reading", labelKo: "읽기", icon: Newspaper },
      { key: "books", href: "/books", label: "Books", labelKo: "책", icon: Library },
      {
        key: "quizzes",
        href: "/quizzes",
        label: "Quizzes",
        icon: CircleCheck,
        match: (p) => p.startsWith("/quizzes") || /^\/lessons\/[^/]+\/practice/.test(p),
      },
    ],
  },
];

function LearnerFooter() {
  const { user, isAdmin, logout } = useAuth();
  const router = useRouter();
  return (
    <SidebarFooterCard>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href="/profile" className="focus-ring block truncate rounded text-[13px] font-bold text-ink hover:underline">
            {user?.displayName}
          </Link>
          {isAdmin ? (
            <Link href="/admin" className="focus-ring rounded hover:text-ink hover:underline">
              Switch to Admin Portal →
            </Link>
          ) : (
            <Link href="/profile" className="focus-ring rounded hover:text-ink hover:underline">
              Profile and settings
            </Link>
          )}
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

export function LearnerShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <TutorProvider>
        <AppShell
          sections={sections}
          logoHref="/dashboard"
          footer={<LearnerFooter />}
          topBar={<LearnerTopbarActions />}
          aside={
            <>
              <TutorPanel />
              <TutorLauncher />
            </>
          }
        >
          {children}
        </AppShell>
      </TutorProvider>
    </RequireAuth>
  );
}

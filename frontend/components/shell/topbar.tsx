"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Bell,
  BellOff,
  BookOpenCheck,
  Bot,
  CreditCard,
  FilePen,
  GraduationCap,
  LogOut,
  Mail,
  RotateCcw,
  Shield,
  Target,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/common/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAdminDashboard } from "@/lib/api/admin";
import { useEmailStatus } from "@/lib/api/notifications";
import { useDashboard } from "@/lib/api/progress";
import { useAiStatus } from "@/lib/api/tutor";
import type { AdminDashboardDto, AiStatusDto, DashboardDto, EmailStatus } from "@/lib/api/types";
import { useMe } from "@/lib/api/users";
import { cn } from "@/lib/utils";

/*
 * Top-right actions for both portals: notifications, light/dark mode, profile.
 * Notifications are reminders derived from stored data (there is no separate notifications API):
 * learners from GET /users/me/dashboard, admins from the admin dashboard, email status and AI status.
 */

type Reminder = { id: string; icon: LucideIcon; title: string; detail: string; href: string };

// ---------- Reminder builders ----------

function learnerReminders(d: DashboardDto): Reminder[] {
  const today = new Date().toISOString().slice(0, 10);
  const list: Reminder[] = [];
  if (d.vocabularyDue > 0) {
    list.push({
      id: `vocab:${today}:${d.vocabularyDue}`,
      icon: CreditCard,
      title: `${d.vocabularyDue} ${d.vocabularyDue === 1 ? "word is" : "words are"} due for review`,
      detail: "Reviewing now keeps them in memory longer.",
      href: "/vocabulary",
    });
  }
  const left = d.dailyGoal.goalMinutes - d.dailyGoal.minutesToday;
  if (left > 0) {
    list.push({
      id: `goal:${today}`,
      icon: Target,
      title: `${left} ${left === 1 ? "minute" : "minutes"} left on today's goal`,
      detail: d.continueLearning ? `Continue “${d.continueLearning.lessonTitle}”.` : "Any lesson or review counts.",
      href: d.continueLearning ? `/lessons/${d.continueLearning.lessonId}` : "/learning-paths",
    });
  }
  const failed = d.recentQuizResults.find((r) => !r.passed);
  if (failed) {
    list.push({
      id: `retry:${failed.attemptId}`,
      icon: RotateCcw,
      title: `Retry “${failed.title}”`,
      detail: `You scored ${failed.score}%. The pass mark is ${failed.passMark}%.`,
      href: failed.quizId ? `/quizzes/${failed.quizId}` : failed.lessonId ? `/lessons/${failed.lessonId}/practice` : "/quizzes",
    });
  }
  const rec = d.recommendedNext;
  if (rec) {
    list.push({
      id: `rec:${rec.type}:${rec.lessonId ?? rec.quizId ?? rec.title}`,
      icon: BookOpenCheck,
      title: rec.title,
      detail: rec.reason,
      href: rec.lessonId ? `/lessons/${rec.lessonId}` : rec.quizId ? `/quizzes/${rec.quizId}` : "/learning-paths",
    });
  }
  return list;
}

function adminReminders(d: AdminDashboardDto | undefined, email: EmailStatus | undefined, ai: AiStatusDto | undefined): Reminder[] {
  const list: Reminder[] = [];
  if (email && !email.configured) {
    list.push({
      id: "email:not-configured",
      icon: Mail,
      title: "Email sending isn't set up",
      detail: "Reminder and password-reset emails won't be sent until the mail settings are added.",
      href: "/admin/notifications",
    });
  }
  if (ai && (!ai.enabled || ai.devAdapter)) {
    list.push({
      id: `ai:${ai.enabled ? "dev" : "off"}`,
      icon: Bot,
      title: ai.enabled ? "AI Tutor is using the development adapter" : "AI Tutor is off or unreachable",
      detail: ai.enabled
        ? "Answers come from lesson content only. Connect an AI model for full explanations."
        : "Learners can't ask the tutor right now. Check the AI service and settings.",
      href: "/admin/ai",
    });
  }
  if (d && d.lessonsDraft > 0) {
    list.push({
      id: `drafts:${d.lessonsDraft}`,
      icon: FilePen,
      title: `${d.lessonsDraft} ${d.lessonsDraft === 1 ? "lesson is" : "lessons are"} still a draft`,
      detail: "Learners can't see drafts. Finish and publish them when they're ready.",
      href: "/admin/lessons?status=DRAFT",
    });
  }
  const weak = d?.weakTopics.find((t) => t.missRate >= 40 && t.attempts >= 3);
  if (weak) {
    list.push({
      id: `weak:${weak.topic}:${Math.round(weak.missRate)}`,
      icon: TriangleAlert,
      title: `Learners are struggling with “${weak.topic}”`,
      detail: `Missed ${Math.round(weak.missRate)}% of the time across ${weak.attempts} attempts. A revision lesson may help.`,
      href: "/admin/reports",
    });
  }
  return list;
}

// ---------- "Seen" state, per account, kept in this browser ----------

const SEEN_EVENT = "rh:reminders-seen";

function readSeen(key: string): string {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function subscribeSeen(onChange: () => void) {
  window.addEventListener(SEEN_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SEEN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// ---------- Bell ----------

function NotificationBell({
  reminders,
  status,
  enabled,
  seenKey,
  settingsHref,
  emptyText,
  offText,
}: {
  reminders: Reminder[];
  status: "loading" | "error" | "ready";
  enabled: boolean;
  seenKey: string;
  settingsHref: string;
  emptyText: string;
  offText?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const seenRaw = useSyncExternalStore(subscribeSeen, () => readSeen(seenKey), () => "[]");
  const seen = useMemo(() => new Set<string>(JSON.parse(seenRaw) as string[]), [seenRaw]);
  const unread = enabled ? reminders.filter((r) => !seen.has(r.id)).length : 0;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && enabled && reminders.length) {
      try {
        localStorage.setItem(seenKey, JSON.stringify(reminders.map((r) => r.id)));
        window.dispatchEvent(new Event(SEEN_EVENT));
      } catch {
        /* storage unavailable */
      }
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
          title="Notifications"
          className="focus-ring relative grid size-10 shrink-0 place-items-center rounded-full border border-sky bg-surface text-ink transition-colors hover:bg-pale"
        >
          {enabled ? <Bell className="size-[18px]" aria-hidden /> : <BellOff className="size-[18px]" aria-hidden />}
          {unread > 0 ? (
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] leading-[18px] font-bold text-surface"
            >
              {unread}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[340px] overflow-hidden p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="flex items-center justify-between border-b border-sky px-4 py-3">
          <p className="text-[14px] font-bold text-ink">Notifications</p>
          <Link href={settingsHref} onClick={() => setOpen(false)} className="focus-ring rounded text-[12px] text-link hover:underline">
            Settings
          </Link>
        </div>
        {!enabled ? (
          <p className="px-4 py-6 text-[13px] text-text-muted">{offText}</p>
        ) : status === "loading" ? (
          <p className="px-4 py-6 text-[13px] text-text-muted">Loading…</p>
        ) : status === "error" && reminders.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-text-muted">Couldn&apos;t load notifications. Try again in a moment.</p>
        ) : reminders.length === 0 ? (
          <p className="px-4 py-6 text-[13px] text-text-muted">{emptyText}</p>
        ) : (
          // Every row is the same height: title on one line, detail on one line, longer text ends in "…".
          // Hovering shows the full text. Shows about 5 rows, then scrolls.
          <ul className="max-h-[332px] divide-y divide-sky overflow-y-auto">
            {reminders.map((r) => {
              const Icon = r.icon;
              return (
                <li key={r.id}>
                  <Link
                    href={r.href}
                    onClick={() => setOpen(false)}
                    title={`${r.title}\n${r.detail}`}
                    className="group flex h-16 items-center gap-3 px-4 outline-none hover:bg-pale/60 focus-visible:bg-pale/60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full border border-sky bg-surface text-ink group-hover:border-brand-soft">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] leading-5 font-bold text-ink">{r.title}</span>
                      <span className="block truncate text-[12px] leading-5 text-text-muted">{r.detail}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function LearnerNotifications() {
  const { user } = useAuth();
  const me = useMe();
  const dashboard = useDashboard();
  const enabled = (me.data ?? user)?.notificationsEnabled ?? true;
  const reminders = useMemo(() => (dashboard.data ? learnerReminders(dashboard.data) : []), [dashboard.data]);
  return (
    <NotificationBell
      reminders={reminders}
      status={dashboard.isLoading ? "loading" : dashboard.isError ? "error" : "ready"}
      enabled={enabled}
      seenKey={`rh.remindersSeen.${user?.id ?? 0}`}
      settingsHref="/profile"
      emptyText="You're all caught up. Nothing is waiting for you."
      offText={
        <>
          Notifications are turned off. You can turn them on in{" "}
          <Link href="/profile" className="text-link hover:underline">
            Profile and settings
          </Link>
          .
        </>
      }
    />
  );
}

function AdminNotifications() {
  const { user } = useAuth();
  const dashboard = useAdminDashboard();
  const email = useEmailStatus();
  const ai = useAiStatus();
  const reminders = useMemo(() => adminReminders(dashboard.data, email.data, ai.data), [dashboard.data, email.data, ai.data]);
  const loading = dashboard.isLoading || email.isLoading || ai.isLoading;
  const error = dashboard.isError && email.isError && ai.isError;
  return (
    <NotificationBell
      reminders={reminders}
      status={loading ? "loading" : error ? "error" : "ready"}
      enabled
      seenKey={`rh.adminRemindersSeen.${user?.id ?? 0}`}
      settingsHref="/admin/notifications"
      emptyText="Everything looks good. No drafts waiting, email and the AI Tutor are set up."
    />
  );
}

// ---------- Profile ----------

function ProfileMenu({ portal }: { portal: "learner" | "admin" }) {
  const { user, isAdmin, logout } = useAuth();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Your profile"
          title={user?.displayName ?? "Your profile"}
          className="focus-ring shrink-0 rounded-full transition-opacity hover:opacity-90"
        >
          <UserAvatar name={user?.displayName} url={user?.avatarUrl} size={40} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60">
        <DropdownMenuLabel className="flex items-center gap-3 font-normal">
          <UserAvatar name={user?.displayName} url={user?.avatarUrl} size={40} />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold text-ink">{user?.displayName}</span>
            <span className="block truncate text-[12px] text-text-muted">{user?.email}</span>
            {portal === "admin" ? <span className="mt-0.5 block text-[11px] font-bold tracking-wide text-link uppercase">Admin</span> : null}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound aria-hidden /> Profile and settings
          </Link>
        </DropdownMenuItem>
        {portal === "admin" ? (
          <DropdownMenuItem asChild>
            <Link href="/dashboard">
              <GraduationCap aria-hidden /> Switch to Learner Portal
            </Link>
          </DropdownMenuItem>
        ) : isAdmin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <Shield aria-hidden /> Switch to Admin Portal
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          <LogOut aria-hidden /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Learner portal: notifications, light/dark mode, profile. */
export function LearnerTopbarActions({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <LearnerNotifications />
      <ThemeToggle />
      <ProfileMenu portal="learner" />
    </div>
  );
}

/** Admin portal: notifications, light/dark mode, profile. */
export function AdminTopbarActions({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <AdminNotifications />
      <ThemeToggle />
      <ProfileMenu portal="admin" />
    </div>
  );
}

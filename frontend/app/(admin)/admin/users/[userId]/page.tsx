"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAdminUser, useSetUserActive, useSetUserRoles } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { Role } from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-sky py-3 text-[14px] last:border-0">
      <dt className="text-text-muted">{label}</dt>
      <dd className="text-right font-bold text-ink">{children}</dd>
    </div>
  );
}

export default function AdminUserDetailPage() {
  const params = useParams<{ userId: string }>();
  const id = Number(params.userId);
  const { user: me } = useAuth();
  const user = useAdminUser(id);
  const setActive = useSetUserActive();
  const setRoles = useSetUserRoles();

  if (user.isLoading) return <PageSkeleton />;
  if (user.error || !user.data) return <ErrorState error={user.error} onRetry={() => user.refetch()} title="We couldn't load this user" />;

  const u = user.data;
  const isSelf = u.id === me?.id;
  const isAdmin = u.roles.includes("ADMIN");

  const toggleAdmin = () => {
    if (!window.confirm(isAdmin ? `Remove the admin role from ${u.displayName}?` : `Make ${u.displayName} an admin?`)) return;
    const roles: Role[] = isAdmin ? u.roles.filter((r) => r !== "ADMIN") : [...u.roles, "ADMIN"];
    setRoles.mutate(
      { id: u.id, roles: roles.length ? roles : ["USER"] },
      { onSuccess: () => toast.success("Roles updated"), onError: (e) => toast.error(errorMessage(e)) },
    );
  };
  const toggleActive = () => {
    if (!window.confirm(u.active ? `Deactivate ${u.displayName}? They won't be able to sign in.` : `Activate ${u.displayName}?`)) return;
    setActive.mutate(
      { id: u.id, active: !u.active },
      { onSuccess: () => toast.success(u.active ? "Account deactivated" : "Account activated"), onError: (e) => toast.error(errorMessage(e)) },
    );
  };

  return (
    <div className="mx-auto max-w-[900px]">
      <nav aria-label="Breadcrumb" className="mb-2 text-[13px] text-text-muted">
        <Link href="/admin/users" className="hover:text-ink hover:underline">
          Users
        </Link>{" "}
        › {u.displayName}
      </nav>
      <PageHeader
        title={u.displayName}
        description={u.email}
        actions={
          <>
            <Button variant="outline" disabled={isSelf || setRoles.isPending} onClick={toggleAdmin}>
              {isAdmin ? "Remove admin" : "Make admin"}
            </Button>
            <Button variant={u.active ? "destructive" : "outline"} disabled={isSelf || setActive.isPending} onClick={toggleActive}>
              {u.active ? "Deactivate" : "Activate"}
            </Button>
          </>
        }
      />
      <div className="grid gap-5 md:grid-cols-2">
        <SectionCard aria-labelledby="acct-h">
          <h2 id="acct-h" className="text-[16px] font-bold text-ink">
            Account
          </h2>
          <dl className="mt-2">
            <Row label="Status">
              <Badge variant={u.active ? "pale" : "cream"}>{u.active ? "Active" : "Deactivated"}</Badge>
            </Row>
            <Row label="Roles">{u.roles.map((r) => (r === "ADMIN" ? "Admin" : "Learner")).join(", ")}</Row>
            <Row label="Joined">{formatDate(u.createdAt, { year: "numeric", month: "short", day: "numeric" })}</Row>
            <Row label="Last active">{u.lastActiveAt ? formatDateTime(u.lastActiveAt) : "Never"}</Row>
            <Row label="User ID">{u.id}</Row>
          </dl>
        </SectionCard>
        <SectionCard aria-labelledby="learn-h">
          <h2 id="learn-h" className="text-[16px] font-bold text-ink">
            Learning
          </h2>
          <dl className="mt-2">
            <Row label="Lessons completed">{u.completedLessons}</Row>
            <Row label="Current language">{u.currentLanguageCode ? u.currentLanguageCode.toUpperCase() : "Not chosen"}</Row>
            <Row label="Current level">{u.currentLevelCode ?? "—"}</Row>
            <Row label="Daily goal">{u.dailyGoalMinutes} min</Row>
            <Row label="Notifications">{u.notificationsEnabled ? "On" : "Off"}</Row>
          </dl>
        </SectionCard>
      </div>
      {isSelf ? <p className="mt-4 text-[13px] text-text-muted">This is your own account, so its role and status can&apos;t be changed here.</p> : null}
    </div>
  );
}

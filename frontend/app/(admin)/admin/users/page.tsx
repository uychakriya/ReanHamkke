"use client";

import { UserAvatar } from "@/components/common/user-avatar";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, Pagination, TableShell } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminUsers, useSetUserActive, useSetUserRoles } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminUserDto, Role } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

type Pending = { kind: "active"; user: AdminUserDto } | { kind: "admin"; user: AdminUserDto } | null;

export default function AdminUsersPage() {
  return (
    <Suspense>
      <UsersContent />
    </Suspense>
  );
}

function UsersContent() {
  const params = useSearchParams();
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [role, setRole] = useState(() => params.get("role") ?? "");
  const [active, setActive] = useState(() => params.get("active") ?? "");
  const [page, setPage] = useState(0);
  const users = useAdminUsers({ q: q.trim() || undefined, role: role || undefined, active: active || undefined, page });
  const setUserActive = useSetUserActive();
  const setRoles = useSetUserRoles();
  const [pending, setPending] = useState<Pending>(null);

  const confirm = () => {
    if (!pending) return;
    const u = pending.user;
    if (pending.kind === "active") {
      setUserActive.mutate(
        { id: u.id, active: !u.active },
        {
          onSuccess: () => {
            toast.success(`${u.displayName} ${u.active ? "deactivated" : "activated"}`);
            setPending(null);
          },
          onError: (e) => toast.error(errorMessage(e)),
        },
      );
    } else {
      const isAdmin = u.roles.includes("ADMIN");
      const roles: Role[] = isAdmin ? u.roles.filter((r) => r !== "ADMIN") : [...u.roles, "ADMIN"];
      setRoles.mutate(
        { id: u.id, roles: roles.length ? roles : ["USER"] },
        {
          onSuccess: () => {
            toast.success(`${u.displayName} ${isAdmin ? "is no longer an admin" : "is now an admin"}`);
            setPending(null);
          },
          onError: (e) => toast.error(errorMessage(e)),
        },
      );
    }
  };

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };

  return (
    <div>
      <PageHeader title="Users" description="Search accounts, activate or deactivate them, and manage the admin role." />
      <FilterBar>
        <Field label="Search" htmlFor="user-q" className="sm:w-72">
          <Input id="user-q" type="search" placeholder="Name or email…" value={q} onChange={(e) => reset(setQ)(e.target.value)} />
        </Field>
        <Field label="Role" htmlFor="user-role" className="sm:w-40">
          <NativeSelect id="user-role" value={role} onChange={(e) => reset(setRole)(e.target.value)}>
            <option value="">Any role</option>
            <option value="USER">Learner</option>
            <option value="ADMIN">Admin</option>
          </NativeSelect>
        </Field>
        <Field label="Account" htmlFor="user-active" className="sm:w-40">
          <NativeSelect id="user-active" value={active} onChange={(e) => reset(setActive)(e.target.value)}>
            <option value="">Any</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </NativeSelect>
        </Field>
      </FilterBar>

      {users.isLoading ? (
        <CardSkeleton lines={6} />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => users.refetch()} />
      ) : !users.data || users.data.content.length === 0 ? (
        <EmptyState title="No users found" description="Try a different search or filter." />
      ) : (
        <>
          <TableShell>
            <Table>
              <TableHeader>
                <TableRow className="text-[12px] uppercase">
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Lessons done</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.data.content.map((u) => {
                  const isSelf = u.id === me?.id;
                  const isAdmin = u.roles.includes("ADMIN");
                  return (
                    <TableRow key={u.id} className="text-[14px]">
                      <TableCell className="pl-5">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={u.displayName} url={u.avatarUrl} size={36} />
                          <div className="min-w-0">
                            <Link href={`/admin/users/${u.id}`} className="focus-ring rounded font-bold text-ink hover:underline">
                              {u.displayName}
                            </Link>
                            <p className="text-[12px] text-text-muted">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {u.roles.map((r) => (
                            <Badge key={r} variant={r === "ADMIN" ? "sky" : "pale"}>
                              {r === "ADMIN" ? "Admin" : "Learner"}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.active ? "pale" : "cream"}>{u.active ? "Active" : "Deactivated"}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{u.completedLessons}</TableCell>
                      <TableCell className="text-text-muted">{u.lastActiveAt ? formatDate(u.lastActiveAt) : "Never"}</TableCell>
                      <TableCell className="text-text-muted">{formatDate(u.createdAt, { year: "numeric", month: "short", day: "numeric" })}</TableCell>
                      <TableCell className="pr-5">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSelf}
                            title={isSelf ? "You can't change your own admin role" : undefined}
                            onClick={() => setPending({ kind: "admin", user: u })}
                          >
                            {isAdmin ? "Remove admin" : "Make admin"}
                          </Button>
                          <Button
                            variant={u.active ? "destructive" : "outline"}
                            size="sm"
                            disabled={isSelf}
                            title={isSelf ? "You can't deactivate yourself" : undefined}
                            onClick={() => setPending({ kind: "active", user: u })}
                          >
                            {u.active ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableShell>
          <Pagination page={users.data.page} totalPages={users.data.totalPages} totalElements={users.data.totalElements} onPage={setPage} />
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={
          pending?.kind === "active"
            ? `${pending.user.active ? "Deactivate" : "Activate"} ${pending.user.displayName}?`
            : pending
              ? `${pending.user.roles.includes("ADMIN") ? "Remove admin role from" : "Make"} ${pending.user.displayName}${pending.user.roles.includes("ADMIN") ? "" : " an admin"}?`
              : ""
        }
        description={
          pending?.kind === "active"
            ? pending.user.active
              ? "They won't be able to sign in until reactivated. Their progress is kept."
              : "They'll be able to sign in again."
            : "Admins can edit and publish all content and manage every account."
        }
        confirmLabel="Confirm"
        destructive={pending?.kind === "active" && pending.user.active}
        pending={setUserActive.isPending || setRoles.isPending}
        onConfirm={confirm}
      />
    </div>
  );
}

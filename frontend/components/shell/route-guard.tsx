"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";

function FullPageLoader() {
  return (
    <div className="grid min-h-dvh place-items-center bg-app-gradient" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-ink">
        <span className="size-3 animate-pulse rounded-full bg-brand" aria-hidden />
        Loading your space…
      </div>
    </div>
  );
}

/** UI-only guard: the backend enforces auth and roles on every request too. */
export function RequireAuth({ children, role }: { children: React.ReactNode; role?: "ADMIN" }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status !== "authenticated" || !user) return <FullPageLoader />;

  if (role && !user.roles.includes(role)) {
    return (
      <div className="grid min-h-dvh place-items-center bg-app-gradient px-4">
        <div className="max-w-md rounded-2xl border border-sky bg-surface p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 size-8 text-ink" aria-hidden />
          <h1 className="text-xl font-bold text-ink">Admins only</h1>
          <p className="mt-2 text-sm text-text-muted">
            The Admin Portal is for teachers and administrators. Your account doesn&apos;t have the admin role.
          </p>
          <Button asChild className="mt-5">
            <Link href="/dashboard">Back to my dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

/** For /login, /register: signed-in users are sent to their dashboard. */
export function RedirectIfAuthenticated({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status === "authenticated") {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    }
  }, [status, router]);
  if (status === "authenticated") return <FullPageLoader />;
  return <>{children}</>;
}

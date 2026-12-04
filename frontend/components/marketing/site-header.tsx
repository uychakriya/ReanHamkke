"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  { href: "#path", label: "The path" },
  { href: "#letters", label: "Letters" },
  { href: "#reading", label: "Reading" },
  { href: "#tutor", label: "AI Tutor" },
  { href: "#teachers", label: "For teachers" },
];

export function SiteHeader() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return (
    <header className="sticky top-0 z-40 border-b border-sky bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-[74px] max-w-[1232px] items-center justify-between gap-4 px-4">
        <Logo size={48} wordmarkClassName="text-xl" />
        <nav aria-label="Page sections" className="hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="focus-ring rounded text-[14px] text-text hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!signedIn ? (
            <Link href="/login" className="focus-ring hidden rounded-full px-4 py-2 text-[14px] font-bold text-ink hover:bg-pale sm:inline-block">
              Log in
            </Link>
          ) : null}
          <Link
            href={signedIn ? "/dashboard" : "/register"}
            className="focus-ring inline-flex h-11 items-center rounded-full bg-brand-soft px-[22px] text-[14px] font-bold text-ink transition-colors hover:bg-brand/45"
          >
            {signedIn ? "Go to dashboard" : "Start learning"}
          </Link>
        </div>
      </div>
    </header>
  );
}

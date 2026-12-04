"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Menu } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type NavItem = {
  key: string;
  href: string;
  label: string;
  labelKo?: string;
  icon?: LucideIcon;
  match?: (pathname: string) => boolean;
};
export type NavSection = { heading?: string; items: NavItem[] };

// Pages can override which nav item is highlighted (e.g. a grammar lesson highlights "Grammar 문법").
const NavOverrideContext = createContext<(key: string | null) => void>(() => {});
export function useNavOverride(key: string | null | undefined) {
  const set = useContext(NavOverrideContext);
  useEffect(() => {
    set(key ?? null);
    return () => set(null);
  }, [key, set]);
}

function SidebarNav({
  sections,
  activeKey,
  onNavigate,
}: {
  sections: NavSection[];
  activeKey: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {sections.map((section, si) => (
        <div key={si} className="flex flex-col gap-1.5">
          {section.heading ? (
            <p className="px-3 pb-1 text-[11px] font-bold tracking-wide text-text uppercase">{section.heading}</p>
          ) : null}
          <ul className="flex flex-col gap-1.5">
            {section.items.map((item) => {
              const active = item.key === activeKey;
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "focus-ring flex h-[38px] items-center gap-3 rounded-xl px-3 text-[14px] transition-colors",
                      active ? "bg-brand-soft font-bold text-ink" : "text-text hover:bg-pale hover:text-ink",
                    )}
                  >
                    {Icon ? <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden /> : null}
                    <span>
                      {item.label}
                      {item.labelKo ? (
                        <>
                          {" "}
                          <span lang="ko">{item.labelKo}</span>
                        </>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({
  sections,
  footer,
  logoSubtitle,
  logoHref,
  children,
  aside,
  mainClassName,
  topBar,
}: {
  sections: NavSection[];
  footer: React.ReactNode;
  logoSubtitle?: string;
  logoHref: string;
  children: React.ReactNode;
  /** Rendered after main (floating tutor button / panel). */
  aside?: React.ReactNode;
  mainClassName?: string;
  /** Top-right actions (notifications, theme, profile). When set, the sidebar theme toggle is dropped. */
  topBar?: React.ReactNode;
}) {
  const pathname = usePathname();
  const [override, setOverride] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const all = sections.flatMap((s) => s.items);
  const matched =
    all.find((i) => i.match?.(pathname)) ??
    [...all].sort((a, b) => b.href.length - a.href.length).find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const activeKey = override ?? matched?.key ?? null;

  const sidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col px-4 pt-6 pb-6">
      <div className="mb-7 flex items-start justify-between gap-2 px-2">
        <Logo href={logoHref} subtitle={logoSubtitle} />
        {topBar ? null : <ThemeToggle className="size-9" />}
      </div>
      <div className="flex-1 overflow-y-auto">
        <SidebarNav sections={sections} activeKey={activeKey} onNavigate={onNavigate} />
      </div>
      <div className="pt-4">{footer}</div>
    </div>
  );

  return (
    <NavOverrideContext.Provider value={setOverride}>
      <div className="flex min-h-dvh bg-app-gradient">
        <a
          href="#main"
          className="sr-only z-50 rounded-xl bg-surface px-4 py-2 text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 border-r border-sky bg-surface lg:block">
          {sidebarBody()}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-sky bg-surface/90 px-4 backdrop-blur lg:hidden">
            <Logo href={logoHref} size={32} wordmarkClassName="text-base" />
            <div className="flex items-center gap-1">
              {topBar ?? <ThemeToggle className="size-9" />}
              <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
              <Menu />
            </Button>
            </div>
          </header>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="w-[264px] bg-surface p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription className="sr-only">Site sections</SheetDescription>
              {sidebarBody(() => setMobileOpen(false))}
            </SheetContent>
          </Sheet>

          {topBar ? (
            <div className="sticky top-0 z-30 hidden h-16 items-center justify-end border-b border-sky bg-surface/85 px-10 backdrop-blur lg:flex">
              {topBar}
            </div>
          ) : null}
          <main id="main" className={cn("flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9", mainClassName)}>
            {children}
          </main>
        </div>
        {aside}
      </div>
    </NavOverrideContext.Provider>
  );
}

/** Sidebar footer card (Figma: "Uy Chakriya / Switch to Admin Portal →"). */
export function SidebarFooterCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-sky bg-surface px-3 py-2.5 text-[12px] text-text-muted">{children}</div>;
}

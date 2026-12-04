"use client";

import { useEffect } from "react";

/**
 * Reveals every `[data-reveal]` element as it scrolls into view.
 * Elements are only hidden once this has mounted (`.motion-ready` on <html>), and the CSS
 * lives behind `prefers-reduced-motion: no-preference`, so content is always reachable.
 * Stagger with `style={{ "--delay": "120ms" }}`.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-revealed", "");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    root.classList.add("motion-ready");
    return () => {
      io.disconnect();
      root.classList.remove("motion-ready");
    };
  }, []);
  return null;
}

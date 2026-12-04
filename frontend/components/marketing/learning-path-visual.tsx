"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Step = { ko: string; title: string; text: string; state: "done" | "current" | "next" };

const STEPS: Step[] = [
  { ko: "한글", title: "Hangul and sounds", text: "Letters, sounds and your first syllables.", state: "done" },
  { ko: "인사", title: "Greetings", text: "Say hello and introduce yourself.", state: "done" },
  { ko: "문법", title: "Grammar basics", text: "Topic markers and sentence order.", state: "current" },
  { ko: "어휘", title: "Vocabulary", text: "Flashcards with spaced review.", state: "next" },
  { ko: "읽기", title: "Reading", text: "Graded texts. Tap any word.", state: "next" },
  { ko: "퀴즈", title: "Checkpoint quiz", text: "See what stuck and what to revisit.", state: "next" },
];

const STATE_LABEL = { done: "Finished", current: "You are here", next: "Up next" } as const;
const LAST = STEPS.length - 1;

const ROW = 150;
const HEIGHT = ROW * LAST + 72;
// Dotted S-curve linking node centres that alternate between x=0 and x=300.
const PATH = STEPS.slice(0, -1)
  .map((_, i) => {
    const x1 = i % 2 === 0 ? 0 : 300;
    const x2 = i % 2 === 0 ? 300 : 0;
    const y1 = 36 + ROW * i;
    const y2 = y1 + ROW;
    return `${i === 0 ? `M${x1},${y1} ` : ""}C${x1 + (x2 - x1) * 0.5},${y1 + 20} ${x1 + (x2 - x1) * 0.5},${y2 - 20} ${x2},${y2}`;
  })
  .join(" ");

/**
 * Scroll progress (0–1) of a "reading line" at 60% of the viewport through the element.
 * Starts at 1 so server-rendered / no-JS / reduced-motion output shows the full path.
 */
function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const line = window.innerHeight * 0.6;
      const p = (line - rect.top) / Math.max(1, rect.height);
      setProgress(Math.min(1, Math.max(0, p)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return [ref, progress] as const;
}

function Node({ step, reached }: { step: Step; reached: boolean }) {
  return (
    <span className="relative grid size-[72px] shrink-0 place-items-center">
      {step.state === "current" && reached ? (
        <span className="absolute inset-0 animate-ping rounded-full bg-brand-soft opacity-40 [animation-duration:2.2s]" aria-hidden />
      ) : null}
      <span
        lang="ko"
        className={cn(
          "relative grid size-[72px] place-items-center rounded-full border-2 text-[22px] font-bold text-ink transition-all duration-500 ease-out",
          step.state === "done" && "border-surface bg-sky",
          step.state === "current" && "border-brand bg-cream",
          step.state === "next" && "border-surface bg-pale",
          reached ? "scale-100 opacity-100 shadow-card" : "scale-75 opacity-30",
        )}
      >
        {step.ko}
      </span>
    </span>
  );
}

function Label({ step, align, reached }: { step: Step; align: "left" | "right"; reached: boolean }) {
  return (
    <div
      className={cn(
        "w-[230px] transition-all duration-500 ease-out",
        align === "right" ? "text-right" : "text-left",
        reached ? "translate-x-0 opacity-100" : align === "right" ? "-translate-x-4 opacity-0" : "translate-x-4 opacity-0",
      )}
    >
      <p className="text-[18px] font-bold text-ink">{step.title}</p>
      <p className="text-[13px] text-text">{step.text}</p>
      <p
        className={cn(
          "mt-1 text-[11px] font-bold",
          step.state === "done" && "text-ink",
          step.state === "current" && "text-amber",
          step.state === "next" && "text-text-muted",
        )}
      >
        {STATE_LABEL[step.state]}
      </p>
    </div>
  );
}

export function LearningPathVisual() {
  const [wideRef, wideProgress] = useScrollProgress<HTMLOListElement>();
  const [narrowRef, narrowProgress] = useScrollProgress<HTMLOListElement>();
  const pathRef = useRef<SVGPathElement>(null);
  const [geometry, setGeometry] = useState<{ length: number; points: { x: number; y: number }[] } | null>(null);

  // Measure the curve once so the marker can travel along it.
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const length = path.getTotalLength();
    const points = Array.from({ length: 121 }, (_, i) => {
      const pt = path.getPointAtLength((length * i) / 120);
      return { x: pt.x, y: pt.y };
    });
    const id = requestAnimationFrame(() => setGeometry({ length, points }));
    return () => cancelAnimationFrame(id);
  }, []);

  const reachedAt = (i: number, p: number) => p >= i / LAST - 0.02;
  const marker = geometry ? geometry.points[Math.round(wideProgress * 120)] : null;

  return (
    <>
      {/* md+: winding path that draws itself as you scroll */}
      <ol ref={wideRef} className="relative mx-auto hidden md:block" style={{ height: HEIGHT }} aria-label="Sample learning path">
        <svg aria-hidden className="absolute top-0 left-1/2 -ml-[150px] overflow-visible" width={300} height={HEIGHT} fill="none">
          <defs>
            <mask id="path-progress" maskUnits="userSpaceOnUse">
              <path
                d={PATH}
                stroke="white"
                strokeWidth={14}
                fill="none"
                strokeDasharray={geometry ? geometry.length : undefined}
                strokeDashoffset={geometry ? geometry.length * (1 - wideProgress) : 0}
              />
            </mask>
          </defs>
          {/* faint trail ahead */}
          <path d={PATH} stroke="var(--rh-pale)" strokeWidth={7} strokeLinecap="round" strokeDasharray="0 13" />
          {/* travelled trail */}
          <path
            ref={pathRef}
            d={PATH}
            mask="url(#path-progress)"
            stroke="var(--rh-brand-soft)"
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray="0 13"
          />
          {marker && wideProgress > 0.01 && wideProgress < 0.99 ? (
            <g transform={`translate(${marker.x} ${marker.y})`}>
              <circle r={14} fill="var(--rh-brand-soft)" opacity={0.35} />
              <circle r={7} fill="var(--rh-brand)" stroke="var(--rh-surface)" strokeWidth={2.5} />
            </g>
          ) : null}
        </svg>
        {STEPS.map((step, i) => {
          const left = i % 2 === 0;
          const reached = reachedAt(i, wideProgress);
          return (
            <li
              key={step.ko}
              className="absolute flex items-start gap-4"
              style={{ top: ROW * i, ...(left ? { right: "calc(50% + 150px - 36px)" } : { left: "calc(50% + 150px - 36px)" }) }}
              aria-current={step.state === "current" ? "step" : undefined}
            >
              {left ? (
                <>
                  <Label step={step} align="right" reached={reached} />
                  <Node step={step} reached={reached} />
                </>
              ) : (
                <>
                  <Node step={step} reached={reached} />
                  <Label step={step} align="left" reached={reached} />
                </>
              )}
            </li>
          );
        })}
      </ol>

      {/* mobile: vertical list whose line fills as you scroll */}
      <ol ref={narrowRef} className="relative space-y-6 md:hidden" aria-label="Sample learning path">
        <span aria-hidden className="absolute top-9 bottom-9 left-[35px] border-l-4 border-dotted border-pale" />
        <span
          aria-hidden
          className="absolute top-9 left-[35px] border-l-4 border-dotted border-brand-soft"
          style={{ height: `calc((100% - 72px) * ${narrowProgress})` }}
        />
        {STEPS.map((step, i) => {
          const reached = reachedAt(i, narrowProgress);
          return (
            <li key={step.ko} className="relative flex items-center gap-4" aria-current={step.state === "current" ? "step" : undefined}>
              <Node step={step} reached={reached} />
              <Label step={step} align="left" reached={reached} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

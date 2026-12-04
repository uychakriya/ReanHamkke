"use client";

import { useRef, useState } from "react";
import { ArrowRight, Check, Circle, Eye, EyeOff, FileText, ListChecks, Plus, Send, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type StepKey = "write" | "review" | "publish";

const STEPS: { key: StepKey; n: number; title: string; text: string; icon: typeof FileText }[] = [
  { key: "write", n: 1, title: "Write", text: "A lesson editor for text, Korean examples, audio and images.", icon: FileText },
  { key: "review", n: 2, title: "Review", text: "Preview it as a learner would. A checklist shows what's still missing.", icon: ListChecks },
  { key: "publish", n: 3, title: "Publish", text: "Choose who sees it and whether the AI Tutor may use it. Unpublish any time.", icon: Send },
];

const SECTIONS = [
  { title: "Grammar pattern", chip: "Grammar" },
  { title: "Explanation and usage rules", chip: "Text" },
  { title: "Examples (4 sentences)", chip: "Examples" },
  { title: "Common mistakes", chip: "Mistakes" },
];

const CHECKS = [
  { label: "Title and summary", ok: true },
  { label: "Grammar pattern and explanation", ok: true },
  { label: "At least 3 examples with translations", ok: true },
  { label: "Practice quiz assigned", ok: true },
  { label: "Reference audio attached", ok: false, optional: true },
];

function StatusBadge({ step }: { step: StepKey }) {
  const published = step === "publish";
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase transition-colors",
        published ? "bg-sky text-ink" : "bg-cream text-amber",
      )}
    >
      {published ? "Published" : "Draft"}
    </span>
  );
}

function WritePanel() {
  return (
    <div>
      <p className="mb-2.5 text-[12px] font-bold text-text">Lesson sections</p>
      <ol className="space-y-2">
        {SECTIONS.map((s, i) => (
          <li key={s.title} className="flex items-center gap-3 rounded-xl border border-sky bg-bg-3 px-3 py-2.5 text-[13px]">
            <span className="grid size-6 place-items-center rounded-md bg-pale text-[11px] font-bold text-ink">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{s.title}</span>
            <span className="rounded-full bg-pale px-2 py-0.5 text-[11px] text-ink">{s.chip}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2 text-[12px] font-bold text-ink">
        <Plus className="size-3.5" aria-hidden /> Add section
      </p>
    </div>
  );
}

function ReviewPanel() {
  return (
    <div>
      <p className="mb-2.5 text-[12px] font-bold text-text">Ready to publish?</p>
      <ul className="space-y-2">
        {CHECKS.map((c) => (
          <li key={c.label} className="flex items-center gap-2.5 text-[13px] text-ink">
            {c.ok ? (
              <span className="grid size-5 place-items-center rounded-full bg-sky text-ink">
                <Check className="size-3" aria-hidden />
              </span>
            ) : (
              <Circle className="size-5 text-gold" aria-hidden />
            )}
            <span>
              {c.label}
              {c.optional ? <span className="ml-1 text-text-muted">(optional)</span> : null}
            </span>
            <span className="sr-only">{c.ok ? "done" : "not done yet"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-xl bg-pale px-4 py-3">
        <p className="text-[11px] font-bold text-text-muted uppercase">Learner preview</p>
        <p lang="ko" className="mt-1 text-[22px] font-bold text-ink">
          Noun + 은 / 는
        </p>
        <p className="text-[12px] text-text">
          <span lang="ko">저는 학생이에요.</span> I am a student.
        </p>
      </div>
    </div>
  );
}

function PublishPanel() {
  return (
    <div className="space-y-2.5">
      {[
        { label: "Visible to learners", detail: "Everyone on Course 02", icon: Eye },
        { label: "AI Tutor can use it", detail: "Explains from this lesson only", icon: Sparkles },
        { label: "Practice quiz is live", detail: "4 questions · scored on the server", icon: ListChecks },
      ].map((r) => (
        <div key={r.label} className="flex items-center gap-3 rounded-xl border border-sky px-4 py-3">
          <r.icon className="size-4 shrink-0 text-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink">{r.label}</p>
            <p className="text-[12px] text-text-muted">{r.detail}</p>
          </div>
          <span className="flex h-6 w-11 items-center rounded-full bg-brand p-0.5" aria-hidden>
            <span className="ml-auto size-5 rounded-full bg-surface shadow-card" />
          </span>
          <span className="sr-only">On</span>
        </div>
      ))}
      <p className="flex items-center gap-2 text-[12px] text-text-muted">
        <EyeOff className="size-3.5" aria-hidden /> Unpublish any time: learners stop seeing it straight away.
      </p>
    </div>
  );
}

const NOTES: Record<StepKey, string> = {
  write: "Only admins can see a draft. Keep editing until it's ready.",
  review: "Four of four required checks pass. Audio is optional.",
  publish: "Learners on this course can open it, and the AI Tutor can explain from it.",
};

/** Interactive "Teachers write it. Teachers publish it." workflow: the step list drives the editor preview. */
export function TeacherWorkflow() {
  const [step, setStep] = useState<StepKey>("write");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = STEPS.findIndex((s) => s.key === step);

  const select = (i: number, focus = false) => {
    const next = (i + STEPS.length) % STEPS.length;
    setStep(STEPS[next].key);
    if (focus) tabs.current[next]?.focus();
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-12">
      <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Publishing steps"
        className="relative flex flex-col gap-3"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault();
            select(index + 1, true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault();
            select(index - 1, true);
          }
        }}
      >
        {/* connecting line behind the step numbers */}
        <span className="absolute top-8 bottom-8 left-[37px] w-0.5 bg-sky" aria-hidden />
        {STEPS.map((s, i) => {
          const active = s.key === step;
          const done = i < index;
          return (
            <button
              key={s.key}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              id={`step-tab-${s.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="step-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => select(i)}
              className={cn(
                "focus-ring relative flex items-start gap-4 rounded-2xl border px-4 py-4 text-left transition-all",
                active ? "border-brand bg-surface shadow-card" : "border-transparent hover:bg-surface/70",
              )}
            >
              <span
                className={cn(
                  "relative z-10 grid size-11 shrink-0 place-items-center rounded-xl text-[17px] font-bold transition-colors",
                  active ? "bg-brand-soft text-ink" : done ? "bg-sky text-ink" : "bg-pale text-text-muted",
                )}
                aria-hidden
              >
                {done ? <Check className="size-5" /> : s.n}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[18px] font-bold text-ink">
                  <span className="sr-only">Step {s.n}: </span>
                  {s.title}
                </span>
                <span className={cn("mt-0.5 block text-[14px] leading-relaxed", active ? "text-text" : "text-text-muted")}>
                  {s.text}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-3 rounded-2xl border border-dashed border-sky px-5 py-4 text-[13px] leading-relaxed text-text">
        <Eye className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden />
        <p>
          <strong className="text-ink">Learners only ever see published lessons.</strong> The AI Tutor explains from them and
          labels anything it adds on its own. It never writes or changes a lesson.
        </p>
      </div>
      </div>

      <div
        id="step-panel"
        role="tabpanel"
        aria-labelledby={`step-tab-${step}`}
        className="overflow-hidden rounded-3xl border border-sky bg-surface shadow-float"
      >
        <div className="flex items-center gap-2 border-b border-sky bg-pale/60 px-5 py-3">
          <span className="size-2.5 rounded-full bg-sky" aria-hidden />
          <span className="size-2.5 rounded-full bg-sky" aria-hidden />
          <span className="size-2.5 rounded-full bg-sky" aria-hidden />
          <span className="ml-2 text-[12px] text-text-muted">Admin Portal · Lesson editor</span>
        </div>
        <div className="px-6 pt-5 pb-6 sm:px-7">
          <p className="text-[12px] text-text-muted">Course 02 · Basic Korean grammar · Lesson 2</p>
          <div className="mt-1 mb-5 flex items-center justify-between gap-3">
            <h3 className="text-[20px] font-bold text-ink">
              <span lang="ko">은/는</span>, topic and contrast
            </h3>
            <StatusBadge step={step} />
          </div>

          <div key={step} className="min-h-[248px] animate-in duration-300 fade-in slide-in-from-bottom-1">
            {step === "write" ? <WritePanel /> : step === "review" ? <ReviewPanel /> : <PublishPanel />}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-sky pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-text" aria-live="polite">
              {NOTES[step]}
            </p>
            {index < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => select(index + 1)}
                className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-soft px-4 py-2 text-[13px] font-bold text-ink hover:bg-brand/45"
              >
                Next: {STEPS[index + 1].title} <ArrowRight className="size-3.5" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => select(0)}
                className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky px-4 py-2 text-[13px] font-bold text-ink hover:bg-pale"
              >
                Start over
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

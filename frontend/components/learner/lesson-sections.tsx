"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { BodyText, RichText } from "@/components/common/ko";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import type { ExampleItem, LessonSectionDto } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function sectionAnchor(id: number) {
  return `section-${id}`;
}

type SectionProps<T extends LessonSectionDto["type"]> = {
  section: Extract<LessonSectionDto, { type: T }>;
};

// ---------- Grammar pattern rules ----------
// Rules are authored as { label, example }. Examples use "base → result" pairs separated by " · "
// (e.g. "학생 → 학생은 · 선생님 → 선생님은"). We show each pair as a chip and highlight what the
// pattern added (the part of the result after the shared start), so the change is visible at a glance.

type PatternRule = { label: string; example: string };

const ARROW = /\s*(?:→|->)\s*/;
const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;

function splitExamples(example: string) {
  return example.split(/\s*·\s*/).map((s) => s.trim()).filter(Boolean);
}

/** A rule whose label is just a Korean word and whose example is one word (e.g. 먹다 / 먹고) is really a pair. */
function asPair(rule: PatternRule): { from: string; to: string } | null {
  const label = rule.label.trim();
  const example = rule.example.trim();
  if (!label || !example || ARROW.test(label) || ARROW.test(example) || /\s/.test(label) || !HANGUL.test(label)) return null;
  return { from: label, to: example };
}

function sharedStart(a: string, b: string) {
  const x = Array.from(a);
  const y = Array.from(b);
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  return y.slice(0, i).join("");
}

function Result({ from, to }: { from: string; to: string }) {
  // Dictionary forms end in 다, which the stem drops: compare against the stem so 먹다 → 먹고 highlights 고.
  const base = from.endsWith("다") ? from.slice(0, -1) : from;
  const keep = sharedStart(base, to);
  const added = to.slice(keep.length);
  if (!keep || !added) return <span className="font-bold text-ink">{to}</span>;
  return (
    <span className="font-bold text-ink">
      {keep}
      <span className="rounded bg-brand-soft/70 px-0.5 text-ink">{added}</span>
    </span>
  );
}

function ExampleChip({ text }: { text: string }) {
  const [from, to] = text.split(ARROW);
  return (
    <span lang="ko" className="inline-flex items-center gap-2.5 rounded-full border border-sky bg-surface px-4 py-2 text-[17px]">
      {to !== undefined ? (
        <>
          <span className="text-text">{from}</span>
          <span aria-hidden className="text-text-muted">→</span>
          <span className="sr-only">becomes</span>
          <Result from={from} to={to} />
        </>
      ) : (
        <span className="text-ink">{from}</span>
      )}
    </span>
  );
}

function RuleLabel({ label }: { label: string }) {
  const [condition, ending] = label.split(ARROW);
  return (
    <p className="text-[13px] leading-snug font-bold text-ink">
      <RichText text={condition} />
      {ending !== undefined ? (
        <>
          {" "}
          <span aria-hidden className="font-normal text-text-muted">→</span>{" "}
          <span lang="ko" className="rounded bg-brand-soft/70 px-1.5 py-0.5">
            {ending}
          </span>
        </>
      ) : null}
    </p>
  );
}

function PatternRules({ rules }: { rules: PatternRule[] }) {
  const pairs = rules.map(asPair);
  // All rules are plain word pairs (e.g. 먹다 / 먹고): one wrapped row of chips.
  if (pairs.every(Boolean)) {
    return (
      <div className="mt-5 flex flex-wrap gap-2.5">
        {pairs.map((p, i) => (
          <ExampleChip key={i} text={`${p!.from} → ${p!.to}`} />
        ))}
      </div>
    );
  }
  return (
    <ul className="mt-5 divide-y divide-sky rounded-2xl bg-surface">
      {rules.map((r, i) => {
        const pair = pairs[i];
        return (
          <li key={i} className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-5">
            {pair ? null : <div className="sm:w-44 sm:shrink-0"><RuleLabel label={r.label} /></div>}
            <div className="flex flex-wrap gap-2">
              {(pair ? [`${pair.from} → ${pair.to}`] : splitExamples(r.example)).map((ex, j) => (
                <ExampleChip key={j} text={ex} />
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GrammarPattern({ section }: SectionProps<"GRAMMAR_PATTERN">) {
  return (
    <SectionCard tone="pale" className="px-6 py-6" aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <Eyebrow className="text-ink">
        <span id={`${sectionAnchor(section.id)}-h`}>{section.title || "Grammar pattern"}</span>
      </Eyebrow>
      <p lang="ko" className="mt-3 text-[28px] leading-tight font-bold text-ink">
        {section.data.pattern}
      </p>
      {section.body ? <BodyText text={section.body} className="mt-3 text-[14px] text-text" /> : null}
      {section.data.rules?.length ? <PatternRules rules={section.data.rules} /> : null}
    </SectionCard>
  );
}

function TextSection({ section }: SectionProps<"TEXT">) {
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[17px] font-bold text-ink">
        <RichText text={section.title} />
      </h2>
      {section.body ? <BodyText text={section.body} className="mt-2 text-[14px] leading-relaxed text-text" /> : null}
      {section.data.usageRules?.length ? (
        <>
          <h3 className="mt-5 text-[14px] font-bold text-ink">Usage rules</h3>
          <ul className="mt-2 space-y-1.5 pl-4 text-[14px] leading-relaxed text-text">
            {section.data.usageRules.map((r, i) => (
              <li key={i}>
                <strong className="font-bold text-ink">
                  <RichText text={r.label} />:
                </strong>{" "}
                <RichText text={r.text} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </SectionCard>
  );
}

function ExamplesSection({
  section,
  selected,
  onSelect,
}: SectionProps<"EXAMPLES"> & { selected: string; onSelect: (ex: ExampleItem) => void }) {
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[17px] font-bold text-ink">
        <RichText text={section.title || "Examples"} />
      </h2>
      <p className="mt-0.5 text-[12px] text-text-muted">Select a sentence to ask the AI Tutor about it.</p>
      {section.body ? <BodyText text={section.body} className="mt-2 text-[14px] text-text" /> : null}
      <ul className="mt-3 space-y-2">
        {section.data.examples.map((ex, i) => {
          const on = selected === ex.korean;
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(ex)}
                className={cn(
                  "focus-ring w-full rounded-xl border px-4 py-3 text-left transition-colors",
                  on ? "border-brand bg-pale" : "border-sky bg-bg-3 hover:bg-pale/60",
                )}
              >
                <span lang="ko" className="block text-[17px] text-ink">
                  {ex.korean}
                </span>
                <span className="mt-0.5 block text-[12px] text-text-muted">{ex.romanization}</span>
                <span className="block text-[13px] text-text">{ex.translation}</span>
                {ex.note ? (
                  <span className="mt-1 block text-[12px] text-text-muted">
                    <RichText text={ex.note} />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}

function MistakesSection({ section }: SectionProps<"COMMON_MISTAKES">) {
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[17px] font-bold text-ink">
        <RichText text={section.title || "Common mistakes"} />
      </h2>
      {section.body ? <BodyText text={section.body} className="mt-2 text-[14px] text-text" /> : null}
      <div className="mt-3 space-y-5">
        {section.data.mistakes.map((m, i) => (
          <div key={i} className="space-y-2.5">
            <div className="rounded-xl bg-cream px-4 py-3">
              <p className="text-[11px] font-bold tracking-wide text-amber uppercase">Incorrect</p>
              <p lang="ko" className="mt-1 text-[16px] text-amber line-through decoration-amber/40">
                {m.incorrect}
              </p>
            </div>
            <div className="rounded-xl bg-sky px-4 py-3">
              <p className="text-[11px] font-bold tracking-wide text-ink uppercase">Correct</p>
              <p lang="ko" className="mt-1 text-[16px] text-ink">
                {m.correct}
              </p>
            </div>
            <p className="text-[13px] text-text">
              <RichText text={m.explanation} />
            </p>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function LinksSection({ section }: SectionProps<"LINKS">) {
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[15px] font-bold text-ink">
        <RichText text={section.title || "Related patterns"} />
      </h2>
      {section.body ? <BodyText text={section.body} className="mt-1 text-[13px] text-text" /> : null}
      <ul className="mt-2 flex flex-wrap gap-x-1 gap-y-1 text-[13px] text-text">
        {section.data.links.map((l, i) => (
          <li key={i} className="flex items-center">
            {i > 0 ? <span className="mx-1 text-text-muted">·</span> : null}
            {l.lessonId ? (
              <Link href={`/lessons/${l.lessonId}`} className="focus-ring rounded font-bold text-ink hover:underline">
                <RichText text={l.label} />
              </Link>
            ) : (
              <span className="text-ink">
                <RichText text={l.label} />
              </span>
            )}
            {l.note ? <span className="ml-1 text-text-muted">({l.note})</span> : null}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

function ReadingSection({ section }: SectionProps<"READING">) {
  const [showTranslation, setShowTranslation] = useState(false);
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[17px] font-bold text-ink">
        <RichText text={section.title || "Reading"} />
      </h2>
      {section.body ? <BodyText text={section.body} className="mt-1 text-[13px] text-text-muted" /> : null}
      <p lang="ko" className="mt-4 text-[18px] leading-[1.9] whitespace-pre-line text-ink">
        {section.data.passage}
      </p>
      <button
        type="button"
        onClick={() => setShowTranslation((s) => !s)}
        aria-expanded={showTranslation}
        className="focus-ring mt-4 rounded text-[13px] font-bold text-ink hover:underline"
      >
        {showTranslation ? "Hide translation" : "Show translation"}
      </button>
      {showTranslation ? (
        <p className="mt-2 rounded-xl bg-pale px-4 py-3 text-[14px] leading-relaxed whitespace-pre-line text-text">
          {section.data.translation}
        </p>
      ) : null}
    </SectionCard>
  );
}

function MediaSection({ section }: { section: Extract<LessonSectionDto, { type: "AUDIO" | "IMAGE" }> }) {
  return (
    <SectionCard aria-labelledby={`${sectionAnchor(section.id)}-h`}>
      <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[17px] font-bold text-ink">
        <RichText text={section.title} />
      </h2>
      {section.mediaUrl ? (
        section.type === "AUDIO" ? (
          <audio controls preload="none" src={section.mediaUrl} className="mt-3 w-full">
            Your browser can&apos;t play this audio.
          </audio>
        ) : (
          <Image
            src={section.mediaUrl}
            alt={section.body ?? section.title}
            width={800}
            height={500}
            unoptimized
            className="mt-3 h-auto w-full rounded-xl border border-sky"
          />
        )
      ) : (
        <p className="mt-2 text-[13px] text-text-muted">This {section.type === "AUDIO" ? "audio" : "image"} isn&apos;t available.</p>
      )}
      {section.body ? <BodyText text={section.body} className="mt-2 text-[13px] text-text" /> : null}
    </SectionCard>
  );
}

function TipSection({ section }: SectionProps<"TIP">) {
  return (
    <aside
      className="flex gap-3 rounded-2xl border border-cream-line bg-cream px-5 py-4 text-amber"
      aria-labelledby={`${sectionAnchor(section.id)}-h`}
    >
      <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <h2 id={`${sectionAnchor(section.id)}-h`} className="text-[14px] font-bold">
          <RichText text={section.title || "Tip"} />
        </h2>
        {section.body ? <BodyText text={section.body} className="mt-1 text-[13px]" /> : null}
      </div>
    </aside>
  );
}

export function LessonSection({
  section,
  selectedText,
  onSelectExample,
}: {
  section: LessonSectionDto;
  selectedText: string;
  onSelectExample: (ex: ExampleItem) => void;
}) {
  switch (section.type) {
    case "GRAMMAR_PATTERN":
      return <GrammarPattern section={section} />;
    case "TEXT":
      return <TextSection section={section} />;
    case "EXAMPLES":
      return <ExamplesSection section={section} selected={selectedText} onSelect={onSelectExample} />;
    case "COMMON_MISTAKES":
      return <MistakesSection section={section} />;
    case "LINKS":
      return <LinksSection section={section} />;
    case "READING":
      return <ReadingSection section={section} />;
    case "AUDIO":
    case "IMAGE":
      return <MediaSection section={section} />;
    case "TIP":
      return <TipSection section={section} />;
  }
}

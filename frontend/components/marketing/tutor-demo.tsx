"use client";

import { useState } from "react";
import { RichText } from "@/components/common/ko";
import { cn } from "@/lib/utils";

const SAMPLES = [
  {
    q: "What does 은/는 do?",
    a: "은/는 marks the topic of a sentence, the thing you are talking about. After a vowel use 는, after a consonant use 은. For example, 저는 학생이에요 means “As for me, I am a student.”",
  },
  {
    q: "When do I use 이/가?",
    a: "이/가 marks the subject, often new information or the answer to “who?” or “what?”. After a consonant use 이, after a vowel use 가. 누가 왔어요? — 친구가 왔어요. (Who came? — My friend came.)",
  },
  {
    q: "Give me an example",
    a: "이것은 책이에요. “As for this, it is a book.” 이것 ends in a consonant, so it takes 은 rather than 는.",
  },
];

export function TutorDemo() {
  const [i, setI] = useState(0);
  const s = SAMPLES[i];
  return (
    <div className="flex min-h-[503px] flex-col rounded-2xl border border-sky bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-sky px-5 py-4">
        <span className="text-[16px] font-bold text-ink">AI Tutor</span>
        <span className="truncate text-[12px] text-text-muted">
          Lesson: <span lang="ko">은/는</span>, topic and contrast
        </span>
      </div>
      <div className="flex-1 space-y-3 px-5 py-6" aria-live="polite">
        <div className="flex justify-end">
          <p className="rounded-2xl bg-brand-soft px-4 py-3 text-[14px] text-ink">
            <RichText text={s.q} />
          </p>
        </div>
        <div className="mr-6 rounded-2xl bg-pale px-4 py-3.5">
          <p className="mb-2 text-[11px] font-bold text-amber">AI-generated, based on your lesson</p>
          <p className="text-[14px] leading-relaxed text-ink">
            <RichText text={s.a} />
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 px-5 pb-4" role="group" aria-label="Sample questions">
        {SAMPLES.map((sample, idx) => (
          <button
            key={sample.q}
            type="button"
            aria-pressed={idx === i}
            onClick={() => setI(idx)}
            className={cn(
              "focus-ring rounded-full border border-sky px-4 py-2.5 text-[13px] font-bold text-ink transition-colors",
              idx === i ? "bg-pale" : "bg-surface hover:bg-pale",
            )}
          >
            <RichText text={sample.q} />
          </button>
        ))}
      </div>
      <p className="border-t border-sky px-5 py-3 text-[11px] text-text-muted">
        Example replies shown on this page. In the app, the tutor answers from your own lesson.
      </p>
    </div>
  );
}

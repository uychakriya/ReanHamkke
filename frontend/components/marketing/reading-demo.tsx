"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

const WORDS = [
  { ko: "저는", gloss: "저 (I, polite) + 는 (topic marker): “as for me”" },
  { ko: "따뜻한", gloss: "따뜻하다 (to be warm) → 따뜻한: “warm” describing the next noun" },
  { ko: "커피를", gloss: "커피 (coffee) + 를 (object marker): “coffee” as the object" },
  { ko: "마셨어요.", gloss: "마시다 (to drink), polite past tense: “drank”" },
];

export function ReadingDemo() {
  const [active, setActive] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-sky bg-surface px-6 py-8 sm:px-9 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p lang="ko" className="flex flex-wrap gap-x-2.5 gap-y-2 text-[26px] text-ink sm:text-[32px]" aria-label="저는 따뜻한 커피를 마셨어요.">
          {WORDS.map((w, i) => (
            <button
              key={w.ko}
              type="button"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              className={cn(
                "focus-ring rounded-md border-b-2 border-dotted px-2 pb-1 transition-colors",
                active === i ? "border-brand bg-pale" : "border-sky hover:bg-pale",
              )}
            >
              {w.ko}
            </button>
          ))}
        </p>
        <p className="mt-4 border-l-4 border-brand pl-4 text-[15px] text-text" aria-live="polite">
          {active === null ? (
            "Tap a word above to see its meaning."
          ) : (
            <>
              <span lang="ko" className="font-bold text-ink">
                {WORDS[active].ko}
              </span>{" "}
              — {WORDS[active].gloss}
            </>
          )}
        </p>
      </div>
      <Link
        href="/reading"
        className="focus-ring inline-flex h-[50px] shrink-0 items-center self-start rounded-full bg-brand-soft px-[26px] text-[14px] font-bold text-ink hover:bg-brand/45 md:self-center"
      >
        Open the reading library
      </Link>
    </div>
  );
}

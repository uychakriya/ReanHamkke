"use client";

import { useState } from "react";

export function FlashcardDemo() {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
      aria-label={flipped ? "사과 means apple. Flip back." : "Flashcard 사과, sagwa. Flip to see the meaning."}
      className="focus-ring flex min-h-[230px] flex-col justify-between rounded-2xl border border-line bg-sky p-7 text-left transition-transform hover:-translate-y-0.5"
    >
      <span className="text-[14px] font-bold text-ink">Flashcard · tap to flip</span>
      {flipped ? (
        <span>
          <span className="block text-[44px] leading-tight font-bold text-ink">apple</span>
          <span className="text-[14px] font-bold text-ink">
            <span lang="ko">사과</span> · noun
          </span>
        </span>
      ) : (
        <span>
          <span lang="ko" className="block text-[48px] leading-tight font-bold text-ink">
            사과
          </span>
          <span className="text-[14px] font-bold text-ink">sagwa</span>
        </span>
      )}
    </button>
  );
}

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type Letter = {
  char: string;
  sound: string;
  syllable: string;
  syllableRoman: string;
  word: string;
  wordGloss: string;
};

const CONSONANTS: Letter[] = [
  { char: "ㄱ", sound: "g (k at the end)", syllable: "가", syllableRoman: "ga", word: "가방", wordGloss: "gabang, bag" },
  { char: "ㄴ", sound: "n", syllable: "나", syllableRoman: "na", word: "나무", wordGloss: "namu, tree" },
  { char: "ㄷ", sound: "d (t at the end)", syllable: "다", syllableRoman: "da", word: "다리", wordGloss: "dari, leg / bridge" },
  { char: "ㄹ", sound: "r (l at the end)", syllable: "라", syllableRoman: "ra", word: "라면", wordGloss: "ramyeon, instant noodles" },
  { char: "ㅁ", sound: "m", syllable: "마", syllableRoman: "ma", word: "머리", wordGloss: "meori, head" },
  { char: "ㅂ", sound: "b (p at the end)", syllable: "바", syllableRoman: "ba", word: "바다", wordGloss: "bada, sea" },
  { char: "ㅅ", sound: "s (t at the end)", syllable: "사", syllableRoman: "sa", word: "사과", wordGloss: "sagwa, apple" },
];

const VOWELS: Letter[] = [
  { char: "ㅏ", sound: "a, as in “father”", syllable: "아", syllableRoman: "a", word: "아이", wordGloss: "ai, child" },
  { char: "ㅓ", sound: "eo, like “u” in “up”", syllable: "어", syllableRoman: "eo", word: "어머니", wordGloss: "eomeoni, mother" },
  { char: "ㅗ", sound: "o, as in “go”", syllable: "오", syllableRoman: "o", word: "오이", wordGloss: "oi, cucumber" },
  { char: "ㅜ", sound: "u, like “oo” in “moon”", syllable: "우", syllableRoman: "u", word: "우유", wordGloss: "uyu, milk" },
  { char: "ㅡ", sound: "eu, lips flat and relaxed", syllable: "그", syllableRoman: "geu", word: "그림", wordGloss: "geurim, picture" },
  { char: "ㅣ", sound: "i, like “ee” in “see”", syllable: "이", syllableRoman: "i", word: "이름", wordGloss: "ireum, name" },
  { char: "ㅇ", sound: "silent at the start, ng at the end", syllable: "아", syllableRoman: "a", word: "강", wordGloss: "gang, river" },
];

export function HangulExplorer() {
  const [active, setActive] = useState<Letter>(CONSONANTS[0]);

  const renderRow = (row: Letter[], label: string) => (
    <div role="group" aria-label={label} className="grid grid-cols-7 gap-2 sm:gap-2.5">
      {row.map((l) => {
        const pressed = l.char === active.char;
        return (
          <button
            key={l.char}
            type="button"
            aria-pressed={pressed}
            aria-label={`${l.char}, sounds like ${l.sound}`}
            onClick={() => setActive(l)}
            className={cn(
              "focus-ring grid aspect-square place-items-center rounded-xl border text-[22px] text-ink transition-colors sm:rounded-2xl sm:text-[26px]",
              pressed ? "border-line bg-brand-soft" : "border-sky bg-surface hover:bg-pale",
            )}
          >
            <span lang="ko" aria-hidden>
              {l.char}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[628px_1fr] lg:gap-9">
      <div className="space-y-2.5">
        {renderRow(CONSONANTS, "Consonants")}
        {renderRow(VOWELS, "Vowels")}
      </div>
      <div
        aria-live="polite"
        className="flex items-center gap-8 rounded-2xl border border-sky bg-surface px-8 py-7 sm:gap-10"
      >
        <span lang="ko" className="w-[111px] shrink-0 text-center text-[110px] leading-none font-bold text-ink">
          {active.char}
        </span>
        <dl className="space-y-3.5">
          <div>
            <dt className="text-[13px] text-text-muted">Sounds like</dt>
            <dd className="text-[20px] font-bold text-ink">{active.sound}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-text-muted">In a syllable</dt>
            <dd className="text-ink">
              <span lang="ko" className="text-[22px] font-bold">
                {active.syllable}
              </span>{" "}
              <span className="text-[13px] text-text-muted">{active.syllableRoman}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-text-muted">In a word</dt>
            <dd className="text-ink">
              <span lang="ko" className="text-[22px] font-bold">
                {active.word}
              </span>{" "}
              <span className="text-[13px] text-text-muted">{active.wordGloss}</span>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

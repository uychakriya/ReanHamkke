import { RichText } from "@/components/common/ko";
import type { VocabularyDto } from "@/lib/api/types";
import { SaveWordButton } from "./save-word-button";
import { WordDetailDialog } from "./word-detail-dialog";

export function VocabularyList({ words }: { words: VocabularyDto[] }) {
  return (
    <ul className="divide-y divide-sky">
      {words.map((w) => (
        <li key={w.id} className="flex items-center gap-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <WordDetailDialog word={w} className="focus-ring rounded text-[17px] text-ink underline-offset-4 hover:underline" />
              <span className="text-[12px] text-text-muted">{w.romanization}</span>
              {w.partOfSpeech ? <span className="text-[11px] text-text-muted italic">{w.partOfSpeech}</span> : null}
            </p>
            <p className="text-[13px] text-text">{w.meaning}</p>
            {w.exampleSentence ? (
              <p className="mt-0.5 text-[12px] text-text-muted">
                <RichText text={w.exampleSentence} />
                {w.exampleTranslation ? ` — ${w.exampleTranslation}` : ""}
              </p>
            ) : null}
          </div>
          {w.audioUrl ? (
            <audio controls preload="none" src={w.audioUrl} className="hidden h-8 w-40 md:block" aria-label={`Pronunciation of ${w.term}`} />
          ) : null}
          <SaveWordButton wordId={w.id} saved={w.saved} term={w.term} />
        </li>
      ))}
    </ul>
  );
}

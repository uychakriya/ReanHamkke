"use client";

import Image from "next/image";
import { Volume2 } from "lucide-react";
import { toast } from "sonner";
import { RichText } from "@/components/common/ko";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { SavedWordDto, VocabularyDto } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { SaveWordButton } from "./save-word-button";

/** Clickable word term that opens its full details (meaning, example, audio, image, review schedule). */
export function WordDetailDialog({
  word,
  schedule,
  className,
  children,
}: {
  word: VocabularyDto;
  schedule?: Omit<SavedWordDto, "word">;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          lang="ko"
          className={className ?? "focus-ring rounded text-left text-ink underline-offset-4 hover:underline"}
          aria-label={`${word.term}: show details`}
        >
          {children ?? word.term}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md bg-surface">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-baseline gap-x-3 text-ink">
            <span lang="ko" className="text-[36px] leading-tight font-bold">
              {word.term}
            </span>
            <span className="text-[14px] font-normal text-text-muted">{word.romanization}</span>
          </DialogTitle>
          <DialogDescription className="text-[18px] font-bold text-ink">{word.meaning}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-[14px] text-text">
          <div className="flex flex-wrap gap-2 text-[12px]">
            {word.partOfSpeech ? <span className="rounded-full bg-pale px-2.5 py-0.5 font-bold text-ink">{word.partOfSpeech}</span> : null}
            {word.topic ? (
              <span className="rounded-full bg-pale px-2.5 py-0.5 font-bold text-ink">
                <RichText text={word.topic} />
              </span>
            ) : null}
          </div>
          {word.imageUrl ? (
            <Image src={word.imageUrl} alt={word.meaning} width={400} height={260} unoptimized className="h-auto w-full rounded-xl border border-sky" />
          ) : null}
          {word.exampleSentence ? (
            <div className="rounded-xl bg-pale px-4 py-3">
              <p lang="ko" className="text-[16px] text-ink">
                {word.exampleSentence}
              </p>
              {word.exampleTranslation ? <p className="text-[13px] text-text-muted">{word.exampleTranslation}</p> : null}
            </div>
          ) : null}
          {schedule ? (
            <dl className="grid grid-cols-2 gap-2 rounded-xl border border-sky px-4 py-3 text-[13px]">
              <dt className="text-text-muted">Next review</dt>
              <dd className="text-right font-bold text-ink">{formatDate(schedule.nextReviewAt)}</dd>
              <dt className="text-text-muted">Last reviewed</dt>
              <dd className="text-right font-bold text-ink">{schedule.lastReviewedAt ? formatDate(schedule.lastReviewedAt) : "Not yet"}</dd>
              <dt className="text-text-muted">Last rating</dt>
              <dd className="text-right font-bold text-ink capitalize">{schedule.lastRating?.toLowerCase() ?? "—"}</dd>
              <dt className="text-text-muted">Interval</dt>
              <dd className="text-right font-bold text-ink">{schedule.intervalDays} days</dd>
              <dt className="text-text-muted">Repetitions</dt>
              <dd className="text-right font-bold text-ink">{schedule.repetitions}</dd>
            </dl>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            {word.audioUrl ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void new Audio(word.audioUrl!).play().catch(() => toast.error("This audio couldn't be played."))}
              >
                <Volume2 aria-hidden /> Play audio
              </Button>
            ) : null}
            <SaveWordButton wordId={word.id} saved={schedule ? true : word.saved} term={word.term} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

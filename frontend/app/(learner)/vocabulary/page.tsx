"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { BookmarkX, Loader2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { RichText } from "@/components/common/ko";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { useAuth } from "@/components/providers/auth-provider";
import { WordDetailDialog } from "@/components/learner/word-detail-dialog";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import { useLanguages } from "@/lib/api/users";
import { useReviewQueue, useReviewWord, useSavedWords, useUnsaveWord } from "@/lib/api/vocabulary";
import type { ReviewRating, SavedWordDto } from "@/lib/api/types";
import { formatDate, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";

const RATINGS: { rating: ReviewRating; label: string; hint: string; key: string }[] = [
  { rating: "AGAIN", label: "Again", hint: "Forgot it", key: "1" },
  { rating: "HARD", label: "Hard", hint: "Barely", key: "2" },
  { rating: "GOOD", label: "Good", hint: "Remembered", key: "3" },
  { rating: "EASY", label: "Easy", hint: "Instantly", key: "4" },
];

function playAudio(url: string) {
  void new Audio(url).play().catch(() => toast.error("This audio couldn't be played."));
}

function SessionSummary({ ratings, onRestart }: { ratings: Record<ReviewRating, number>; onRestart: () => void }) {
  const total = Object.values(ratings).reduce((a, b) => a + b, 0);
  return (
    <SectionCard className="px-8 py-8 text-center" aria-live="polite">
      <Eyebrow>Session complete</Eyebrow>
      <h2 className="mt-2 text-[28px] font-bold text-ink">You reviewed {pluralize(total, "word")}</h2>
      <ul className="mx-auto mt-5 grid max-w-md grid-cols-4 gap-2">
        {RATINGS.map((r) => (
          <li key={r.rating} className="rounded-xl bg-pale px-2 py-3">
            <p className="text-[20px] font-bold text-ink">{ratings[r.rating]}</p>
            <p className="text-[12px] text-text-muted">{r.label}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] text-text">
        Words you found hard come back sooner. The ones you knew well wait longer before the next review.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={onRestart}>
          Check for more due words
        </Button>
        <Button asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </SectionCard>
  );
}

function ReviewSession({ deck, onDone }: { deck: SavedWordDto[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratings, setRatings] = useState<Record<ReviewRating, number>>({ AGAIN: 0, HARD: 0, GOOD: 0, EASY: 0 });
  const review = useReviewWord();
  const unsave = useUnsaveWord();
  const cardRef = useRef<HTMLDivElement>(null);
  const finished = index >= deck.length;
  const card = deck[index];

  const rate = (rating: ReviewRating) => {
    if (!card || review.isPending) return;
    review.mutate(
      { wordId: card.word.id, rating },
      {
        onSuccess: () => {
          setRatings((r) => ({ ...r, [rating]: r[rating] + 1 }));
          setFlipped(false);
          setIndex((i) => i + 1);
          requestAnimationFrame(() => cardRef.current?.focus());
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  };

  // Keyboard: Space/Enter flips, 1–4 rate once flipped.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    if ((e.key === " " || e.key === "Enter") && !flipped) {
      e.preventDefault();
      setFlipped(true);
    } else if (flipped) {
      const r = RATINGS.find((x) => x.key === e.key);
      if (r) rate(r.rating);
    }
  };

  if (finished) return <SessionSummary ratings={ratings} onRestart={onDone} />;

  const w = card.word;
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-sky"
          role="progressbar"
          aria-label="Review progress"
          aria-valuemin={0}
          aria-valuemax={deck.length}
          aria-valuenow={index}
        >
          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(index / deck.length) * 100}%` }} />
        </div>
        <span className="shrink-0 text-[13px] font-bold text-ink" aria-live="polite">
          Card {index + 1} of {deck.length}
        </span>
      </div>

      <div
        ref={cardRef}
        tabIndex={0}
        role="group"
        aria-roledescription="flashcard"
        aria-label={flipped ? `${w.term}: ${w.meaning}` : `${w.term}. Press Space to show the answer.`}
        onKeyDown={onKeyDown}
        className="focus-ring rounded-2xl border border-sky bg-surface px-8 pt-8 pb-9 shadow-card"
      >
        <div className="flex items-start justify-between gap-3">
          {w.topic ? (
            <span className="rounded-full bg-pale px-3 py-1 text-[12px] font-bold text-ink">
              <RichText text={w.topic} />
            </span>
          ) : (
            <span />
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={unsave.isPending}
            onClick={() =>
              unsave.mutate(w.id, {
                onSuccess: () => {
                  toast.success(`Removed ${w.term} from your words`);
                  setFlipped(false);
                  setIndex((i) => i + 1);
                },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            <BookmarkX aria-hidden /> Remove word
          </Button>
        </div>

        <div className="mt-4 text-center">
          <p lang="ko" className="text-[56px] leading-tight font-bold text-ink">
            {w.term}
          </p>
          {flipped ? (
            <div className="mt-3 space-y-1" aria-live="polite">
              <p className="text-[13px] text-text-muted">{w.romanization}</p>
              <p className="text-[22px] font-bold text-ink">{w.meaning}</p>
              {w.partOfSpeech ? <p className="text-[12px] text-text-muted italic">{w.partOfSpeech}</p> : null}
              {w.exampleSentence ? (
                <p className="mx-auto mt-3 max-w-md rounded-xl bg-pale px-4 py-2.5 text-[14px] text-ink">
                  <span lang="ko">{w.exampleSentence}</span>
                  {w.exampleTranslation ? <span className="block text-[12px] text-text-muted">{w.exampleTranslation}</span> : null}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-[14px] text-text">Try to recall the meaning, then check.</p>
          )}
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {w.audioUrl ? (
            <Button variant="outline" size="lg" onClick={() => playAudio(w.audioUrl!)}>
              <Volume2 aria-hidden /> Play audio
            </Button>
          ) : null}
          {!flipped ? (
            <Button size="lg" onClick={() => setFlipped(true)}>
              Show answer
            </Button>
          ) : (
            <div role="group" aria-label="How well did you remember?" className="grid w-full max-w-lg grid-cols-4 gap-2">
              {RATINGS.map((r) => (
                <button
                  key={r.rating}
                  type="button"
                  disabled={review.isPending}
                  onClick={() => rate(r.rating)}
                  className={cn(
                    "focus-ring flex flex-col items-center rounded-xl border-2 px-2 py-2.5 transition-colors disabled:opacity-50",
                    r.rating === "AGAIN" ? "border-cream-line bg-cream text-amber hover:bg-cream-line" : "border-sky bg-surface text-ink hover:bg-pale",
                  )}
                >
                  <span className="text-[14px] font-bold">{r.label}</span>
                  <span className="text-[11px] opacity-80">
                    {r.hint} · {r.key}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        {review.isPending ? (
          <p className="mt-3 flex items-center justify-center gap-2 text-[12px] text-text-muted" role="status">
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving…
          </p>
        ) : null}
      </div>
    </div>
  );
}

function SavedWordsTable({ words, topic, onClearTopic }: { words: SavedWordDto[]; topic: string | null; onClearTopic: () => void }) {
  const unsave = useUnsaveWord();
  const filtered = topic ? words.filter((s) => (s.word.topic ?? "Other") === topic) : words;
  const filterNote = topic ? (
    <p className="mt-2 flex items-center gap-2 text-[13px] text-text">
      Showing topic <strong className="text-ink">{topic}</strong>
      <button type="button" onClick={onClearTopic} className="focus-ring rounded font-bold text-ink underline">
        Show all
      </button>
    </p>
  ) : null;
  if (words.length === 0) {
    return <p className="mt-3 text-[13px] text-text-muted">You haven&apos;t saved any words yet. Save words from a lesson.</p>;
  }
  const sorted = [...filtered].sort((a, b) => a.nextReviewAt.localeCompare(b.nextReviewAt));
  return (
    <div className="mt-3 overflow-x-auto">
      {filterNote}
      <table className="w-full text-left text-[13px]">
        <thead className="text-[11px] tracking-wide text-text-muted uppercase">
          <tr className="border-b border-sky">
            <th className="py-2 pr-3 font-bold">Word</th>
            <th className="py-2 pr-3 font-bold">Meaning</th>
            <th className="py-2 pr-3 font-bold">Next review</th>
            <th className="py-2 pr-3 font-bold">Last rating</th>
            <th className="py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s) => (
            <tr key={s.word.id} className="border-b border-sky/70">
              <td className="py-2.5 pr-3">
                <WordDetailDialog
                  word={s.word}
                  schedule={s}
                  className="focus-ring rounded text-[15px] text-ink underline-offset-4 hover:underline"
                />{" "}
                <span className="text-[12px] text-text-muted">{s.word.romanization}</span>
              </td>
              <td className="py-2.5 pr-3 text-text">{s.word.meaning}</td>
              <td className="py-2.5 pr-3 text-text">{formatDate(s.nextReviewAt)}</td>
              <td className="py-2.5 pr-3 text-text capitalize">{s.lastRating?.toLowerCase() ?? "—"}</td>
              <td className="py-2.5 text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={unsave.isPending}
                  aria-label={`Remove ${s.word.term}`}
                  onClick={() => unsave.mutate(s.word.id, { onError: (e) => toast.error(errorMessage(e)) })}
                >
                  Remove
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function VocabularyPage() {
  const queue = useReviewQueue();
  const saved = useSavedWords();
  const { user } = useAuth();
  const languages = useLanguages();
  const [session, setSession] = useState(0);
  const [topic, setTopic] = useState<string | null>(null);

  const savedList = useMemo(() => saved.data ?? [], [saved.data]);
  const byTopic = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of savedList) {
      const t = s.word.topic ?? "Other";
      m.set(t, (m.get(t) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [savedList]);
  const reviewed = savedList.filter((s) => s.lastRating);
  const recall = reviewed.length
    ? Math.round((reviewed.filter((s) => s.lastRating === "GOOD" || s.lastRating === "EASY").length / reviewed.length) * 100)
    : null;
  const lang = languages.data?.find((l) => l.code === user?.currentLanguageCode);
  const level = lang?.levels.find((l) => l.code === user?.currentLevelCode);
  const maxUpcoming = Math.max(1, ...(queue.data?.upcoming.map((u) => u.count) ?? [1]));

  return (
    <div className="mx-auto max-w-[1128px]">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold text-ink md:text-[30px]">
          Vocabulary
          <span lang="ko" className="font-normal">
            어휘
          </span>
        </h1>
        <p className="mt-1 text-[15px] text-text-muted">
          Review words on a spaced-repetition schedule (SM-2). Rate how well you remembered each one.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {queue.isLoading ? (
            <CardSkeleton lines={5} className="h-[340px]" />
          ) : queue.error || !queue.data ? (
            <ErrorState error={queue.error} onRetry={() => queue.refetch()} title="We couldn't load your review queue" />
          ) : queue.data.due.length === 0 ? (
            <EmptyState
              title={queue.data.totalSaved === 0 ? "No saved words yet" : "You're all caught up"}
              description={
                queue.data.totalSaved === 0
                  ? "Save words while you study a lesson. They'll come back here on a spaced-repetition schedule."
                  : `You reviewed ${pluralize(queue.data.reviewedToday, "word")} today. The next words come back on schedule.`
              }
              action={
                queue.data.totalSaved === 0 ? (
                  <Button asChild>
                    <Link href="/learning-paths">Go to lessons</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ReviewSession
              key={session}
              deck={queue.data.due}
              onDone={() => {
                void queue.refetch().then(() => setSession((s) => s + 1));
              }}
            />
          )}

          <SectionCard aria-labelledby="saved-h">
            <h2 id="saved-h" className="text-[16px] font-bold text-ink">
              Saved words
            </h2>
            {saved.isLoading ? (
              <CardSkeleton lines={3} className="mt-3 border-0 p-0" />
            ) : saved.error ? (
              <ErrorState error={saved.error} onRetry={() => saved.refetch()} className="mt-3" />
            ) : (
              <SavedWordsTable words={savedList} topic={topic} onClearTopic={() => setTopic(null)} />
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-sky bg-surface px-4 py-3.5">
              <p className="text-[26px] leading-tight font-bold text-ink">{queue.data?.totalSaved ?? "–"}</p>
              <p className="text-[12px] text-text-muted">words saved</p>
            </div>
            <div className="rounded-2xl bg-pale px-4 py-3.5">
              <p className="text-[26px] leading-tight font-bold text-ink">{queue.data?.dueCount ?? "–"}</p>
              <p className="text-[12px] text-text-muted">due today</p>
            </div>
            <div className="rounded-2xl border border-sky bg-surface px-4 py-3.5">
              <p className="text-[26px] leading-tight font-bold text-ink">{recall === null ? "–" : `${recall}%`}</p>
              <p className="text-[12px] text-text-muted">recall rate</p>
            </div>
          </div>

          <SectionCard aria-labelledby="collection-h" className="px-6 py-5">
            <h2 id="collection-h" className="text-[16px] font-bold text-ink">
              My collection
            </h2>
            <p className="text-[13px] text-text-muted">
              {lang ? `${lang.name}${level ? ` · ${level.name}` : ""} · ` : ""}by topic
            </p>
            {byTopic.length === 0 ? (
              <p className="mt-3 text-[13px] text-text-muted">Saved words will be grouped by topic here.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-[14px]">
                {byTopic.map(([t, count]) => (
                  <li key={t}>
                    <button
                      type="button"
                      aria-pressed={topic === t}
                      onClick={() => {
                        setTopic(topic === t ? null : t);
                        document.getElementById("saved-h")?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="focus-ring flex w-full justify-between rounded-lg px-1 py-0.5 text-left hover:bg-pale aria-pressed:bg-pale"
                    >
                      <span className="text-ink">
                        <RichText text={t} />
                      </span>
                      <span className="font-bold text-ink">{pluralize(count, "word")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard aria-labelledby="upcoming-h" className="px-6 py-5">
            <h2 id="upcoming-h" className="text-[16px] font-bold text-ink">
              Upcoming reviews
            </h2>
            {!queue.data || queue.data.upcoming.every((u) => u.count === 0) ? (
              <p className="mt-2 text-[13px] text-text-muted">Nothing scheduled for the next 7 days.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {queue.data.upcoming.map((u) => (
                  <li key={u.date} className="flex items-center gap-3 text-[13px]">
                    <span className="w-14 shrink-0 text-text">{formatDate(u.date, { weekday: "short", day: "numeric" })}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-pale">
                      <span className="block h-full rounded-full bg-brand-soft" style={{ width: `${(u.count / maxUpcoming) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right font-bold text-ink tabular-nums">{u.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard className="px-6 py-5">
            <h2 className="text-[14px] font-bold text-ink">How scheduling works</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-text">
              SM-2 sets the next review from your rating. The algorithm sits behind a replaceable interface, so it can be
              swapped for FSRS later.
            </p>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

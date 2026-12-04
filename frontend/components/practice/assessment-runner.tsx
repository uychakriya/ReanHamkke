"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, MessageCircleQuestion, RotateCcw, Timer, XCircle } from "lucide-react";
import { toast } from "sonner";
import { RichText } from "@/components/common/ko";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { useTutor } from "@/components/tutor/tutor-provider";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import type { AnswerPayload, AssessmentResultDto, QuestionDto, SubmitAssessmentRequest } from "@/lib/api/types";
import { formatDuration, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isAnswered, QuestionInput, QUESTION_TYPE_LABEL } from "./question-input";

export type AssessmentMeta = {
  eyebrow: React.ReactNode;
  title: string;
  passMark: number;
  timeLimitSeconds: number | null;
  /** Lesson to use as AI Tutor context for "Ask AI Tutor why". */
  lessonId?: number;
  backHref: string;
  backLabel: string;
};

type Submit = (body: SubmitAssessmentRequest) => Promise<AssessmentResultDto>;

function useCountdown(seconds: number | null, onExpire: () => void) {
  const [left, setLeft] = useState(seconds);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (seconds === null) return;
    const started = Date.now();
    const id = window.setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        window.clearInterval(id);
        expire.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [seconds]);
  return left;
}

function Results({
  result,
  questions,
  meta,
  onRetry,
}: {
  result: AssessmentResultDto;
  questions: QuestionDto[];
  meta: AssessmentMeta;
  onRetry: () => void;
}) {
  const tutor = useTutor();
  const byId = new Map(questions.map((q) => [q.id, q]));
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="space-y-5">
      <SectionCard className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between" aria-live="polite">
        <div>
          <Eyebrow>Your result</Eyebrow>
          <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-[44px] leading-none font-bold text-ink outline-none">
            {Math.round(result.score)}%
          </h2>
          <p className="mt-2 text-[14px] text-text">
            {result.correctCount} of {result.totalCount} correct · pass mark {result.passMark}%
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <span
            className={cn(
              "rounded-full px-5 py-1.5 text-[14px] font-bold",
              result.passed ? "bg-sky text-ink" : "bg-cream text-amber",
            )}
          >
            {result.passed ? "Passed" : "Not passed yet"}
          </span>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={onRetry}>
              <RotateCcw aria-hidden /> Retry
            </Button>
            <Button asChild>
              <Link href={meta.backHref}>{meta.backLabel}</Link>
            </Button>
          </div>
        </div>
      </SectionCard>

      {result.weakTopics.length > 0 || result.recommendation ? (
        <div className="grid gap-5 md:grid-cols-2">
          {result.weakTopics.length > 0 ? (
            <SectionCard tone="pale">
              <h3 className="text-[15px] font-bold text-ink">Topics to revisit</h3>
              <ul className="mt-3 space-y-1.5 text-[14px] text-ink">
                {result.weakTopics.map((t) => (
                  <li key={t.topic} className="flex justify-between gap-3">
                    <RichText text={t.topic} />
                    <span className="text-text-muted">{pluralize(t.missed, "miss", "misses")}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ) : null}
          {result.recommendation ? (
            <SectionCard>
              <Eyebrow>Recommended revision</Eyebrow>
              <h3 className="mt-2 text-[16px] font-bold text-ink">
                <RichText text={result.recommendation.lessonTitle} />
              </h3>
              <p className="mt-1 text-[13px] text-text">
                <RichText text={result.recommendation.reason} />
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link href={`/lessons/${result.recommendation.lessonId}`}>Open lesson</Link>
              </Button>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      <SectionCard aria-labelledby="answers-h">
        <h3 id="answers-h" className="text-[16px] font-bold text-ink">
          Answers
        </h3>
        <ol className="mt-3 divide-y divide-sky">
          {result.results.map((r, i) => {
            const q = byId.get(r.questionId);
            return (
              <li key={r.questionId} className="py-4">
                <div className="flex items-start gap-3">
                  {r.correct ? (
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand" aria-label="Correct" />
                  ) : (
                    <XCircle className="mt-0.5 size-5 shrink-0 text-amber" aria-label="Incorrect" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5 text-[14px]">
                    <p className="font-bold text-ink">
                      {i + 1}. <RichText text={q?.prompt ?? `Question ${i + 1}`} />
                    </p>
                    <p className="text-text">
                      Your answer: <span className={cn("font-bold", r.correct ? "text-ink" : "text-amber")}><RichText text={r.yourAnswer || "—"} /></span>
                    </p>
                    {!r.correct ? (
                      <p className="text-text">
                        Correct answer: <span className="font-bold text-ink"><RichText text={r.correctAnswer} /></span>
                      </p>
                    ) : null}
                    {r.explanation ? (
                      <p className="rounded-lg bg-pale px-3 py-2 text-[13px] text-text">
                        <RichText text={r.explanation} />
                      </p>
                    ) : null}
                    {!r.correct ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="-ml-2"
                        onClick={() =>
                          void tutor.ask({
                            intent: "EXPLAIN_WRONG_ANSWER",
                            question: `Why is "${r.yourAnswer || "my answer"}" wrong here, and why is "${r.correctAnswer}" correct?`,
                            questionId: r.questionId,
                            learnerAnswer: r.yourAnswer,
                            selectedText: q?.prompt,
                            lessonId: meta.lessonId,
                          })
                        }
                      >
                        <MessageCircleQuestion aria-hidden /> Ask AI Tutor why
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </div>
  );
}

export function AssessmentRunner({ questions, meta, submit }: { questions: QuestionDto[]; meta: AssessmentMeta; submit: Submit }) {
  const [attempt, setAttempt] = useState(0);
  return <Attempt key={attempt} questions={questions} meta={meta} submit={submit} onRetry={() => setAttempt((a) => a + 1)} />;
}

function Attempt({
  questions,
  meta,
  submit,
  onRetry,
}: {
  questions: QuestionDto[];
  meta: AssessmentMeta;
  submit: Submit;
  onRetry: () => void;
}) {
  const sorted = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerPayload>>({});
  const [result, setResult] = useState<AssessmentResultDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const questionHeading = useRef<HTMLHeadingElement>(null);

  const doSubmit = useCallback(async () => {
    if (submitting || result) return;
    setSubmitting(true);
    try {
      const res = await submit({
        answers: sorted.map((q) => ({ questionId: q.id, ...(answers[q.id] ?? {}) })),
        durationSeconds: Math.round((Date.now() - startedAt) / 1000),
      });
      setResult(res);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(errorMessage(e, "We couldn't submit your answers. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }, [answers, result, sorted, startedAt, submit, submitting]);

  const left = useCountdown(meta.timeLimitSeconds, () => {
    toast.info("Time's up — submitting your answers.");
    void doSubmit();
  });

  const total = sorted.length;
  const answeredCount = sorted.filter((q) => isAnswered(q, answers[q.id])).length;

  const header = (
    <header className="mb-6">
      <div className="text-[13px] text-text">{meta.eyebrow}</div>
      <h1 className="mt-2 text-[28px] font-bold text-ink md:text-[30px]">
        <RichText text={meta.title} />
      </h1>
      <p className="mt-1 text-[13px] text-text-muted">
        {pluralize(total, "question")} · pass mark {meta.passMark}% ·{" "}
        {meta.timeLimitSeconds ? `${Math.round(meta.timeLimitSeconds / 60)} min time limit` : "no time limit"}
      </p>
    </header>
  );

  if (total === 0) {
    return (
      <div className="mx-auto max-w-[1128px]">
        {header}
        <EmptyState
          title="No questions yet"
          description="Your teachers haven't added questions here yet."
          action={
            <Button asChild variant="outline">
              <Link href={meta.backHref}>{meta.backLabel}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (result) {
    return (
      <div className="mx-auto max-w-[1128px]">
        {header}
        <Results result={result} questions={sorted} meta={meta} onRetry={onRetry} />
      </div>
    );
  }

  const q = sorted[index];
  const last = index === total - 1;
  const go = (i: number) => {
    setIndex(i);
    requestAnimationFrame(() => questionHeading.current?.focus());
  };

  return (
    <div className="mx-auto max-w-[1128px]">
      {header}
      <div className="mb-7 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-sky"
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
        >
          <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
        <span className="shrink-0 text-[13px] font-bold text-ink" aria-live="polite">
          Question {index + 1} of {total}
        </span>
        {left !== null ? (
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[13px] font-bold tabular-nums",
              left <= 30 ? "bg-cream text-amber" : "bg-pale text-ink",
            )}
            aria-label={`Time left ${formatDuration(left)}`}
            role="timer"
          >
            <Timer className="size-3.5" aria-hidden /> {formatDuration(left)}
          </span>
        ) : null}
      </div>

      <SectionCard className="px-7 py-7" aria-labelledby="q-heading">
        <Eyebrow className="text-ink">{QUESTION_TYPE_LABEL[q.type]}</Eyebrow>
        <h2 id="q-heading" ref={questionHeading} tabIndex={-1} className="mt-3 mb-5 text-[20px] font-bold text-ink outline-none">
          <RichText text={q.prompt} />
        </h2>
        <QuestionInput q={q} value={answers[q.id]} onChange={(a) => setAnswers((prev) => ({ ...prev, [q.id]: a }))} />
        <div className="mt-6 flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0}>
            <ArrowLeft aria-hidden /> Back
          </Button>
          {last ? (
            <Button size="lg" onClick={() => void doSubmit()} disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Submit answers
            </Button>
          ) : (
            <Button size="lg" onClick={() => go(index + 1)}>
              Next
            </Button>
          )}
        </div>
        {last && answeredCount < total ? (
          <p className="mt-3 text-right text-[12px] text-text-muted">
            {pluralize(total - answeredCount, "question")} unanswered — unanswered questions count as incorrect.
          </p>
        ) : null}
      </SectionCard>

      <nav aria-label="Jump to question" className="mt-4 flex flex-wrap gap-2">
        {sorted.map((qq, i) => (
          <button
            key={qq.id}
            type="button"
            onClick={() => go(i)}
            aria-current={i === index ? "step" : undefined}
            aria-label={`Question ${i + 1}${isAnswered(qq, answers[qq.id]) ? ", answered" : ""}`}
            className={cn(
              "focus-ring grid size-9 place-items-center rounded-lg border-2 text-[13px] font-bold",
              i === index ? "border-brand bg-pale text-ink" : isAnswered(qq, answers[qq.id]) ? "border-sky bg-sky text-ink" : "border-sky bg-surface text-text",
            )}
          >
            {i + 1}
          </button>
        ))}
      </nav>
      <p className="mt-6 text-[12px] text-text-muted">
        Your answers are sent to the server, which holds the answer key, scores the attempt and saves it.
      </p>
    </div>
  );
}

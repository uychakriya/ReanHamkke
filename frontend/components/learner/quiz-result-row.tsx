import Link from "next/link";
import type { QuizAttemptSummaryDto } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { RichText } from "@/components/common/ko";
import { cn } from "@/lib/utils";

export function attemptHref(a: QuizAttemptSummaryDto) {
  if (a.quizId) return `/quizzes/${a.quizId}`;
  if (a.lessonId) return `/lessons/${a.lessonId}/practice`;
  return "/quizzes";
}

/** Row from the Figma "Recent quiz results" card: title, date · pass mark, score, Passed/Retry pill. */
export function QuizResultRow({ attempt }: { attempt: QuizAttemptSummaryDto }) {
  return (
    <li className="flex items-center gap-4 border-t border-sky py-3 first:border-t-0">
      <div className="min-w-0 flex-1">
        <Link href={attemptHref(attempt)} className="focus-ring block truncate rounded text-[14px] text-ink hover:underline">
          <RichText text={attempt.title} />
        </Link>
        <p className="text-[12px] text-text-muted">
          {formatDate(attempt.submittedAt)} · pass mark {attempt.passMark}%
        </p>
      </div>
      <span className="text-[14px] font-bold text-ink tabular-nums">{Math.round(attempt.score)}%</span>
      {attempt.passed ? (
        <span className="w-20 shrink-0 sm:w-[116px] rounded-full bg-sky py-1 text-center text-[12px] font-bold text-ink">Passed</span>
      ) : (
        <Link
          href={attemptHref(attempt)}
          className={cn(
            "focus-ring w-20 shrink-0 sm:w-[116px] rounded-full bg-cream py-1 text-center text-[12px] font-bold text-amber hover:bg-cream-line",
          )}
          aria-label={`Retry ${attempt.title}`}
        >
          Retry
        </Link>
      )}
    </li>
  );
}

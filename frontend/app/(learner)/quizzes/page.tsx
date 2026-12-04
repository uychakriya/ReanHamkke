"use client";

import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { RichText } from "@/components/common/ko";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { QuizResultRow } from "@/components/learner/quiz-result-row";
import { Button } from "@/components/ui/button";
import { useCourses, useLearningPaths } from "@/lib/api/learning";
import { useQuizAttempts } from "@/lib/api/practice";

export default function QuizzesPage() {
  const { user } = useAuth();
  const paths = useLearningPaths(user?.currentLanguageCode ?? "ko");
  const attempts = useQuizAttempts();
  const courseIds = paths.data?.flatMap((p) => p.courses.map((c) => c.id)) ?? [];
  const courses = useCourses(courseIds);

  const loadingCourses = paths.isLoading || courses.some((c) => c.isLoading);
  const courseError = paths.error ?? courses.find((c) => c.error)?.error;
  const quizzes = courses
    .map((c) => c.data)
    .filter((c): c is NonNullable<typeof c> => Boolean(c?.quiz))
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const best = new Map<number, number>();
  for (const a of attempts.data ?? []) {
    if (a.quizId !== null) best.set(a.quizId, Math.max(best.get(a.quizId) ?? 0, a.score));
  }

  return (
    <div className="mx-auto max-w-[1128px]">
      <PageHeader title="Quizzes" description="Course quizzes and your past results. Scores are calculated on the server." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <SectionCard aria-labelledby="course-quizzes">
          <h2 id="course-quizzes" className="text-[16px] font-bold text-ink">
            Course quizzes
          </h2>
          {loadingCourses ? (
            <CardSkeleton lines={4} className="mt-3 border-0 p-0" />
          ) : courseError ? (
            <ErrorState error={courseError} onRetry={() => paths.refetch()} className="mt-3" />
          ) : quizzes.length === 0 ? (
            <p className="mt-3 text-[13px] text-text-muted">No course quizzes are published yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-sky">
              {quizzes.map((c) => {
                const q = c.quiz!;
                const b = best.get(q.id);
                return (
                  <li key={q.id} className="flex flex-wrap items-center gap-4 py-4">
                    <ClipboardCheck className="size-5 shrink-0 text-ink" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-ink">
                        <RichText text={q.title} />
                      </p>
                      <p className="text-[12px] text-text-muted">
                        Course {c.code} · {q.questionCount} questions · pass mark {q.passMark}%
                        {q.timeLimitSeconds ? ` · ${Math.round(q.timeLimitSeconds / 60)} min` : ""}
                        {b !== undefined ? ` · best ${Math.round(b)}%` : ""}
                      </p>
                    </div>
                    <Button asChild variant={b !== undefined && b >= q.passMark ? "outline" : "default"} size="sm">
                      <Link href={`/quizzes/${q.id}`}>{b === undefined ? "Start" : "Retake"}</Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard aria-labelledby="history">
          <h2 id="history" className="text-[16px] font-bold text-ink">
            Your results
          </h2>
          {attempts.isLoading ? (
            <CardSkeleton lines={4} className="mt-3 border-0 p-0" />
          ) : attempts.error ? (
            <ErrorState error={attempts.error} onRetry={() => attempts.refetch()} className="mt-3" />
          ) : (attempts.data ?? []).length === 0 ? (
            <EmptyState
              className="mt-3"
              title="No attempts yet"
              description="Lesson practice quizzes and course quizzes you take will appear here."
            />
          ) : (
            <ul className="mt-2">
              {attempts.data!.map((a) => (
                <QuizResultRow key={a.attemptId} attempt={a} />
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

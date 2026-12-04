"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RichText } from "@/components/common/ko";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { AssessmentRunner } from "@/components/practice/assessment-runner";
import { useQuiz, useSubmitQuiz } from "@/lib/api/practice";

export default function CourseQuizPage() {
  const params = useParams<{ quizId: string }>();
  const quizId = Number(params.quizId);
  const quiz = useQuiz(quizId);
  const submit = useSubmitQuiz(quizId);

  if (quiz.isLoading) return <PageSkeleton />;
  if (quiz.error || !quiz.data) {
    return <ErrorState error={quiz.error} onRetry={() => quiz.refetch()} title="We couldn't load this quiz" />;
  }
  const q = quiz.data;
  return (
    <AssessmentRunner
      questions={q.questions}
      submit={(body) => submit.mutateAsync(body)}
      meta={{
        eyebrow: (
          <Link href={`/courses/${q.courseId}`} className="hover:text-ink hover:underline">
            <RichText text={q.courseTitle} />
          </Link>
        ),
        title: q.title,
        passMark: q.passMark,
        timeLimitSeconds: q.timeLimitSeconds,
        backHref: `/courses/${q.courseId}`,
        backLabel: "Back to course",
      }}
    />
  );
}

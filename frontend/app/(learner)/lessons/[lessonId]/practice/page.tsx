"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RichText } from "@/components/common/ko";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { AssessmentRunner } from "@/components/practice/assessment-runner";
import { useTutorLesson } from "@/components/tutor/tutor-provider";
import { isApiError } from "@/lib/api/client";
import { useLesson } from "@/lib/api/learning";
import { useLessonExercises, useSubmitLessonPractice } from "@/lib/api/practice";

export default function LessonPracticePage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = Number(params.lessonId);
  const lesson = useLesson(lessonId);
  const exercises = useLessonExercises(lessonId);
  const submit = useSubmitLessonPractice(lessonId);
  const l = lesson.data;

  useTutorLesson(
    l
      ? {
          lessonId: l.id,
          labels: [l.languageName, l.levelName, `Course ${l.courseCode}`, `Lesson ${l.title.split(/\s*[—–]\s*/)[0]}`, "Practice quiz"],
        }
      : null,
  );

  if (lesson.isLoading || exercises.isLoading) return <PageSkeleton />;
  const error = lesson.error ?? exercises.error;
  if (isApiError(error) && error.status === 423) {
    return (
      <ErrorState
        error={error}
        title="This lesson is locked"
        className="mx-auto max-w-xl"
      />
    );
  }
  if (error || !l || !exercises.data) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void lesson.refetch();
          void exercises.refetch();
        }}
        title="We couldn't load this practice quiz"
      />
    );
  }

  const shortTitle = l.title.split(/\s*[—–]\s*/)[0];
  return (
    <AssessmentRunner
      questions={exercises.data}
      submit={(body) => submit.mutateAsync(body)}
      meta={{
        eyebrow: (
          <Link href={`/lessons/${l.id}`} className="hover:text-ink hover:underline">
            Course {l.courseCode} · <RichText text={l.courseTitle} />
          </Link>
        ),
        title: `${shortTitle} practice quiz`,
        passMark: l.passMark,
        timeLimitSeconds: null,
        lessonId: l.id,
        backHref: `/lessons/${l.id}`,
        backLabel: "Back to lesson",
      }}
    />
  );
}

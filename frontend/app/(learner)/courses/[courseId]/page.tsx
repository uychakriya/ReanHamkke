"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ClipboardCheck, Timer } from "lucide-react";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import { ProgressBar } from "@/components/common/progress-bar";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { RichText } from "@/components/common/ko";
import { LessonList, courseStateLabel } from "@/components/learner/lesson-list";
import { Button } from "@/components/ui/button";
import { useCourse } from "@/lib/api/learning";
import { formatMinutes } from "@/lib/format";

export default function CoursePage() {
  const params = useParams<{ courseId: string }>();
  const courseId = Number(params.courseId);
  const { data: course, isLoading, error, refetch } = useCourse(courseId);

  if (isLoading) return <PageSkeleton />;
  if (error || !course) return <ErrorState error={error} onRetry={() => refetch()} title="We couldn't load this course" />;

  const next = [...course.lessons]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .find((l) => l.state === "IN_PROGRESS" || l.state === "AVAILABLE");

  return (
    <div className="mx-auto max-w-[1128px] space-y-5">
      <nav aria-label="Breadcrumb" className="text-[13px] text-text-muted">
        <Link href="/learning-paths" className="hover:text-ink hover:underline">
          <RichText text={course.pathTitle} />
        </Link>{" "}
        › Course {course.code}
      </nav>
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-ink md:text-[30px]">
            <RichText text={course.title} />
          </h1>
          <p className="mt-1 max-w-2xl text-[15px] text-text-muted">
            <RichText text={course.description} />
          </p>
        </div>
        {next ? (
          <Button asChild size="lg">
            <Link href={`/lessons/${next.id}`}>{next.state === "IN_PROGRESS" ? "Continue lesson" : "Start next lesson"}</Link>
          </Button>
        ) : null}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <SectionCard aria-labelledby="lessons-title">
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 id="lessons-title" className="text-[16px] font-bold text-ink">
              Lessons
            </h2>
            <span className="text-[12px] text-text-muted">Each lesson unlocks when the previous one is complete.</span>
          </div>
          <LessonList lessons={course.lessons} />
        </SectionCard>

        <div className="space-y-5">
          <SectionCard>
            <Eyebrow>Course progress</Eyebrow>
            <div className="mt-3 mb-2 flex justify-between text-[13px]">
              <span className="text-text">
                {course.completedLessons} of {course.lessonCount} lessons
              </span>
              <span className="font-bold text-ink">{Math.round(course.progressPercent)}%</span>
            </div>
            <ProgressBar value={course.progressPercent} label="Course progress" />
            <p className="mt-3 text-[13px] text-text">
              {courseStateLabel(course.state, course.progressPercent)} · about {formatMinutes(course.estimatedMinutes)}
            </p>
          </SectionCard>

          <SectionCard tone="pale" aria-labelledby="quiz-title">
            <Eyebrow className="text-ink">Course quiz</Eyebrow>
            {course.quiz ? (
              <>
                <h2 id="quiz-title" className="mt-2 text-[18px] font-bold text-ink">
                  <RichText text={course.quiz.title} />
                </h2>
                <ul className="mt-3 space-y-1.5 text-[13px] text-text">
                  <li className="flex items-center gap-2">
                    <ClipboardCheck className="size-4 text-ink" aria-hidden /> {course.quiz.questionCount} questions · pass
                    mark {course.quiz.passMark}%
                  </li>
                  <li className="flex items-center gap-2">
                    <Timer className="size-4 text-ink" aria-hidden />
                    {course.quiz.timeLimitSeconds ? `${Math.round(course.quiz.timeLimitSeconds / 60)} minute time limit` : "No time limit"}
                  </li>
                </ul>
                <Button asChild size="lg" className="mt-5 w-full">
                  <Link href={`/quizzes/${course.quiz.id}`}>Take the course quiz</Link>
                </Button>
              </>
            ) : (
              <p id="quiz-title" className="mt-2 text-[13px] text-text">
                This course doesn&apos;t have a published quiz yet.
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import { ProgressBar } from "@/components/common/progress-bar";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { RichText } from "@/components/common/ko";
import { LessonList, courseStateLabel } from "@/components/learner/lesson-list";
import { useLearningPaths } from "@/lib/api/learning";
import { useLanguages } from "@/lib/api/users";
import type { CourseSummaryDto, LearningPathDto } from "@/lib/api/types";
import { cn } from "@/lib/utils";

function CourseCard({ course, defaultOpen }: { course: CourseSummaryDto; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `course-${course.id}-lessons`;
  const hours = Math.round((course.estimatedMinutes / 60) * 10) / 10;
  return (
    <article className="overflow-hidden rounded-2xl border border-sky bg-surface shadow-card">
      <div className="flex flex-col gap-4 px-6 py-6 md:flex-row md:items-center">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          className="focus-ring flex min-w-0 flex-1 items-center gap-4 rounded-xl text-left"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-pale text-[15px] font-bold text-ink">
            {course.code}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-[17px] font-bold text-ink">
              <RichText text={course.title} />
              <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
            </span>
            <span className="mt-0.5 block text-[13px] text-text">
              <RichText text={course.description} />
            </span>
          </span>
        </button>
        <div className="w-full shrink-0 md:w-[316px]">
          <div className="mb-1.5 flex justify-between text-[12px]">
            <span className="text-text-muted">
              {course.completedLessons} of {course.lessonCount} lessons
            </span>
            <span className="font-bold text-ink">{Math.round(course.progressPercent)}%</span>
          </div>
          <ProgressBar value={course.progressPercent} label={`${course.title} progress`} size="sm" />
          <p className="mt-2 text-[12px] font-bold text-ink">{courseStateLabel(course.state, course.progressPercent)}</p>
        </div>
      </div>
      {open ? (
        <div id={panelId} className="grid gap-6 border-t border-sky px-6 py-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="text-[13px] text-text">
            <Eyebrow className="text-text">About this course</Eyebrow>
            <p className="mt-2 text-[14px]">
              <RichText text={course.description} />
            </p>
            <p className="mt-4">
              Estimated duration: <span className="font-bold text-ink">{hours} hours</span>
            </p>
            <p className="mt-1">Each lesson unlocks when the previous one is complete.</p>
            <Link
              href={`/courses/${course.id}`}
              className="focus-ring mt-4 inline-block rounded text-[13px] font-bold text-ink hover:underline"
            >
              Open course page and quiz →
            </Link>
          </div>
          <LessonList lessons={course.lessons} />
        </div>
      ) : null}
    </article>
  );
}

function PathView({ path }: { path: LearningPathDto }) {
  const totalMinutes = path.courses.reduce((s, c) => s + c.estimatedMinutes, 0);
  const courses = [...path.courses].sort((a, b) => a.orderIndex - b.orderIndex);
  const openId = (courses.find((c) => c.state === "IN_PROGRESS") ?? courses.find((c) => c.state === "AVAILABLE"))?.id;
  const ordered = courses.flatMap((c) => [...c.lessons].sort((a, b) => a.orderIndex - b.orderIndex).map((l) => ({ l, c })));
  const next = ordered.find((x) => x.l.state === "IN_PROGRESS") ?? ordered.find((x) => x.l.state === "AVAILABLE");
  return (
    <div className="space-y-4">
      {next ? (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-brand-soft bg-pale px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide text-text-muted uppercase">
              {next.l.state === "IN_PROGRESS" ? "Pick up where you left off" : "Next up"}
            </p>
            <p className="truncate text-[16px] font-bold text-ink">
              <RichText text={next.l.title} />
            </p>
            <p className="text-[12px] text-text-muted">
              Course {next.c.code} · <RichText text={next.c.title} /> · about {next.l.estimatedMinutes} min. Finishing it unlocks the next lesson.
            </p>
          </div>
          <Link
            href={`/lessons/${next.l.id}`}
            className="focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft px-5 text-[14px] font-bold text-ink hover:bg-brand/45"
          >
            {next.l.state === "IN_PROGRESS" ? "Continue lesson" : "Start lesson"}
          </Link>
        </div>
      ) : path.lessonCount > 0 && path.completedLessons >= path.lessonCount ? (
        <div className="rounded-2xl border-2 border-sky bg-surface px-6 py-4 text-[14px] font-bold text-ink">
          You&apos;ve completed every lesson in this path.
        </div>
      ) : null}
      <SectionCard className="flex flex-col gap-6 px-7 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <Eyebrow className="text-text">Learning path</Eyebrow>
          <h2 className="mt-1 text-[22px] font-bold text-ink">
            <RichText text={path.title} />
          </h2>
          <p className="mt-1.5 text-[14px] text-text">
            <RichText text={path.description} />
          </p>
          {path.objectives.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-text">
              {path.objectives.map((o) => (
                <li key={o}>
                  <RichText text={o} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="w-full shrink-0 md:w-[388px]">
          <div className="mb-2 flex justify-between text-[13px]">
            <span className="text-text">Path progress</span>
            <span className="font-bold text-ink">{Math.round(path.progressPercent)}%</span>
          </div>
          <ProgressBar value={path.progressPercent} label="Path progress" />
          <p className="mt-2.5 text-[12px] text-text-muted">
            {path.completedLessons} of {path.lessonCount} lessons · about {Math.round(totalMinutes / 60)} hours total
          </p>
        </div>
      </SectionCard>
      {courses.length === 0 ? (
        <EmptyState title="No courses published yet" description="Your teachers haven't published courses in this path yet." />
      ) : (
        courses.map((c) => <CourseCard key={c.id} course={c} defaultOpen={c.id === openId} />)
      )}
    </div>
  );
}

export default function LearningPathsPage() {
  const { user } = useAuth();
  const lang = user?.currentLanguageCode ?? "ko";
  const paths = useLearningPaths(lang);
  const languages = useLanguages();
  const language = languages.data?.find((l) => l.code === lang);
  const [selected, setSelected] = useState<string | null>(null);
  const levelOrder = (code: string) => language?.levels.find((l) => l.code === code)?.orderIndex ?? 99;

  const list = paths.data ?? [];
  const preferred = list.find((p) => p.levelCode === user?.currentLevelCode) ?? list[0];
  const activeLevel = selected ?? preferred?.levelCode ?? null;
  const active = list.find((p) => p.levelCode === activeLevel) ?? preferred;

  return (
    <div className="mx-auto max-w-[1128px]">
      <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-ink md:text-[30px]">Learning paths</h1>
          <p className="mt-1 text-[15px] text-text-muted">
            {language ? (
              <>
                {language.name} <span lang={language.code}>{language.nativeName}</span> ·{" "}
              </>
            ) : null}
            every lesson is prepared and reviewed by your teachers.
          </p>
        </div>
        {list.length > 1 ? (
          <div role="group" aria-label="Level" className="flex rounded-2xl border border-sky bg-surface p-1.5">
            {[...list]
              .sort((a, b) => levelOrder(a.levelCode) - levelOrder(b.levelCode))
              .map((p) => {
                const on = p.levelCode === active?.levelCode;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSelected(p.levelCode)}
                    className={cn(
                      "focus-ring rounded-xl px-5 py-2.5 text-[14px] font-bold text-ink transition-colors",
                      on ? "bg-pale" : "hover:bg-pale/50",
                    )}
                  >
                    {p.levelName}
                  </button>
                );
              })}
          </div>
        ) : null}
      </header>

      {paths.isLoading ? (
        <PageSkeleton />
      ) : paths.error ? (
        <ErrorState error={paths.error} onRetry={() => paths.refetch()} />
      ) : !active ? (
        <EmptyState
          title="No learning paths yet"
          description="There are no published paths for this language yet. Check back soon, or choose another language in your profile."
          action={
            <Link href="/profile" className="font-bold text-ink underline">
              Change language
            </Link>
          }
        />
      ) : (
        <PathView path={active} />
      )}
    </div>
  );
}

"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { RichText } from "@/components/common/ko";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/states";
import { LessonList } from "@/components/learner/lesson-list";
import { useLearningPaths } from "@/lib/api/learning";
import type { Skill } from "@/lib/api/types";

/** Published lessons of one skill (e.g. Grammar 문법), grouped by path and course, from GET /learning-paths. */
export function SkillLessons({
  skill,
  title,
  titleKo,
  description,
}: {
  skill: Skill;
  title: string;
  titleKo: string;
  description: string;
}) {
  const { user } = useAuth();
  const paths = useLearningPaths(user?.currentLanguageCode ?? "ko");

  const groups =
    paths.data?.flatMap((p) =>
      [...p.courses]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((c) => ({ path: p, course: c, lessons: c.lessons.filter((l) => l.skill === skill) }))
        .filter((g) => g.lessons.length > 0),
    ) ?? [];
  const total = groups.reduce((s, g) => s + g.lessons.length, 0);
  const done = groups.reduce((s, g) => s + g.lessons.filter((l) => l.state === "COMPLETED").length, 0);

  return (
    <div className="mx-auto max-w-[1128px]">
      <PageHeader
        title={
          <>
            {title} <span lang="ko" className="font-normal">{titleKo}</span>
          </>
        }
        description={description}
        actions={
          total > 0 ? (
            <span className="rounded-full border-2 border-sky bg-surface px-4 py-2 text-[13px] font-bold text-ink">
              {done} of {total} lessons completed
            </span>
          ) : undefined
        }
      />
      {paths.isLoading ? (
        <PageSkeleton />
      ) : paths.error ? (
        <ErrorState error={paths.error} onRetry={() => paths.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState
          title={`No ${title.toLowerCase()} lessons published yet`}
          description="When your teachers publish lessons for this skill they'll be listed here."
        />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <SectionCard key={g.course.id} aria-labelledby={`c-${g.course.id}`}>
              <p className="text-[12px] text-text-muted">
                <RichText text={g.path.title} />
              </p>
              <h2 id={`c-${g.course.id}`} className="mb-3 text-[17px] font-bold text-ink">
                Course {g.course.code} · <RichText text={g.course.title} />
              </h2>
              <LessonList lessons={g.lessons} />
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
}

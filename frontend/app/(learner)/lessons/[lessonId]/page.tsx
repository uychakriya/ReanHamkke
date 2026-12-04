"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { RichText } from "@/components/common/ko";
import { useAuth } from "@/components/providers/auth-provider";
import { SectionCard } from "@/components/common/page-header";
import { ErrorState, PageSkeleton } from "@/components/common/states";
import { LessonSection, sectionAnchor } from "@/components/learner/lesson-sections";
import { VocabularyList } from "@/components/learner/vocabulary-list";
import { useNavOverride } from "@/components/shell/app-shell";
import { useTutor, useTutorLesson } from "@/components/tutor/tutor-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, isApiError } from "@/lib/api/client";
import { useCompleteLesson, useLearningPaths, useLesson, useStartLesson } from "@/lib/api/learning";
import type { LessonDetailDto, Skill } from "@/lib/api/types";
import { SKILL_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

const NAV_FOR_SKILL: Partial<Record<Skill, string>> = { GRAMMAR: "grammar", READING: "reading", VOCABULARY: "vocabulary" };

type TocItem = { id: string; label: string };

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join("|");
  useEffect(() => {
    const els = key
      .split("|")
      .map((id) => document.getElementById(id))
      .filter((e): e is HTMLElement => Boolean(e));
    if (els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [key]);
  return active;
}

type Prereq = { id: number; title: string };

function LockedLesson({ error, prerequisites }: { error: unknown; prerequisites?: Prereq[] }) {
  // The 423 LESSON_LOCKED body carries `prerequisites` (see docs/api-contract.md, Frontend requests).
  const body = isApiError(error) ? (error.body as unknown as { prerequisites?: Prereq[] }) : undefined;
  const prereqs = prerequisites ?? body?.prerequisites ?? [];
  const { user } = useAuth();
  const paths = useLearningPaths(user?.currentLanguageCode ?? "ko");

  // The learner's next open lesson: the first IN_PROGRESS/AVAILABLE lesson, in path → course → lesson order.
  const ordered =
    paths.data?.flatMap((p) =>
      [...p.courses]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .flatMap((c) => [...c.lessons].sort((a, b) => a.orderIndex - b.orderIndex).map((l) => ({ ...l, course: c, path: p }))),
    ) ?? [];
  const currentId = Number(useParams<{ lessonId: string }>().lessonId);
  // Prefer an open lesson in the same course the learner clicked (e.g. stay in Vocabulary), then anywhere in the path.
  const clickedCourseId = ordered.find((l) => l.id === currentId)?.course.id;
  const isOpen = (l: (typeof ordered)[number]) => l.state === "IN_PROGRESS" || l.state === "AVAILABLE";
  const candidate =
    ordered.find((l) => l.course.id === clickedCourseId && isOpen(l)) ??
    ordered.find((l) => l.state === "IN_PROGRESS") ??
    ordered.find((l) => l.state === "AVAILABLE");
  // Never redirect to the lesson we're already on (guards against a loop if data disagrees).
  const next = candidate && candidate.id !== currentId ? candidate : undefined;

  // Don't stop on a locked screen: take the learner straight to the lesson they can study now.
  const router = useRouter();
  const redirected = useRef(false);
  const lockedTitle = prereqs[0]?.title;
  useEffect(() => {
    if (!next || redirected.current) return;
    redirected.current = true;
    toast.info(`Opening ${next.title}`, {
      description: lockedTitle
        ? `That lesson unlocks after "${lockedTitle}". Lessons open one at a time, in order.`
        : "Lessons open one at a time, in order.",
    });
    router.replace(`/lessons/${next.id}`);
  }, [next, lockedTitle, router]);

  if (next || paths.isLoading) {
    return (
      <p className="flex items-center justify-center gap-2 pt-16 text-[14px] text-text-muted" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Opening your next lesson…
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-xl pt-10">
      <SectionCard className="text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-pale text-ink" aria-hidden>
          <Lock className="size-5" />
        </div>
        <h1 className="text-xl font-bold text-ink">This lesson is locked</h1>
        <p className="mt-2 text-[14px] text-text">
          {prereqs.length > 0 ? (
            <>
              It opens after you finish{" "}
              {prereqs.map((p, i) => (
                <span key={p.id}>
                  {i > 0 ? " and " : ""}
                  <Link href={`/lessons/${p.id}`} className="font-bold text-ink underline">
                    <RichText text={p.title} />
                  </Link>
                </span>
              ))}
              . Lessons unlock one at a time, in order.
            </>
          ) : (
            <RichText text={isApiError(error) ? error.message : "Complete the previous lesson to unlock this one."} />
          )}
        </p>


        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {prereqs[0] ? (
            <Button asChild variant="outline">
              <Link href={`/lessons/${prereqs[0].id}`}>Open the required lesson</Link>
            </Button>
          ) : null}
          <Button asChild variant="ghost">
            <Link href="/learning-paths">See the whole path</Link>
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}

function compareLabelFor(lesson: LessonDetailDto) {
  const base = lesson.title.split(/\s*[—–-]{1,2}\s*/)[0]?.trim();
  const links = lesson.sections.find((s) => s.type === "LINKS");
  const other = links?.type === "LINKS" ? links.data.links[0]?.label.replace(/\s*\(.*\)\s*$/, "").trim() : undefined;
  return base && other ? `${base} and ${other}` : undefined;
}

function LessonView({ lesson }: { lesson: LessonDetailDto }) {
  const tutor = useTutor();
  const complete = useCompleteLesson();
  const start = useStartLesson();
  const [openedAt] = useState(() => Date.now());
  const startedRef = useRef(false);

  useNavOverride(NAV_FOR_SKILL[lesson.skill] ?? "paths");
  useTutorLesson({
    lessonId: lesson.id,
    labels: [lesson.languageName, lesson.levelName, `Course ${lesson.courseCode}`, `Lesson ${lesson.title.split(/\s*[—–]\s*/)[0]}`],
    compareLabel: compareLabelFor(lesson),
  });

  useEffect(() => {
    if (startedRef.current || lesson.state !== "AVAILABLE") return;
    startedRef.current = true;
    start.mutate(lesson.id);
  }, [lesson.id, lesson.state, start]);

  const sections = [...lesson.sections].sort((a, b) => a.orderIndex - b.orderIndex);
  const toc: TocItem[] = [
    ...sections.map((s) => ({ id: sectionAnchor(s.id), label: s.title })),
    ...(lesson.vocabulary.length ? [{ id: "lesson-vocabulary", label: "Vocabulary" }] : []),
    { id: "lesson-practice", label: "Practice" },
  ];
  const active = useActiveHeading(toc.map((t) => t.id));

  const onSelection = () => {
    const text = window.getSelection()?.toString().trim() ?? "";
    if (text && text.length <= 300) tutor.setSelectedText(text);
  };

  const markComplete = () => {
    const minutesSpent = Math.max(1, Math.min(240, Math.round((Date.now() - openedAt) / 60000)));
    complete.mutate(
      { lessonId: lesson.id, minutesSpent },
      {
        onSuccess: (res) =>
          toast.success("Lesson complete", {
            description: `Course progress: ${Math.round(res.courseProgressPercent)}%${
              res.unlockedLessonIds.length ? " · next lesson unlocked" : ""
            }`,
          }),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  };

  const completed = lesson.state === "COMPLETED" || complete.isSuccess;
  const nextLessonId = complete.data?.nextLessonId ?? lesson.nextLessonId;

  return (
    <div className="mx-auto flex max-w-[1000px] gap-10">
      <article className="min-w-0 flex-1 xl:max-w-[560px]" onMouseUp={onSelection} onKeyUp={onSelection}>
        <nav aria-label="Breadcrumb" className="text-[12px] text-text">
          <Link href="/learning-paths" className="hover:text-ink hover:underline">
            <RichText text={lesson.pathTitle} />
          </Link>{" "}
          ›{" "}
          <Link href={`/courses/${lesson.courseId}`} className="hover:text-ink hover:underline">
            Course {lesson.courseCode} · <RichText text={lesson.courseTitle} />
          </Link>{" "}
          › Lesson {lesson.orderIndex + 1} of {lesson.lessonCountInCourse}
        </nav>
        <h1 className="mt-2 text-[28px] leading-tight font-bold text-ink md:text-[30px]">
          <RichText text={lesson.title} />
        </h1>
        {lesson.subtitle ? (
          <p className="mt-1 text-[14px] text-text-muted">
            <RichText text={lesson.subtitle} />
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <Badge variant="pale">{SKILL_LABEL[lesson.skill].en}</Badge>
          <span className="px-2 font-bold text-ink">About {lesson.estimatedMinutes} min</span>
          {lesson.prerequisites.map((p) => (
            <span key={p.id} className="px-2 font-bold text-ink">
              Prerequisite: <RichText text={p.title} />
            </span>
          ))}
          {completed ? (
            <Badge variant="sky">
              <CheckCircle2 aria-hidden /> Completed
            </Badge>
          ) : null}
        </div>

        <div className="mt-6 space-y-5">
          {sections.length === 0 ? (
            <SectionCard>
              <p className="text-[14px] text-text-muted">This lesson has no content sections yet.</p>
            </SectionCard>
          ) : null}
          {sections.map((s) => (
            <div key={s.id} id={sectionAnchor(s.id)} className="scroll-mt-6">
              <LessonSection
                section={s}
                selectedText={tutor.selectedText}
                onSelectExample={(ex) => {
                  tutor.setSelectedText(ex.korean);
                }}
              />
            </div>
          ))}

          {lesson.vocabulary.length ? (
            <SectionCard id="lesson-vocabulary" className="scroll-mt-6" aria-labelledby="vocab-h">
              <h2 id="vocab-h" className="text-[17px] font-bold text-ink">
                Vocabulary
              </h2>
              <p className="mt-0.5 text-[12px] text-text-muted">Save words to review them with spaced repetition.</p>
              <div className="mt-2">
                <VocabularyList words={lesson.vocabulary} />
              </div>
            </SectionCard>
          ) : null}

          <SectionCard id="lesson-practice" className="scroll-mt-6" aria-labelledby="practice-h">
            <h2 id="practice-h" className="text-[16px] font-bold text-ink">
              Ready to practise?
            </h2>
            <p className="mt-0.5 text-[12px] text-text-muted">
              {lesson.exerciseCount > 0
                ? `${lesson.exerciseCount} questions · pass mark ${lesson.passMark}% · scored on the server`
                : "This lesson has no practice questions yet."}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="outline" onClick={markComplete} disabled={complete.isPending || completed}>
                {complete.isPending ? <Loader2 className="animate-spin" aria-hidden /> : completed ? <CheckCircle2 aria-hidden /> : null}
                {completed ? "Lesson completed" : "Mark lesson complete"}
              </Button>
              {lesson.exerciseCount > 0 ? (
                <Button asChild>
                  <Link href={`/lessons/${lesson.id}/practice`}>Start practice quiz</Link>
                </Button>
              ) : null}
              {lesson.courseQuizId ? (
                <Button asChild variant="ghost">
                  <Link href={`/quizzes/${lesson.courseQuizId}`}>Course quiz</Link>
                </Button>
              ) : null}
            </div>
          </SectionCard>

          <nav aria-label="Lesson navigation" className="flex justify-between gap-3 pb-20">
            {lesson.prevLessonId ? (
              <Button asChild variant="ghost">
                <Link href={`/lessons/${lesson.prevLessonId}`}>
                  <ArrowLeft aria-hidden /> Previous lesson
                </Link>
              </Button>
            ) : (
              <span />
            )}
            {nextLessonId && completed ? (
              <Button asChild variant="ghost">
                <Link href={`/lessons/${nextLessonId}`}>
                  Next lesson <ArrowRight aria-hidden />
                </Link>
              </Button>
            ) : null}
          </nav>
        </div>
      </article>

      <aside aria-label="In this lesson" className="hidden w-[180px] shrink-0 lg:block">
        <div className="sticky top-8">
          <p className="mb-3 text-[11px] font-bold tracking-wide text-text uppercase">In this lesson</p>
          <ol className="space-y-1 border-l border-sky">
            {toc.map((t) => (
              <li key={t.id}>
                <a
                  href={`#${t.id}`}
                  aria-current={active === t.id ? "location" : undefined}
                  className={cn(
                    "focus-ring -ml-px block border-l-2 py-1.5 pl-3 text-[13px] transition-colors",
                    active === t.id ? "border-brand font-bold text-ink" : "border-transparent text-text hover:text-ink",
                  )}
                >
                  <RichText text={t.label} />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}

export default function LessonPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = Number(params.lessonId);
  const { data, isLoading, error, refetch } = useLesson(lessonId);

  if (isLoading) return <PageSkeleton />;
  if (isApiError(error) && error.status === 423) return <LockedLesson error={error} />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} title="We couldn't load this lesson" />;
  if (data.state === "LOCKED") return <LockedLesson error={null} prerequisites={data.prerequisites} />;
  return <LessonView key={data.id} lesson={data} />;
}

"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { Eyebrow, SectionCard } from "@/components/common/page-header";
import { ProgressBar } from "@/components/common/progress-bar";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { RichText } from "@/components/common/ko";
import { GoalRing } from "@/components/learner/goal-ring";
import { QuizResultRow } from "@/components/learner/quiz-result-row";
import { WeeklyChart } from "@/components/learner/weekly-chart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/lib/api/progress";
import type { DashboardDto } from "@/lib/api/types";
import { formatMinutes, pluralize } from "@/lib/format";

const SKILL_HREF: Partial<Record<DashboardDto["skillProgress"][number]["skill"], string>> = {
  GRAMMAR: "/grammar",
  VOCABULARY: "/vocabulary",
  READING: "/reading",
};

function HeaderPills({ d }: { d: DashboardDto }) {
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href="#time-title"
        title="Consecutive days with any learning activity"
        className="focus-ring flex h-12 items-center gap-2 rounded-full border-2 border-cream-line bg-cream px-5 text-[14px] font-bold text-amber hover:bg-cream-line"
      >
        <span className="size-3 rounded-full bg-gold" aria-hidden />
        {d.streakDays} day streak
      </a>
      <Link
        href="/quizzes"
        title="XP: 10 per completed lesson, 1 per correct answer, 2 per vocabulary review"
        className="focus-ring flex h-12 items-center gap-2 rounded-full border-2 border-sky bg-pale px-5 text-[14px] font-bold text-ink hover:bg-sky"
      >
        <span className="size-3 rounded-[3px] bg-brand" aria-hidden />
        {d.xp.toLocaleString()} XP
      </Link>
      {d.language ? (
        <Link
          href="/profile"
          className="focus-ring flex h-12 items-center rounded-full border-2 border-sky bg-surface px-5 text-[14px] font-bold text-ink hover:bg-pale"
        >
          {d.language.name}
          {d.level ? ` · ${d.level.name}` : ""}
        </Link>
      ) : null}
    </div>
  );
}

function ContinueCard({ d }: { d: DashboardDto }) {
  const c = d.continueLearning;
  if (!c) {
    return (
      <SectionCard className="flex flex-col justify-center gap-3 px-7">
        <Eyebrow>Continue learning</Eyebrow>
        <h2 className="text-2xl font-bold text-ink">Start your first lesson</h2>
        <p className="text-[14px] text-text">
          Pick a learning path and your next step will appear here, with your progress through the course.
        </p>
        <div>
          <Button asChild size="lg">
            <Link href="/learning-paths">
              <BookOpen aria-hidden /> Browse learning paths
            </Link>
          </Button>
        </div>
      </SectionCard>
    );
  }
  return (
    <SectionCard className="px-7" aria-labelledby="continue-title">
      <Eyebrow>Continue learning</Eyebrow>
      <h2 id="continue-title" className="mt-3 text-2xl leading-snug font-bold text-ink">
        <RichText text={c.lessonTitle} />
      </h2>
      <p className="mt-1.5 text-[14px] text-text-muted">
        Course {c.courseCode} · <RichText text={c.courseTitle} /> · Lesson {c.lessonIndex} of {c.lessonCount} · about{" "}
        {c.estimatedMinutes} min
      </p>
      <div className="mt-5 flex items-center gap-3">
        <ProgressBar value={c.courseProgressPercent} label="Course progress" className="flex-1" />
        <span className="shrink-0 text-[13px] font-bold text-ink">{Math.round(c.courseProgressPercent)}% of course</span>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href={`/lessons/${c.lessonId}`}>Continue lesson</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={`/courses/${c.courseId}`}>View course</Link>
        </Button>
      </div>
    </SectionCard>
  );
}

function DailyGoalCard({ d }: { d: DashboardDto }) {
  const { goalMinutes, minutesToday } = d.dailyGoal;
  const left = Math.max(0, goalMinutes - minutesToday);
  return (
    <SectionCard className="flex items-center gap-6 px-7" aria-labelledby="goal-title">
      <GoalRing minutes={minutesToday} goal={goalMinutes} />
      <div>
        <Eyebrow>Daily goal</Eyebrow>
        <h2 id="goal-title" className="mt-1 text-[16px] font-bold text-ink">
          {left > 0 ? `${pluralize(left, "minute")} to go` : "Goal reached today"}
        </h2>
        <p className="mt-1 text-[13px] text-text-muted">
          {left === 0
            ? "Nice work. Anything more today is a bonus."
            : d.vocabularyDue > 0
              ? "A short vocabulary review is a quick way to finish today's goal."
              : "Any lesson, quiz or review counts toward your goal."}
        </p>
      </div>
    </SectionCard>
  );
}

function SkillProgressCard({ d }: { d: DashboardDto }) {
  return (
    <SectionCard aria-labelledby="skills-title">
      <h2 id="skills-title" className="text-[16px] font-bold text-ink">
        Skill progress
      </h2>
      {d.skillProgress.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-muted">Complete a lesson or quiz to see progress by skill.</p>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {d.skillProgress.map((s) => (
            <li key={s.skill}>
              <Link href={SKILL_HREF[s.skill] ?? "/learning-paths"} className="focus-ring -mx-2 block rounded-lg px-2 py-1 hover:bg-pale/60">
                <div className="mb-1.5 flex justify-between text-[13px]">
                  <span className="text-ink">
                    <RichText text={s.label} />
                  </span>
                  <span className="font-bold text-ink tabular-nums">{Math.round(s.percent)}%</span>
                </div>
                <ProgressBar value={s.percent} label={`${s.label} progress`} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function LearningTimeCard({ d }: { d: DashboardDto }) {
  return (
    <SectionCard aria-labelledby="time-title">
      <h2 id="time-title" className="text-[16px] font-bold text-ink">
        Learning time this week
      </h2>
      <p className="mt-1 text-[13px] text-text-muted">Minutes per day · goal {d.dailyGoal.goalMinutes} min</p>
      <div className="mt-6">
        <WeeklyChart days={d.weeklyLearningTime} goal={d.dailyGoal.goalMinutes} />
      </div>
      <p className="mt-4 text-[13px] text-text">
        <span className="font-bold text-ink">{formatMinutes(d.weeklyTotalMinutes)}</span> total ·{" "}
        {pluralize(d.wordsLearned, "word")} learned
      </p>
    </SectionCard>
  );
}

function VocabularyCard({ d }: { d: DashboardDto }) {
  return (
    <SectionCard tone="pale" className="flex flex-col" aria-labelledby="vocab-title">
      <Eyebrow className="text-ink">Vocabulary review</Eyebrow>
      <h2 id="vocab-title" className="mt-3 text-ink">
        <span className="text-[34px] leading-none font-bold">{d.vocabularyDue}</span>{" "}
        <span className="text-[16px]">{d.vocabularyDue === 1 ? "word due" : "words due"}</span>
      </h2>
      <p className="mt-3 text-[13px] text-text">
        {d.vocabularyDue > 0
          ? "Scheduled by spaced repetition. Reviewing now keeps them in memory longer."
          : d.wordsLearned > 0
            ? "Nothing due right now. Your next words come back on schedule."
            : "Save words from a lesson and they'll come back here for review."}
      </p>
      <div className="mt-auto pt-6">
        <Button asChild size="lg" className="w-full">
          <Link href="/vocabulary">{d.vocabularyDue > 0 ? "Start review" : "Open vocabulary"}</Link>
        </Button>
      </div>
    </SectionCard>
  );
}

function RecentQuizzesCard({ d }: { d: DashboardDto }) {
  return (
    <SectionCard aria-labelledby="quiz-title">
      <div className="flex items-center justify-between">
        <h2 id="quiz-title" className="text-[16px] font-bold text-ink">
          Recent quiz results
        </h2>
        <Link href="/quizzes" className="focus-ring rounded text-[13px] font-bold text-ink hover:underline">
          All quizzes
        </Link>
      </div>
      {d.recentQuizResults.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-muted">
          No quizzes yet. Finish a lesson and try its practice quiz to see results here.
        </p>
      ) : (
        <ul className="mt-3 border-t border-sky">
          {d.recentQuizResults.map((a) => (
            <QuizResultRow key={a.attemptId} attempt={a} />
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function RecommendedCard({ d }: { d: DashboardDto }) {
  const r = d.recommendedNext;
  if (!r) {
    return (
      <SectionCard className="flex flex-col justify-center">
        <Eyebrow>Recommended next</Eyebrow>
        <p className="mt-3 text-[14px] text-text">
          Recommendations appear once you have completed a lesson or quiz.
        </p>
      </SectionCard>
    );
  }
  const reasonParts = r.weakTopic ? r.reason.split(r.weakTopic) : [r.reason];
  return (
    <SectionCard aria-labelledby="rec-title">
      <Eyebrow>Recommended next</Eyebrow>
      <h2 id="rec-title" className="mt-2 flex items-center gap-2 text-[18px] font-bold text-ink">
        {r.type === "REVISE" ? null : <Sparkles className="size-4" aria-hidden />}
        <RichText text={r.title} />
      </h2>
      <p className="mt-2 text-[13px] text-text">
        {reasonParts.length > 1 && r.weakTopic ? (
          <>
            <RichText text={reasonParts[0]} />
            <strong className="font-bold text-ink">
              <RichText text={r.weakTopic} />
            </strong>
            <RichText text={reasonParts.slice(1).join(r.weakTopic)} />
          </>
        ) : (
          <RichText text={r.reason} />
        )}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        {r.quizId ? (
          <Button asChild variant="outline" size="lg">
            <Link href={`/quizzes/${r.quizId}`}>Retry quiz</Link>
          </Button>
        ) : null}
        {r.lessonId ? (
          <Link
            href={`/lessons/${r.lessonId}`}
            className="focus-ring inline-flex items-center gap-1 rounded text-[14px] font-bold text-ink hover:underline"
          >
            Open lesson <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </SectionCard>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <Skeleton className="h-9 w-80 bg-pale" />
      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={3} />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <CardSkeleton lines={6} />
        <CardSkeleton lines={4} />
        <CardSkeleton lines={3} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: d, isLoading, error, refetch } = useDashboard();

  if (isLoading) return <DashboardSkeleton />;
  if (error || !d) return <ErrorState error={error} onRetry={() => refetch()} title="We couldn't load your dashboard" />;

  return (
    <div className="mx-auto max-w-[1128px] space-y-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h1 className="text-[28px] font-bold text-ink md:text-[30px]">Welcome back, {d.displayName}</h1>
          <p className="mt-1 text-[15px] text-text-muted">
            {d.streakDays > 0 ? `Day ${d.streakDays} of your streak. ` : "Start a streak today. "}
            {d.language ? (
              <>
                You&apos;re learning{" "}
                <span lang={d.language.code} className="text-ink">
                  {d.language.nativeName}
                </span>
                ({d.language.name}).
              </>
            ) : (
              <>
                <Link href="/profile" className="font-bold text-ink underline">
                  Choose a language
                </Link>{" "}
                to get started.
              </>
            )}
          </p>
        </div>
        <HeaderPills d={d} />
      </header>

      {!d.continueLearning && d.recentQuizResults.length === 0 && d.weeklyTotalMinutes === 0 ? (
        <EmptyState
          title="Your dashboard fills in as you learn"
          description="Every number here comes from your own lessons, quizzes and reviews. Start with the first lesson of your path."
          action={
            <Button asChild>
              <Link href="/learning-paths">Start learning</Link>
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <ContinueCard d={d} />
        <DailyGoalCard d={d} />
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <SkillProgressCard d={d} />
        <LearningTimeCard d={d} />
        <VocabularyCard d={d} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <RecentQuizzesCard d={d} />
        <RecommendedCard d={d} />
      </div>
    </div>
  );
}

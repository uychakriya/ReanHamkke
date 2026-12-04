"use client";

import Link from "next/link";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminCourses, useAdminDashboard, useAdminLanguages } from "@/lib/api/admin";
import type { AdminDashboardDto } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const nf = new Intl.NumberFormat("en-US");

function StatCard({ label, value, detail, href }: { label: string; value: React.ReactNode; detail?: React.ReactNode; href: string }) {
  return (
    <Link
      href={href}
      aria-label={`${label}: open details`}
      className="focus-ring block min-w-0 rounded-2xl border border-sky bg-surface px-5 py-5 shadow-card transition-colors hover:border-brand hover:bg-pale/40"
    >
      <p className="text-[13px] text-text">{label}</p>
      <div className="mt-1 text-[30px] leading-tight font-bold text-ink tabular-nums">{value}</div>
      {detail ? <p className="mt-1 text-[12px] text-text-muted">{detail}</p> : null}
    </Link>
  );
}

function StatRow({ data }: { data: AdminDashboardDto }) {
  const languages = useAdminLanguages();
  const courses = useAdminCourses();
  const activeLangs = languages.data?.filter((l) => l.active).length;
  const publishedCourses = courses.data?.filter((c) => c.status === "PUBLISHED").length;
  const draftCourses = courses.data?.filter((c) => c.status === "DRAFT").length;
  const activeShare = data.totalLearners > 0 ? Math.round((data.activeLearners7d / data.totalLearners) * 100) : 0;
  const pending = <Skeleton className="h-8 w-14 bg-pale" />;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard href="/admin/users" label="Total learners" value={nf.format(data.totalLearners)} detail={`${nf.format(data.completions7d)} lesson completions this week`} />
      <StatCard href="/admin/users?active=true" label="Active learners" value={nf.format(data.activeLearners7d)} detail={`${activeShare}% of all learners · last 7 days`} />
      <StatCard
        href="/admin/languages"
        label="Languages"
        value={languages.isLoading ? pending : languages.isError ? "—" : (
          <>
            {activeLangs} <span className="text-[15px] font-normal text-text">active</span>
          </>
        )}
        detail={languages.data ? `${languages.data.length} configured` : languages.isError ? "Couldn't load languages" : undefined}
      />
      <StatCard
        href="/admin/courses"
        label="Courses"
        value={courses.isLoading ? pending : courses.isError ? "—" : courses.data?.length}
        detail={courses.data ? `${publishedCourses} published · ${draftCourses} draft` : courses.isError ? "Couldn't load courses" : undefined}
      />
      <StatCard
        href="/admin/lessons"
        label="Lessons"
        value={nf.format(data.lessonsPublished + data.lessonsDraft)}
        detail={`${data.lessonsPublished} published · ${data.lessonsDraft} draft`}
      />
    </div>
  );
}

function ActivityChart({ data }: { data: AdminDashboardDto }) {
  const days = data.activityByDay.slice(-7);
  return (
    <SectionCard className="lg:col-span-3">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold text-ink">Weekly active learners</h2>
        <Link href="/admin/reports" className="focus-ring shrink-0 rounded text-[13px] font-bold text-ink hover:underline">
          Full report →
        </Link>
      </div>
      <p className="text-[13px] text-text-muted">Learners with at least one completed activity · last 7 days</p>
      {days.length === 0 ? (
        <EmptyState className="mt-4" title="No activity yet" description="Activity appears once learners start lessons." />
      ) : (
        <div className="mt-4 h-[190px]" role="img" aria-label={`Active learners per day: ${days.map((d) => `${d.dayLabel} ${d.activeLearners}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap="12%">
              <XAxis dataKey="dayLabel" tickLine={false} axisLine={{ stroke: "var(--rh-sky)" }} tick={{ fill: "var(--rh-text-muted)", fontSize: 12 }} />
              <YAxis hide allowDecimals={false} />
              <Tooltip cursor={{ fill: "var(--rh-pale)" }} contentStyle={{ borderRadius: 12, borderColor: "var(--rh-sky)", color: "var(--rh-ink)" }} />
              <Bar dataKey="activeLearners" name="Active learners" radius={[4, 4, 0, 0]}>
                {days.map((d, i) => (
                  <Cell key={d.date} fill={i === days.length - 1 ? "var(--rh-brand-soft)" : "var(--rh-sky)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
}

function ContentStatus({ data }: { data: AdminDashboardDto }) {
  const total = data.lessonsPublished + data.lessonsDraft;
  const pubPct = total ? (data.lessonsPublished / total) * 100 : 0;
  return (
    <SectionCard className="lg:col-span-2">
      <h2 className="text-[17px] font-bold text-ink">Content status</h2>
      <p className="text-[13px] text-text-muted">Only PUBLISHED content reaches learners</p>
      <div className="mt-5 flex h-3.5 overflow-hidden rounded-sm bg-pale" role="img" aria-label={`${data.lessonsPublished} published, ${data.lessonsDraft} draft lessons`}>
        <div className="bg-brand-soft" style={{ width: `${pubPct}%` }} />
        <div className="bg-gold" style={{ width: `${total ? 100 - pubPct : 0}%` }} />
      </div>
      <dl className="mt-5 space-y-2 text-[14px]">
        <div className="flex justify-between">
          <dt><Link href="/admin/lessons?status=PUBLISHED" className="focus-ring flex items-center gap-1.5 rounded text-ink hover:underline"><span className="size-2.5 bg-brand-soft" aria-hidden />Published</Link></dt>
          <dd className="font-bold text-ink">{data.lessonsPublished} lessons</dd>
        </div>
        <div className="flex justify-between">
          <dt><Link href="/admin/lessons?status=DRAFT" className="focus-ring flex items-center gap-1.5 rounded text-ink hover:underline"><span className="size-2.5 bg-gold" aria-hidden />Draft</Link></dt>
          <dd className="font-bold text-ink">{data.lessonsDraft} lessons</dd>
        </div>
      </dl>
    </SectionCard>
  );
}

function CourseCompletion({ data }: { data: AdminDashboardDto }) {
  return (
    <SectionCard className="lg:col-span-2">
      <h2 className="mb-3 text-[17px] font-bold text-ink">Course completion</h2>
      {data.coursePerformance.length === 0 ? (
        <p className="text-[13px] text-text-muted">No courses yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-sky text-left text-[12px] font-bold text-text uppercase">
                <th scope="col" className="py-2 font-bold">Course</th>
                <th scope="col" className="py-2 text-right font-bold">Completion</th>
                <th scope="col" className="py-2 text-right font-bold">Avg quiz</th>
              </tr>
            </thead>
            <tbody>
              {data.coursePerformance.map((c) => (
                <tr key={c.courseId} className="border-b border-sky last:border-0">
                  <td className="py-3 text-ink">
                    <Link href={`/admin/lessons?courseId=${c.courseId}`} className="focus-ring rounded hover:underline">
                      {c.code} {c.title}
                    </Link>
                  </td>
                  <td className="py-3 text-right text-ink tabular-nums">{Math.round(c.completionRate)}%</td>
                  <td className="py-3 text-right text-ink tabular-nums">{c.averageQuizScore === null ? "—" : `${Math.round(c.averageQuizScore)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

function WeakTopics({ data }: { data: AdminDashboardDto }) {
  return (
    <SectionCard>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold text-ink">Weakest topics</h2>
        <Link href="/admin/reports" className="focus-ring shrink-0 rounded text-[13px] font-bold text-ink hover:underline">
          All →
        </Link>
      </div>
      <p className="text-[13px] text-text-muted">Most-missed quiz topics. Good candidates for better lessons.</p>
      {data.weakTopics.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-muted">Not enough quiz attempts yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.weakTopics.slice(0, 5).map((t) => {
            const score = Math.round(100 - t.missRate);
            return (
              <li key={t.topic}>
                <div className="flex justify-between text-[14px]">
                  <span className="text-ink">
                    <span lang="ko">{t.topic}</span>
                  </span>
                  <span className="font-bold text-ink" title={`${t.attempts} attempts`}>
                    {score}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-pale" aria-hidden>
                  <div className="h-full rounded-full bg-amber" style={{ width: `${score}%` }} />
                </div>
                <p className="sr-only">
                  Average score {score}%, missed {Math.round(t.missRate)}% across {t.attempts} attempts
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

function AiUsage({ data }: { data: AdminDashboardDto }) {
  const perLearner = data.activeLearners7d > 0 ? (data.aiRequests7d / data.activeLearners7d).toFixed(1) : null;
  return (
    <SectionCard>
      <h2 className="text-[17px] font-bold text-ink">AI Tutor usage</h2>
      <p className="mt-2">
        <span className="text-[30px] font-bold text-ink tabular-nums">{nf.format(data.aiRequests7d)}</span>{" "}
        <span className="text-[15px] text-text">requests · 7 days</span>
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-text">
        {perLearner ? `About ${perLearner} per active learner. ` : ""}
        Provider, model and rate limits are set in{" "}
        <Link href="/admin/ai" className="font-bold text-ink hover:underline">
          AI configuration
        </Link>
        .
      </p>
      <p className="mt-2 text-[13px] text-text">
        Average quiz score: <span className="font-bold text-ink">{data.averageQuizScore === null ? "—" : `${Math.round(data.averageQuizScore)}%`}</span>
      </p>
    </SectionCard>
  );
}

function RecentContent({ data }: { data: AdminDashboardDto }) {
  const href = (c: AdminDashboardDto["recentContent"][number]) =>
    c.type === "LESSON" ? `/admin/lessons/${c.id}` : c.type === "QUIZ" ? `/admin/quizzes/${c.id}` : c.type === "COURSE" ? "/admin/courses" : "/admin/learning-paths";
  return (
    <SectionCard>
      <h2 className="mb-3 text-[17px] font-bold text-ink">Recently edited</h2>
      {data.recentContent.length === 0 ? (
        <p className="text-[13px] text-text-muted">Nothing edited yet.</p>
      ) : (
        <ul className="divide-y divide-sky">
          {data.recentContent.map((c) => (
            <li key={`${c.type}-${c.id}`} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
              <Link href={href(c)} className="focus-ring min-w-0 truncate rounded text-ink hover:underline">
                <span className="mr-2 text-[11px] font-bold text-text-muted">{c.type}</span>
                <span lang="ko">{c.title}</span>
              </Link>
              <span className="flex shrink-0 items-center gap-2 text-[12px] text-text-muted">
                {formatDate(c.updatedAt)}
                <StatusBadge status={c.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

export default function AdminDashboardPage() {
  const dash = useAdminDashboard();
  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Platform overview · last 7 days"
        actions={
          <Button asChild size="lg">
            <Link href="/admin/lessons">Edit lessons</Link>
          </Button>
        }
      />
      {dash.isLoading ? (
        <div className="space-y-6" role="status" aria-label="Loading dashboard">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <CardSkeleton key={i} lines={1} />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-5">
            <CardSkeleton className="lg:col-span-3" lines={6} />
            <CardSkeleton className="lg:col-span-2" lines={4} />
          </div>
        </div>
      ) : dash.isError ? (
        <ErrorState error={dash.error} onRetry={() => dash.refetch()} />
      ) : dash.data ? (
        <div className="space-y-6">
          <StatRow data={dash.data} />
          <div className="grid gap-6 lg:grid-cols-5">
            <ActivityChart data={dash.data} />
            <ContentStatus data={dash.data} />
          </div>
          <div className="grid gap-6 lg:grid-cols-4">
            <CourseCompletion data={dash.data} />
            <WeakTopics data={dash.data} />
            <AiUsage data={dash.data} />
          </div>
          <RecentContent data={dash.data} />
        </div>
      ) : null}
    </div>
  );
}

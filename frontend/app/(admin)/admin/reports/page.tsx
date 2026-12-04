"use client";

import Link from "next/link";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { useAdminAiUsage, useAdminDashboard } from "@/lib/api/admin";

export default function AdminReportsPage() {
  const dash = useAdminDashboard();
  const ai = useAdminAiUsage();

  if (dash.isLoading) return <CardSkeleton lines={8} />;
  if (dash.isError) return <ErrorState error={dash.error} onRetry={() => dash.refetch()} />;
  const d = dash.data;
  if (!d) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Activity, course completion, quiz performance and weak topics — all from stored learner data." />
      <SectionCard>
        <h2 className="text-[17px] font-bold text-ink">Activity · last 14 days</h2>
        <p className="text-[13px] text-text-muted">Active learners and lessons completed per day</p>
        {d.activityByDay.length === 0 ? (
          <EmptyState className="mt-4" title="No activity recorded yet" />
        ) : (
          <div className="mt-4 h-64" role="img" aria-label="Active learners and lessons completed per day for the last 14 days">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.activityByDay}>
                <CartesianGrid vertical={false} stroke="var(--rh-pale)" />
                <XAxis dataKey="dayLabel" tickLine={false} axisLine={{ stroke: "var(--rh-sky)" }} tick={{ fill: "var(--rh-text-muted)", fontSize: 12 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--rh-text-muted)", fontSize: 12 }} width={32} />
                <Tooltip cursor={{ fill: "var(--rh-pale)" }} contentStyle={{ borderRadius: 12, borderColor: "var(--rh-sky)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="activeLearners" name="Active learners" fill="var(--rh-sky)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="lessonsCompleted" name="Lessons completed" fill="var(--rh-brand)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard>
          <h2 className="mb-3 text-[17px] font-bold text-ink">Course performance</h2>
          {d.coursePerformance.length === 0 ? (
            <p className="text-[13px] text-text-muted">No courses yet.</p>
          ) : (
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-sky text-left text-[12px] uppercase">
                  <th scope="col" className="py-2 font-bold text-text">Course</th>
                  <th scope="col" className="py-2 text-right font-bold text-text">Completion</th>
                  <th scope="col" className="py-2 text-right font-bold text-text">Avg quiz</th>
                </tr>
              </thead>
              <tbody>
                {d.coursePerformance.map((c) => (
                  <tr key={c.courseId} className="border-b border-sky last:border-0">
                    <td className="py-2.5 text-ink">
                      <Link href={`/admin/lessons?courseId=${c.courseId}`} className="focus-ring rounded hover:underline">
                        {c.code} · {c.title}
                      </Link>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{Math.round(c.completionRate)}%</td>
                    <td className="py-2.5 text-right tabular-nums">{c.averageQuizScore === null ? "—" : `${Math.round(c.averageQuizScore)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-[13px] text-text">
            Platform average quiz score:{" "}
            <strong className="text-ink">{d.averageQuizScore === null ? "no attempts yet" : `${Math.round(d.averageQuizScore)}%`}</strong> ·{" "}
            {d.completions7d} lesson completions in the last 7 days
          </p>
        </SectionCard>
        <SectionCard>
          <h2 className="mb-3 text-[17px] font-bold text-ink">Weak topics</h2>
          {d.weakTopics.length === 0 ? (
            <p className="text-[13px] text-text-muted">Not enough quiz attempts yet.</p>
          ) : (
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-sky text-left text-[12px] uppercase">
                  <th scope="col" className="py-2 font-bold text-text">Topic</th>
                  <th scope="col" className="py-2 text-right font-bold text-text">Miss rate</th>
                  <th scope="col" className="py-2 text-right font-bold text-text">Attempts</th>
                </tr>
              </thead>
              <tbody>
                {d.weakTopics.map((t) => (
                  <tr key={t.topic} className="border-b border-sky last:border-0">
                    <td className="py-2.5 text-ink">
                      <span lang="ko">{t.topic}</span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-pale sm:inline-block" aria-hidden>
                          <span className="block h-full rounded-full bg-amber" style={{ width: `${Math.min(100, t.missRate)}%` }} />
                        </span>
                        {Math.round(t.missRate)}%
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{t.attempts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>
      </div>

      <SectionCard>
        <h2 className="text-[17px] font-bold text-ink">AI Tutor</h2>
        {ai.isLoading ? (
          <CardSkeleton lines={2} className="mt-3 border-0 p-0" />
        ) : ai.isError ? (
          <ErrorState error={ai.error} onRetry={() => ai.refetch()} className="mt-3" />
        ) : ai.data ? (
          <p className="mt-2 text-[14px] text-text">
            <strong className="text-ink">{ai.data.requests7d}</strong> requests in the last 7 days ·{" "}
            <strong className="text-ink">{ai.data.requestsToday}</strong> today
            {ai.data.topLessons[0] ? (
              <>
                {" "}
                · most asked about:{" "}
                <Link href={`/admin/lessons/${ai.data.topLessons[0].lessonId}`} lang="ko" className="font-bold text-ink hover:underline">
                  {ai.data.topLessons[0].title}
                </Link>
              </>
            ) : null}
          </p>
        ) : null}
      </SectionCard>
    </div>
  );
}

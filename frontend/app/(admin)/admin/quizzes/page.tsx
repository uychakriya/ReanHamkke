"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import { TableShell } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminCourses, useAdminQuizzes } from "@/lib/api/admin";

export default function AdminQuizzesPage() {
  const [courseId, setCourseId] = useState<number | undefined>();
  const courses = useAdminCourses();
  const quizzes = useAdminQuizzes(courseId);
  const courseLabel = (id: number) => {
    const c = courses.data?.find((x) => x.id === id);
    return c ? `${c.code} · ${c.title}` : `Course #${id}`;
  };

  return (
    <div>
      <PageHeader
        title="Exercises and quizzes"
        description="Course quizzes are managed here. Lesson practice exercises live in each lesson's Exercises tab."
        actions={
          <>
            <Button asChild variant="outline" size="lg">
              <Link href="/admin/lessons">Lesson exercises</Link>
            </Button>
            <Button asChild size="lg">
              <Link href="/admin/quizzes/new">
                <Plus aria-hidden /> New quiz
              </Link>
            </Button>
          </>
        }
      />
      <FilterBar>
        <Field label="Course" htmlFor="quiz-course-filter" className="sm:w-72">
          <NativeSelect id="quiz-course-filter" value={courseId ?? ""} onChange={(e) => setCourseId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">All courses</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FilterBar>
      {quizzes.isLoading ? (
        <CardSkeleton lines={4} />
      ) : quizzes.isError ? (
        <ErrorState error={quizzes.error} onRetry={() => quizzes.refetch()} />
      ) : (quizzes.data ?? []).length === 0 ? (
        <EmptyState
          title="No quizzes yet"
          description="Each course can have a quiz with a pass mark and optional time limit."
          action={
            <Button asChild>
              <Link href="/admin/quizzes/new">New quiz</Link>
            </Button>
          }
        />
      ) : (
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow className="text-[12px] uppercase">
                <TableHead className="pl-5">Quiz</TableHead>
                <TableHead>Course</TableHead>
                <TableHead className="text-right">Questions</TableHead>
                <TableHead className="text-right">Pass mark</TableHead>
                <TableHead>Time limit</TableHead>
                <TableHead className="pr-5">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(quizzes.data ?? []).map((q) => (
                <TableRow key={q.id} className="text-[14px]">
                  <TableCell className="pl-5">
                    <Link href={`/admin/quizzes/${q.id}`} className="focus-ring rounded font-bold text-ink hover:underline">
                      <span lang="ko">{q.title}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-text">{courseLabel(q.courseId)}</TableCell>
                  <TableCell className="text-right tabular-nums">{q.questions.length}</TableCell>
                  <TableCell className="text-right tabular-nums">{q.passMark}%</TableCell>
                  <TableCell className="text-text">{q.timeLimitSeconds ? `${Math.round(q.timeLimitSeconds / 60)} min` : "No limit"}</TableCell>
                  <TableCell className="pr-5">
                    <StatusBadge status={q.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      )}
    </div>
  );
}

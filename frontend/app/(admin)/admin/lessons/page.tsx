"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { FilterBar, Field, NativeSelect } from "@/components/admin/fields";
import { Pagination, StatusActions, TableShell } from "@/components/admin/admin-ui";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminCourses, useAdminLessons } from "@/lib/api/admin";
import { formatDate, SKILL_LABEL } from "@/lib/format";

export default function AdminLessonsPage() {
  return (
    <Suspense fallback={<CardSkeleton lines={6} />}>
      <LessonsContent />
    </Suspense>
  );
}

function LessonsContent() {
  const params = useSearchParams();
  const [courseId, setCourseId] = useState<number | undefined>(() => (params.get("courseId") ? Number(params.get("courseId")) : undefined));
  const [status, setStatus] = useState(() => params.get("status") ?? "");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const courses = useAdminCourses();
  const lessons = useAdminLessons({ courseId, status: status || undefined, q: q.trim() || undefined, page, size: 20 });

  return (
    <div>
      <PageHeader
        title="Lessons"
        description="Every lesson is written here by an admin. Only PUBLISHED lessons reach learners."
        actions={
          <Button asChild size="lg">
            <Link href="/admin/lessons/new">
              <Plus aria-hidden /> New lesson
            </Link>
          </Button>
        }
      />
      <FilterBar>
        <Field label="Search" htmlFor="lesson-q" className="sm:w-64">
          <Input id="lesson-q" type="search" value={q} placeholder="Title…" onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </Field>
        <Field label="Course" htmlFor="lesson-course" className="sm:w-64">
          <NativeSelect
            id="lesson-course"
            value={courseId ?? ""}
            onChange={(e) => { setCourseId(e.target.value ? Number(e.target.value) : undefined); setPage(0); }}
          >
            <option value="">All courses</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="lesson-status" className="sm:w-44">
          <NativeSelect id="lesson-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
            <option value="">Any status</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </NativeSelect>
        </Field>
      </FilterBar>

      {lessons.isLoading ? (
        <CardSkeleton lines={6} />
      ) : lessons.isError ? (
        <ErrorState error={lessons.error} onRetry={() => lessons.refetch()} />
      ) : !lessons.data || lessons.data.content.length === 0 ? (
        <EmptyState
          title={q || status || courseId ? "No lessons match these filters" : "No lessons yet"}
          description="Create a lesson to start writing content."
          action={
            <Button asChild>
              <Link href="/admin/lessons/new">New lesson</Link>
            </Button>
          }
        />
      ) : (
        <>
          <TableShell>
            <Table>
              <TableHeader>
                <TableRow className="text-[12px] uppercase">
                  <TableHead className="pl-5">Lesson</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Skill</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Sections</TableHead>
                  <TableHead className="text-right">Exercises</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="pr-5"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lessons.data.content.map((l) => (
                  <TableRow key={l.id} className="text-[14px]">
                    <TableCell className="pl-5">
                      <Link href={`/admin/lessons/${l.id}`} className="focus-ring rounded font-bold text-ink hover:underline">
                        <span className="mr-1.5 text-text-muted">{l.orderIndex + 1}.</span>
                        <span lang="ko">{l.title}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-text">
                      {l.courseCode} · {l.courseTitle}
                    </TableCell>
                    <TableCell className="text-text">{SKILL_LABEL[l.skill].en}</TableCell>
                    <TableCell>
                      <StatusBadge status={l.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{l.sectionCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.exerciseCount}</TableCell>
                    <TableCell className="text-text-muted">{formatDate(l.updatedAt)}</TableCell>
                    <TableCell className="pr-5 text-right">
                      <StatusActions kind="lessons" id={l.id} status={l.status} title={l.title} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableShell>
          <Pagination page={lessons.data.page} totalPages={lessons.data.totalPages} totalElements={lessons.data.totalElements} onPage={setPage} />
        </>
      )}
    </div>
  );
}

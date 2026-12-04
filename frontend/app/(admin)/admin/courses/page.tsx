"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, ListOrdered, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusActions, TableShell, useEditDialog } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAdminCourses, useAdminLessons, useAdminPaths, useReorderCourseLessons, useSaveCourse } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminCourseDto, AdminLessonSummaryDto } from "@/lib/api/types";
import { formatMinutes } from "@/lib/format";

const schema = z.object({
  pathId: z.number({ message: "Choose a learning path" }).int().positive("Choose a learning path"),
  code: z.string().trim().min(1, "Code is required (e.g. 02)").max(10),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required"),
  orderIndex: z.number({ message: "Enter a number" }).int().min(0),
  estimatedMinutes: z.number({ message: "Enter minutes" }).int().min(1),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});
type Values = z.infer<typeof schema>;

function CourseForm({ item, defaultPathId, nextOrder, onDone }: { item: AdminCourseDto | null; defaultPathId?: number; nextOrder: number; onDone: () => void }) {
  const paths = useAdminPaths();
  const save = useSaveCourse();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: item
      ? { ...item }
      : ({ pathId: defaultPathId, code: "", title: "", description: "", orderIndex: nextOrder, estimatedMinutes: 120, status: "DRAFT" } as Partial<Values>),
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        save.mutate(
          { id: item?.id, body: { ...v, code: v.code.trim(), title: v.title.trim() } },
          {
            onSuccess: () => {
              toast.success("Course saved");
              onDone();
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        ),
      )}
    >
      <Field label="Learning path" htmlFor="c-path" error={e.pathId?.message}>
        <NativeSelect id="c-path" defaultValue={item?.pathId ?? defaultPathId ?? ""} {...register("pathId", { valueAsNumber: true })}>
          <option value="" disabled>
            {paths.isLoading ? "Loading…" : "Choose…"}
          </option>
          {(paths.data ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
        <Field label="Code" htmlFor="c-code" error={e.code?.message}>
          <Input id="c-code" {...register("code")} placeholder="02" />
        </Field>
        <Field label="Title" htmlFor="c-title" error={e.title?.message}>
          <Input id="c-title" {...register("title")} />
        </Field>
      </div>
      <Field label="Description" htmlFor="c-desc" error={e.description?.message}>
        <Textarea id="c-desc" rows={3} {...register("description")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Order" htmlFor="c-order" error={e.orderIndex?.message}>
          <Input id="c-order" type="number" min={0} {...register("orderIndex", { valueAsNumber: true })} />
        </Field>
        <Field label="Estimated minutes" htmlFor="c-min" error={e.estimatedMinutes?.message}>
          <Input id="c-min" type="number" min={1} {...register("estimatedMinutes", { valueAsNumber: true })} />
        </Field>
        <Field label="Status" htmlFor="c-status">
          <NativeSelect id="c-status" {...register("status")}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </NativeSelect>
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save course"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function LessonOrderEditor({ course, onDone }: { course: AdminCourseDto; onDone: () => void }) {
  const lessons = useAdminLessons({ courseId: course.id, size: 200 });
  const reorder = useReorderCourseLessons();
  const [order, setOrder] = useState<AdminLessonSummaryDto[] | null>(null);
  const list = order ?? [...(lessons.data?.content ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  const move = (i: number, dir: -1 | 1) => {
    const n = [...list];
    [n[i], n[i + dir]] = [n[i + dir], n[i]];
    setOrder(n);
  };
  if (lessons.isLoading) return <CardSkeleton lines={4} />;
  if (lessons.isError) return <ErrorState error={lessons.error} onRetry={() => lessons.refetch()} />;
  if (list.length === 0) return <EmptyState title="No lessons in this course yet" />;
  return (
    <div>
      <ol className="max-h-[55dvh] space-y-2 overflow-y-auto">
        {list.map((l, i) => (
          <li key={l.id} className="flex items-center gap-3 rounded-xl border border-sky bg-bg-3 px-3 py-2.5 text-[14px]">
            <span className="grid size-6 place-items-center rounded-md bg-pale text-[12px] font-bold text-ink" aria-hidden>
              {i + 1}
            </span>
            <span lang="ko" className="flex-1 text-ink">
              {l.title}
            </span>
            <StatusBadge status={l.status} />
            <Button variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`Move ${l.title} up`} onClick={() => move(i, -1)}>
              <ArrowUp />
            </Button>
            <Button variant="ghost" size="icon-sm" disabled={i === list.length - 1} aria-label={`Move ${l.title} down`} onClick={() => move(i, 1)}>
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ol>
      <DialogFooter className="mt-4">
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button
          disabled={!order || reorder.isPending}
          onClick={() =>
            reorder.mutate(
              { courseId: course.id, lessonIds: list.map((l) => l.id) },
              {
                onSuccess: () => {
                  toast.success("Lesson order saved");
                  onDone();
                },
                onError: (e) => toast.error(errorMessage(e)),
              },
            )
          }
        >
          {reorder.isPending ? "Saving…" : "Save order"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function CoursesContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathId = params.get("pathId") ? Number(params.get("pathId")) : undefined;
  const paths = useAdminPaths();
  const courses = useAdminCourses(pathId);
  const dialog = useEditDialog<AdminCourseDto>();
  const orderDialog = useEditDialog<AdminCourseDto>();
  const list = [...(courses.data ?? [])].sort((a, b) => a.pathId - b.pathId || a.orderIndex - b.orderIndex);
  const pathTitle = (id: number) => paths.data?.find((p) => p.id === id)?.title ?? `Path #${id}`;

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Courses belong to a learning path and hold ordered lessons."
        actions={
          <Button size="lg" onClick={dialog.openNew}>
            <Plus aria-hidden /> New course
          </Button>
        }
      />
      <FilterBar>
        <Field label="Learning path" htmlFor="course-path" className="sm:w-72">
          <NativeSelect
            id="course-path"
            value={pathId ?? ""}
            onChange={(e) => router.replace(e.target.value ? `/admin/courses?pathId=${e.target.value}` : "/admin/courses")}
          >
            <option value="">All paths</option>
            {(paths.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FilterBar>
      {courses.isLoading ? (
        <CardSkeleton lines={5} />
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => courses.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No courses yet" description="Create a course inside a learning path." action={<Button onClick={dialog.openNew}>New course</Button>} />
      ) : (
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow className="text-[12px] uppercase">
                <TableHead className="pl-5">Code</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => (
                <TableRow key={c.id} className="text-[14px]">
                  <TableCell className="pl-5">
                    <span className="grid size-9 place-items-center rounded-lg bg-pale font-bold text-ink">{c.code}</span>
                  </TableCell>
                  <TableCell className="max-w-md">
                    <button type="button" onClick={() => dialog.openEdit(c)} className="focus-ring rounded text-left font-bold text-ink hover:underline">
                      {c.title}
                    </button>
                    <p className="truncate text-[12px] text-text-muted">{c.description}</p>
                  </TableCell>
                  <TableCell className="text-text">{pathTitle(c.pathId)}</TableCell>
                  <TableCell className="text-text">{formatMinutes(c.estimatedMinutes)}</TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                  <TableCell className="pr-5">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/lessons?courseId=${c.id}`}>Lessons</Link>
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Reorder lessons in ${c.title}`} onClick={() => orderDialog.openEdit(c)}>
                        <ListOrdered />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.title}`} onClick={() => dialog.openEdit(c)}>
                        <Pencil />
                      </Button>
                      <StatusActions kind="courses" id={c.id} status={c.status} title={c.title} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      )}
      <Dialog open={dialog.open} onOpenChange={dialog.setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-ink">{dialog.item ? "Edit course" : "New course"}</DialogTitle>
            <DialogDescription>Learners only see PUBLISHED courses.</DialogDescription>
          </DialogHeader>
          <CourseForm key={dialog.key} item={dialog.item} defaultPathId={pathId} nextOrder={list.length} onDone={() => dialog.setOpen(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={orderDialog.open} onOpenChange={orderDialog.setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-ink">Lesson order{orderDialog.item ? ` · ${orderDialog.item.title}` : ""}</DialogTitle>
            <DialogDescription>Each lesson unlocks when the previous one is complete.</DialogDescription>
          </DialogHeader>
          {orderDialog.item ? <LessonOrderEditor key={orderDialog.key} course={orderDialog.item} onDone={() => orderDialog.setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminCoursesPage() {
  return (
    <Suspense fallback={<CardSkeleton lines={5} />}>
      <CoursesContent />
    </Suspense>
  );
}

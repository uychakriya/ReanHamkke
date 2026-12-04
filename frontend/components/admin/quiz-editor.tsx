"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminCourses, useSaveQuiz } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminQuestionDto, AdminQuizDto } from "@/lib/api/types";
import { ConfirmDialog, useEditDialog } from "./admin-ui";
import { Field, NativeSelect } from "./fields";
import { QuestionEditorDialog, QuestionRow } from "./question-editor";

const schema = z.object({
  courseId: z.number({ message: "Choose a course" }).int().positive("Choose a course"),
  title: z.string().trim().min(1, "Title is required").max(200),
  passMark: z.number({ message: "Enter a pass mark" }).int().min(1, "1–100").max(100, "1–100"),
  timeLimitMinutes: z.number().int().min(1).max(600).optional(),
  shuffleQuestions: z.boolean(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});
type Values = z.infer<typeof schema>;

export function QuizEditor({ quiz }: { quiz: AdminQuizDto | null }) {
  const router = useRouter();
  const courses = useAdminCourses();
  const save = useSaveQuiz();
  const dialog = useEditDialog<{ q: AdminQuestionDto; index: number }>();
  const [questions, setQuestions] = useState<AdminQuestionDto[]>(() => [...(quiz?.questions ?? [])].sort((a, b) => a.orderIndex - b.orderIndex));
  const [deleting, setDeleting] = useState<number | null>(null);
  const [questionsDirty, setQuestionsDirty] = useState(false);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: quiz
      ? {
          courseId: quiz.courseId,
          title: quiz.title,
          passMark: quiz.passMark,
          timeLimitMinutes: quiz.timeLimitSeconds ? Math.round(quiz.timeLimitSeconds / 60) : undefined,
          shuffleQuestions: quiz.shuffleQuestions,
          status: quiz.status,
        }
      : { title: "", passMark: 70, shuffleQuestions: false, status: "DRAFT" },
  });
  const e = formState.errors;
  const updateQuestions = (next: AdminQuestionDto[]) => {
    setQuestions(next.map((q, i) => ({ ...q, orderIndex: i })));
    setQuestionsDirty(true);
  };

  const onSubmit = handleSubmit((v) => {
    if (v.status === "PUBLISHED" && questions.length === 0) {
      toast.error("Add at least one question before publishing.");
      return;
    }
    save.mutate(
      {
        id: quiz?.id,
        body: {
          courseId: v.courseId,
          title: v.title.trim(),
          passMark: v.passMark,
          timeLimitSeconds: v.timeLimitMinutes ? v.timeLimitMinutes * 60 : null,
          shuffleQuestions: v.shuffleQuestions,
          status: v.status,
          questions,
        },
      },
      {
        onSuccess: (saved) => {
          toast.success("Quiz saved");
          setQuestionsDirty(false);
          if (!quiz) router.replace(`/admin/quizzes/${saved.id}`);
          else setQuestions([...saved.questions].sort((a, b) => a.orderIndex - b.orderIndex));
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <PageHeader
        eyebrow={
          <Link href="/admin/quizzes" className="hover:text-ink hover:underline">
            ← Exercises and quizzes
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span lang="ko">{quiz ? quiz.title : "New course quiz"}</span>
            {quiz ? <StatusBadge status={quiz.status} /> : null}
          </span>
        }
        description="Questions and answer keys stay on the server; learners only get them without answers."
        actions={
          <>
            {formState.isDirty || questionsDirty ? <span className="text-[12px] text-text-muted">Unsaved changes</span> : null}
            <Button type="submit" size="lg" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save quiz"}
            </Button>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <SectionCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-ink">Questions ({questions.length})</h2>
            <Button type="button" variant="outline" onClick={dialog.openNew}>
              <Plus aria-hidden /> Add question
            </Button>
          </div>
          {questions.length === 0 ? (
            <EmptyState title="No questions yet" description="Add questions of any type: choice, matching, ordering, listening, reading or writing." />
          ) : (
            <ol className="space-y-2">
              {questions.map((q, i) => (
                <QuestionRow
                  key={q.id ?? `new-${i}`}
                  q={q}
                  index={i}
                  total={questions.length}
                  onEdit={() => dialog.openEdit({ q, index: i })}
                  onDelete={() => setDeleting(i)}
                  onMove={(dir) => {
                    const n = [...questions];
                    [n[i], n[i + dir]] = [n[i + dir], n[i]];
                    updateQuestions(n);
                  }}
                />
              ))}
            </ol>
          )}
          <p className="mt-3 text-[12px] text-text-muted">Question changes are stored when you save the quiz.</p>
        </SectionCard>
        <SectionCard className="space-y-4 self-start">
          <h2 className="text-[16px] font-bold text-ink">Settings</h2>
          <Field label="Course" htmlFor="quiz-course" error={e.courseId?.message}>
            <NativeSelect id="quiz-course" defaultValue={quiz?.courseId ?? ""} {...register("courseId", { valueAsNumber: true })}>
              <option value="" disabled>
                {courses.isLoading ? "Loading…" : "Choose a course"}
              </option>
              {(courses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Title" htmlFor="quiz-title" error={e.title?.message}>
            <Input id="quiz-title" lang="ko" {...register("title")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pass mark (%)" htmlFor="quiz-pass" error={e.passMark?.message}>
              <Input id="quiz-pass" type="number" min={1} max={100} {...register("passMark", { valueAsNumber: true })} />
            </Field>
            <Field label="Time limit (min)" htmlFor="quiz-time" error={e.timeLimitMinutes?.message} hint="Empty = no limit">
              <Input
                id="quiz-time"
                type="number"
                min={1}
                {...register("timeLimitMinutes", { setValueAs: (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? undefined : Number(v)) })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-[14px] text-ink">
            <input type="checkbox" className="size-4 accent-brand" {...register("shuffleQuestions")} />
            Shuffle question order for each attempt
          </label>
          <Field label="Status" htmlFor="quiz-status">
            <NativeSelect id="quiz-status" {...register("status")}>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </NativeSelect>
          </Field>
        </SectionCard>
      </div>
      <QuestionEditorDialog
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        formKey={dialog.key}
        initial={dialog.item?.q ?? null}
        orderIndex={questions.length}
        pending={false}
        onSubmit={(q) => {
          if (dialog.item) updateQuestions(questions.map((x, i) => (i === dialog.item!.index ? q : x)));
          else updateQuestions([...questions, q]);
          dialog.setOpen(false);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Remove this question?"
        description="It is removed from the quiz when you save."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          updateQuestions(questions.filter((_, i) => i !== deleting));
          setDeleting(null);
        }}
      />
    </form>
  );
}

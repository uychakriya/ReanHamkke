"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Field, NativeSelect } from "@/components/admin/fields";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAdminCourses, useCreateLesson } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import { SKILL_LABEL, SKILLS } from "@/lib/format";

const schema = z.object({
  courseId: z.number({ message: "Choose a course" }).int().positive("Choose a course"),
  title: z.string().trim().min(1, "Title is required").max(200),
  subtitle: z.string().max(200),
  summary: z.string().max(2000),
  skill: z.enum(["GRAMMAR", "VOCABULARY", "READING", "LISTENING", "SPEAKING", "WRITING", "PRONUNCIATION"]),
  estimatedMinutes: z.number({ message: "Enter minutes" }).int().min(1).max(600),
});
type Values = z.infer<typeof schema>;

export default function NewLessonPage() {
  const router = useRouter();
  const courses = useAdminCourses();
  const create = useCreateLesson();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", subtitle: "", summary: "", skill: "GRAMMAR", estimatedMinutes: 15 },
  });
  const e = formState.errors;

  const onSubmit = handleSubmit((v) =>
    create.mutate(
      {
        courseId: v.courseId,
        title: v.title.trim(),
        subtitle: v.subtitle.trim() || null,
        summary: v.summary.trim() || null,
        skill: v.skill,
        estimatedMinutes: v.estimatedMinutes,
        prerequisiteLessonIds: [],
        sections: [],
        vocabularyIds: [],
        grammarTopicIds: [],
        mediaIds: [],
      },
      {
        onSuccess: (lesson) => {
          toast.success("Draft lesson created");
          router.push(`/admin/lessons/${lesson.id}`);
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    ),
  );

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href="/admin/lessons" className="hover:text-ink hover:underline">
            ← Lessons
          </Link>
        }
        title="New lesson"
        description="Lessons start as drafts. Add sections and exercises in the editor, then publish."
      />
      <SectionCard>
        {courses.isError ? <ErrorState error={courses.error} onRetry={() => courses.refetch()} className="mb-4" /> : null}
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <Field label="Course" htmlFor="course" error={e.courseId?.message}>
            <NativeSelect id="course" defaultValue="" {...register("courseId", { valueAsNumber: true })} aria-invalid={Boolean(e.courseId)}>
              <option value="" disabled>
                {courses.isLoading ? "Loading courses…" : "Choose a course"}
              </option>
              {(courses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Lesson title" htmlFor="title" error={e.title?.message}>
            <Input id="title" lang="ko" {...register("title")} aria-invalid={Boolean(e.title)} />
          </Field>
          <Field label="Subtitle (optional)" htmlFor="subtitle">
            <Input id="subtitle" {...register("subtitle")} />
          </Field>
          <Field label="Summary shown to learners" htmlFor="summary">
            <Textarea id="summary" rows={3} {...register("summary")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Skill" htmlFor="skill">
              <NativeSelect id="skill" {...register("skill")}>
                {SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {SKILL_LABEL[s].en}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Estimated minutes" htmlFor="minutes" error={e.estimatedMinutes?.message}>
              <Input id="minutes" type="number" min={1} {...register("estimatedMinutes", { valueAsNumber: true })} />
            </Field>
          </div>
          <div className="flex gap-3">
            <Button type="submit" size="lg" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create draft"}
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/admin/lessons">Cancel</Link>
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}

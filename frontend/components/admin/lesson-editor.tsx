"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle, FileAudio, FileImage, Loader2, Plus, Upload, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { SectionCard } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  useAdminCourses,
  useAdminExercises,
  useAdminLessons,
  useAdminMedia,
  useAdminVocabulary,
  useChangeStatus,
  useDeleteExercise,
  useSaveExercise,
  useUpdateLesson,
  useUploadMedia,
  type StatusAction,
} from "@/lib/api/admin";
import { errorMessage, isApiError } from "@/lib/api/client";
import type { AdminLessonDto, AdminLessonUpsert, AdminQuestionDto, ContentStatus, MediaDto } from "@/lib/api/types";
import { formatBytes, SKILL_LABEL, SKILLS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ConfirmDialog, useEditDialog } from "./admin-ui";
import { Field, NativeSelect } from "./fields";
import { QuestionEditorDialog, QuestionRow } from "./question-editor";
import { SectionList, type SectionDraft } from "./section-editor";

const schema = z.object({
  courseId: z.number({ message: "Choose a course" }).int().positive("Choose a course"),
  title: z.string().trim().min(1, "Lesson title is required").max(200),
  subtitle: z.string().max(200),
  summary: z.string().max(2000),
  skill: z.enum(["GRAMMAR", "VOCABULARY", "READING", "LISTENING", "SPEAKING", "WRITING", "PRONUNCIATION"]),
  estimatedMinutes: z.number({ message: "Enter minutes" }).int().min(1, "At least 1 minute").max(600),
  prerequisiteLessonIds: z.array(z.number()),
  vocabularyIds: z.array(z.number()),
  grammarTopicIds: z.array(z.number()),
  mediaIds: z.array(z.number()),
});
type FormValues = z.infer<typeof schema>;

function toDrafts(lesson: AdminLessonDto): SectionDraft[] {
  return [...lesson.sections]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((s) => ({ clientKey: `saved-${s.id}`, id: s.id, type: s.type, title: s.title, body: s.body, data: s.data ?? {}, mediaId: s.mediaId }));
}

function toUpsert(v: FormValues, sections: SectionDraft[]): AdminLessonUpsert {
  return {
    courseId: v.courseId,
    title: v.title.trim(),
    subtitle: v.subtitle.trim() || null,
    summary: v.summary.trim() || null,
    skill: v.skill,
    estimatedMinutes: v.estimatedMinutes,
    prerequisiteLessonIds: v.prerequisiteLessonIds,
    vocabularyIds: v.vocabularyIds,
    grammarTopicIds: v.grammarTopicIds,
    mediaIds: v.mediaIds,
    sections: sections.map((s) => ({ id: s.id, type: s.type, title: s.title.trim(), body: s.body, data: s.data, mediaId: s.mediaId })),
  };
}

const STATUS_OPTIONS: { value: ContentStatus; label: string; action: StatusAction; help: string }[] = [
  { value: "DRAFT", label: "Draft", action: "draft", help: "Draft: only admins can see this lesson. Learners do not see it yet." },
  { value: "PUBLISHED", label: "Published", action: "publish", help: "Published: learners on this course can open this lesson." },
  { value: "ARCHIVED", label: "Archived", action: "archive", help: "Archived: hidden from learners; kept for records." },
];

/** Keyboard-operable segmented control (radiogroup with roving arrow keys). */
function StatusSegmented({
  value,
  disabled,
  onSelect,
}: {
  value: ContentStatus;
  disabled: boolean;
  onSelect: (s: ContentStatus) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = STATUS_OPTIONS.findIndex((o) => o.value === value);
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + STATUS_OPTIONS.length) % STATUS_OPTIONS.length;
    refs.current[next]?.focus();
    onSelect(STATUS_OPTIONS[next].value);
  };
  return (
    <div role="radiogroup" aria-label="Lesson status" className="grid grid-cols-3 gap-1 rounded-xl bg-pale p-1">
      {STATUS_OPTIONS.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (idx === -1 && i === 0) ? 0 : -1}
            disabled={disabled}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => !checked && onSelect(o.value)}
            className={cn(
              "focus-ring h-11 rounded-lg text-[12px] font-bold tracking-wide uppercase transition-colors disabled:opacity-60",
              checked ? "bg-surface text-ink shadow-card" : "text-text hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function ReadinessCard({ lesson }: { lesson: AdminLessonDto }) {
  return (
    <SectionCard>
      <h2 className="mb-3 text-[16px] font-bold text-ink">Ready to publish?</h2>
      {lesson.readiness.length === 0 ? (
        <p className="text-[13px] text-text-muted">The server returned no checklist for this lesson.</p>
      ) : (
        <ul className="space-y-2">
          {lesson.readiness.map((r) => (
            <li key={r.key} className="flex items-start gap-2.5 text-[14px] text-ink">
              {r.ok ? (
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-amber" strokeWidth={3} aria-hidden />
              )}
              <span>
                {r.label}
                <span className="sr-only">{r.ok ? " — done" : " — not done yet"}</span>
                {!r.required ? <span className="ml-1 text-[12px] text-text-muted">(optional)</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[12px] text-text-muted">The checklist updates after you save.</p>
    </SectionCard>
  );
}

function MediaCard({
  media,
  mediaIds,
  onAdd,
  onRemove,
}: {
  media: MediaDto[];
  mediaIds: number[];
  onAdd: (m: MediaDto) => void;
  onRemove: (id: number) => void;
}) {
  const upload = useUploadMedia();
  const library = useAdminMedia();
  const fileRef = useRef<HTMLInputElement>(null);
  const attached = mediaIds.map((id) => media.find((m) => m.id === id) ?? library.data?.find((m) => m.id === id)).filter(Boolean) as MediaDto[];
  const hasAudio = attached.some((m) => m.type === "AUDIO");
  const available = (library.data ?? []).filter((m) => m.type !== "DOCUMENT" && !mediaIds.includes(m.id)); // lessons take images/audio only

  return (
    <SectionCard>
      <h2 className="mb-3 text-[16px] font-bold text-ink">Media</h2>
      <ul className="space-y-2">
        {attached.map((m) => (
          <li key={m.id} className="flex items-center gap-2 rounded-xl border border-sky px-3 py-2.5 text-[13px]">
            {m.type === "AUDIO" ? <FileAudio className="size-4 text-ink" aria-hidden /> : <FileImage className="size-4 text-ink" aria-hidden />}
            <a href={m.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-ink hover:underline">
              {m.filename}
            </a>
            <span className="shrink-0 text-text-muted">
              {m.type.toLowerCase()} · {formatBytes(m.sizeBytes)}
            </span>
            <button
              type="button"
              onClick={() => onRemove(m.id)}
              className="focus-ring rounded p-0.5 text-text-muted hover:text-ink"
              aria-label={`Detach ${m.filename}`}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {!hasAudio ? (
          <li className="flex items-center justify-between rounded-xl border border-sky px-3 py-2.5 text-[13px] text-ink">
            No audio attached <span className="text-text-muted">optional</span>
          </li>
        ) : null}
      </ul>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a"
        className="sr-only"
        aria-label="Upload media file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          upload.mutate(
            { file },
            {
              onSuccess: (m) => {
                onAdd(m);
                toast.success(`${m.filename} uploaded — save the lesson to keep it attached`);
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          );
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
          {upload.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          Upload file
        </Button>
        {available.length > 0 ? (
          <NativeSelect
            aria-label="Attach from media library"
            className="h-10 w-auto min-w-0 flex-1"
            value=""
            onChange={(e) => {
              const m = available.find((x) => x.id === Number(e.target.value));
              if (m) onAdd(m);
            }}
          >
            <option value="">Attach from library…</option>
            {available.map((m) => (
              <option key={m.id} value={m.id}>
                {m.filename}
              </option>
            ))}
          </NativeSelect>
        ) : null}
      </div>
      <p className="mt-3 text-[12px] text-text-muted">Files go to object storage. Only a reference is saved in the database.</p>
    </SectionCard>
  );
}

function ExercisesTab({ lessonId }: { lessonId: number }) {
  const exercises = useAdminExercises(lessonId);
  const save = useSaveExercise(lessonId);
  const del = useDeleteExercise(lessonId);
  const dialog = useEditDialog<AdminQuestionDto>();
  const [deleting, setDeleting] = useState<AdminQuestionDto | null>(null);
  const list = [...(exercises.data ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-text-muted">The lesson practice quiz uses these questions. Scoring happens on the server.</p>
        <Button type="button" onClick={dialog.openNew}>
          <Plus aria-hidden /> Add question
        </Button>
      </div>
      {exercises.isLoading ? (
        <CardSkeleton />
      ) : exercises.isError ? (
        <ErrorState error={exercises.error} onRetry={() => exercises.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No exercises yet" description="Publishing needs at least one practice question." />
      ) : (
        <ol className="space-y-2">
          {list.map((q, i) => (
            <QuestionRow key={q.id ?? i} q={q} index={i} total={list.length} onEdit={() => dialog.openEdit(q)} onDelete={() => setDeleting(q)} />
          ))}
        </ol>
      )}
      <QuestionEditorDialog
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        formKey={dialog.key}
        initial={dialog.item}
        orderIndex={list.length}
        pending={save.isPending}
        onSubmit={(q) =>
          save.mutate(q, {
            onSuccess: () => {
              toast.success("Question saved");
              dialog.setOpen(false);
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this question?"
        description="Learners' past attempts are kept, but the question is removed from the practice quiz."
        confirmLabel="Delete"
        destructive
        pending={del.isPending}
        onConfirm={() =>
          deleting?.id &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("Question deleted");
              setDeleting(null);
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </div>
  );
}

function VocabularyPicker({ value, onChange }: { value: number[]; onChange: (ids: number[]) => void }) {
  const [q, setQ] = useState("");
  const results = useAdminVocabulary({ q: q || undefined, page: 0, size: 8 });
  const [known, setKnown] = useState<Record<number, string>>({});
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.length === 0 ? <p className="text-[13px] text-text-muted">No words linked.</p> : null}
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-pale px-3 py-1 text-[13px] text-ink">
            <span lang="ko">{known[id] ?? results.data?.content.find((w) => w.id === id)?.term ?? `Word #${id}`}</span>
            <button type="button" className="focus-ring rounded" aria-label={`Remove word ${id}`} onClick={() => onChange(value.filter((v) => v !== id))}>
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
      </div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the vocabulary library…" aria-label="Search vocabulary" />
      {results.isError ? (
        <ErrorState error={results.error} onRetry={() => results.refetch()} />
      ) : (
        <ul className="max-h-56 divide-y divide-sky overflow-y-auto rounded-xl border border-sky">
          {(results.data?.content ?? []).map((w) => {
            const selected = value.includes(w.id);
            return (
              <li key={w.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setKnown((k) => ({ ...k, [w.id]: w.term }));
                    onChange(selected ? value.filter((v) => v !== w.id) : [...value, w.id]);
                  }}
                  className={cn("focus-ring flex w-full items-center justify-between px-3 py-2 text-left text-[13px]", selected ? "bg-pale" : "hover:bg-bg-3")}
                >
                  <span>
                    <span lang="ko" className="font-bold text-ink">
                      {w.term}
                    </span>{" "}
                    <span className="text-text-muted">
                      {w.romanization} · {w.meaning}
                    </span>
                  </span>
                  {selected ? <Check className="size-4 text-brand" aria-hidden /> : null}
                </button>
              </li>
            );
          })}
          {results.isLoading ? <li className="px-3 py-2 text-[13px] text-text-muted">Searching…</li> : null}
          {results.data && results.data.content.length === 0 ? <li className="px-3 py-2 text-[13px] text-text-muted">No words found.</li> : null}
        </ul>
      )}
    </div>
  );
}

export function LessonEditor({ lesson }: { lesson: AdminLessonDto }) {
  const update = useUpdateLesson(lesson.id);
  const changeStatus = useChangeStatus("lessons");
  const courses = useAdminCourses();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      courseId: lesson.courseId,
      title: lesson.title,
      subtitle: lesson.subtitle ?? "",
      summary: lesson.summary ?? "",
      skill: lesson.skill,
      estimatedMinutes: lesson.estimatedMinutes,
      prerequisiteLessonIds: lesson.prerequisiteLessonIds,
      vocabularyIds: lesson.vocabularyIds,
      grammarTopicIds: lesson.grammarTopicIds,
      mediaIds: lesson.mediaIds,
    },
  });
  const { register, formState, setValue, handleSubmit, getValues, reset, control } = form;
  const [sections, setSections] = useState<SectionDraft[]>(() => toDrafts(lesson));
  const [sectionsDirty, setSectionsDirty] = useState(false);
  const [extraMedia, setExtraMedia] = useState<MediaDto[]>([]);
  const [publishErrors, setPublishErrors] = useState<{ field: string; message: string }[]>([]);
  const dirty = formState.isDirty || sectionsDirty;
  const courseId = useWatch({ control, name: "courseId" });
  const prereqIds = useWatch({ control, name: "prerequisiteLessonIds" });
  const vocabularyIds = useWatch({ control, name: "vocabularyIds" });
  const siblings = useAdminLessons({ courseId, size: 100 });
  // All lessons, to name prerequisites that live in other courses (they would otherwise be invisible).
  const allLessons = useAdminLessons({ size: 500 });
  const mediaIds = useWatch({ control, name: "mediaIds" });
  const allMedia = useMemo(() => [...lesson.media, ...extraMedia], [lesson.media, extraMedia]);
  const errors = formState.errors;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const sectionErrors = sections.some((s) => !s.title.trim());

  const save = (values: FormValues) =>
    update.mutateAsync(toUpsert(values, sections)).then((saved) => {
      reset({ ...values, mediaIds: saved.mediaIds, prerequisiteLessonIds: saved.prerequisiteLessonIds });
      setSections(toDrafts(saved));
      setSectionsDirty(false);
      return saved;
    });

  const onSave = handleSubmit(async (values) => {
    if (sectionErrors) {
      toast.error("Every section needs a title.");
      return;
    }
    try {
      await save(values);
      toast.success("Saved");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  const runStatus = async (target: ContentStatus) => {
    const opt = STATUS_OPTIONS.find((o) => o.value === target)!;
    setPublishErrors([]);
    try {
      if (target === "PUBLISHED" && dirty) {
        const valid = await form.trigger();
        if (!valid || sectionErrors) {
          toast.error("Fix the highlighted fields before publishing.");
          return;
        }
        await save(getValues());
      }
      await changeStatus.mutateAsync({ id: lesson.id, action: opt.action });
      toast.success(target === "PUBLISHED" ? "Lesson published" : `Lesson moved to ${opt.label.toLowerCase()}`);
    } catch (e) {
      if (isApiError(e) && e.status === 422) {
        setPublishErrors(e.fieldErrors.length ? e.fieldErrors : [{ field: "lesson", message: e.message }]);
        toast.error("This lesson isn't ready to publish yet.");
      } else {
        toast.error(errorMessage(e));
      }
    }
  };

  const busy = update.isPending || changeStatus.isPending;
  const statusHelp = STATUS_OPTIONS.find((o) => o.value === lesson.status)?.help;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-2 text-[13px] text-text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/admin/lessons" className="focus-ring rounded hover:text-ink hover:underline">
              Lessons
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>{lesson.pathTitle}</li>
          <li aria-hidden>›</li>
          <li>
            Course {lesson.courseCode} · {lesson.courseTitle}
          </li>
          <li aria-hidden>›</li>
          <li aria-current="page">Lesson {(lesson.orderIndex ?? 0) + 1}</li>
        </ol>
      </nav>
      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="text-[26px] leading-tight font-bold text-ink md:text-[30px]">
            <span lang="ko">{lesson.title}</span>
          </h1>
          <StatusBadge status={lesson.status} />
          {dirty ? <span className="text-[12px] text-text-muted">Unsaved changes</span> : null}
        </div>
        <div className="flex shrink-0 gap-3">
          <Button variant="outline" size="lg" onClick={onSave} disabled={busy}>
            {update.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {lesson.status === "DRAFT" ? "Save draft" : "Save changes"}
          </Button>
          {lesson.status !== "PUBLISHED" ? (
            <Button size="lg" onClick={() => runStatus("PUBLISHED")} disabled={busy}>
              Publish lesson
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <SectionCard className="p-0">
          <Tabs defaultValue="content" className="gap-0">
            <TabsList variant="line" className="h-auto w-full justify-start gap-6 rounded-none border-b border-sky px-6 pt-3">
              {(["content", "exercises", "settings"] as const).map((t) => (
                <TabsTrigger
                  key={t}
                  value={t}
                  className="h-11 flex-none rounded-none border-0 px-1 text-[15px] font-bold text-text capitalize data-[state=active]:text-ink after:bg-brand group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-[3px]"
                >
                  {t}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="content" className="space-y-5 p-6">
              <Field label="Lesson title" htmlFor="lesson-title" error={errors.title?.message}>
                <Input id="lesson-title" lang="ko" {...register("title")} aria-invalid={Boolean(errors.title)} />
              </Field>
              <Field label="Summary shown to learners" htmlFor="lesson-summary" error={errors.summary?.message}>
                <Textarea id="lesson-summary" rows={3} {...register("summary")} />
              </Field>
              <SectionList
                sections={sections}
                media={allMedia}
                onChange={(next) => {
                  setSections(next);
                  setSectionsDirty(true);
                }}
              />
              {sectionErrors ? (
                <p className="text-[12px] text-danger" role="alert">
                  Every section needs a title.
                </p>
              ) : null}
            </TabsContent>
            <TabsContent value="exercises" className="p-6">
              <ExercisesTab lessonId={lesson.id} />
            </TabsContent>
            <TabsContent value="settings" className="space-y-5 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Course" htmlFor="lesson-course" error={errors.courseId?.message}>
                  <NativeSelect id="lesson-course" {...register("courseId", { valueAsNumber: true })}>
                    {!courses.data?.some((c) => c.id === lesson.courseId) ? (
                      <option value={lesson.courseId}>
                        {lesson.courseCode} · {lesson.courseTitle}
                      </option>
                    ) : null}
                    {(courses.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Skill" htmlFor="lesson-skill">
                  <NativeSelect id="lesson-skill" {...register("skill")}>
                    {SKILLS.map((s) => (
                      <option key={s} value={s}>
                        {SKILL_LABEL[s].en}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Estimated minutes" htmlFor="lesson-minutes" error={errors.estimatedMinutes?.message}>
                  <Input id="lesson-minutes" type="number" min={1} {...register("estimatedMinutes", { valueAsNumber: true })} />
                </Field>
                <Field label="Subtitle" htmlFor="lesson-subtitle" error={errors.subtitle?.message}>
                  <Input id="lesson-subtitle" {...register("subtitle")} />
                </Field>
              </div>
              <fieldset>
                <legend className="mb-2 text-[13px] font-bold text-ink">Prerequisites</legend>
                <p className="mb-2 text-[12px] text-text-muted">Learners must complete these lessons first.</p>
                {siblings.isLoading ? (
                  <CardSkeleton lines={2} />
                ) : siblings.isError ? (
                  <ErrorState error={siblings.error} onRetry={() => siblings.refetch()} />
                ) : (
                  <ul className="space-y-1.5">
                    {(siblings.data?.content ?? [])
                      .filter((l) => l.id !== lesson.id)
                      .map((l) => {
                        const ids = prereqIds;
                        const checked = ids.includes(l.id);
                        return (
                          <li key={l.id}>
                            <label className="flex items-center gap-2 text-[14px] text-ink">
                              <input
                                type="checkbox"
                                className="size-4 accent-brand"
                                checked={checked}
                                onChange={() =>
                                  setValue("prerequisiteLessonIds", checked ? ids.filter((x) => x !== l.id) : [...ids, l.id], { shouldDirty: true })
                                }
                              />
                              <span lang="ko">{l.title}</span>
                            </label>
                          </li>
                        );
                      })}
                    {siblings.data?.content.filter((l) => l.id !== lesson.id).length === 0 ? (
                      <li className="text-[13px] text-text-muted">No other lessons in this course.</li>
                    ) : null}
                  </ul>
                )}
                {(() => {
                  const sameCourse = new Set((siblings.data?.content ?? []).map((l) => l.id));
                  const external = prereqIds.filter((id) => !sameCourse.has(id));
                  if (siblings.isLoading || external.length === 0) return null;
                  return (
                    <div className="mt-4 rounded-xl border border-cream-line bg-cream px-4 py-3">
                      <p className="text-[12px] font-bold text-amber">Required from other courses</p>
                      <p className="mb-2 text-[12px] text-amber">
                        Learners must finish these before this lesson unlocks. Remove one to make this lesson independent of that course.
                      </p>
                      <ul className="flex flex-wrap gap-2">
                        {external.map((id) => {
                          const l = allLessons.data?.content.find((x) => x.id === id);
                          return (
                            <li key={id} className="flex items-center gap-2 rounded-full bg-surface py-1 pr-1 pl-3 text-[13px] text-ink">
                              <span lang="ko">{l ? `${l.courseCode} · ${l.title}` : `Lesson #${id}`}</span>
                              <button
                                type="button"
                                aria-label={`Remove prerequisite ${l?.title ?? id}`}
                                onClick={() =>
                                  setValue("prerequisiteLessonIds", prereqIds.filter((x) => x !== id), { shouldDirty: true })
                                }
                                className="focus-ring rounded-full px-2 py-0.5 text-[12px] font-bold text-amber hover:bg-cream-line"
                              >
                                Remove
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })()}
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-[13px] font-bold text-ink">Vocabulary</legend>
                <VocabularyPicker value={vocabularyIds} onChange={(ids) => setValue("vocabularyIds", ids, { shouldDirty: true })} />
              </fieldset>
              <div>
                <p className="mb-1 text-[13px] font-bold text-ink">Grammar topics</p>
                <p className="text-[13px] text-text-muted">
                  {lesson.grammarTopicIds.length ? `Linked topic ids: ${lesson.grammarTopicIds.join(", ")}` : "No grammar topics linked."} Grammar
                  topics can&apos;t be edited here yet — the API has no admin grammar-topic endpoint.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard>
            <h2 className="mb-3 text-[16px] font-bold text-ink">Status</h2>
            <StatusSegmented value={lesson.status} disabled={busy} onSelect={runStatus} />
            <p className="mt-3 text-[13px] text-text-muted" aria-live="polite">
              {statusHelp}
            </p>
            {publishErrors.length > 0 ? (
              <div role="alert" className="mt-3 rounded-xl border border-cream-line bg-cream p-3 text-[13px] text-amber">
                <p className="font-bold">Not ready to publish:</p>
                <ul className="mt-1 list-disc pl-5">
                  {publishErrors.map((f, i) => (
                    <li key={i}>{f.message}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </SectionCard>
          <ReadinessCard lesson={lesson} />
          <MediaCard
            media={allMedia}
            mediaIds={mediaIds}
            onAdd={(m) => {
              setExtraMedia((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
              if (!mediaIds.includes(m.id)) setValue("mediaIds", [...mediaIds, m.id], { shouldDirty: true });
            }}
            onRemove={(id) => setValue("mediaIds", mediaIds.filter((x) => x !== id), { shouldDirty: true })}
          />
        </div>
      </div>
    </div>
  );
}

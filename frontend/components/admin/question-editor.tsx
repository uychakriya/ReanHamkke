"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAdminMedia } from "@/lib/api/admin";
import type { AdminQuestionDto, QuestionType } from "@/lib/api/types";
import { RichText } from "@/components/common/ko";
import { StatusBadge } from "@/components/common/status-badge";
import { Field, NativeSelect, StringListEditor } from "./fields";

export const QUESTION_TYPES: { type: QuestionType; label: string }[] = [
  { type: "MULTIPLE_CHOICE", label: "Multiple choice" },
  { type: "MULTIPLE_SELECT", label: "Multiple select" },
  { type: "FILL_IN_BLANK", label: "Fill in the blank" },
  { type: "MATCHING", label: "Matching" },
  { type: "SENTENCE_ORDERING", label: "Sentence ordering" },
  { type: "LISTENING", label: "Listening" },
  { type: "READING", label: "Reading comprehension" },
  { type: "WRITING", label: "Writing" },
];
export const questionTypeLabel = (t: QuestionType) => QUESTION_TYPES.find((q) => q.type === t)?.label ?? t;

const CHOICE_TYPES: QuestionType[] = ["MULTIPLE_CHOICE", "MULTIPLE_SELECT", "LISTENING", "READING"];
const TEXT_TYPES: QuestionType[] = ["FILL_IN_BLANK", "WRITING"];

const optionSchema = z.object({
  id: z.number().optional(),
  text: z.string().trim().min(1, "Option text is required"),
  correct: z.boolean(),
  side: z.enum(["LEFT", "RIGHT"]).optional(),
  matchKey: z.string().optional(),
  orderPosition: z.number().int().positive().optional(),
});

const schema = z
  .object({
    type: z.enum(["MULTIPLE_CHOICE", "MULTIPLE_SELECT", "FILL_IN_BLANK", "MATCHING", "SENTENCE_ORDERING", "LISTENING", "READING", "WRITING"]),
    prompt: z.string().trim().min(1, "Prompt is required"),
    instructions: z.string(),
    topic: z.string().trim().min(1, "Topic is required (used for weak-topic reports)"),
    passage: z.string(),
    mediaUrl: z.string(),
    explanation: z.string().trim().min(1, "Explain the answer — learners see this after submitting"),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    options: z.array(optionSchema),
    acceptedAnswers: z.array(z.string()),
  })
  .superRefine((v, ctx) => {
    if (CHOICE_TYPES.includes(v.type)) {
      if (v.options.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "Add at least two options" });
      const correct = v.options.filter((o) => o.correct).length;
      if (correct === 0) ctx.addIssue({ code: "custom", path: ["options"], message: "Mark the correct option" });
      if (v.type !== "MULTIPLE_SELECT" && correct > 1)
        ctx.addIssue({ code: "custom", path: ["options"], message: "Only one option can be correct for this type" });
    }
    if (v.type === "MATCHING") {
      const left = v.options.filter((o) => o.side === "LEFT");
      const right = v.options.filter((o) => o.side === "RIGHT");
      if (left.length < 2 || left.length !== right.length)
        ctx.addIssue({ code: "custom", path: ["options"], message: "Add matching LEFT and RIGHT items (same count, at least two)" });
      if (v.options.some((o) => !o.matchKey?.trim()))
        ctx.addIssue({ code: "custom", path: ["options"], message: "Every item needs a match key; pairs share the same key" });
    }
    if (v.type === "SENTENCE_ORDERING") {
      if (v.options.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "Add at least two parts" });
      const positions = v.options.map((o) => o.orderPosition);
      if (positions.some((p) => !p) || new Set(positions).size !== positions.length)
        ctx.addIssue({ code: "custom", path: ["options"], message: "Give each part a unique position (1, 2, 3…)" });
    }
    if (TEXT_TYPES.includes(v.type) && v.acceptedAnswers.filter((a) => a.trim()).length === 0)
      ctx.addIssue({ code: "custom", path: ["acceptedAnswers"], message: "Add at least one accepted answer" });
    if (v.type === "READING" && !v.passage.trim())
      ctx.addIssue({ code: "custom", path: ["passage"], message: "Reading questions need a passage" });
    if (v.type === "LISTENING" && !v.mediaUrl.trim())
      ctx.addIssue({ code: "custom", path: ["mediaUrl"], message: "Listening questions need an audio file" });
  });

type FormValues = z.infer<typeof schema>;

function toForm(q: AdminQuestionDto | null): FormValues {
  return {
    type: q?.type ?? "MULTIPLE_CHOICE",
    prompt: q?.prompt ?? "",
    instructions: q?.instructions ?? "",
    topic: q?.topic ?? "",
    passage: q?.passage ?? "",
    mediaUrl: q?.mediaUrl ?? "",
    explanation: q?.explanation ?? "",
    status: q?.status ?? "DRAFT",
    options: q?.options.map((o) => ({ ...o })) ?? [],
    acceptedAnswers: q?.acceptedAnswers ?? [],
  };
}

function fromForm(v: FormValues, base: AdminQuestionDto | null, orderIndex: number): AdminQuestionDto {
  const usesOptions = !TEXT_TYPES.includes(v.type);
  return {
    id: base?.id,
    orderIndex: base?.orderIndex ?? orderIndex,
    type: v.type,
    prompt: v.prompt.trim(),
    instructions: v.instructions.trim() || null,
    topic: v.topic.trim(),
    passage: v.type === "READING" ? v.passage : null,
    mediaUrl: v.type === "LISTENING" ? v.mediaUrl.trim() : null,
    explanation: v.explanation.trim(),
    status: v.status,
    acceptedAnswers: TEXT_TYPES.includes(v.type) ? v.acceptedAnswers.map((a) => a.trim()).filter(Boolean) : [],
    options: usesOptions
      ? v.options.map((o) => ({
          ...o,
          correct: v.type === "MATCHING" || v.type === "SENTENCE_ORDERING" ? true : o.correct,
          side: v.type === "MATCHING" ? o.side : undefined,
          matchKey: v.type === "MATCHING" ? o.matchKey : undefined,
          orderPosition: v.type === "SENTENCE_ORDERING" ? o.orderPosition : undefined,
        }))
      : [],
  };
}

function QuestionForm({
  initial,
  orderIndex,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: AdminQuestionDto | null;
  orderIndex: number;
  pending: boolean;
  onSubmit: (q: AdminQuestionDto) => void;
  onCancel: () => void;
}) {
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toForm(initial) });
  const { register, handleSubmit, setValue, formState, control } = form;
  const options = useFieldArray({ control: form.control, name: "options" });
  const audio = useAdminMedia("AUDIO");
  const type = useWatch({ control, name: "type" });
  const mediaUrl = useWatch({ control, name: "mediaUrl" });
  const acceptedAnswers = useWatch({ control, name: "acceptedAnswers" });
  const isChoice = CHOICE_TYPES.includes(type);
  const isText = TEXT_TYPES.includes(type);
  const err = formState.errors;
  const optionsError = err.options?.message ?? err.options?.root?.message;

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(fromForm(v, initial, orderIndex)))} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Question type" htmlFor="q-type">
          <NativeSelect id="q-type" {...register("type")}>
            {QUESTION_TYPES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="q-status">
          <NativeSelect id="q-status" {...register("status")}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </NativeSelect>
        </Field>
      </div>
      <Field label="Prompt" htmlFor="q-prompt" error={err.prompt?.message}>
        <Textarea id="q-prompt" rows={2} {...register("prompt")} aria-invalid={Boolean(err.prompt)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Instructions (optional)" htmlFor="q-instructions">
          <Input id="q-instructions" {...register("instructions")} />
        </Field>
        <Field label="Topic" htmlFor="q-topic" error={err.topic?.message} hint="e.g. 은/는 vs 이/가">
          <Input id="q-topic" {...register("topic")} aria-invalid={Boolean(err.topic)} />
        </Field>
      </div>
      {type === "READING" ? (
        <Field label="Passage" htmlFor="q-passage" error={err.passage?.message}>
          <Textarea id="q-passage" lang="ko" rows={5} {...register("passage")} />
        </Field>
      ) : null}
      {type === "LISTENING" ? (
        <Field label="Audio" htmlFor="q-media" error={err.mediaUrl?.message} hint="Pick from the media library or paste a URL.">
          <NativeSelect
            id="q-media-pick"
            aria-label="Pick audio from the media library"
            value=""
            onChange={(e) => e.target.value && setValue("mediaUrl", e.target.value, { shouldValidate: true })}
          >
            <option value="">{audio.isLoading ? "Loading audio files…" : "Choose from media library…"}</option>
            {(audio.data ?? []).map((m) => (
              <option key={m.id} value={m.url}>
                {m.filename}
              </option>
            ))}
          </NativeSelect>
          <Input id="q-media" {...register("mediaUrl")} placeholder="https://…" />
          {mediaUrl ? <audio controls src={mediaUrl} className="mt-1 w-full" /> : null}
        </Field>
      ) : null}

      {!isText ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[13px] font-bold text-ink">
            {type === "MATCHING" ? "Items to match" : type === "SENTENCE_ORDERING" ? "Sentence parts" : "Options"}
          </legend>
          <p className="text-[12px] text-text-muted">
            {type === "MATCHING"
              ? "Give a LEFT item and its RIGHT partner the same match key."
              : type === "SENTENCE_ORDERING"
                ? "Position is the correct order (1 = first)."
                : type === "MULTIPLE_SELECT"
                  ? "Tick every correct option."
                  : "Tick the one correct option."}
          </p>
          {options.fields.map((f, i) => (
            <div key={f.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-sky bg-bg-3 p-2">
              <Input aria-label={`Option ${i + 1} text`} lang="ko" className="h-10 min-w-40 flex-1" {...register(`options.${i}.text`)} />
              {isChoice ? (
                <label className="flex items-center gap-1.5 text-[13px] text-ink">
                  <input type="checkbox" className="size-4 accent-brand" {...register(`options.${i}.correct`)} />
                  Correct
                </label>
              ) : null}
              {type === "MATCHING" ? (
                <>
                  <NativeSelect aria-label={`Option ${i + 1} side`} className="h-10 w-28" {...register(`options.${i}.side`)}>
                    <option value="LEFT">Left</option>
                    <option value="RIGHT">Right</option>
                  </NativeSelect>
                  <Input aria-label={`Option ${i + 1} match key`} placeholder="Key" className="h-10 w-24" {...register(`options.${i}.matchKey`)} />
                </>
              ) : null}
              {type === "SENTENCE_ORDERING" ? (
                <Input
                  aria-label={`Option ${i + 1} position`}
                  type="number"
                  min={1}
                  className="h-10 w-24"
                  {...register(`options.${i}.orderPosition`, { setValueAs: (v) => (v === "" || v == null ? undefined : Number(v)) })}
                />
              ) : null}
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove option ${i + 1}`} onClick={() => options.remove(i)}>
                <Trash2 />
              </Button>
            </div>
          ))}
          {optionsError ? (
            <p className="text-[12px] text-danger" role="alert">
              {optionsError}
            </p>
          ) : null}
          <button
            type="button"
            className="focus-ring rounded-xl border border-dashed border-line px-3 py-1.5 text-[13px] font-bold text-ink hover:bg-pale"
            onClick={() =>
              options.append({
                text: "",
                correct: false,
                side: type === "MATCHING" ? "LEFT" : undefined,
                matchKey: type === "MATCHING" ? "" : undefined,
                orderPosition: type === "SENTENCE_ORDERING" ? options.fields.length + 1 : undefined,
              })
            }
          >
            + Add {type === "SENTENCE_ORDERING" ? "part" : type === "MATCHING" ? "item" : "option"}
          </button>
        </fieldset>
      ) : (
        <Field
          label="Accepted answers"
          error={err.acceptedAnswers?.message ?? err.acceptedAnswers?.root?.message}
          hint="Scored by normalized exact match against any of these."
        >
          <StringListEditor
            label="Accepted answer"
            lang="ko"
            addLabel="Add accepted answer"
            value={acceptedAnswers}
            onChange={(next) => setValue("acceptedAnswers", next, { shouldValidate: formState.isSubmitted })}
          />
        </Field>
      )}

      <Field label="Explanation" htmlFor="q-explanation" error={err.explanation?.message}>
        <Textarea id="q-explanation" rows={3} {...register("explanation")} aria-invalid={Boolean(err.explanation)} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save question"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function QuestionEditorDialog({
  open,
  onOpenChange,
  initial,
  orderIndex,
  pending,
  onSubmit,
  formKey,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: AdminQuestionDto | null;
  orderIndex: number;
  pending: boolean;
  onSubmit: (q: AdminQuestionDto) => void;
  formKey: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-ink">{initial ? "Edit question" : "New question"}</DialogTitle>
          <DialogDescription>Answers stay on the server — learners only see them after submitting.</DialogDescription>
        </DialogHeader>
        <QuestionForm key={formKey} initial={initial} orderIndex={orderIndex} pending={pending} onSubmit={onSubmit} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function QuestionRow({
  q,
  index,
  onEdit,
  onDelete,
  onMove,
  total,
}: {
  q: AdminQuestionDto;
  index: number;
  total: number;
  onEdit: () => void;
  onDelete?: () => void;
  onMove?: (dir: -1 | 1) => void;
}) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-sky bg-bg-3 px-3.5 py-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-pale text-[12px] font-bold text-ink" aria-hidden>
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] text-ink">
          <RichText text={q.prompt} />
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-text-muted">
          <Badge variant="pale" className="font-normal">
            {questionTypeLabel(q.type)}
          </Badge>
          <span>Topic: {q.topic}</span>
          <StatusBadge status={q.status} />
        </div>
      </div>
      {onMove ? (
        <>
          <Button variant="ghost" size="icon-sm" disabled={index === 0} aria-label={`Move question ${index + 1} up`} onClick={() => onMove(-1)}>
            ↑
          </Button>
          <Button variant="ghost" size="icon-sm" disabled={index === total - 1} aria-label={`Move question ${index + 1} down`} onClick={() => onMove(1)}>
            ↓
          </Button>
        </>
      ) : null}
      <Button variant="ghost" size="icon-sm" aria-label={`Edit question ${index + 1}`} onClick={onEdit}>
        <Pencil />
      </Button>
      {onDelete ? (
        <Button variant="ghost" size="icon-sm" aria-label={`Delete question ${index + 1}`} onClick={onDelete}>
          <Trash2 />
        </Button>
      ) : null}
    </li>
  );
}

"use client";

import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { BodyText, RichText } from "@/components/common/ko";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AnswerPayload, QuestionDto, QuestionType } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  MULTIPLE_CHOICE: "Multiple choice",
  MULTIPLE_SELECT: "Multiple select",
  FILL_IN_BLANK: "Fill in the blank",
  MATCHING: "Matching",
  SENTENCE_ORDERING: "Sentence ordering",
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
};

export function isAnswered(q: QuestionDto, a: AnswerPayload | undefined): boolean {
  if (!a) return false;
  switch (q.type) {
    case "MULTIPLE_SELECT":
      return (a.selectedOptionIds?.length ?? 0) > 0;
    case "MATCHING": {
      const lefts = q.options.filter((o) => o.side === "LEFT").length;
      return (a.pairs?.length ?? 0) >= lefts && lefts > 0;
    }
    case "SENTENCE_ORDERING":
      return (a.orderedOptionIds?.length ?? 0) === q.options.length;
    case "FILL_IN_BLANK":
    case "WRITING":
      return Boolean(a.text?.trim());
    default:
      return q.options.length > 0 ? (a.selectedOptionIds?.length ?? 0) > 0 : Boolean(a.text?.trim());
  }
}

const optionClass =
  "focus-ring flex min-h-14 w-full items-center gap-3 rounded-xl border-2 bg-surface px-4 py-3 text-left text-ink transition-colors";

function SingleChoice({ q, value, onChange }: { q: QuestionDto; value: AnswerPayload | undefined; onChange: (a: AnswerPayload) => void }) {
  const selected = value?.selectedOptionIds?.[0];
  const short = q.options.every((o) => o.text.length <= 12);
  return (
    <RadioGroup.Root
      aria-label="Answer options"
      value={selected ? String(selected) : ""}
      onValueChange={(v) => onChange({ selectedOptionIds: [Number(v)] })}
      className={cn("grid gap-3", short ? "grid-cols-2 md:grid-cols-4" : "grid-cols-1")}
    >
      {q.options.map((o) => {
        const on = selected === o.id;
        return (
          <RadioGroup.Item
            key={o.id}
            value={String(o.id)}
            className={cn(optionClass, short && "text-[20px]", on ? "border-brand bg-pale" : "border-sky hover:bg-pale/50")}
          >
            <RichText text={o.text} />
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}

function MultiSelect({ q, value, onChange }: { q: QuestionDto; value: AnswerPayload | undefined; onChange: (a: AnswerPayload) => void }) {
  const ids = value?.selectedOptionIds ?? [];
  return (
    <div role="group" aria-label="Select all that apply" className="grid gap-3 sm:grid-cols-2">
      {q.options.map((o) => {
        const on = ids.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => onChange({ selectedOptionIds: on ? ids.filter((i) => i !== o.id) : [...ids, o.id] })}
            className={cn(optionClass, on ? "border-brand bg-pale" : "border-sky hover:bg-pale/50")}
          >
            <span
              className={cn("grid size-5 shrink-0 place-items-center rounded-md border-2", on ? "border-brand bg-brand text-surface" : "border-line")}
              aria-hidden
            >
              {on ? <Check className="size-3.5" /> : null}
            </span>
            <RichText text={o.text} />
          </button>
        );
      })}
    </div>
  );
}

function Matching({ q, value, onChange }: { q: QuestionDto; value: AnswerPayload | undefined; onChange: (a: AnswerPayload) => void }) {
  const lefts = q.options.filter((o) => o.side === "LEFT");
  const rights = q.options.filter((o) => o.side === "RIGHT");
  const pairs = value?.pairs ?? [];
  return (
    <ul className="space-y-3">
      {lefts.map((l) => {
        const current = pairs.find((p) => p.leftId === l.id)?.rightId;
        return (
          <li key={l.id} className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <span className="rounded-xl border-2 border-sky bg-pale px-4 py-3 text-ink">
              <RichText text={l.text} />
            </span>
            <span className="hidden text-text-muted sm:block" aria-hidden>
              →
            </span>
            <Select
              value={current ? String(current) : undefined}
              onValueChange={(v) =>
                onChange({ pairs: [...pairs.filter((p) => p.leftId !== l.id), { leftId: l.id, rightId: Number(v) }] })
              }
            >
              <SelectTrigger className="h-12 w-full rounded-xl border-2 border-sky bg-surface" aria-label={`Match for ${l.text}`}>
                <SelectValue placeholder="Choose a match" />
              </SelectTrigger>
              <SelectContent>
                {rights.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    {r.text}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        );
      })}
    </ul>
  );
}

function Ordering({ q, value, onChange }: { q: QuestionDto; value: AnswerPayload | undefined; onChange: (a: AnswerPayload) => void }) {
  const ordered = value?.orderedOptionIds ?? [];
  const byId = new Map(q.options.map((o) => [o.id, o]));
  const bank = q.options.filter((o) => !ordered.includes(o.id));
  const set = (ids: number[]) => onChange({ orderedOptionIds: ids });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= ordered.length) return;
    const next = [...ordered];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[12px] font-bold text-text-muted">Your sentence</p>
        {ordered.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-sky px-4 py-4 text-[13px] text-text-muted">
            Tap the words below in the right order.
          </p>
        ) : (
          <ol className="flex flex-wrap gap-2 rounded-xl border-2 border-sky bg-pale/50 p-3">
            {ordered.map((id, i) => (
              <li key={id} className="flex items-center gap-0.5 rounded-lg bg-surface pl-3 text-[17px] text-ink shadow-card">
                <RichText text={byId.get(id)?.text ?? ""} />
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier" className="focus-ring rounded p-1.5 text-text-muted disabled:opacity-30">
                  <ArrowUp className="size-3.5 -rotate-90" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === ordered.length - 1}
                  aria-label="Move later"
                  className="focus-ring rounded p-1.5 text-text-muted disabled:opacity-30"
                >
                  <ArrowDown className="size-3.5 -rotate-90" aria-hidden />
                </button>
                <button type="button" onClick={() => set(ordered.filter((x) => x !== id))} aria-label="Remove word" className="focus-ring rounded p-1.5 text-text-muted">
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div>
        <p className="mb-2 text-[12px] font-bold text-text-muted">Word bank</p>
        <div className="flex flex-wrap gap-2">
          {bank.length === 0 ? <span className="text-[13px] text-text-muted">All words placed.</span> : null}
          {bank.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => set([...ordered, o.id])}
              className="focus-ring rounded-lg border-2 border-sky bg-surface px-3 py-2 text-[17px] text-ink hover:bg-pale"
            >
              <RichText text={o.text} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: QuestionDto;
  value: AnswerPayload | undefined;
  onChange: (a: AnswerPayload) => void;
}) {
  return (
    <div className="space-y-4">
      {q.instructions ? (
        <p className="text-[13px] text-text-muted">
          <RichText text={q.instructions} />
        </p>
      ) : null}
      {q.type === "LISTENING" && q.mediaUrl ? (
        <audio controls preload="metadata" src={q.mediaUrl} className="w-full">
          Your browser can&apos;t play this audio.
        </audio>
      ) : null}
      {q.type === "LISTENING" && !q.mediaUrl ? (
        <p className="rounded-xl bg-cream px-4 py-3 text-[13px] text-amber">The audio for this question is missing.</p>
      ) : null}
      {q.passage ? (
        <div className="rounded-xl bg-pale px-5 py-4 text-[16px] leading-[1.9] text-ink">
          <BodyText text={q.passage} />
        </div>
      ) : null}

      {q.type === "MULTIPLE_SELECT" ? (
        <MultiSelect q={q} value={value} onChange={onChange} />
      ) : q.type === "MATCHING" ? (
        <Matching q={q} value={value} onChange={onChange} />
      ) : q.type === "SENTENCE_ORDERING" ? (
        <Ordering q={q} value={value} onChange={onChange} />
      ) : q.type === "WRITING" ? (
        <div>
          <label htmlFor={`q-${q.id}`} className="sr-only">
            Your answer
          </label>
          <Textarea
            id={`q-${q.id}`}
            lang="ko"
            rows={5}
            value={value?.text ?? ""}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Write your answer in Korean…"
            className="text-[16px]"
          />
        </div>
      ) : q.type === "FILL_IN_BLANK" || q.options.length === 0 ? (
        <div>
          <label htmlFor={`q-${q.id}`} className="sr-only">
            Your answer
          </label>
          <Input
            id={`q-${q.id}`}
            lang="ko"
            autoComplete="off"
            value={value?.text ?? ""}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Type your answer"
            className="h-14 text-[18px]"
          />
        </div>
      ) : (
        <SingleChoice q={q} value={value} onChange={onChange} />
      )}
    </div>
  );
}

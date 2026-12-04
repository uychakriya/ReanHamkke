"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminSectionUpsert, LessonSectionType, MediaDto } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Field, NativeSelect } from "./fields";

export type SectionDraft = AdminSectionUpsert & { clientKey: string };

export const SECTION_TYPES: { type: LessonSectionType; label: string; chip: string; description: string }[] = [
  { type: "GRAMMAR_PATTERN", label: "Grammar pattern", chip: "Grammar", description: "Pattern + rules with examples" },
  { type: "TEXT", label: "Explanation", chip: "Text", description: "Body text + usage rules" },
  { type: "EXAMPLES", label: "Examples", chip: "Examples", description: "Korean sentences with romanization and translation" },
  { type: "COMMON_MISTAKES", label: "Common mistakes", chip: "Mistakes", description: "Incorrect / correct pairs" },
  { type: "LINKS", label: "Related patterns", chip: "Links", description: "Links to related lessons" },
  { type: "READING", label: "Reading passage", chip: "Reading", description: "Passage and translation" },
  { type: "AUDIO", label: "Audio", chip: "Audio", description: "Attach an audio file" },
  { type: "IMAGE", label: "Image", chip: "Image", description: "Attach an image" },
  { type: "TIP", label: "Tip", chip: "Tip", description: "Short note for learners" },
];

export const sectionMeta = (t: LessonSectionType) => SECTION_TYPES.find((s) => s.type === t) ?? SECTION_TYPES[1];

export function emptyData(type: LessonSectionType): Record<string, unknown> {
  switch (type) {
    case "GRAMMAR_PATTERN":
      return { pattern: "", rules: [] };
    case "TEXT":
      return { usageRules: [] };
    case "EXAMPLES":
      return { examples: [] };
    case "COMMON_MISTAKES":
      return { mistakes: [] };
    case "LINKS":
      return { links: [] };
    case "READING":
      return { passage: "", translation: "" };
    default:
      return {};
  }
}

let keySeq = 0;
export const newClientKey = () => `s${++keySeq}`;

/** Short summary used in the collapsed row, e.g. "Examples (4 sentences)". */
function summary(s: SectionDraft) {
  const d = s.data as Record<string, unknown[] | undefined>;
  if (s.type === "EXAMPLES") return ` (${d.examples?.length ?? 0} sentences)`;
  if (s.type === "COMMON_MISTAKES") return ` (${d.mistakes?.length ?? 0})`;
  if (s.type === "LINKS") return ` (${d.links?.length ?? 0})`;
  return "";
}

type FieldDef = { key: string; label: string; lang?: string; multiline?: boolean; numeric?: boolean; optional?: boolean };

/** Editable list of objects with string (or numeric) fields. */
function ObjectListEditor({
  items,
  fields,
  onChange,
  addLabel,
  itemLabel,
}: {
  items: Record<string, unknown>[];
  fields: FieldDef[];
  onChange: (next: Record<string, unknown>[]) => void;
  addLabel: string;
  itemLabel: string;
}) {
  const update = (i: number, key: string, value: unknown) =>
    onChange(items.map((it, j) => (j === i ? { ...it, [key]: value } : it)));
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <fieldset key={i} className="rounded-xl border border-sky bg-bg-3 p-3">
          <legend className="px-1 text-[12px] font-bold text-text-muted">
            {itemLabel} {i + 1}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map((f) => {
              const id = `${itemLabel}-${i}-${f.key}`;
              const raw = item[f.key];
              const value = raw === undefined || raw === null ? "" : String(raw);
              const common = {
                id,
                lang: f.lang,
                value,
                className:
                  "focus-ring w-full rounded-lg border border-input bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-text-muted",
              };
              return (
                <label key={f.key} htmlFor={id} className={cn("flex flex-col gap-1 text-[12px] text-text-muted", f.multiline && "sm:col-span-2")}>
                  {f.label}
                  {f.optional ? " (optional)" : ""}
                  {f.multiline ? (
                    <textarea
                      {...common}
                      rows={2}
                      onChange={(e) => update(i, f.key, e.target.value)}
                    />
                  ) : (
                    <input
                      {...common}
                      inputMode={f.numeric ? "numeric" : undefined}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (f.numeric) update(i, f.key, v === "" ? undefined : Number(v.replace(/\D/g, "")) || undefined);
                        else update(i, f.key, f.optional && v === "" ? undefined : v);
                      }}
                    />
                  )}
                </label>
              );
            })}
          </div>
          <div className="mt-2 flex justify-end gap-1">
            <Button type="button" variant="ghost" size="sm" disabled={i === 0} aria-label={`Move ${itemLabel} ${i + 1} up`}
              onClick={() => { const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}>
              <ArrowUp aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={i === items.length - 1} aria-label={`Move ${itemLabel} ${i + 1} down`}
              onClick={() => { const n = [...items]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); }}>
              <ArrowDown aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              Remove
            </Button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, Object.fromEntries(fields.filter((f) => !f.optional).map((f) => [f.key, ""]))])}
        className="focus-ring rounded-xl border border-dashed border-line px-3 py-1.5 text-[13px] font-bold text-ink hover:bg-pale"
      >
        + {addLabel}
      </button>
    </div>
  );
}

const inputCls = "focus-ring w-full rounded-xl border border-input bg-surface px-3.5 py-2.5 text-[14px] text-ink";

/** Structured editor for one section's `data` (and `body` / `mediaId` where relevant). */
function SectionBodyEditor({
  section,
  onChange,
  media,
}: {
  section: SectionDraft;
  onChange: (next: SectionDraft) => void;
  media: MediaDto[];
}) {
  const data = section.data as Record<string, unknown>;
  const setData = (patch: Record<string, unknown>) => onChange({ ...section, data: { ...data, ...patch } });
  const arr = (k: string) => (Array.isArray(data[k]) ? (data[k] as Record<string, unknown>[]) : []);
  const id = section.clientKey;

  const body = (label: string, rows = 4) => (
    <Field label={label} htmlFor={`${id}-body`}>
      <textarea
        id={`${id}-body`}
        rows={rows}
        value={section.body ?? ""}
        onChange={(e) => onChange({ ...section, body: e.target.value || null })}
        className={inputCls}
      />
    </Field>
  );

  switch (section.type) {
    case "GRAMMAR_PATTERN":
      return (
        <div className="space-y-4">
          <Field label="Pattern" htmlFor={`${id}-pattern`} hint="e.g. Noun + 은 / 는">
            <input id={`${id}-pattern`} lang="ko" value={String(data.pattern ?? "")} onChange={(e) => setData({ pattern: e.target.value })} className={inputCls} />
          </Field>
          <div>
            <p className="mb-2 text-[13px] font-bold text-ink">Rules</p>
            <ObjectListEditor
              items={arr("rules")}
              itemLabel="Rule"
              addLabel="Add rule"
              fields={[
                { key: "label", label: "Label (e.g. Ends in a consonant → 은)", lang: "ko" },
                { key: "example", label: "Example", lang: "ko" },
              ]}
              onChange={(rules) => setData({ rules })}
            />
          </div>
        </div>
      );
    case "TEXT":
      return (
        <div className="space-y-4">
          {body("Explanation (**bold** allowed)", 6)}
          <div>
            <p className="mb-2 text-[13px] font-bold text-ink">Usage rules</p>
            <ObjectListEditor
              items={arr("usageRules")}
              itemLabel="Usage rule"
              addLabel="Add usage rule"
              fields={[
                { key: "label", label: "Label" },
                { key: "text", label: "Text", lang: "ko", multiline: true },
              ]}
              onChange={(usageRules) => setData({ usageRules })}
            />
          </div>
        </div>
      );
    case "EXAMPLES":
      return (
        <div className="space-y-3">
          <p className="text-[12px] text-text-muted">Publishing needs at least 3 examples with translations.</p>
          <ObjectListEditor
            items={arr("examples")}
            itemLabel="Example"
            addLabel="Add example"
            fields={[
              { key: "korean", label: "Korean", lang: "ko" },
              { key: "romanization", label: "Romanization" },
              { key: "translation", label: "Translation" },
              { key: "note", label: "Note", optional: true },
            ]}
            onChange={(examples) => setData({ examples })}
          />
        </div>
      );
    case "COMMON_MISTAKES":
      return (
        <ObjectListEditor
          items={arr("mistakes")}
          itemLabel="Mistake"
          addLabel="Add mistake"
          fields={[
            { key: "incorrect", label: "Incorrect", lang: "ko" },
            { key: "correct", label: "Correct", lang: "ko" },
            { key: "explanation", label: "Explanation", multiline: true },
          ]}
          onChange={(mistakes) => setData({ mistakes })}
        />
      );
    case "LINKS":
      return (
        <ObjectListEditor
          items={arr("links")}
          itemLabel="Link"
          addLabel="Add link"
          fields={[
            { key: "label", label: "Label", lang: "ko" },
            { key: "lessonId", label: "Lesson id", numeric: true, optional: true },
            { key: "note", label: "Note", optional: true },
          ]}
          onChange={(links) => setData({ links })}
        />
      );
    case "READING":
      return (
        <div className="space-y-4">
          <Field label="Passage" htmlFor={`${id}-passage`}>
            <textarea id={`${id}-passage`} lang="ko" rows={6} value={String(data.passage ?? "")} onChange={(e) => setData({ passage: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Translation" htmlFor={`${id}-translation`}>
            <textarea id={`${id}-translation`} rows={5} value={String(data.translation ?? "")} onChange={(e) => setData({ translation: e.target.value })} className={inputCls} />
          </Field>
        </div>
      );
    case "AUDIO":
    case "IMAGE": {
      const kind = section.type;
      const options = media.filter((m) => m.type === kind);
      const current = media.find((m) => m.id === section.mediaId);
      return (
        <div className="space-y-4">
          <Field
            label={kind === "AUDIO" ? "Audio file" : "Image"}
            htmlFor={`${id}-media`}
            hint={options.length === 0 ? `Upload a${kind === "AUDIO" ? "n audio file" : "n image"} in the Media card first.` : undefined}
          >
            <NativeSelect
              id={`${id}-media`}
              value={section.mediaId ?? ""}
              onChange={(e) => onChange({ ...section, mediaId: e.target.value ? Number(e.target.value) : null })}
            >
              <option value="">No file selected</option>
              {options.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.filename}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {current ? (
            kind === "AUDIO" ? (
              <audio controls src={current.url} className="w-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- media comes from object storage at runtime
              <img src={current.url} alt={current.altText ?? ""} className="max-h-48 rounded-xl border border-sky" />
            )
          ) : null}
          {body("Caption / transcript (optional)", 3)}
        </div>
      );
    }
    case "TIP":
      return body("Tip text", 3);
  }
}

export function SectionList({
  sections,
  onChange,
  media,
}: {
  sections: SectionDraft[];
  onChange: (next: SectionDraft[]) => void;
  media: MediaDto[];
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const move = (i: number, dir: -1 | 1) => {
    const n = [...sections];
    [n[i], n[i + dir]] = [n[i + dir], n[i]];
    onChange(n);
  };

  const add = (type: LessonSectionType) => {
    const s: SectionDraft = { clientKey: newClientKey(), type, title: sectionMeta(type).label, body: null, data: emptyData(type), mediaId: null };
    onChange([...sections, s]);
    setExpanded(s.clientKey);
    setAdding(false);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[13px] font-bold text-ink">Lesson sections</p>
        <p className="text-[12px] text-text-muted">Use the arrows to reorder</p>
      </div>
      {sections.length === 0 ? (
        <p className="mb-3 rounded-xl border border-dashed border-sky p-4 text-[13px] text-text-muted">
          No sections yet. Add a grammar pattern, an explanation and examples to get started.
        </p>
      ) : null}
      <ol className="space-y-2">
        {sections.map((s, i) => {
          const open = expanded === s.clientKey;
          return (
            <li key={s.clientKey} className="rounded-xl border border-sky bg-bg-3">
              <div className="flex items-center gap-3 px-3.5 py-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-pale text-[12px] font-bold text-ink" aria-hidden>
                  {i + 1}
                </span>
                <button
                  type="button"
                  className="focus-ring flex min-w-0 flex-1 items-center gap-2 rounded text-left text-[14px] text-ink"
                  aria-expanded={open}
                  onClick={() => setExpanded(open ? null : s.clientKey)}
                >
                  <span className="truncate">
                    {s.title || <span className="text-text-muted">Untitled section</span>}
                    {summary(s)}
                  </span>
                  {open ? <ChevronUp className="size-4 shrink-0" aria-hidden /> : <ChevronDown className="size-4 shrink-0" aria-hidden />}
                </button>
                <Badge variant="pale" className="font-normal">
                  {sectionMeta(s.type).chip}
                </Badge>
                <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`Move section ${i + 1} up`} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={i === sections.length - 1}
                  aria-label={`Move section ${i + 1} down`}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </Button>
              </div>
              {open ? (
                <div className="space-y-4 border-t border-sky bg-surface px-4 py-4">
                  <Field label="Section title" htmlFor={`${s.clientKey}-title`}>
                    <input
                      id={`${s.clientKey}-title`}
                      value={s.title}
                      onChange={(e) => onChange(sections.map((x) => (x.clientKey === s.clientKey ? { ...x, title: e.target.value } : x)))}
                      className={inputCls}
                    />
                  </Field>
                  <SectionBodyEditor
                    section={s}
                    media={media}
                    onChange={(next) => onChange(sections.map((x) => (x.clientKey === s.clientKey ? next : x)))}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => onChange(sections.filter((x) => x.clientKey !== s.clientKey))}
                    >
                      <Trash2 aria-hidden /> Delete section
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {adding ? (
        <div className="mt-3 rounded-xl border border-dashed border-line p-3" role="group" aria-label="Choose a section type">
          <p className="mb-2 text-[13px] font-bold text-ink">Choose a section type</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {SECTION_TYPES.map((t) => (
              <button
                key={t.type}
                type="button"
                onClick={() => add(t.type)}
                className="focus-ring rounded-xl border border-sky bg-surface p-3 text-left hover:bg-pale"
              >
                <span className="block text-[13px] font-bold text-ink">{t.label}</span>
                <span className="block text-[12px] text-text-muted">{t.description}</span>
              </button>
            ))}
          </div>
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setAdding(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="focus-ring mt-3 rounded-xl border border-dashed border-line px-4 py-2.5 text-[14px] font-bold text-ink hover:bg-pale"
        >
          + Add section
        </button>
      )}
    </div>
  );
}

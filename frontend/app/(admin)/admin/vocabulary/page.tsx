"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDialog, Pagination, TableShell, useEditDialog } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminLanguages, useAdminMedia, useAdminVocabulary, useDeleteVocabulary, useSaveVocabulary } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminVocabularyDto } from "@/lib/api/types";

const optional = z.string().transform((v) => (v.trim() ? v.trim() : null));
const schema = z.object({
  languageId: z.number({ message: "Choose a language" }).int().positive("Choose a language"),
  term: z.string().trim().min(1, "Term is required"),
  romanization: z.string().trim().min(1, "Romanization is required"),
  meaning: z.string().trim().min(1, "Meaning is required"),
  partOfSpeech: optional,
  exampleSentence: optional,
  exampleTranslation: optional,
  audioUrl: optional,
  imageUrl: optional,
  topic: optional,
  lessonIds: z.string().refine((v) => /^\s*(\d+\s*(,\s*\d+\s*)*)?$/.test(v), "Comma-separated lesson ids, e.g. 3, 4"),
});
type Input_ = z.input<typeof schema>;
type Output = z.output<typeof schema>;

const toStr = (v: string | null | undefined) => v ?? "";

function WordForm({ item, onDone }: { item: AdminVocabularyDto | null; onDone: () => void }) {
  const languages = useAdminLanguages();
  const audio = useAdminMedia("AUDIO");
  const images = useAdminMedia("IMAGE");
  const save = useSaveVocabulary();
  const { register, handleSubmit, formState } = useForm<Input_, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      languageId: item?.languageId,
      term: toStr(item?.term),
      romanization: toStr(item?.romanization),
      meaning: toStr(item?.meaning),
      partOfSpeech: toStr(item?.partOfSpeech),
      exampleSentence: toStr(item?.exampleSentence),
      exampleTranslation: toStr(item?.exampleTranslation),
      audioUrl: toStr(item?.audioUrl),
      imageUrl: toStr(item?.imageUrl),
      topic: toStr(item?.topic),
      lessonIds: item?.lessonIds.join(", ") ?? "",
    },
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        save.mutate(
          {
            id: item?.id,
            body: {
              ...v,
              lessonIds: v.lessonIds
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .map(Number),
            },
          },
          {
            onSuccess: () => {
              toast.success("Word saved");
              onDone();
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        ),
      )}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Language" htmlFor="v-lang" error={e.languageId?.message}>
          <NativeSelect id="v-lang" defaultValue={item?.languageId ?? ""} {...register("languageId", { valueAsNumber: true })}>
            <option value="" disabled>
              Choose…
            </option>
            {(languages.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Topic (optional)" htmlFor="v-topic">
          <Input id="v-topic" {...register("topic")} placeholder="Greetings" />
        </Field>
        <Field label="Term" htmlFor="v-term" error={e.term?.message}>
          <Input id="v-term" lang="ko" {...register("term")} placeholder="사과" />
        </Field>
        <Field label="Romanization" htmlFor="v-rom" error={e.romanization?.message}>
          <Input id="v-rom" {...register("romanization")} placeholder="sagwa" />
        </Field>
        <Field label="Meaning" htmlFor="v-meaning" error={e.meaning?.message}>
          <Input id="v-meaning" {...register("meaning")} placeholder="apple" />
        </Field>
        <Field label="Part of speech (optional)" htmlFor="v-pos">
          <Input id="v-pos" {...register("partOfSpeech")} placeholder="noun" />
        </Field>
        <Field label="Example sentence (optional)" htmlFor="v-ex">
          <Input id="v-ex" lang="ko" {...register("exampleSentence")} />
        </Field>
        <Field label="Example translation (optional)" htmlFor="v-ext">
          <Input id="v-ext" {...register("exampleTranslation")} />
        </Field>
        <Field label="Audio (optional)" htmlFor="v-audio">
          <NativeSelect id="v-audio" {...register("audioUrl")}>
            <option value="">No audio</option>
            {item?.audioUrl && !audio.data?.some((m) => m.url === item.audioUrl) ? <option value={item.audioUrl}>Current file</option> : null}
            {(audio.data ?? []).map((m) => (
              <option key={m.id} value={m.url}>
                {m.filename}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Image (optional)" htmlFor="v-image">
          <NativeSelect id="v-image" {...register("imageUrl")}>
            <option value="">No image</option>
            {item?.imageUrl && !images.data?.some((m) => m.url === item.imageUrl) ? <option value={item.imageUrl}>Current file</option> : null}
            {(images.data ?? []).map((m) => (
              <option key={m.id} value={m.url}>
                {m.filename}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Lesson ids" htmlFor="v-lessons" error={e.lessonIds?.message} hint="Lessons that teach this word, e.g. 3, 4">
        <Input id="v-lessons" {...register("lessonIds")} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save word"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function AdminVocabularyPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const words = useAdminVocabulary({ q: q.trim() || undefined, page, size: 20 });
  const del = useDeleteVocabulary();
  const dialog = useEditDialog<AdminVocabularyDto>();
  const [deleting, setDeleting] = useState<AdminVocabularyDto | null>(null);

  return (
    <div>
      <PageHeader
        title="Vocabulary"
        description="The shared word library. Lessons link to words; learners save them for spaced review."
        actions={
          <Button size="lg" onClick={dialog.openNew}>
            <Plus aria-hidden /> New word
          </Button>
        }
      />
      <FilterBar>
        <Field label="Search" htmlFor="vocab-q" className="sm:w-72">
          <Input id="vocab-q" type="search" value={q} placeholder="Term or meaning…" onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </Field>
      </FilterBar>
      {words.isLoading ? (
        <CardSkeleton lines={6} />
      ) : words.isError ? (
        <ErrorState error={words.error} onRetry={() => words.refetch()} />
      ) : !words.data || words.data.content.length === 0 ? (
        <EmptyState title={q ? "No words match" : "No words yet"} action={<Button onClick={dialog.openNew}>New word</Button>} />
      ) : (
        <>
          <TableShell>
            <Table>
              <TableHeader>
                <TableRow className="text-[12px] uppercase">
                  <TableHead className="pl-5">Term</TableHead>
                  <TableHead>Meaning</TableHead>
                  <TableHead>Topic</TableHead>
                  <TableHead>Lessons</TableHead>
                  <TableHead>Media</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {words.data.content.map((w) => (
                  <TableRow key={w.id} className="text-[14px]">
                    <TableCell className="pl-5">
                      <button type="button" lang="ko" onClick={() => dialog.openEdit(w)} className="focus-ring rounded text-left font-bold text-ink hover:underline">
                        {w.term}
                      </button>{" "}
                      <span className="text-text-muted">{w.romanization}</span>
                    </TableCell>
                    <TableCell className="text-text">
                      {w.meaning}
                      {w.partOfSpeech ? <span className="text-text-muted"> · {w.partOfSpeech}</span> : null}
                    </TableCell>
                    <TableCell className="text-text">{w.topic ?? "—"}</TableCell>
                    <TableCell className="text-text tabular-nums">{w.lessonIds.length ? w.lessonIds.join(", ") : "—"}</TableCell>
                    <TableCell className="text-text-muted">{[w.audioUrl && "audio", w.imageUrl && "image"].filter(Boolean).join(" · ") || "—"}</TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${w.term}`} onClick={() => dialog.openEdit(w)}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${w.term}`} onClick={() => setDeleting(w)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableShell>
          <Pagination page={words.data.page} totalPages={words.data.totalPages} totalElements={words.data.totalElements} onPage={setPage} />
        </>
      )}
      <Dialog open={dialog.open} onOpenChange={dialog.setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-ink">{dialog.item ? "Edit word" : "New word"}</DialogTitle>
            <DialogDescription>Upload audio and images in the Media library first, then pick them here.</DialogDescription>
          </DialogHeader>
          <WordForm key={dialog.key} item={dialog.item} onDone={() => dialog.setOpen(false)} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.term ?? "this word"}?`}
        description="It is removed from the library and from every lesson that links to it."
        confirmLabel="Delete"
        destructive
        pending={del.isPending}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("Word deleted");
              setDeleting(null);
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </div>
  );
}

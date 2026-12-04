"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useEditDialog } from "@/components/admin/admin-ui";
import { Field } from "@/components/admin/fields";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAdminLanguages, useAdminLevels, useSaveLanguage, useSaveLevel } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminLanguageDto, AdminLevelDto } from "@/lib/api/types";

const langSchema = z.object({
  code: z.string().trim().min(2, "Use an ISO code such as ko").max(10),
  name: z.string().trim().min(1, "Name is required"),
  nativeName: z.string().trim().min(1, "Native name is required"),
  active: z.boolean(),
});
type LangValues = z.infer<typeof langSchema>;

const levelSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Code is required")
    .regex(/^[A-Z0-9_]+$/, "Use capitals, digits and underscores (e.g. BEGINNER)"),
  name: z.string().trim().min(1, "Name is required"),
  orderIndex: z.number({ message: "Enter a number" }).int().min(0),
});
type LevelValues = z.infer<typeof levelSchema>;

function LanguageForm({ item, onDone }: { item: AdminLanguageDto | null; onDone: () => void }) {
  const save = useSaveLanguage();
  const { register, handleSubmit, formState } = useForm<LangValues>({
    resolver: zodResolver(langSchema),
    defaultValues: item ?? { code: "", name: "", nativeName: "", active: false },
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        save.mutate(
          { id: item?.id, body: v },
          {
            onSuccess: () => {
              toast.success("Language saved");
              onDone();
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        ),
      )}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Code" htmlFor="l-code" error={e.code?.message}>
          <Input id="l-code" {...register("code")} placeholder="ko" />
        </Field>
        <Field label="Name" htmlFor="l-name" error={e.name?.message}>
          <Input id="l-name" {...register("name")} placeholder="Korean" />
        </Field>
        <Field label="Native name" htmlFor="l-native" error={e.nativeName?.message}>
          <Input id="l-native" {...register("nativeName")} placeholder="한국어" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-[14px] text-ink">
        <input type="checkbox" className="size-4 accent-brand" {...register("active")} />
        Active — learners can pick this language
      </label>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save language"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function LevelForm({ item, languageId, nextOrder, onDone }: { item: AdminLevelDto | null; languageId: number; nextOrder: number; onDone: () => void }) {
  const save = useSaveLevel();
  const { register, handleSubmit, formState } = useForm<LevelValues>({
    resolver: zodResolver(levelSchema),
    defaultValues: item ?? { code: "", name: "", orderIndex: nextOrder },
  });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        save.mutate(
          { id: item?.id, body: { ...v, languageId } },
          {
            onSuccess: () => {
              toast.success("Level saved");
              onDone();
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        ),
      )}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Code" htmlFor="lv-code" error={e.code?.message}>
          <Input id="lv-code" {...register("code")} placeholder="BEGINNER" />
        </Field>
        <Field label="Name" htmlFor="lv-name" error={e.name?.message}>
          <Input id="lv-name" {...register("name")} placeholder="Beginner" />
        </Field>
        <Field label="Order" htmlFor="lv-order" error={e.orderIndex?.message}>
          <Input id="lv-order" type="number" min={0} {...register("orderIndex", { valueAsNumber: true })} />
        </Field>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save level"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function AdminLanguagesPage() {
  const languages = useAdminLanguages();
  const levels = useAdminLevels();
  const langDialog = useEditDialog<AdminLanguageDto>();
  const levelDialog = useEditDialog<{ languageId: number; level: AdminLevelDto | null }>();

  return (
    <div>
      <PageHeader
        title="Languages and levels"
        description="Adding a language adds data, not tables. Korean ships first."
        actions={
          <Button size="lg" onClick={langDialog.openNew}>
            <Plus aria-hidden /> New language
          </Button>
        }
      />
      {languages.isLoading ? (
        <CardSkeleton lines={4} />
      ) : languages.isError ? (
        <ErrorState error={languages.error} onRetry={() => languages.refetch()} />
      ) : (languages.data ?? []).length === 0 ? (
        <EmptyState title="No languages yet" action={<Button onClick={langDialog.openNew}>New language</Button>} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {(languages.data ?? []).map((lang) => {
            const lvls = (levels.data ?? []).filter((l) => l.languageId === lang.id).sort((a, b) => a.orderIndex - b.orderIndex);
            return (
              <SectionCard key={lang.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[18px] font-bold text-ink">
                      <button type="button" onClick={() => langDialog.openEdit(lang)} className="focus-ring rounded hover:underline">
                        {lang.name}
                      </button>{" "}
                      <span lang={lang.code} className="font-normal text-text">{lang.nativeName}</span>
                    </h2>
                    <p className="text-[13px] text-text-muted">Code: {lang.code}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={lang.active ? "sky" : "cream"}>{lang.active ? "Active" : "Planned"}</Badge>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${lang.name}`} onClick={() => langDialog.openEdit(lang)}>
                      <Pencil />
                    </Button>
                  </div>
                </div>
                <h3 className="mt-4 mb-2 text-[13px] font-bold text-ink">Levels</h3>
                {levels.isLoading ? (
                  <CardSkeleton lines={2} />
                ) : levels.isError ? (
                  <ErrorState error={levels.error} onRetry={() => levels.refetch()} />
                ) : lvls.length === 0 ? (
                  <p className="text-[13px] text-text-muted">No levels yet.</p>
                ) : (
                  <ul className="divide-y divide-sky rounded-xl border border-sky">
                    {lvls.map((lv) => (
                      <li key={lv.id} className="flex items-center justify-between px-3 py-2 text-[14px]">
                        <span className="text-ink">
                          <span className="mr-2 text-text-muted tabular-nums">{lv.orderIndex}</span>
                          {lv.name} <span className="text-[12px] text-text-muted">({lv.code})</span>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit level ${lv.name}`}
                          onClick={() => levelDialog.openEdit({ languageId: lang.id, level: lv })}
                        >
                          <Pencil />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <Button variant="outline" size="sm" className="mt-3" onClick={() => levelDialog.openEdit({ languageId: lang.id, level: null })}>
                  <Plus aria-hidden /> Add level
                </Button>
              </SectionCard>
            );
          })}
        </div>
      )}
      <Dialog open={langDialog.open} onOpenChange={langDialog.setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-ink">{langDialog.item ? "Edit language" : "New language"}</DialogTitle>
            <DialogDescription>Only active languages appear in the learner language picker.</DialogDescription>
          </DialogHeader>
          <LanguageForm key={langDialog.key} item={langDialog.item} onDone={() => langDialog.setOpen(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={levelDialog.open} onOpenChange={levelDialog.setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-ink">{levelDialog.item?.level ? "Edit level" : "New level"}</DialogTitle>
            <DialogDescription>Levels are ordered from easiest (0) upward.</DialogDescription>
          </DialogHeader>
          {levelDialog.item ? (
            <LevelForm
              key={levelDialog.key}
              item={levelDialog.item.level}
              languageId={levelDialog.item.languageId}
              nextOrder={(levels.data ?? []).filter((l) => l.languageId === levelDialog.item?.languageId).length}
              onDone={() => levelDialog.setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

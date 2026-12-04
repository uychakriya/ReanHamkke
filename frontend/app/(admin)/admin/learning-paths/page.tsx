"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusActions, TableShell, useEditDialog } from "@/components/admin/admin-ui";
import { Field, NativeSelect, StringListEditor } from "@/components/admin/fields";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAdminLanguages, useAdminLevels, useAdminPaths, useSavePath } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { AdminLearningPathDto } from "@/lib/api/types";

const schema = z.object({
  languageId: z.number({ message: "Choose a language" }).int().positive("Choose a language"),
  levelId: z.number({ message: "Choose a level" }).int().positive("Choose a level"),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required"),
  objectives: z.array(z.string()),
  orderIndex: z.number({ message: "Enter a number" }).int().min(0),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});
type Values = z.infer<typeof schema>;

function PathForm({ item, nextOrder, onDone }: { item: AdminLearningPathDto | null; nextOrder: number; onDone: () => void }) {
  const languages = useAdminLanguages();
  const levels = useAdminLevels();
  const save = useSavePath();
  const { register, handleSubmit, setValue, formState, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: item
      ? { ...item }
      : { title: "", description: "", objectives: [], orderIndex: nextOrder, status: "DRAFT" } as Partial<Values>,
  });
  const languageId = useWatch({ control, name: "languageId" });
  const objectives = useWatch({ control, name: "objectives" });
  const e = formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        save.mutate(
          { id: item?.id, body: { ...v, objectives: v.objectives.map((o) => o.trim()).filter(Boolean) } },
          {
            onSuccess: () => {
              toast.success("Learning path saved");
              onDone();
            },
            onError: (err) => toast.error(errorMessage(err)),
          },
        ),
      )}
    >
      {languages.isError || levels.isError ? <ErrorState error={languages.error ?? levels.error} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Language" htmlFor="p-lang" error={e.languageId?.message}>
          <NativeSelect id="p-lang" defaultValue={item?.languageId ?? ""} {...register("languageId", { valueAsNumber: true })}>
            <option value="" disabled>
              Choose…
            </option>
            {(languages.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Level" htmlFor="p-level" error={e.levelId?.message}>
          <NativeSelect id="p-level" defaultValue={item?.levelId ?? ""} {...register("levelId", { valueAsNumber: true })}>
            <option value="" disabled>
              Choose…
            </option>
            {(levels.data ?? [])
              .filter((lv) => !languageId || lv.languageId === languageId)
              .sort((a, b) => a.orderIndex - b.orderIndex)
              .map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.name}
                </option>
              ))}
          </NativeSelect>
        </Field>
      </div>
      <Field label="Title" htmlFor="p-title" error={e.title?.message}>
        <Input id="p-title" {...register("title")} />
      </Field>
      <Field label="Description" htmlFor="p-desc" error={e.description?.message}>
        <Textarea id="p-desc" rows={3} {...register("description")} />
      </Field>
      <Field label="Learning objectives">
        <StringListEditor
          label="Objective"
          addLabel="Add objective"
          value={objectives ?? []}
          onChange={(next) => setValue("objectives", next, { shouldDirty: true })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Order" htmlFor="p-order" error={e.orderIndex?.message}>
          <Input id="p-order" type="number" min={0} {...register("orderIndex", { valueAsNumber: true })} />
        </Field>
        <Field label="Status" htmlFor="p-status">
          <NativeSelect id="p-status" {...register("status")}>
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
          {save.isPending ? "Saving…" : "Save path"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function AdminPathsPage() {
  const paths = useAdminPaths();
  const languages = useAdminLanguages();
  const levels = useAdminLevels();
  const dialog = useEditDialog<AdminLearningPathDto>();
  const list = [...(paths.data ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  const langName = (id: number) => languages.data?.find((l) => l.id === id)?.name ?? `Language #${id}`;
  const levelName = (id: number) => levels.data?.find((l) => l.id === id)?.name ?? `Level #${id}`;

  return (
    <div>
      <PageHeader
        title="Learning paths"
        description="A path groups courses for one language and level (for example Korean Beginner)."
        actions={
          <Button size="lg" onClick={dialog.openNew}>
            <Plus aria-hidden /> New path
          </Button>
        }
      />
      {paths.isLoading ? (
        <CardSkeleton lines={4} />
      ) : paths.isError ? (
        <ErrorState error={paths.error} onRetry={() => paths.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No learning paths yet" description="Create a path, then add courses to it." action={<Button onClick={dialog.openNew}>New path</Button>} />
      ) : (
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow className="text-[12px] uppercase">
                <TableHead className="pl-5">#</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Language · level</TableHead>
                <TableHead className="text-right">Objectives</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((p) => (
                <TableRow key={p.id} className="text-[14px]">
                  <TableCell className="pl-5 text-text-muted tabular-nums">{p.orderIndex}</TableCell>
                  <TableCell className="max-w-md">
                    <button type="button" onClick={() => dialog.openEdit(p)} className="focus-ring rounded text-left font-bold text-ink hover:underline">
                      {p.title}
                    </button>
                    <p className="truncate text-[12px] text-text-muted">{p.description}</p>
                  </TableCell>
                  <TableCell className="text-text">
                    {langName(p.languageId)} · {levelName(p.levelId)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.objectives.length}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="pr-5">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/admin/courses?pathId=${p.id}`}>Courses</Link>
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.title}`} onClick={() => dialog.openEdit(p)}>
                        <Pencil />
                      </Button>
                      <StatusActions kind="learning-paths" id={p.id} status={p.status} title={p.title} />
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
            <DialogTitle className="text-ink">{dialog.item ? "Edit learning path" : "New learning path"}</DialogTitle>
            <DialogDescription>Learners only see PUBLISHED paths.</DialogDescription>
          </DialogHeader>
          <PathForm key={dialog.key} item={dialog.item} nextOrder={list.length} onDone={() => dialog.setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

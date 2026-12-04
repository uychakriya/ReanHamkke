"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, ImageIcon, Loader2, MoreHorizontal, Pencil, Plus, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { TableShell, useEditDialog } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { applyApiErrors } from "@/components/auth/apply-api-errors";
import { RichText } from "@/components/common/ko";
import { PageHeader } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAdminLanguages, useAdminLevels, useUploadMedia, type StatusAction } from "@/lib/api/admin";
import { useAdminBooks, useBookStatus, useSaveBook } from "@/lib/api/books";
import { errorMessage } from "@/lib/api/client";
import type { AdminBookDto, ContentStatus } from "@/lib/api/types";
import { formatBytes, formatDate } from "@/lib/format";

const IMAGE_MAX = 10 * 1024 * 1024; // backend: images/audio 10 MB
const PDF_MAX = 50 * 1024 * 1024; // backend: PDF 50 MB
const RIGHTS_LABEL =
  "I confirm we have the right to share this file with learners (e.g. we wrote it, it's openly licensed, or we have the publisher's permission).";

const optional = (max: number) =>
  z
    .string()
    .max(max, `Keep it under ${max} characters`)
    .transform((v) => (v.trim() ? v.trim() : null));

const schema = z.object({
  languageId: z.number({ message: "Choose a language" }).int().positive("Choose a language"),
  levelId: z.string().transform((v) => (v ? Number(v) : null)),
  title: z.string().trim().min(1, "Title is required").max(200, "Keep it under 200 characters"),
  subtitle: optional(200),
  author: optional(200),
  publisher: optional(200),
  description: optional(2000),
  externalUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "Use a full https:// link")
    .transform((v) => (v ? v : null)),
  rightsConfirmed: z.boolean(),
});
type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;

type Attached = { id: number; name: string; url: string; sizeBytes?: number | null } | null;

const STATUS_ACTIONS: { action: StatusAction; label: string; target: ContentStatus }[] = [
  { action: "publish", label: "Publish", target: "PUBLISHED" },
  { action: "draft", label: "Move to draft", target: "DRAFT" },
  { action: "archive", label: "Archive", target: "ARCHIVED" },
];

function BookStatusMenu({ book }: { book: AdminBookDto }) {
  const change = useBookStatus();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Status actions for ${book.title}`} disabled={change.isPending}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {STATUS_ACTIONS.filter((a) => a.target !== book.status).map((a) => (
          <DropdownMenuItem
            key={a.action}
            onSelect={() =>
              change.mutate(
                { id: book.id, action: a.action },
                {
                  onSuccess: () => toast.success(`${book.title}: ${a.label.toLowerCase()} done`),
                  onError: (e) => toast.error(errorMessage(e)),
                },
              )
            }
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BookForm({ item, onDone }: { item: AdminBookDto | null; onDone: () => void }) {
  const languages = useAdminLanguages();
  const levels = useAdminLevels();
  const save = useSaveBook();
  const status = useBookStatus();
  const upload = useUploadMedia();
  const coverRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<AdminBookDto | null>(item);
  const [cover, setCover] = useState<Attached>(
    item?.coverMediaId && item.coverUrl ? { id: item.coverMediaId, name: "Current cover", url: item.coverUrl } : null,
  );
  const [pdf, setPdf] = useState<Attached>(
    item?.fileMediaId && item.fileUrl
      ? { id: item.fileMediaId, name: "Current PDF", url: item.fileUrl, sizeBytes: item.fileSizeBytes }
      : null,
  );
  const [mediaError, setMediaError] = useState<{ cover?: string; file?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<"cover" | "file" | null>(null);

  const { register, handleSubmit, formState, setError, getValues, control } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      languageId: item?.languageId,
      levelId: item?.levelId ? String(item.levelId) : "",
      title: item?.title ?? "",
      subtitle: item?.subtitle ?? "",
      author: item?.author ?? "",
      publisher: item?.publisher ?? "",
      description: item?.description ?? "",
      externalUrl: item?.externalUrl ?? "",
      rightsConfirmed: item?.rightsConfirmed ?? false,
    },
  });
  const e = formState.errors;
  const languageId = Number(useWatch({ control, name: "languageId" }));
  const rightsConfirmed = useWatch({ control, name: "rightsConfirmed" });
  const levelOptions = (levels.data ?? []).filter((l) => !Number.isFinite(languageId) || l.languageId === languageId);

  const doUpload = (file: File, kind: "cover" | "file") => {
    if (kind === "cover") {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        return setMediaError({ cover: "Covers must be PNG, JPEG or WebP images." });
      }
      if (file.size > IMAGE_MAX) return setMediaError({ cover: "Cover images must be 10 MB or smaller." });
    } else {
      if (file.type !== "application/pdf") return setMediaError({ file: "Only PDF files can be attached." });
      if (file.size > PDF_MAX) return setMediaError({ file: "PDFs must be 50 MB or smaller." });
    }
    setMediaError({});
    setUploading(kind);
    upload.mutate(
      { file, altText: kind === "cover" ? `Cover of ${getValues("title") || "book"}` : undefined },
      {
        onSuccess: (m) => {
          const a = { id: m.id, name: m.filename, url: m.url, sizeBytes: m.sizeBytes };
          if (kind === "cover") setCover(a);
          else setPdf(a);
          toast.success(`${m.filename} uploaded — save the book to keep it`);
        },
        onError: (err) => setMediaError({ [kind]: errorMessage(err) }),
        onSettled: () => setUploading(null),
      },
    );
  };

  const fields = [
    "languageId",
    "levelId",
    "title",
    "subtitle",
    "author",
    "publisher",
    "description",
    "externalUrl",
    "rightsConfirmed",
  ] as const;

  const onSubmit = handleSubmit((v) => {
    setFormError(null);
    save.mutate(
      {
        id: current?.id,
        body: { ...v, coverMediaId: cover?.id ?? null, fileMediaId: pdf?.id ?? null },
      },
      {
        onSuccess: (saved) => {
          toast.success(current ? "Book saved" : "Book created as a draft");
          setCurrent(saved);
          if (!current) onDone();
        },
        onError: (err) => {
          // media field errors belong to the upload controls, not to an RHF field
          for (const fe of (err as { fieldErrors?: { field: string; message: string }[] }).fieldErrors ?? []) {
            if (fe.field === "coverMediaId") setMediaError((m) => ({ ...m, cover: fe.message }));
            if (fe.field === "fileMediaId") setMediaError((m) => ({ ...m, file: fe.message }));
          }
          setFormError(applyApiErrors(err, setError, fields));
        },
      },
    );
  });

  return (
    <form noValidate className="space-y-5" onSubmit={onSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="b-title" error={e.title?.message} className="sm:col-span-2">
          <Input id="b-title" aria-invalid={!!e.title} {...register("title")} placeholder="Sogang Korean 2A" />
        </Field>
        <Field label="Subtitle (optional)" htmlFor="b-subtitle" error={e.subtitle?.message}>
          <Input id="b-subtitle" {...register("subtitle")} placeholder="Student's Book" />
        </Field>
        <Field label="Author (optional)" htmlFor="b-author" error={e.author?.message}>
          <Input id="b-author" {...register("author")} />
        </Field>
        <Field label="Publisher (optional)" htmlFor="b-publisher" error={e.publisher?.message}>
          <Input id="b-publisher" {...register("publisher")} />
        </Field>
        <Field label="Language" htmlFor="b-lang" error={e.languageId?.message}>
          <NativeSelect id="b-lang" defaultValue={item?.languageId ?? ""} {...register("languageId", { valueAsNumber: true })}>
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
        <Field label="Level (optional)" htmlFor="b-level" error={e.levelId?.message}>
          <NativeSelect id="b-level" {...register("levelId")}>
            <option value="">Any level</option>
            {levelOptions.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="External link (optional)"
          htmlFor="b-url"
          error={e.externalUrl?.message}
          hint="Official page or where to buy it. Must start with https://"
        >
          <Input id="b-url" type="url" aria-invalid={!!e.externalUrl} {...register("externalUrl")} placeholder="https://" />
        </Field>
      </div>
      <Field label="Description (optional)" htmlFor="b-desc" error={e.description?.message} hint="A short note in your own words, up to 2000 characters.">
        <Textarea id="b-desc" rows={3} {...register("description")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Cover image */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-ink">Cover image (optional)</span>
          {cover ? (
            <div className="flex items-center gap-3 rounded-xl border border-sky px-3 py-2.5 text-[13px]">
              {/* eslint-disable-next-line @next/next/no-img-element -- runtime object-storage URL */}
              <img src={cover.url} alt="" className="h-12 w-9 rounded object-cover" />
              <span className="min-w-0 flex-1 truncate text-ink">{cover.name}</span>
              <button type="button" onClick={() => setCover(null)} className="focus-ring rounded p-0.5 text-text-muted hover:text-ink" aria-label="Remove cover">
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ) : (
            <Button type="button" variant="outline" onClick={() => coverRef.current?.click()} disabled={uploading !== null}>
              {uploading === "cover" ? <Loader2 className="animate-spin" aria-hidden /> : <ImageIcon aria-hidden />}
              Upload cover
            </Button>
          )}
          <input
            ref={coverRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label="Upload cover image"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) doUpload(f, "cover");
            }}
          />
          {mediaError.cover ? (
            <p className="text-[12px] text-danger" role="alert">
              {mediaError.cover}
            </p>
          ) : (
            <p className="text-[12px] text-text-muted">PNG, JPEG or WebP, up to 10 MB.</p>
          )}
        </div>

        {/* PDF */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-ink">Book file (optional PDF)</span>
          {pdf ? (
            <div className="flex items-center gap-3 rounded-xl border border-sky px-3 py-2.5 text-[13px]">
              <FileText className="size-4 shrink-0 text-ink" aria-hidden />
              <a href={pdf.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-ink hover:underline">
                {pdf.name}
              </a>
              {pdf.sizeBytes != null ? <span className="shrink-0 text-text-muted">{formatBytes(pdf.sizeBytes)}</span> : null}
              <button type="button" onClick={() => setPdf(null)} className="focus-ring rounded p-0.5 text-text-muted hover:text-ink" aria-label="Remove PDF">
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={!rightsConfirmed || uploading !== null}
              aria-describedby="b-rights-note"
            >
              {uploading === "file" ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
              Upload PDF
            </Button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            className="sr-only"
            aria-label="Upload PDF"
            disabled={!rightsConfirmed}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) doUpload(f, "file");
            }}
          />
          {mediaError.file ? (
            <p className="text-[12px] text-danger" role="alert">
              {mediaError.file}
            </p>
          ) : (
            <p id="b-rights-note" className="text-[12px] text-text-muted">
              {rightsConfirmed ? "PDF up to 50 MB." : "Tick the confirmation below to upload a PDF."}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="b-rights" className="flex items-start gap-2.5 rounded-xl border border-sky bg-pale/50 p-3 text-[13px] text-text">
          <input id="b-rights" type="checkbox" className="focus-ring mt-0.5 size-4 shrink-0 accent-brand" {...register("rightsConfirmed")} />
          <span>{RIGHTS_LABEL}</span>
        </label>
        {e.rightsConfirmed?.message ? (
          <p className="text-[12px] text-danger" role="alert">
            {e.rightsConfirmed.message}
          </p>
        ) : null}
      </div>

      {formError ? (
        <div role="alert" className="rounded-xl border border-cream-line bg-cream p-3 text-[13px] text-amber">
          {formError}
        </div>
      ) : null}

      <DialogFooter className="gap-2 sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {current ? (
            <>
              <StatusBadge status={current.status} />
              {STATUS_ACTIONS.filter((a) => a.target !== current.status).map((a) => (
                <Button
                  key={a.action}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={status.isPending}
                  onClick={() =>
                    status.mutate(
                      { id: current.id, action: a.action },
                      {
                        onSuccess: (b) => {
                          setCurrent(b);
                          toast.success(`${b.title}: ${a.label.toLowerCase()} done`);
                        },
                        onError: (err) => toast.error(errorMessage(err)),
                      },
                    )
                  }
                >
                  {a.label}
                </Button>
              ))}
            </>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {current ? "Close" : "Cancel"}
          </Button>
          <Button type="submit" disabled={save.isPending || uploading !== null}>
            {save.isPending ? "Saving…" : current ? "Save book" : "Create draft"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export default function AdminBooksPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | ContentStatus>("");
  const books = useAdminBooks({ q: q.trim() || undefined, status: status || undefined });
  const dialog = useEditDialog<AdminBookDto>();

  return (
    <div>
      <PageHeader
        title="Books"
        description="Recommended books for learners. Attach a PDF only when you have the right to share it."
        actions={
          <Button size="lg" onClick={dialog.openNew}>
            <Plus aria-hidden /> New book
          </Button>
        }
      />
      <FilterBar>
        <Field label="Search" htmlFor="books-q" className="sm:w-72">
          <Input id="books-q" type="search" value={q} placeholder="Title, author or publisher…" onChange={(ev) => setQ(ev.target.value)} />
        </Field>
        <Field label="Status" htmlFor="books-status" className="sm:w-48">
          <NativeSelect id="books-status" value={status} onChange={(ev) => setStatus(ev.target.value as "" | ContentStatus)}>
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </NativeSelect>
        </Field>
      </FilterBar>
      {books.isLoading ? (
        <CardSkeleton lines={4} />
      ) : books.isError ? (
        <ErrorState error={books.error} onRetry={() => books.refetch()} />
      ) : !books.data || books.data.length === 0 ? (
        <EmptyState
          title={q || status ? "No books match" : "No books yet"}
          action={<Button onClick={dialog.openNew}>New book</Button>}
        />
      ) : (
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow className="text-[12px] uppercase">
                <TableHead className="pl-5">Title</TableHead>
                <TableHead>Publisher</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="pr-5 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {books.data.map((b) => (
                <TableRow key={b.id} className="text-[14px]">
                  <TableCell className="pl-5">
                    <button type="button" onClick={() => dialog.openEdit(b)} className="focus-ring rounded text-left font-bold text-ink hover:underline">
                      <RichText text={b.title} />
                    </button>
                    {b.subtitle ? <span className="text-text-muted"> · {b.subtitle}</span> : null}
                  </TableCell>
                  <TableCell className="text-text">{b.publisher ?? "—"}</TableCell>
                  <TableCell className="text-text">{b.levelName ?? "—"}</TableCell>
                  <TableCell className="text-text-muted">
                    {[b.fileUrl && "PDF", b.externalUrl && "link"].filter(Boolean).join(" · ") || "reference only"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={b.status} />
                  </TableCell>
                  <TableCell className="text-text-muted tabular-nums">{formatDate(b.updatedAt)}</TableCell>
                  <TableCell className="pr-5">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${b.title}`} onClick={() => dialog.openEdit(b)}>
                        <Pencil />
                      </Button>
                      <BookStatusMenu book={b} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      )}
      <Dialog open={dialog.open} onOpenChange={dialog.setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-ink">{dialog.item ? "Edit book" : "New book"}</DialogTitle>
            <DialogDescription>New books start as drafts. Learners only see published books.</DialogDescription>
          </DialogHeader>
          <BookForm key={dialog.key} item={dialog.item} onDone={() => dialog.setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

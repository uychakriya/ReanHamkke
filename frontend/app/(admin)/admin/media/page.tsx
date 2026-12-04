"use client";

import { FileAudio, FileText, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/admin-ui";
import { Field, FilterBar, NativeSelect } from "@/components/admin/fields";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminMedia, useDeleteMedia, useUploadMedia } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import type { MediaDto, MediaType } from "@/lib/api/types";
import { formatBytes, formatDate } from "@/lib/format";

const MAX_BYTES = 10 * 1024 * 1024; // images/audio — matches backend limit
const MAX_PDF_BYTES = 50 * 1024 * 1024; // PDFs — matches backend limit

export default function AdminMediaPage() {
  const [type, setType] = useState<"" | MediaType>("");
  const media = useAdminMedia(type || undefined);
  const upload = useUploadMedia();
  const del = useDeleteMedia();
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<MediaDto | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setFileError("Choose an image, audio or PDF file.");
      return;
    }
    const isPdf = file.type === "application/pdf";
    if (!isPdf && !file.type.startsWith("image/") && !file.type.startsWith("audio/")) {
      setFileError("Only images, audio and PDF files can be uploaded.");
      return;
    }
    if (isPdf && file.size > MAX_PDF_BYTES) {
      setFileError("PDFs must be 50 MB or smaller.");
      return;
    }
    if (!isPdf && file.size > MAX_BYTES) {
      setFileError("Images and audio must be 10 MB or smaller.");
      return;
    }
    upload.mutate(
      { file, altText: altText.trim() || undefined },
      {
        onSuccess: (m) => {
          toast.success(`${m.filename} uploaded`);
          setFile(null);
          setAltText("");
          if (fileRef.current) fileRef.current.value = "";
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    );
  };

  return (
    <div>
      <PageHeader title="Media library" description="Images, audio and PDFs live in object storage. The database keeps only references." />
      <SectionCard className="mb-6">
        <h2 className="mb-3 text-[16px] font-bold text-ink">Upload</h2>
        <form onSubmit={onUpload} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
          <Field label="File" htmlFor="media-file" error={fileError ?? undefined} hint="Images or audio up to 10 MB · PDF up to 50 MB (only files you have the right to share)">
            <input
              ref={fileRef}
              id="media-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,application/pdf"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setFileError(null);
              }}
              className="focus-ring block w-full rounded-xl border border-input bg-surface px-3 py-2 text-[14px] text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-pale file:px-3 file:py-1 file:font-bold file:text-ink"
            />
          </Field>
          <Field label="Alt text (images)" htmlFor="media-alt">
            <Input id="media-alt" value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Describe the image" />
          </Field>
          <Button type="submit" size="lg" disabled={upload.isPending}>
            <Upload aria-hidden /> {upload.isPending ? "Uploading…" : "Upload"}
          </Button>
        </form>
      </SectionCard>
      <FilterBar>
        <Field label="Type" htmlFor="media-type" className="sm:w-48">
          <NativeSelect id="media-type" value={type} onChange={(e) => setType(e.target.value as "" | MediaType)}>
            <option value="">All media</option>
            <option value="IMAGE">Images</option>
            <option value="AUDIO">Audio</option>
            <option value="DOCUMENT">PDFs</option>
          </NativeSelect>
        </Field>
      </FilterBar>
      {media.isLoading ? (
        <CardSkeleton lines={4} />
      ) : media.isError ? (
        <ErrorState error={media.error} onRetry={() => media.refetch()} />
      ) : (media.data ?? []).length === 0 ? (
        <EmptyState title="No media yet" description="Upload images and audio for lessons and vocabulary, or PDFs for the book library." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(media.data ?? []).map((m) => (
            <li key={m.id} className="flex flex-col overflow-hidden rounded-2xl border border-sky bg-surface">
              <div className="grid h-40 place-items-center bg-pale">
                {m.type === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- runtime object-storage URL
                  <img src={m.url} alt={m.altText ?? ""} className="h-full w-full object-contain" />
                ) : m.type === "DOCUMENT" ? (
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="focus-ring flex flex-col items-center gap-2 rounded-lg p-3 text-ink hover:underline">
                    <FileText className="size-8" aria-hidden />
                    <span className="text-[13px] font-bold">Open PDF</span>
                  </a>
                ) : (
                  <div className="flex w-full flex-col items-center gap-3 px-4">
                    <FileAudio className="size-8 text-ink" aria-hidden />
                    <audio controls preload="none" src={m.url} className="w-full" aria-label={`Play ${m.filename}`} />
                  </div>
                )}
              </div>
              <div className="flex items-start justify-between gap-2 p-4">
                <div className="min-w-0">
                  <a href={m.url} target="_blank" rel="noreferrer" className="block truncate font-bold text-ink hover:underline">
                    {m.filename}
                  </a>
                  <p className="text-[12px] text-text-muted">
                    {m.type === "DOCUMENT" ? "pdf" : m.type.toLowerCase()} · {formatBytes(m.sizeBytes)} · {formatDate(m.createdAt)}
                  </p>
                  {m.altText ? <p className="mt-1 text-[12px] text-text">Alt: {m.altText}</p> : null}
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${m.filename}`} onClick={() => setDeleting(m)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.filename ?? "this file"}?`}
        description="Files still used by a lesson or a book can't be deleted; remove them there first."
        confirmLabel="Delete"
        destructive
        pending={del.isPending}
        onConfirm={() =>
          deleting &&
          del.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("File deleted");
              setDeleting(null);
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      />
    </div>
  );
}

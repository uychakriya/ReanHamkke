"use client";

import { ArrowUpRight, BookOpenText, Library } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { RichText } from "@/components/common/ko";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBooks } from "@/lib/api/books";
import type { BookDto } from "@/lib/api/types";
import { formatBytes } from "@/lib/format";

/** Plain cover tile used when a book has no cover image: the title on a soft brand surface. */
function CoverTile({ book }: { book: BookDto }) {
  if (book.coverUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- runtime object-storage URL
      <img
        src={book.coverUrl}
        alt={`Cover of ${book.title}`}
        className="aspect-[3/4] w-24 shrink-0 rounded-lg border border-sky bg-pale object-cover sm:w-28"
      />
    );
  }
  return (
    <div
      aria-hidden
      className="flex aspect-[3/4] w-24 shrink-0 flex-col justify-between rounded-lg border border-sky bg-pale p-2.5 sm:w-28"
    >
      <span className="line-clamp-4 text-[12px] leading-snug font-bold text-ink">
        <RichText text={book.title} />
      </span>
      <Library className="size-4 text-brand" />
    </div>
  );
}

function BookCard({ book }: { book: BookDto }) {
  const byline = [book.author, book.publisher].filter(Boolean).join(" · ");
  return (
    <li className="flex gap-4 rounded-2xl border border-sky bg-surface p-5 shadow-card">
      <CoverTile book={book} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[17px] leading-snug font-bold text-ink">
              <RichText text={book.title} />
            </h2>
            {book.subtitle ? (
              <p className="text-[14px] text-text">
                <RichText text={book.subtitle} />
              </p>
            ) : null}
          </div>
          {book.levelName ? <Badge variant="pale">{book.levelName}</Badge> : null}
        </div>
        {byline ? <p className="mt-1 text-[13px] text-text-muted">{byline}</p> : null}
        {book.description ? (
          <p className="mt-3 line-clamp-3 text-[14px] text-text">
            <RichText text={book.description} />
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          {book.fileUrl ? (
            <Button asChild size="sm">
              <a href={book.fileUrl} target="_blank" rel="noopener noreferrer">
                <BookOpenText aria-hidden /> Read
                {book.fileSizeBytes != null ? (
                  <span className="font-normal opacity-80">· PDF {formatBytes(book.fileSizeBytes)}</span>
                ) : null}
              </a>
            </Button>
          ) : null}
          {book.externalUrl ? (
            <Button asChild size="sm" variant="outline">
              <a href={book.externalUrl} target="_blank" rel="noopener noreferrer">
                Get the book <ArrowUpRight aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
          ) : null}
          {!book.fileUrl && !book.externalUrl ? (
            <p className="text-[13px] text-text-muted">Ask your teacher where to get this book.</p>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function BooksSkeleton() {
  return (
    <ul className="grid gap-5 lg:grid-cols-2" role="status" aria-label="Loading books">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="flex gap-4 rounded-2xl border border-sky bg-surface p-5">
          <Skeleton className="aspect-[3/4] w-24 shrink-0 rounded-lg bg-pale sm:w-28" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-2/3 bg-pale" />
            <Skeleton className="h-3.5 w-1/3 bg-pale" />
            <Skeleton className="h-3.5 w-full bg-pale" />
            <Skeleton className="h-3.5 w-5/6 bg-pale" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function BooksPage() {
  const { user } = useAuth();
  const books = useBooks(user?.currentLanguageCode ?? "ko");

  return (
    <div className="mx-auto max-w-[1128px]">
      <PageHeader
        title={
          <>
            Books <span lang="ko" className="font-normal">책</span>
          </>
        }
        description="Books your teachers recommend alongside the lessons."
      />
      {books.isLoading ? (
        <BooksSkeleton />
      ) : books.isError ? (
        <ErrorState error={books.error} onRetry={() => books.refetch()} />
      ) : !books.data || books.data.length === 0 ? (
        <EmptyState
          icon={<Library className="size-5" />}
          title="No books yet"
          description="When your teachers recommend books they'll be listed here."
        />
      ) : (
        <ul className="grid gap-5 lg:grid-cols-2">
          {books.data.map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </ul>
      )}
    </div>
  );
}

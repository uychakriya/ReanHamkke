import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { RichText } from "@/components/common/ko";
import type { LessonSummaryDto } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** Lesson rows from the Figma "Learning paths" screen (completed ✓, current highlighted, locked 🔒). */
export function LessonList({ lessons }: { lessons: LessonSummaryDto[] }) {
  const sorted = [...lessons].sort((a, b) => a.orderIndex - b.orderIndex);
  const currentId = sorted.find((l) => l.state === "IN_PROGRESS" || l.state === "AVAILABLE")?.id;
  const firstLockedId = sorted.find((l) => l.state === "LOCKED")?.id;

  return (
    <ol className="space-y-1">
      {sorted.map((l, i) => {
        const locked = l.state === "LOCKED";
        const current = l.id === currentId;
        const done = l.state === "COMPLETED";
        const status = done
          ? "Completed"
          : locked
            ? l.id === firstLockedId
              ? "Locked · finish previous"
              : "Locked"
            : l.state === "IN_PROGRESS"
              ? "Continue"
              : "Start";
        const inner = (
          <>
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-bold",
                done && "bg-sky text-ink",
                current && "bg-brand-soft text-ink",
                !done && !current && "text-text-muted",
              )}
              aria-hidden
            >
              {done ? <Check className="size-3.5" /> : locked ? <Lock className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("min-w-0 flex-1 truncate text-[14px]", locked ? "text-text" : "text-ink")}>
              <RichText text={l.title} />
              {l.subtitle ? <span className="ml-2 text-[12px] text-text-muted">{l.subtitle}</span> : null}
            </span>
            <span
              className={cn(
                "shrink-0 text-[12px]",
                locked ? "text-text-muted" : "font-bold text-ink",
              )}
            >
              {status}
            </span>
          </>
        );
        return (
          <li key={l.id}>
            {locked ? (
              // Locked lessons still open: the lesson page explains which prerequisite unlocks them.
              <Link
                href={`/lessons/${l.id}`}
                className="focus-ring flex h-14 items-center gap-4 rounded-xl px-3 transition-colors hover:bg-pale/40"
                aria-label={`${l.title}, locked. See what unlocks it`}
              >
                {inner}
              </Link>
            ) : (
              <Link
                href={`/lessons/${l.id}`}
                className={cn(
                  "focus-ring flex h-14 items-center gap-4 rounded-xl px-3 transition-colors",
                  current ? "bg-pale" : "hover:bg-pale/60",
                )}
                aria-current={current ? "step" : undefined}
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function courseStateLabel(state: string, percent: number) {
  if (state === "COMPLETED") return "Completed";
  if (state === "IN_PROGRESS") return "In progress";
  if (state === "LOCKED") return "Locked";
  return percent > 0 ? "In progress" : "Not started";
}

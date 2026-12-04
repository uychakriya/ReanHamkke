"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-bold text-ink">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-[12px] text-text-muted">{hint}</p> : null}
      {error ? (
        <p className="text-[12px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Native select styled like the Figma inputs (works directly with RHF `register`). */
export const NativeSelect = forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(function NativeSelect(
  { className, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        "focus-ring h-11 w-full rounded-xl border border-input bg-surface px-3.5 text-[14px] text-ink disabled:opacity-50 aria-invalid:border-danger",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export function FilterBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex flex-col gap-3 rounded-2xl border border-sky bg-surface p-4 sm:flex-row sm:flex-wrap sm:items-end", className)}>
      {children}
    </div>
  );
}

/** Small inline +/− list editor for string arrays (objectives, accepted answers). */
export function StringListEditor({
  value,
  onChange,
  placeholder,
  addLabel = "Add item",
  label,
  lang,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  addLabel?: string;
  label: string;
  lang?: string;
}) {
  return (
    <div className="space-y-2">
      {value.map((item, i) => (
        <div key={i} className="flex gap-2">
          <input
            aria-label={`${label} ${i + 1}`}
            lang={lang}
            value={item}
            placeholder={placeholder}
            onChange={(e) => onChange(value.map((v, j) => (j === i ? e.target.value : v)))}
            className="focus-ring h-10 flex-1 rounded-xl border border-input bg-surface px-3 text-[14px] text-ink"
          />
          <button
            type="button"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="focus-ring rounded-xl px-3 text-[13px] text-text-muted hover:bg-pale hover:text-ink"
            aria-label={`Remove ${label} ${i + 1}`}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...value, ""])}
        className="focus-ring rounded-xl border border-dashed border-line px-3 py-1.5 text-[13px] font-bold text-ink hover:bg-pale"
      >
        + {addLabel}
      </button>
    </div>
  );
}

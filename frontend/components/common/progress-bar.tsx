import { cn } from "@/lib/utils";

/** Figma progress bar: pale track + brand fill, fully rounded. */
export function ProgressBar({
  value,
  label,
  className,
  size = "md",
}: {
  value: number;
  label: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      className={cn("w-full overflow-hidden rounded-full bg-pale", size === "sm" ? "h-1.5" : "h-2", className)}
    >
      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${v}%` }} />
    </div>
  );
}

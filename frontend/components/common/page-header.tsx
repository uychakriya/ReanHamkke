import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1.5 text-[13px] text-text-muted">{eyebrow}</div> : null}
        <h1 className="text-[28px] leading-tight font-bold text-ink md:text-[30px]">{title}</h1>
        {description ? <p className="mt-2 text-[15px] text-text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** Small uppercase label used on Figma cards ("CONTINUE LEARNING", "DAILY GOAL"). */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-bold tracking-wide text-text-muted uppercase", className)}>{children}</p>;
}

export function SectionCard({
  children,
  className,
  tone = "white",
  as: Tag = "section",
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "white" | "pale";
  as?: "section" | "div" | "article";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={cn(
        "min-w-0 rounded-2xl border p-6 shadow-card",
        tone === "white" ? "border-sky bg-surface" : "border-transparent bg-pale",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

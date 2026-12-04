import { cn } from "@/lib/utils";

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

/** Round profile picture: the user's photo if they have one, otherwise their initials. */
export function UserAvatar({
  name,
  url,
  size = 40,
  className,
}: {
  name: string | null | undefined;
  url: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.34)) };
  if (url) {
    return (
      // A plain <img>: avatars come from the API's storage host, which next/image isn't configured for.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" width={size} height={size} style={style} className={cn("shrink-0 rounded-full object-cover", className)} />
    );
  }
  return (
    <span
      aria-hidden
      style={style}
      className={cn("grid shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-ink", className)}
    >
      {initials(name)}
    </span>
  );
}

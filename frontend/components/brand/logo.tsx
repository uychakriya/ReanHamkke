import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** Mark size in px (Figma: 46 in the app sidebar, 48 in the landing header). */
  size?: number;
  href?: string;
  subtitle?: string;
  className?: string;
  wordmarkClassName?: string;
};

/** ReanHamkke mark (Figma asset `public/brand/logo.svg`) + two-tone wordmark. */
export function Logo({ size = 46, href = "/", subtitle, className, wordmarkClassName }: LogoProps) {
  return (
    <Link href={href} className={cn("focus-ring inline-flex flex-col rounded-xl", className)} aria-label="ReanHamkke home">
      <span className="flex items-center gap-2.5">
        <Image src="/brand/logo.svg" alt="" width={size} height={size} priority className="shrink-0" />
        <span className={cn("text-lg font-bold tracking-tight", wordmarkClassName)}>
          <span className="text-ink">Rean</span>
          <span className="text-link">Hamkke</span>
        </span>
      </span>
      {subtitle ? <span className="mt-1 text-xs text-text-muted">{subtitle}</span> : null}
    </Link>
  );
}

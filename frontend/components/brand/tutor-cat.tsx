import Image from "next/image";
import { cn } from "@/lib/utils";

/** The cat mascot used for the AI Tutor (Figma asset `public/brand/ai-tutor-cat.svg`, 26.7×28.5). */
export function TutorCat({ className, size = 27 }: { className?: string; size?: number }) {
  return (
    <Image
      src="/brand/ai-tutor-cat.svg"
      alt=""
      width={size}
      height={Math.round((size * 28.5) / 26.7)}
      className={cn("shrink-0", className)}
    />
  );
}

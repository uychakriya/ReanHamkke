import { Badge } from "@/components/ui/badge";
import type { ContentStatus } from "@/lib/api/types";

const STYLE: Record<ContentStatus, "cream" | "sky" | "outline"> = {
  DRAFT: "cream",
  PUBLISHED: "sky",
  ARCHIVED: "outline",
};

export function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <Badge variant={STYLE[status]} className="uppercase tracking-wide">
      {status.toLowerCase()}
    </Badge>
  );
}

"use client";

import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import { useSaveWord, useUnsaveWord } from "@/lib/api/vocabulary";

export function SaveWordButton({ wordId, saved, term }: { wordId: number; saved: boolean; term: string }) {
  const save = useSaveWord();
  const unsave = useUnsaveWord();
  const pending = save.isPending || unsave.isPending;
  return (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={saved}
      disabled={pending}
      onClick={() => {
        const m = saved ? unsave : save;
        m.mutate(wordId, {
          onSuccess: () => toast.success(saved ? `Removed ${term} from your words` : `Saved ${term} for review`),
          onError: (e) => toast.error(errorMessage(e)),
        });
      }}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
      {saved ? "Saved" : "Save word"}
    </Button>
  );
}

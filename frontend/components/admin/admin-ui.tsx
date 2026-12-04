"use client";

import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { errorMessage } from "@/lib/api/client";
import { useChangeStatus, type StatusAction } from "@/lib/api/admin";
import type { ContentStatus } from "@/lib/api/types";

export function Pagination({
  page,
  totalPages,
  totalElements,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return <p className="mt-3 text-[13px] text-text-muted">{totalElements} total</p>;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-[13px] text-text-muted">
      <span>
        Page {page + 1} of {totalPages} · {totalElements} total
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>
          Next <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  destructive,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-ink">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} disabled={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const ACTIONS: { action: StatusAction; label: string; target: ContentStatus }[] = [
  { action: "publish", label: "Publish", target: "PUBLISHED" },
  { action: "draft", label: "Move to draft", target: "DRAFT" },
  { action: "archive", label: "Archive", target: "ARCHIVED" },
];

/** Row menu: publish / draft / archive via POST /admin/{kind}/{id}/{action}. */
export function StatusActions({
  kind,
  id,
  status,
  title,
}: {
  kind: "learning-paths" | "courses" | "lessons";
  id: number;
  status: ContentStatus;
  title: string;
}) {
  const change = useChangeStatus(kind);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Status actions for ${title}`} disabled={change.isPending}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {ACTIONS.filter((a) => a.target !== status).map((a) => (
          <DropdownMenuItem
            key={a.action}
            onSelect={() =>
              change.mutate(
                { id, action: a.action },
                {
                  onSuccess: () => toast.success(`${title}: ${a.label.toLowerCase()} done`),
                  onError: (e) => toast.error(errorMessage(e)),
                },
              )
            }
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Controlled open-state helper for edit dialogs keyed by the edited item. */
export function useEditDialog<T>() {
  const [state, setState] = useState<{ open: boolean; item: T | null; key: number }>({ open: false, item: null, key: 0 });
  return {
    open: state.open,
    item: state.item,
    key: state.key,
    openNew: () => setState((s) => ({ open: true, item: null, key: s.key + 1 })),
    openEdit: (item: T) => setState((s) => ({ open: true, item, key: s.key + 1 })),
    setOpen: (open: boolean) => setState((s) => ({ ...s, open })),
  };
}

export function TableShell({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto rounded-2xl border border-sky bg-surface">{children}</div>;
}

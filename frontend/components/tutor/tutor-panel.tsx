"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, X } from "lucide-react";
import { TutorCat } from "@/components/brand/tutor-cat";
import { RichText } from "@/components/common/ko";
import { Button } from "@/components/ui/button";
import { useAiStatus } from "@/lib/api/tutor";
import type { AiMessageDto, TutorIntent } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useTutor } from "./tutor-provider";

type QuickAction = { label: string; intent: TutorIntent; question: (selected: string, lessonTitle?: string) => string };

function quickActions(compareLabel?: string): QuickAction[] {
  return [
    {
      label: "Explain",
      intent: "EXPLAIN",
      question: (s) => (s ? `Explain "${s}"` : "Explain the main point of this lesson."),
    },
    {
      label: "Simplify",
      intent: "SIMPLIFY",
      question: (s) => (s ? `Explain "${s}" more simply` : "Explain this lesson more simply."),
    },
    {
      label: "Translate",
      intent: "TRANSLATE",
      question: (s) => (s ? `Translate "${s}" and break it down word by word` : "Translate the selected sentence."),
    },
    {
      label: compareLabel ? `Compare ${compareLabel}` : "Compare similar patterns",
      intent: "COMPARE",
      question: () => (compareLabel ? `Compare ${compareLabel}.` : "Compare this pattern with similar ones."),
    },
    {
      label: "Give another example",
      intent: "EXAMPLES",
      question: (s) => (s ? `Give me another example like "${s}"` : "Give me another example for this lesson."),
    },
  ];
}

function AssistantBubble({ m }: { m: AiMessageDto }) {
  const hasSplit = Boolean(m.lessonBased || m.aiGenerated);
  return (
    <div className="mr-4 space-y-2.5">
      {m.devAdapter ? (
        <p className="rounded-lg border border-cream-line bg-cream px-3 py-2 text-[12px] text-amber">
          Development adapter: no AI model is connected, so this reply comes from the dev adapter and is not a real AI
          answer.
        </p>
      ) : null}
      {m.lessonBased ? (
        <div className="rounded-2xl bg-pale px-4 py-3 text-[13px] leading-relaxed text-ink">
          <p className="mb-1.5 text-[11px] font-bold text-ink">From your lesson content</p>
          <div className="whitespace-pre-line">
            <RichText text={m.lessonBased} />
          </div>
          {m.sources.length > 0 ? (
            <p className="mt-2 text-[11px] text-text-muted">
              Sources: {m.sources.map((s) => s.title).join(" · ")}
            </p>
          ) : null}
        </div>
      ) : null}
      {m.aiGenerated || m.practiceQuestion ? (
        <div className="rounded-2xl bg-pale px-4 py-3 text-[13px] leading-relaxed text-ink">
          {m.aiGenerated ? (
            <>
              <p className="mb-1.5 inline-block rounded-md bg-cream px-2 py-0.5 text-[11px] font-bold text-amber">
                AI-generated example, not official lesson content
              </p>
              <div className="whitespace-pre-line">
                <RichText text={m.aiGenerated} />
              </div>
            </>
          ) : null}
          {m.practiceQuestion ? (
            <p className={cn("whitespace-pre-line", m.aiGenerated && "mt-3")}>
              <span className="font-bold">Quick check: </span>
              <RichText text={m.practiceQuestion} />
            </p>
          ) : null}
        </div>
      ) : null}
      {!hasSplit && !m.practiceQuestion ? (
        <div className="rounded-2xl bg-pale px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line text-ink">
          <RichText text={m.content} />
        </div>
      ) : null}
    </div>
  );
}

export function TutorPanel() {
  const tutor = useTutor();
  const { open, setOpen, lesson, selectedText, messages, pending, notice } = tutor;
  const status = useAiStatus(open);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = draft.trim();
    if (!q || pending) return;
    const ok = await tutor.ask({ question: q, intent: "ASK" });
    if (ok) setDraft("");
  };

  const runAction = (a: QuickAction) => {
    if (pending) return;
    void tutor.ask({ question: a.question(selectedText), intent: a.intent });
  };

  const devAdapter = status.data?.devAdapter;
  const disabled = status.data ? !status.data.enabled : false;

  return (
    <aside
      aria-label="AI Tutor"
      className="fixed inset-0 z-40 flex flex-col bg-surface sm:inset-y-0 sm:right-0 sm:left-auto sm:w-[400px] sm:border-l sm:border-sky sm:shadow-float xl:sticky xl:top-0 xl:h-dvh xl:shrink-0 xl:shadow-none"
    >
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <TutorCat size={27} />
          <h2 className="text-[15px] font-bold text-ink">AI Tutor</h2>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 ? (
            <Button variant="ghost" size="icon-sm" aria-label="Start a new conversation" onClick={tutor.startNewConversation}>
              <RotateCcw />
            </Button>
          ) : null}
          <Button variant="ghost" size="icon-sm" aria-label="Close AI Tutor" onClick={() => setOpen(false)}>
            <X />
          </Button>
        </div>
      </div>

      <div className="border-y border-sky bg-pale px-5 py-2.5 text-[11px] leading-relaxed text-text-muted">
        <p>
          Context sent:{" "}
          {lesson ? <RichText text={lesson.labels.join(" · ")} /> : "general question (open a lesson to add its context)"}
        </p>
        <p>
          Selected:{" "}
          {selectedText ? (
            <span lang="ko" className="font-bold text-ink">
              {selectedText}
            </span>
          ) : (
            <span>nothing yet — select text or an example in the lesson</span>
          )}
        </p>
      </div>

      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-live="polite" aria-relevant="additions">
        {messages.length === 0 && !pending ? (
          <div className="rounded-2xl border border-dashed border-sky p-4 text-[13px] text-text-muted">
            Ask about this lesson, a word, or a sentence. The tutor explains from your course content and labels anything
            it adds on its own.
          </div>
        ) : null}
        {messages.map((m) =>
          m.role === "USER" ? (
            <div key={m.id} className="ml-8 flex justify-end">
              <p className="rounded-2xl bg-brand-soft px-3.5 py-2 text-[13px] text-ink">
                <RichText text={m.content} />
              </p>
            </div>
          ) : (
            <AssistantBubble key={m.id} m={m} />
          ),
        )}
        {pending ? (
          <p className="flex items-center gap-2 text-[13px] text-text-muted" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> The tutor is thinking…
          </p>
        ) : null}
        {notice ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-cream-line bg-cream px-3 py-2.5 text-[12px] text-amber"
          >
            <span>{notice.message}</span>
            <button className="focus-ring rounded font-bold" onClick={tutor.dismissNotice} aria-label="Dismiss message">
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <div className="border-t border-sky px-5 pt-3 pb-4">
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Quick actions">
          {quickActions(lesson?.compareLabel).map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={pending || disabled}
              onClick={() => runAction(a)}
              className="focus-ring rounded-full border border-sky bg-surface px-3 py-1.5 text-[12px] text-ink transition-colors hover:bg-pale disabled:opacity-50"
            >
              <RichText text={a.label} />
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex items-end gap-2">
          <label htmlFor="tutor-input" className="sr-only">
            Ask the AI Tutor
          </label>
          <textarea
            id="tutor-input"
            ref={inputRef}
            rows={1}
            maxLength={1000}
            value={draft}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder={disabled ? "The AI Tutor is turned off" : "Ask about this lesson…"}
            className="focus-ring max-h-32 min-h-11 flex-1 resize-none rounded-full border border-sky bg-surface px-4 py-2.5 text-[13px] text-ink placeholder:text-text-muted"
          />
          <Button type="submit" disabled={pending || !draft.trim() || disabled} className="h-11 rounded-full px-5">
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="sm:hidden" />}
            <span className="max-sm:sr-only">Send</span>
          </Button>
        </form>
        <p className="mt-2.5 text-[11px] text-text-muted">
          {disabled
            ? "An administrator has turned the AI Tutor off."
            : devAdapter
              ? "No AI model is configured: replies come from the development adapter. Rate-limited per user."
              : status.data
                ? `Answers by ${status.data.provider}${status.data.model ? ` (${status.data.model})` : ""}. Rate-limited per user.`
                : "Rate-limited per user."}
        </p>
      </div>
    </aside>
  );
}

export function TutorLauncher() {
  const { open, setOpen } = useTutor();
  if (open) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="focus-ring fixed right-6 bottom-10 z-30 grid size-16 place-items-center rounded-full border-[3px] border-white bg-brand-soft shadow-float transition-transform hover:-translate-y-0.5"
      aria-haspopup="dialog"
      aria-label="Open AI Tutor"
      title="AI Tutor"
    >
      <TutorCat size={38} />
    </button>
  );
}

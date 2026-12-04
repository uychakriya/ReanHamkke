"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, isApiError } from "@/lib/api/client";
import { useAskTutor } from "@/lib/api/tutor";
import type { AiConversationDetail, AiMessageDto, TutorIntent, TutorRequest } from "@/lib/api/types";

export type TutorLessonContext = {
  lessonId: number;
  /** e.g. ["Korean", "Beginner", "Course 02", "Lesson 은/는"] — shown as "Context sent: …" */
  labels: string[];
  /** Label for the "Compare …" quick action, e.g. "은/는 and 이/가". */
  compareLabel?: string;
};

export type TutorNotice = { kind: "rate-limited" | "unavailable" | "error"; message: string };

type Thread = { conversationId?: number; messages: AiMessageDto[]; loaded: boolean };

export type AskOptions = {
  question: string;
  intent?: TutorIntent;
  selectedText?: string;
  questionId?: number;
  learnerAnswer?: string;
  /** Override the lesson used as context (e.g. from a quiz result). */
  lessonId?: number;
};

type TutorContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  lesson: TutorLessonContext | null;
  setLesson: (ctx: TutorLessonContext | null) => void;
  selectedText: string;
  setSelectedText: (text: string) => void;
  messages: AiMessageDto[];
  pending: boolean;
  notice: TutorNotice | null;
  dismissNotice: () => void;
  /** Sends a question; resolves to false when it failed (a notice explains why). */
  ask: (opts: AskOptions) => Promise<boolean>;
  startNewConversation: () => void;
};

const TutorContext = createContext<TutorContextValue | null>(null);

const storageKey = (lessonId: number | null) => `rh.tutor.conversation.${lessonId ?? "general"}`;

function readStoredId(lessonId: number | null): number | undefined {
  try {
    const v = window.localStorage.getItem(storageKey(lessonId));
    return v ? Number(v) : undefined;
  } catch {
    return undefined;
  }
}

export function TutorProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [lesson, setLessonState] = useState<TutorLessonContext | null>(null);
  const [selectedText, setSelectedTextState] = useState("");
  const [threads, setThreads] = useState<Record<string, Thread>>({});
  const [notice, setNotice] = useState<TutorNotice | null>(null);
  const ask = useAskTutor();
  const loadingKeys = useRef(new Set<string>());

  const threadKey = String(lesson?.lessonId ?? "general");
  const thread = threads[threadKey];

  const setLesson = useCallback((ctx: TutorLessonContext | null) => {
    setLessonState(ctx);
    setSelectedTextState("");
  }, []);

  const setSelectedText = useCallback((text: string) => {
    setSelectedTextState(text.trim().slice(0, 500));
  }, []);

  // Restore a saved conversation (conversationId persisted per lesson) the first time the panel opens for it.
  useEffect(() => {
    if (!open || thread?.loaded || loadingKeys.current.has(threadKey)) return;
    const lessonId = lesson?.lessonId ?? null;
    const storedId = readStoredId(lessonId);
    loadingKeys.current.add(threadKey);
    const done = (t: Thread) => setThreads((prev) => ({ ...prev, [threadKey]: prev[threadKey]?.loaded ? prev[threadKey] : t }));
    if (!storedId) {
      Promise.resolve().then(() => done({ messages: [], loaded: true }));
      return;
    }
    api
      .get<AiConversationDetail>(`/ai/conversations/${storedId}`)
      .then((c) => done({ conversationId: c.id, messages: c.messages, loaded: true }))
      .catch(() => done({ messages: [], loaded: true }))
      .finally(() => loadingKeys.current.delete(threadKey));
  }, [open, thread?.loaded, threadKey, lesson?.lessonId]);

  const send = useCallback(
    async (opts: AskOptions) => {
      const lessonId = opts.lessonId ?? lesson?.lessonId;
      const key = String(lessonId ?? "general");
      setOpen(true);
      setNotice(null);
      const current = threads[key];
      const conversationId = current?.conversationId ?? readStoredId(lessonId ?? null);
      const body: TutorRequest = {
        question: opts.question.slice(0, 1000),
        intent: opts.intent ?? "ASK",
        conversationId,
        lessonId,
        selectedText: (opts.selectedText ?? selectedText) || undefined,
        questionId: opts.questionId,
        learnerAnswer: opts.learnerAnswer,
      };
      try {
        const res = await ask.mutateAsync(body);
        try {
          window.localStorage.setItem(storageKey(lessonId ?? null), String(res.conversationId));
        } catch {
          /* storage unavailable */
        }
        setThreads((prev) => {
          const t = prev[key] ?? { messages: [], loaded: true };
          return {
            ...prev,
            [key]: { conversationId: res.conversationId, loaded: true, messages: [...t.messages, res.userMessage, res.reply] },
          };
        });
        return true;
      } catch (e) {
        if (isApiError(e) && e.status === 429) {
          setNotice({
            kind: "rate-limited",
            message: "You've asked the tutor a lot in the last minute. Wait a moment, then try again.",
          });
        } else if (isApiError(e) && (e.status === 503 || e.status === 502 || e.status === 504)) {
          setNotice({
            kind: "unavailable",
            message: "The AI Tutor isn't available right now. Your lesson is unaffected — try again in a little while.",
          });
        } else {
          setNotice({ kind: "error", message: isApiError(e) ? e.message : "The tutor couldn't answer. Please try again." });
        }
        return false;
      }
    },
    [ask, lesson?.lessonId, selectedText, threads],
  );

  const startNewConversation = useCallback(() => {
    const lessonId = lesson?.lessonId ?? null;
    try {
      window.localStorage.removeItem(storageKey(lessonId));
    } catch {
      /* ignore */
    }
    setThreads((prev) => ({ ...prev, [threadKey]: { messages: [], loaded: true } }));
    setNotice(null);
  }, [lesson?.lessonId, threadKey]);

  const value = useMemo<TutorContextValue>(
    () => ({
      open,
      setOpen,
      lesson,
      setLesson,
      selectedText,
      setSelectedText,
      messages: thread?.messages ?? [],
      pending: ask.isPending,
      notice,
      dismissNotice: () => setNotice(null),
      ask: send,
      startNewConversation,
    }),
    [open, lesson, setLesson, selectedText, setSelectedText, thread?.messages, ask.isPending, notice, send, startNewConversation],
  );

  return <TutorContext.Provider value={value}>{children}</TutorContext.Provider>;
}

export function useTutor() {
  const ctx = useContext(TutorContext);
  if (!ctx) throw new Error("useTutor must be used inside <TutorProvider>");
  return ctx;
}

/** Register the current lesson as tutor context while a page is mounted. */
export function useTutorLesson(ctx: TutorLessonContext | null) {
  const { setLesson } = useTutor();
  const serialized = ctx ? JSON.stringify(ctx) : null;
  useEffect(() => {
    setLesson(serialized ? (JSON.parse(serialized) as TutorLessonContext) : null);
    return () => setLesson(null);
  }, [serialized, setLesson]);
}

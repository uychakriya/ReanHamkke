import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Page, ReviewQueueDto, ReviewRating, SavedWordDto, VocabularyDto } from "./types";

export const vocabKeys = {
  search: (params: VocabularySearch) => ["vocabulary", "search", params] as const,
  saved: ["users", "me", "vocabulary"] as const,
  review: ["users", "me", "vocabulary", "review"] as const,
};

export type VocabularySearch = { q?: string; lessonId?: number; page?: number; size?: number };

export function useVocabularySearch(params: VocabularySearch, enabled = true) {
  return useQuery({
    queryKey: vocabKeys.search(params),
    queryFn: () =>
      api.get<Page<VocabularyDto>>("/vocabulary", {
        query: { q: params.q, lessonId: params.lessonId, page: params.page ?? 0, size: params.size ?? 20 },
      }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSavedWords() {
  return useQuery({ queryKey: vocabKeys.saved, queryFn: () => api.get<SavedWordDto[]>("/users/me/vocabulary") });
}

export function useReviewQueue() {
  return useQuery({ queryKey: vocabKeys.review, queryFn: () => api.get<ReviewQueueDto>("/users/me/vocabulary/review") });
}

function invalidateVocab(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["vocabulary"] });
  qc.invalidateQueries({ queryKey: vocabKeys.saved });
  qc.invalidateQueries({ queryKey: ["users", "me", "dashboard"] });
  qc.invalidateQueries({ queryKey: ["lessons"] });
}

export function useSaveWord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (wordId: number) => api.post<SavedWordDto>(`/vocabulary/${wordId}/save`),
    onSuccess: () => invalidateVocab(qc),
  });
}

export function useUnsaveWord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (wordId: number) => api.delete<void>(`/vocabulary/${wordId}/save`),
    onSuccess: () => invalidateVocab(qc),
  });
}

/** Rate a card. The review queue is refreshed by the caller at the end of a session so the deck doesn't reshuffle mid-review. */
export function useReviewWord() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { wordId: number; rating: ReviewRating }) => api.post<SavedWordDto>("/vocabulary/reviews", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: vocabKeys.saved });
      qc.invalidateQueries({ queryKey: ["users", "me", "dashboard"] });
    },
  });
}

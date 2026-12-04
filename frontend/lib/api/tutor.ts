import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { AiConversationDetail, AiConversationSummary, AiStatusDto, TutorRequest, TutorResponse } from "./types";

export const tutorKeys = {
  status: ["ai", "status"] as const,
  conversations: ["ai", "conversations"] as const,
  conversation: (id: number) => ["ai", "conversations", id] as const,
};

export function useAiStatus(enabled = true) {
  return useQuery({
    queryKey: tutorKeys.status,
    queryFn: () => api.get<AiStatusDto>("/ai/status"),
    staleTime: 60_000,
    enabled,
  });
}

export function useConversations(enabled = true) {
  return useQuery({
    queryKey: tutorKeys.conversations,
    queryFn: () => api.get<AiConversationSummary[]>("/ai/conversations"),
    enabled,
  });
}

export function useConversation(id: number | null) {
  return useQuery({
    queryKey: tutorKeys.conversation(id ?? -1),
    queryFn: () => api.get<AiConversationDetail>(`/ai/conversations/${id}`),
    enabled: id !== null,
  });
}

export function useAskTutor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TutorRequest) => api.post<TutorResponse>("/ai/tutor/messages", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: tutorKeys.conversations }),
  });
}

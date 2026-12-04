import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  AnswerPayload,
  AssessmentResultDto,
  QuestionDto,
  QuestionResultDto,
  QuizAttemptSummaryDto,
  QuizDto,
  SubmitAssessmentRequest,
} from "./types";

export const practiceKeys = {
  lessonExercises: (lessonId: number) => ["lessons", lessonId, "exercises"] as const,
  quiz: (quizId: number) => ["quizzes", quizId] as const,
  attempts: ["users", "me", "quiz-attempts"] as const,
};

export function useLessonExercises(lessonId: number) {
  return useQuery({
    queryKey: practiceKeys.lessonExercises(lessonId),
    queryFn: () => api.get<QuestionDto[]>(`/lessons/${lessonId}/exercises`),
    enabled: Number.isFinite(lessonId),
  });
}

export function useQuiz(quizId: number) {
  return useQuery({
    queryKey: practiceKeys.quiz(quizId),
    queryFn: () => api.get<QuizDto>(`/quizzes/${quizId}`),
    enabled: Number.isFinite(quizId),
  });
}

export function useQuizAttempts() {
  return useQuery({
    queryKey: practiceKeys.attempts,
    queryFn: () => api.get<QuizAttemptSummaryDto[]>("/users/me/quiz-attempts"),
  });
}

function invalidateProgress(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["users", "me"] });
  qc.invalidateQueries({ queryKey: ["learning-paths"] });
}

export function useSubmitLessonPractice(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitAssessmentRequest) =>
      api.post<AssessmentResultDto>(`/lessons/${lessonId}/exercises/submit`, body),
    onSuccess: () => invalidateProgress(qc),
  });
}

export function useSubmitQuiz(quizId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitAssessmentRequest) => api.post<AssessmentResultDto>(`/quizzes/${quizId}/submit`, body),
    onSuccess: () => invalidateProgress(qc),
  });
}

export function useSubmitExercise() {
  return useMutation({
    mutationFn: ({ exerciseId, answer }: { exerciseId: number; answer: AnswerPayload }) =>
      api.post<QuestionResultDto>(`/exercises/${exerciseId}/submit`, answer),
  });
}

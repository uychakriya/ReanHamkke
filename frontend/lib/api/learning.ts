import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { CompleteLessonResponse, CourseDetailDto, LearningPathDto, LessonDetailDto } from "./types";

export const learningKeys = {
  paths: (language: string) => ["learning-paths", language] as const,
  course: (id: number) => ["courses", id] as const,
  lesson: (id: number) => ["lessons", id] as const,
};

export function useLearningPaths(language: string | null | undefined) {
  const lang = language ?? "ko";
  return useQuery({
    queryKey: learningKeys.paths(lang),
    queryFn: () => api.get<LearningPathDto[]>("/learning-paths", { query: { language: lang } }),
  });
}

export function useCourse(courseId: number) {
  return useQuery({
    queryKey: learningKeys.course(courseId),
    queryFn: () => api.get<CourseDetailDto>(`/courses/${courseId}`),
    enabled: Number.isFinite(courseId),
  });
}

/** Fetch several course details at once (used to list course quizzes). */
export function useCourses(courseIds: number[]) {
  return useQueries({
    queries: courseIds.map((id) => ({
      queryKey: learningKeys.course(id),
      queryFn: () => api.get<CourseDetailDto>(`/courses/${id}`),
    })),
  });
}

export function useLesson(lessonId: number) {
  return useQuery({
    queryKey: learningKeys.lesson(lessonId),
    queryFn: () => api.get<LessonDetailDto>(`/lessons/${lessonId}`),
    enabled: Number.isFinite(lessonId),
    retry: (count, err) => {
      const status = (err as { status?: number }).status;
      if (status && status >= 400 && status < 500) return false;
      return count < 2;
    },
  });
}

export function useStartLesson() {
  return useMutation({ mutationFn: (lessonId: number) => api.post<void>(`/lessons/${lessonId}/start`) });
}

export function useCompleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, minutesSpent }: { lessonId: number; minutesSpent?: number }) =>
      api.post<CompleteLessonResponse>(`/lessons/${lessonId}/complete`, minutesSpent ? { minutesSpent } : {}),
    onSuccess: (_res, { lessonId }) => {
      qc.invalidateQueries({ queryKey: learningKeys.lesson(lessonId) });
      qc.invalidateQueries({ queryKey: ["learning-paths"] });
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.invalidateQueries({ queryKey: ["users", "me"] });
    },
  });
}

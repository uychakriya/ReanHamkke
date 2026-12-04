import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  AdminAiSettings,
  AdminAiUsage,
  AdminCourseDto,
  AdminCourseUpsert,
  AdminDashboardDto,
  AdminLanguageDto,
  AdminLanguageUpsert,
  AdminLearningPathDto,
  AdminLearningPathUpsert,
  AdminLessonDto,
  AdminLessonSummaryDto,
  AdminLessonUpsert,
  AdminLevelDto,
  AdminLevelUpsert,
  AdminQuestionDto,
  AdminQuizDto,
  AdminQuizUpsert,
  AdminUserDto,
  AdminVocabularyDto,
  AdminVocabularyUpsert,
  MediaDto,
  MediaType,
  Page,
  Role,
} from "./types";

export type StatusAction = "publish" | "archive" | "draft";

export const adminKeys = {
  all: ["admin"] as const,
  dashboard: ["admin", "dashboard"] as const,
  languages: ["admin", "languages"] as const,
  levels: ["admin", "levels"] as const,
  paths: ["admin", "learning-paths"] as const,
  path: (id: number) => ["admin", "learning-paths", id] as const,
  courses: (pathId?: number) => ["admin", "courses", { pathId }] as const,
  course: (id: number) => ["admin", "course", id] as const,
  lessons: (params: AdminLessonQuery) => ["admin", "lessons", params] as const,
  lesson: (id: number) => ["admin", "lesson", id] as const,
  exercises: (lessonId: number) => ["admin", "lesson", lessonId, "exercises"] as const,
  quizzes: (courseId?: number) => ["admin", "quizzes", { courseId }] as const,
  quiz: (id: number) => ["admin", "quiz", id] as const,
  vocabulary: (params: { q?: string; page?: number; size?: number }) => ["admin", "vocabulary", params] as const,
  media: (type?: string) => ["admin", "media", { type }] as const,
  users: (params: AdminUserQuery) => ["admin", "users", params] as const,
  user: (id: number) => ["admin", "user", id] as const,
  aiSettings: ["admin", "ai-settings"] as const,
  aiUsage: ["admin", "ai-usage"] as const,
};

export type AdminLessonQuery = { courseId?: number; status?: string; q?: string; page?: number; size?: number };
export type AdminUserQuery = { q?: string; role?: string; active?: string; page?: number };

// ---- dashboard ----
export function useAdminDashboard() {
  return useQuery({ queryKey: adminKeys.dashboard, queryFn: () => api.get<AdminDashboardDto>("/admin/dashboard") });
}

// ---- languages & levels ----
export function useAdminLanguages() {
  return useQuery({ queryKey: adminKeys.languages, queryFn: () => api.get<AdminLanguageDto[]>("/admin/languages") });
}
export function useSaveLanguage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminLanguageUpsert }) =>
      id ? api.put<AdminLanguageDto>(`/admin/languages/${id}`, body) : api.post<AdminLanguageDto>("/admin/languages", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.languages });
      qc.invalidateQueries({ queryKey: ["languages"] });
    },
  });
}
export function useAdminLevels() {
  return useQuery({ queryKey: adminKeys.levels, queryFn: () => api.get<AdminLevelDto[]>("/admin/levels") });
}
export function useSaveLevel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminLevelUpsert }) =>
      id ? api.put<AdminLevelDto>(`/admin/levels/${id}`, body) : api.post<AdminLevelDto>("/admin/levels", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.levels });
      qc.invalidateQueries({ queryKey: ["languages"] });
    },
  });
}

// ---- learning paths ----
export function useAdminPaths() {
  return useQuery({ queryKey: adminKeys.paths, queryFn: () => api.get<AdminLearningPathDto[]>("/admin/learning-paths") });
}
export function useSavePath() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminLearningPathUpsert }) =>
      id
        ? api.put<AdminLearningPathDto>(`/admin/learning-paths/${id}`, body)
        : api.post<AdminLearningPathDto>("/admin/learning-paths", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.paths }),
  });
}

// ---- courses ----
export function useAdminCourses(pathId?: number) {
  return useQuery({
    queryKey: adminKeys.courses(pathId),
    queryFn: () => api.get<AdminCourseDto[]>("/admin/courses", { query: { pathId } }),
  });
}
export function useSaveCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminCourseUpsert }) =>
      id ? api.put<AdminCourseDto>(`/admin/courses/${id}`, body) : api.post<AdminCourseDto>("/admin/courses", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "courses"] }),
  });
}
export function useReorderCourseLessons() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, lessonIds }: { courseId: number; lessonIds: number[] }) =>
      api.put<void>(`/admin/courses/${courseId}/lessons/order`, { lessonIds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "lessons"] }),
  });
}

/** POST /admin/{learning-paths|courses|lessons}/{id}/{publish|archive|draft} */
export function useChangeStatus(kind: "learning-paths" | "courses" | "lessons") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: StatusAction }) => api.post<unknown>(`/admin/${kind}/${id}/${action}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

// ---- lessons ----
export function useAdminLessons(params: AdminLessonQuery) {
  return useQuery({
    queryKey: adminKeys.lessons(params),
    queryFn: () => api.get<Page<AdminLessonSummaryDto>>("/admin/lessons", { query: { ...params } }),
    placeholderData: keepPreviousData,
  });
}
export function useAdminLesson(id: number) {
  return useQuery({
    queryKey: adminKeys.lesson(id),
    queryFn: () => api.get<AdminLessonDto>(`/admin/lessons/${id}`),
    enabled: Number.isFinite(id),
  });
}
export function useCreateLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminLessonUpsert) => api.post<AdminLessonDto>("/admin/lessons", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "lessons"] }),
  });
}
export function useUpdateLesson(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminLessonUpsert) => api.put<AdminLessonDto>(`/admin/lessons/${id}`, body),
    onSuccess: (lesson) => {
      qc.setQueryData(adminKeys.lesson(id), lesson);
      qc.invalidateQueries({ queryKey: ["admin", "lessons"] });
    },
  });
}

// ---- exercises ----
export function useAdminExercises(lessonId: number) {
  return useQuery({
    queryKey: adminKeys.exercises(lessonId),
    queryFn: () => api.get<AdminQuestionDto[]>(`/admin/lessons/${lessonId}/exercises`),
    enabled: Number.isFinite(lessonId),
  });
}
export function useSaveExercise(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (q: AdminQuestionDto) =>
      q.id
        ? api.put<AdminQuestionDto>(`/admin/exercises/${q.id}`, q)
        : api.post<AdminQuestionDto>(`/admin/lessons/${lessonId}/exercises`, q),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.exercises(lessonId) });
      qc.invalidateQueries({ queryKey: adminKeys.lesson(lessonId) });
    },
  });
}
export function useDeleteExercise(lessonId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/exercises/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.exercises(lessonId) });
      qc.invalidateQueries({ queryKey: adminKeys.lesson(lessonId) });
    },
  });
}

// ---- quizzes ----
export function useAdminQuizzes(courseId?: number) {
  return useQuery({
    queryKey: adminKeys.quizzes(courseId),
    queryFn: () => api.get<AdminQuizDto[]>("/admin/quizzes", { query: { courseId } }),
  });
}
export function useAdminQuiz(id: number) {
  return useQuery({
    queryKey: adminKeys.quiz(id),
    queryFn: () => api.get<AdminQuizDto>(`/admin/quizzes/${id}`),
    enabled: Number.isFinite(id),
  });
}
export function useSaveQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminQuizUpsert }) =>
      id ? api.put<AdminQuizDto>(`/admin/quizzes/${id}`, body) : api.post<AdminQuizDto>("/admin/quizzes", body),
    onSuccess: (quiz) => {
      qc.invalidateQueries({ queryKey: ["admin", "quizzes"] });
      qc.setQueryData(adminKeys.quiz(quiz.id), quiz);
    },
  });
}

// ---- vocabulary ----
export function useAdminVocabulary(params: { q?: string; page?: number; size?: number }) {
  return useQuery({
    queryKey: adminKeys.vocabulary(params),
    queryFn: () => api.get<Page<AdminVocabularyDto>>("/admin/vocabulary", { query: { ...params } }),
    placeholderData: keepPreviousData,
  });
}
export function useSaveVocabulary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AdminVocabularyUpsert }) =>
      id ? api.put<AdminVocabularyDto>(`/admin/vocabulary/${id}`, body) : api.post<AdminVocabularyDto>("/admin/vocabulary", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "vocabulary"] }),
  });
}
export function useDeleteVocabulary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/vocabulary/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "vocabulary"] }),
  });
}

// ---- media ----
export function useAdminMedia(type?: MediaType) {
  return useQuery({
    queryKey: adminKeys.media(type),
    queryFn: () => api.get<MediaDto[]>("/admin/media", { query: { type } }),
  });
}
export function useUploadMedia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, altText }: { file: File; altText?: string }) => {
      const form = new FormData();
      form.append("file", file);
      if (altText) form.append("altText", altText);
      return api.post<MediaDto>("/admin/media", form);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "media"] }),
  });
}
export function useDeleteMedia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/admin/media/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "media"] }),
  });
}

// ---- users ----
export function useAdminUsers(params: AdminUserQuery) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => api.get<Page<AdminUserDto>>("/admin/users", { query: { ...params } }),
    placeholderData: keepPreviousData,
  });
}
export function useAdminUser(id: number) {
  return useQuery({
    queryKey: adminKeys.user(id),
    queryFn: () => api.get<AdminUserDto>(`/admin/users/${id}`),
    enabled: Number.isFinite(id),
  });
}
export function useSetUserActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api.patch<AdminUserDto>(`/admin/users/${id}/active`, { active }),
    onSuccess: (_u, { id }) => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: adminKeys.user(id) });
    },
  });
}
export function useSetUserRoles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, roles }: { id: number; roles: Role[] }) => api.put<AdminUserDto>(`/admin/users/${id}/roles`, { roles }),
    onSuccess: (_u, { id }) => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: adminKeys.user(id) });
    },
  });
}

// ---- AI ----
export function useAdminAiSettings() {
  return useQuery({ queryKey: adminKeys.aiSettings, queryFn: () => api.get<AdminAiSettings>("/admin/ai-settings") });
}
export function useSaveAiSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminAiSettings) => api.put<AdminAiSettings>("/admin/ai-settings", body),
    onSuccess: (s) => {
      qc.setQueryData(adminKeys.aiSettings, s);
      qc.invalidateQueries({ queryKey: ["ai", "status"] });
    },
  });
}
export function useAdminAiUsage() {
  return useQuery({ queryKey: adminKeys.aiUsage, queryFn: () => api.get<AdminAiUsage>("/admin/ai-usage") });
}

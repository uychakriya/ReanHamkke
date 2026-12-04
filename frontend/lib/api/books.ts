import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { AdminBookDto, BookDto, BookUpsert, ContentStatus } from "./types";
import type { StatusAction } from "./admin";

export const bookKeys = {
  list: (language: string) => ["books", { language }] as const,
  detail: (id: number) => ["books", id] as const,
  adminList: (params: AdminBookQuery) => ["admin", "books", params] as const,
  admin: (id: number) => ["admin", "book", id] as const,
};

export type AdminBookQuery = { status?: ContentStatus; q?: string };

// ---- learner (PUBLISHED only) ----
export function useBooks(language = "ko") {
  return useQuery({
    queryKey: bookKeys.list(language),
    queryFn: () => api.get<BookDto[]>("/books", { query: { language } }),
  });
}

export function useBook(id: number) {
  return useQuery({
    queryKey: bookKeys.detail(id),
    queryFn: () => api.get<BookDto>(`/books/${id}`),
    enabled: Number.isFinite(id),
  });
}

// ---- admin ----
export function useAdminBooks(params: AdminBookQuery) {
  return useQuery({
    queryKey: bookKeys.adminList(params),
    queryFn: () => api.get<AdminBookDto[]>("/admin/books", { query: { ...params } }),
  });
}

function invalidateBooks(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["admin", "books"] });
  qc.invalidateQueries({ queryKey: ["admin", "book"] });
  qc.invalidateQueries({ queryKey: ["books"] });
}

export function useSaveBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: BookUpsert }) =>
      id ? api.put<AdminBookDto>(`/admin/books/${id}`, body) : api.post<AdminBookDto>("/admin/books", body),
    onSuccess: () => invalidateBooks(qc),
  });
}

/** POST /admin/books/{id}/{publish|archive|draft} → updated AdminBookDto */
export function useBookStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: StatusAction }) =>
      api.post<AdminBookDto>(`/admin/books/${id}/${action}`),
    onSuccess: () => invalidateBooks(qc),
  });
}

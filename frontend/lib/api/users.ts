import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, tokenStore } from "./client";
import type { ChangePasswordRequest, LanguageDto, UpdateProfileRequest, UserDto, UserLanguageDto } from "./types";

export const userKeys = {
  me: ["users", "me"] as const,
  languages: ["languages"] as const,
  myLanguages: ["users", "me", "languages"] as const,
};

export function useMe(enabled = true) {
  return useQuery({ queryKey: userKeys.me, queryFn: () => api.get<UserDto>("/users/me"), enabled });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => api.put<UserDto>("/users/me", body),
    onSuccess: (user) => {
      qc.setQueryData(userKeys.me, user);
      tokenStore.setUser(user);
      qc.invalidateQueries({ queryKey: ["users", "me", "dashboard"] });
    },
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: (body: ChangePasswordRequest) => api.put<void>("/users/me/password", body) });
}

export function useLanguages() {
  return useQuery({
    queryKey: userKeys.languages,
    queryFn: () => api.get<LanguageDto[]>("/languages", { anonymous: true }),
    staleTime: 5 * 60_000,
  });
}

export function useMyLanguages() {
  return useQuery({ queryKey: userKeys.myLanguages, queryFn: () => api.get<UserLanguageDto[]>("/users/me/languages") });
}

export function useSetCurrentLanguage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { languageCode: string; levelCode: string }) => api.put<UserDto>("/users/me/languages/current", body),
    onSuccess: (user) => {
      qc.setQueryData(userKeys.me, user);
      tokenStore.setUser(user);
      qc.invalidateQueries({ queryKey: userKeys.myLanguages });
      qc.invalidateQueries({ queryKey: ["users", "me", "dashboard"] });
      qc.invalidateQueries({ queryKey: ["learning-paths"] });
    },
  });
}

export function useLogLearningTime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { minutes: number; lessonId?: number }) => api.post<void>("/users/me/learning-time", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users", "me", "dashboard"] }),
  });
}

/** Upload (or replace) the signed-in user's profile photo. */
export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: Blob) => {
      const form = new FormData();
      form.append("file", file, file instanceof File ? file.name : "avatar.jpg");
      return api.put<UserDto>("/users/me/avatar", form);
    },
    onSuccess: (user) => {
      qc.setQueryData(userKeys.me, user);
      tokenStore.setUser(user);
    },
  });
}

export function useRemoveAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<UserDto>("/users/me/avatar"),
    onSuccess: (user) => {
      qc.setQueryData(userKeys.me, user);
      tokenStore.setUser(user);
    },
  });
}

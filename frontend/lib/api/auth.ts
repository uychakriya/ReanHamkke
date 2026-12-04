import { useMutation } from "@tanstack/react-query";
import { api } from "./client";
import type { AuthResponse, LoginRequest, RegisterRequest } from "./types";

export const authApi = {
  login: (body: LoginRequest) => api.post<AuthResponse>("/auth/login", body, { anonymous: true }),
  register: (body: RegisterRequest) => api.post<AuthResponse>("/auth/register", body, { anonymous: true }),
  google: (credential: string) => api.post<AuthResponse>("/auth/google", { credential }, { anonymous: true }),
  logout: (refreshToken: string) => api.post<void>("/auth/logout", { refreshToken }, { anonymous: true }),
  forgotPassword: (email: string) => api.post<void>("/auth/forgot-password", { email }, { anonymous: true }),
  resetPassword: (token: string, newPassword: string) =>
    api.post<void>("/auth/reset-password", { token, newPassword }, { anonymous: true }),
};

export function useForgotPassword() {
  return useMutation({ mutationFn: (email: string) => authApi.forgotPassword(email) });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ token, newPassword }: { token: string; newPassword: string }) =>
      authApi.resetPassword(token, newPassword),
  });
}

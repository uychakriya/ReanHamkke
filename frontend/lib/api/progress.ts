import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { DashboardDto, ProgressDto } from "./types";

export const progressKeys = {
  dashboard: ["users", "me", "dashboard"] as const,
  progress: ["users", "me", "progress"] as const,
};

export function useDashboard() {
  return useQuery({ queryKey: progressKeys.dashboard, queryFn: () => api.get<DashboardDto>("/users/me/dashboard") });
}

export function useProgress() {
  return useQuery({ queryKey: progressKeys.progress, queryFn: () => api.get<ProgressDto>("/users/me/progress") });
}

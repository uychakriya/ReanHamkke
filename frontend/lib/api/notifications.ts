import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { EmailStatus, ReminderRunResult } from "./types";

export function useEmailStatus() {
  return useQuery({
    queryKey: ["admin", "notifications", "email-status"],
    queryFn: () => api.get<EmailStatus>("/admin/notifications/email-status"),
  });
}

export function useSendTestEmail() {
  return useMutation({ mutationFn: () => api.post<{ sentTo: string }>("/admin/notifications/test-email", {}) });
}

export function useSendRemindersNow() {
  return useMutation({ mutationFn: () => api.post<ReminderRunResult>("/admin/notifications/send-reminders", {}) });
}

/** Public: the one-click unsubscribe link in reminder emails. */
export function useUnsubscribe() {
  return useMutation({
    mutationFn: (token: string) => api.post<void>("/notifications/unsubscribe", { token }, { anonymous: true }),
  });
}

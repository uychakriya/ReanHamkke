"use client";

import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import { useEmailStatus, useSendRemindersNow, useSendTestEmail } from "@/lib/api/notifications";

/** "0 0 19 * * *" → "19:00 every day" (falls back to the raw cron for anything else). */
function describeSchedule(cron: string) {
  const m = /^0 (\d{1,2}) (\d{1,2}) \* \* \*$/.exec(cron.trim());
  return m ? `${m[2].padStart(2, "0")}:${m[1].padStart(2, "0")} every day` : cron;
}

export default function AdminNotificationsPage() {
  const status = useEmailStatus();
  const test = useSendTestEmail();
  const run = useSendRemindersNow();
  const s = status.data;

  return (
    <div className="mx-auto max-w-[880px] space-y-6">
      <PageHeader
        title="Email notifications"
        description="Learners get at most one reminder email a day, only when something is waiting: words due, today's goal not reached, or a quiz to retry."
      />

      {status.isLoading ? (
        <CardSkeleton />
      ) : status.isError || !s ? (
        <ErrorState error={status.error} onRetry={() => status.refetch()} />
      ) : (
        <>
          <SectionCard className="space-y-3">
            <div className="flex items-start gap-3">
              {s.configured ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
              ) : (
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
              )}
              <div className="space-y-1">
                <p className="text-[15px] font-bold text-ink">{s.configured ? "Email sending is set up" : "Email sending isn't set up yet"}</p>
                {s.configured ? (
                  <p className="text-[13px] text-text-muted">
                    Emails are sent from <span className="font-bold text-ink">{s.from}</span>. Reminders go out at{" "}
                    <span className="font-bold text-ink">{describeSchedule(s.schedule)}</span> ({s.zone}).
                  </p>
                ) : (
                  <p className="text-[13px] text-text-muted">
                    No email is sent until the backend has mail settings (<code>MAIL_HOST</code>, <code>MAIL_USERNAME</code>,{" "}
                    <code>MAIL_PASSWORD</code>, <code>MAIL_FROM</code>) in <code>backend/.env.local</code>. See “Email notifications” in the README.
                  </p>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard className="space-y-4">
            <div>
              <h2 className="text-[16px] font-bold text-ink">Try it</h2>
              <p className="text-[13px] text-text-muted">
                The test email goes only to you. “Send today&apos;s reminders now” emails every learner who has something waiting and
                hasn&apos;t had a reminder today.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                disabled={!s.configured || test.isPending}
                onClick={() =>
                  test.mutate(undefined, {
                    onSuccess: (r) => toast.success(`Test email sent to ${r.sentTo}`),
                    onError: (e) => toast.error(errorMessage(e)),
                  })
                }
              >
                {test.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Send me a test email
              </Button>
              <Button
                disabled={!s.configured || run.isPending}
                onClick={() =>
                  run.mutate(undefined, {
                    onSuccess: (r) =>
                      toast.success(
                        `Sent ${r.sent} reminder${r.sent === 1 ? "" : "s"} · ${r.skipped} skipped (nothing waiting or already emailed today)` +
                          (r.failed ? ` · ${r.failed} failed` : ""),
                      ),
                    onError: (e) => toast.error(errorMessage(e)),
                  })
                }
              >
                {run.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Send today&apos;s reminders now
              </Button>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}

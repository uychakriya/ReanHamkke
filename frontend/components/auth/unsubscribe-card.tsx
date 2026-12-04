"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUnsubscribe } from "@/lib/api/notifications";
import { AuthCard } from "./auth-card";
import { FormAlert } from "./form-field";

/** Landing page for the "Unsubscribe" link in reminder emails. Asks for one click so link scanners don't unsubscribe people. */
export function UnsubscribeCard() {
  const token = useSearchParams().get("token") ?? "";
  const unsubscribe = useUnsubscribe();
  const [error, setError] = useState<string | null>(token ? null : "This unsubscribe link is incomplete. Open it again from the email.");

  if (unsubscribe.isSuccess) {
    return (
      <AuthCard title="You're unsubscribed" description="You won't get reminder emails from ReanHamkke any more.">
        <p className="text-[13px] text-text-muted">
          Changed your mind? Turn <strong className="text-ink">Email reminders</strong> back on in{" "}
          <Link href="/profile" className="font-bold text-link hover:underline">
            Profile and settings
          </Link>
          .
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Stop reminder emails?" description="You'll stop getting the daily reminder emails. Your lessons and progress stay exactly as they are.">
      <div className="space-y-4">
        <FormAlert message={error} />
        <Button
          size="lg"
          className="w-full"
          disabled={!token || unsubscribe.isPending}
          onClick={() =>
            unsubscribe.mutate(token, {
              onError: () => setError("This unsubscribe link isn't valid. You can turn email reminders off in Profile and settings."),
            })
          }
        >
          {unsubscribe.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Unsubscribe from reminder emails
        </Button>
        <p className="text-center text-[13px]">
          <Link href="/dashboard" className="font-bold text-link hover:underline">
            Keep them and go to my dashboard
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}

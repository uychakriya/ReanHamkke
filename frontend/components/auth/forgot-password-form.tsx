"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useForgotPassword } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/client";
import { AuthCard } from "./auth-card";
import { FormAlert, FormField } from "./form-field";

const schema = z.object({ email: z.email("Enter a valid email address.") });
type Values = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const forgot = useForgotPassword();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await forgot.mutateAsync(email);
      setSentTo(email);
    } catch {
      /* shown via forgot.error */
    }
  });

  const footer = (
    <Link href="/login" className="focus-ring rounded font-bold text-ink hover:underline">
      Back to log in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthCard title="Check your email" footer={footer}>
        <div className="flex gap-3 rounded-xl bg-pale p-4 text-[14px] text-ink" role="status">
          <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            If an account exists for <strong>{sentTo}</strong>, we&apos;ve sent a link to reset your password. The link
            expires after a while, so use it soon.
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Reset your password" description="Enter your email and we'll send you a reset link." footer={footer}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={forgot.error ? errorMessage(forgot.error) : null} />
        <FormField id="email" label="Email" type="email" autoComplete="email" registration={register("email")} error={formState.errors.email} />
        <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}

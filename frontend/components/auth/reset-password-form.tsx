"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CircleCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useResetPassword } from "@/lib/api/auth";
import { AuthCard } from "./auth-card";
import { applyApiErrors } from "./apply-api-errors";
import { FormAlert, FormField } from "./form-field";

const schema = z
  .object({ newPassword: z.string().min(8, "Use at least 8 characters."), confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const reset = useResetPassword();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirm: "" },
  });

  const loginLink = (
    <Link href="/login" className="focus-ring rounded font-bold text-ink hover:underline">
      Back to log in
    </Link>
  );

  if (!token) {
    return (
      <AuthCard title="This link is incomplete" footer={loginLink}>
        <p className="text-[14px] text-text">
          The reset link is missing its token. Open the link from your email again, or{" "}
          <Link href="/forgot-password" className="focus-ring rounded font-bold text-ink hover:underline">
            request a new one
          </Link>
          .
        </p>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <div className="flex gap-3 rounded-xl bg-pale p-4 text-[14px] text-ink" role="status">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>Your password has been changed. You can log in with your new password now.</p>
        </div>
        <Button asChild size="lg" className="mt-5 w-full">
          <Link href="/login">Log in</Link>
        </Button>
      </AuthCard>
    );
  }

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    setFormError(null);
    try {
      await reset.mutateAsync({ token, newPassword });
      setDone(true);
    } catch (e) {
      setFormError(
        applyApiErrors(e, setError, ["newPassword"], {
          400: "This reset link is invalid or has expired. Request a new one.",
          404: "This reset link is invalid or has expired. Request a new one.",
          410: "This reset link has expired. Request a new one.",
        }),
      );
    }
  });

  return (
    <AuthCard title="Choose a new password" footer={loginLink}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={formError} />
        <FormField
          id="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          registration={register("newPassword")}
          error={formState.errors.newPassword}
        />
        <FormField id="confirm" label="Confirm new password" type="password" autoComplete="new-password" registration={register("confirm")} error={formState.errors.confirm} />
        <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}

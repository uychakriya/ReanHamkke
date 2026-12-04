"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { AuthCard } from "./auth-card";
import { applyApiErrors } from "./apply-api-errors";
import { FormAlert, FormField } from "./form-field";
import { GoogleSignIn, OrDivider, googleSignInEnabled } from "./google-sign-in";

const schema = z
  .object({
    displayName: z.string().trim().min(1, "Tell us what to call you.").max(80, "Keep it under 80 characters."),
    email: z.email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function RegisterForm() {
  const { register: signUp } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: "", email: "", password: "", confirm: "" },
  });

  const onSubmit = handleSubmit(async ({ displayName, email, password }) => {
    setFormError(null);
    try {
      await signUp({ displayName, email, password });
    } catch (e) {
      const msg = applyApiErrors(e, setError, ["displayName", "email", "password"], {
        409: "An account with this email already exists. Try logging in instead.",
      });
      setFormError(msg);
    }
  });

  return (
    <AuthCard
      title="Create your account"
      description="Start with the letters and build up, one short lesson at a time."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="focus-ring rounded font-bold text-ink hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={formError} />
        <FormField id="displayName" label="Your name" autoComplete="name" registration={register("displayName")} error={formState.errors.displayName} />
        <FormField id="email" label="Email" type="email" autoComplete="email" registration={register("email")} error={formState.errors.email} />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          registration={register("password")}
          error={formState.errors.password}
        />
        <FormField id="confirm" label="Confirm password" type="password" autoComplete="new-password" registration={register("confirm")} error={formState.errors.confirm} />
        <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {formState.isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      {googleSignInEnabled ? (
        <div className="mt-5 space-y-5">
          <OrDivider />
          <GoogleSignIn onError={setFormError} text="signup_with" />
        </div>
      ) : null}
    </AuthCard>
  );
}

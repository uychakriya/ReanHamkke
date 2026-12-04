"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { AuthCard } from "./auth-card";
import { applyApiErrors } from "./apply-api-errors";
import { FormAlert, FormField } from "./form-field";
import { GoogleSignIn, OrDivider, googleSignInEnabled } from "./google-sign-in";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
type Values = z.infer<typeof schema>;

// Seed accounts for trying the flows locally. Hidden in production builds unless
// NEXT_PUBLIC_DEMO_LOGIN=true.
const showDemoLogin =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_LOGIN === "true";
const DEMO_ACCOUNTS = [
  { label: "Log in as Learner", email: "learner@reanhamkke.dev", password: "Learner123!", Icon: UserRound },
  { label: "Log in as Admin", email: "admin@reanhamkke.dev", password: "Admin123!", Icon: ShieldCheck },
] as const;

export function LoginForm() {
  const { login } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => signIn(values));

  async function signIn(values: Values) {
    setFormError(null);
    try {
      await login(values);
      // RedirectIfAuthenticated sends the user on (respecting ?next=).
    } catch (e) {
      setFormError(
        applyApiErrors(e, setError, ["email", "password"], {
          401: "That email and password don't match an account.",
          403: "This account has been deactivated. Contact an administrator.",
        }),
      );
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      description="Log in to continue your Korean path."
      footer={
        <>
          New to ReanHamkke?{" "}
          <Link href="/register" className="focus-ring rounded font-bold text-ink hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={formError} />
        <FormField id="email" label="Email" type="email" autoComplete="email" registration={register("email")} error={formState.errors.email} />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register("password")}
          error={formState.errors.password}
          labelAction={
            <Link href="/forgot-password" className="focus-ring rounded text-[12px] font-bold text-link hover:underline">
              Forgot password?
            </Link>
          }
        />
        <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {formState.isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
      {showDemoLogin ? (
        <div className="mt-5 space-y-3">
          <OrDivider />
          <p className="text-center text-[12px] text-text-muted">Demo accounts (development only)</p>
          <div className="grid grid-cols-2 gap-3">
            {DEMO_ACCOUNTS.map(({ label, email, password, Icon }) => (
              <Button
                key={email}
                type="button"
                variant="outline"
                disabled={formState.isSubmitting}
                onClick={() => signIn({ email, password })}
              >
                <Icon aria-hidden />
                {label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      {googleSignInEnabled ? (
        <div className="mt-5 space-y-5">
          <OrDivider />
          <GoogleSignIn onError={setFormError} text="continue_with" />
        </div>
      ) : null}
    </AuthCard>
  );
}

import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { RedirectIfAuthenticated } from "@/components/shell/route-guard";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <RedirectIfAuthenticated>
      <RegisterForm />
    </RedirectIfAuthenticated>
  );
}

"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormField({
  id,
  label,
  type = "text",
  autoComplete,
  registration,
  error,
  hint,
  labelAction,
}: {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
  registration: UseFormRegisterReturn;
  error?: FieldError;
  hint?: string;
  labelAction?: React.ReactNode;
}) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  const isPassword = type === "password";
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id} className="text-[13px] font-bold text-ink">
          {label}
        </Label>
        {labelAction}
      </div>
      {isPassword ? (
        <div className="relative">
          <Input
            id={id}
            type={showPassword ? "text" : "password"}
            autoComplete={autoComplete}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="pr-12"
            {...registration}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            aria-controls={id}
            title={showPassword ? "Hide password" : "Show password"}
            className="focus-ring absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-text-muted transition-colors hover:bg-pale hover:text-ink"
          >
            {showPassword ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
          </button>
        </div>
      ) : (
        <Input id={id} type={type} autoComplete={autoComplete} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...registration} />
      )}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-[12px] text-text-muted">
          {hint}
        </p>
      ) : null}
      {error?.message ? (
        <p id={`${id}-error`} className="text-[12px] font-medium text-danger">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-cream-line bg-cream px-3.5 py-2.5 text-[13px] text-amber">
      {message}
    </p>
  );
}

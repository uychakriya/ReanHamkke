"use client";

import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { applyApiErrors } from "@/components/auth/apply-api-errors";
import { FormAlert, FormField } from "@/components/auth/form-field";
import { SectionCard } from "@/components/common/page-header";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { errorMessage } from "@/lib/api/client";
import type { UserDto } from "@/lib/api/types";
import {
  useChangePassword,
  useLanguages,
  useMyLanguages,
  useRemoveAvatar,
  useSetCurrentLanguage,
  useUpdateProfile,
  useUploadAvatar,
} from "@/lib/api/users";
import { UserAvatar } from "@/components/common/user-avatar";
import { formatDate } from "@/lib/format";

function SectionTitle({ id, children, description }: { id: string; children: React.ReactNode; description?: string }) {
  return (
    <div className="mb-5">
      <h2 id={id} className="text-[18px] font-bold text-ink">
        {children}
      </h2>
      {description ? <p className="mt-1 text-[13px] text-text-muted">{description}</p> : null}
    </div>
  );
}

// ---------- Profile photo ----------
const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const PHOTO_SIZE = 512;

/** Crops the picture to a centred square and resizes it to 512×512 JPEG, so big phone photos upload fast. */
async function squarePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process this image.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("Your browser couldn't process this image.");
  return blob;
}

export function PhotoSection({ user }: { user: UserDto }) {
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = upload.isPending || remove.isPending;

  const onPick = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError(null);
    if (!PHOTO_TYPES.includes(file.type)) {
      setError("Use a PNG, JPEG or WebP image.");
      return;
    }
    try {
      const blob = await squarePhoto(file);
      await upload.mutateAsync(blob);
      toast.success("Profile photo updated");
    } catch (e) {
      setError(errorMessage(e, "Couldn't upload that photo. Try another image."));
    }
  };

  return (
    <SectionCard aria-labelledby="photo-title">
      <SectionTitle id="photo-title" description="Shown in the top bar and to your teachers. A square photo of your face works best.">
        Profile photo
      </SectionTitle>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <UserAvatar name={user.displayName} url={user.avatarUrl} size={96} className="border-4 border-surface shadow-card" />
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => input.current?.click()}>
              {upload.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {user.avatarUrl ? "Change photo" : "Upload photo"}
            </Button>
            {user.avatarUrl ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  remove.mutate(undefined, {
                    onSuccess: () => toast.success("Profile photo removed"),
                    onError: (e) => setError(errorMessage(e)),
                  })
                }
              >
                {remove.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Remove
              </Button>
            ) : null}
          </div>
          <p className="text-[12px] text-text-muted">PNG, JPEG or WebP. We crop it to a square for you.</p>
          <FormAlert message={error} />
        </div>
        <input
          ref={input}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void onPick(e.target.files?.[0])}
        />
      </div>
    </SectionCard>
  );
}

// ---------- Profile ----------
const profileSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(80, "Keep it under 80 characters."),
  dailyGoalMinutes: z
    .number({ error: "Enter a number of minutes." })
    .int("Use whole minutes.")
    .min(5, "The daily goal is at least 5 minutes.")
    .max(120, "The daily goal is at most 120 minutes."),
  notificationsEnabled: z.boolean(),
  emailNotificationsEnabled: z.boolean(),
});
type ProfileValues = z.infer<typeof profileSchema>;

export function ProfileSection({ user }: { user: UserDto }) {
  const update = useUpdateProfile();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, control, setError, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: user.displayName,
      dailyGoalMinutes: user.dailyGoalMinutes,
      notificationsEnabled: user.notificationsEnabled,
      emailNotificationsEnabled: user.emailNotificationsEnabled,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await update.mutateAsync(values);
      toast.success("Profile saved");
    } catch (e) {
      setFormError(applyApiErrors(e, setError, ["displayName", "dailyGoalMinutes", "notificationsEnabled", "emailNotificationsEnabled"]));
    }
  });

  return (
    <SectionCard aria-labelledby="profile-title">
      <SectionTitle id="profile-title" description="How you appear in the app and how much you aim to study each day.">
        Profile
      </SectionTitle>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={formError} />
        <FormField id="displayName" label="Display name" autoComplete="nickname" registration={register("displayName")} error={formState.errors.displayName} />
        <FormField
          id="dailyGoalMinutes"
          label="Daily goal (minutes)"
          type="number"
          hint="Between 5 and 120 minutes. Your dashboard ring tracks it."
          registration={register("dailyGoalMinutes", { valueAsNumber: true })}
          error={formState.errors.dailyGoalMinutes}
        />
        <Controller
          control={control}
          name="notificationsEnabled"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-xl bg-pale px-4 py-3">
              <div>
                <Label htmlFor="notificationsEnabled" className="text-[13px] font-bold text-ink">
                  Reminders in the app
                </Label>
                <p id="notifications-hint" className="text-[12px] text-text-muted">
                  Show reminders under the bell at the top of the page.
                </p>
              </div>
              <Switch
                id="notificationsEnabled"
                checked={field.value}
                onCheckedChange={field.onChange}
                aria-describedby="notifications-hint"
              />
            </div>
          )}
        />
        <Controller
          control={control}
          name="emailNotificationsEnabled"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-xl bg-pale px-4 py-3">
              <div>
                <Label htmlFor="emailNotificationsEnabled" className="text-[13px] font-bold text-ink">
                  Email reminders
                </Label>
                <p id="email-notifications-hint" className="text-[12px] text-text-muted">
                  At most one email a day to {user.email}, only when words are due, today&apos;s goal isn&apos;t reached or a quiz is waiting for a retry.
                </p>
              </div>
              <Switch
                id="emailNotificationsEnabled"
                checked={field.value}
                onCheckedChange={field.onChange}
                aria-describedby="email-notifications-hint"
              />
            </div>
          )}
        />
        <Button type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Save profile
        </Button>
      </form>
    </SectionCard>
  );
}

// ---------- Language ----------
export function LanguageSection({ user }: { user: UserDto }) {
  const languages = useLanguages();
  const mine = useMyLanguages();
  const setCurrent = useSetCurrentLanguage();
  const [languageCode, setLanguageCode] = useState(user.currentLanguageCode ?? "");
  const [levelCode, setLevelCode] = useState(user.currentLevelCode ?? "");

  const selectedLanguage = languages.data?.find((l) => l.code === languageCode);
  const levels = [...(selectedLanguage?.levels ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  const current = mine.data?.find((l) => l.current);
  const unchanged = languageCode === (user.currentLanguageCode ?? "") && levelCode === (user.currentLevelCode ?? "");

  const save = async () => {
    try {
      await setCurrent.mutateAsync({ languageCode, levelCode });
      toast.success("Learning language updated");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <SectionCard aria-labelledby="language-title">
      <SectionTitle id="language-title" description="Your dashboard, paths and AI Tutor context follow this choice.">
        Learning language
      </SectionTitle>
      {languages.isPending ? (
        <div className="space-y-3" aria-hidden>
          <Skeleton className="h-11 bg-pale" />
          <Skeleton className="h-11 bg-pale" />
        </div>
      ) : languages.isError ? (
        <ErrorState error={languages.error} onRetry={() => languages.refetch()} />
      ) : languages.data.length === 0 ? (
        <p className="text-[14px] text-text-muted">No languages are available yet. An administrator needs to add one.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-[14px] text-text">
            Currently learning:{" "}
            <strong className="text-ink">
              {current ? (
                <>
                  {current.languageName} · {current.levelName}
                </>
              ) : (
                "not chosen yet"
              )}
            </strong>
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="language" className="text-[13px] font-bold text-ink">
                Language
              </Label>
              <Select
                value={languageCode}
                onValueChange={(v) => {
                  setLanguageCode(v);
                  const first = languages.data.find((l) => l.code === v)?.levels.slice().sort((a, b) => a.orderIndex - b.orderIndex)[0];
                  setLevelCode(first?.code ?? "");
                }}
              >
                <SelectTrigger id="language" className="h-11 w-full rounded-xl bg-surface">
                  <SelectValue placeholder="Choose a language" />
                </SelectTrigger>
                <SelectContent>
                  {languages.data.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.name} <span lang={l.code}>{l.nativeName}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="level" className="text-[13px] font-bold text-ink">
                Level
              </Label>
              <Select value={levelCode} onValueChange={setLevelCode} disabled={!selectedLanguage}>
                <SelectTrigger id="level" className="h-11 w-full rounded-xl bg-surface">
                  <SelectValue placeholder="Choose a level" />
                </SelectTrigger>
                <SelectContent>
                  {levels.map((lv) => (
                    <SelectItem key={lv.code} value={lv.code}>
                      {lv.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={save} disabled={!languageCode || !levelCode || unchanged || setCurrent.isPending}>
            {setCurrent.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            Save learning language
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

// ---------- Password ----------
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords don't match." })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one.",
  });
type PasswordValues = z.infer<typeof passwordSchema>;

export function PasswordSection() {
  const change = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(null);
    try {
      await change.mutateAsync({ currentPassword, newPassword });
      reset();
      toast.success("Password changed");
    } catch (e) {
      setFormError(
        applyApiErrors(e, setError, ["currentPassword", "newPassword"], {
          400: "Your current password is incorrect, or the new one doesn't meet the rules.",
          401: "Your current password is incorrect.",
        }),
      );
    }
  });

  return (
    <SectionCard aria-labelledby="password-title">
      <SectionTitle id="password-title">Change password</SectionTitle>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={formError} />
        <FormField
          id="currentPassword"
          label="Current password"
          type="password"
          autoComplete="current-password"
          registration={register("currentPassword")}
          error={formState.errors.currentPassword}
        />
        <FormField
          id="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          registration={register("newPassword")}
          error={formState.errors.newPassword}
        />
        <FormField id="confirmNew" label="Confirm new password" type="password" autoComplete="new-password" registration={register("confirm")} error={formState.errors.confirm} />
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Change password
        </Button>
      </form>
    </SectionCard>
  );
}

// ---------- Account ----------
export function AccountSection({ user }: { user: UserDto }) {
  return (
    <SectionCard aria-labelledby="account-title">
      <SectionTitle id="account-title">Account</SectionTitle>
      <dl className="divide-y divide-sky text-[14px]">
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-text-muted">Email</dt>
          <dd className="truncate font-bold text-ink">{user.email}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-text-muted">Role</dt>
          <dd className="font-bold text-ink">{user.roles.map((r) => (r === "ADMIN" ? "Admin" : "Learner")).join(", ")}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-text-muted">Member since</dt>
          <dd className="font-bold text-ink">{formatDate(user.createdAt, { year: "numeric", month: "long", day: "numeric" })}</dd>
        </div>
      </dl>
    </SectionCard>
  );
}

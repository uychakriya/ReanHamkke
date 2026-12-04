"use client";

import Link from "next/link";

import { zodResolver } from "@hookform/resolvers/zod";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Field, NativeSelect } from "@/components/admin/fields";
import { PageHeader, SectionCard } from "@/components/common/page-header";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAdminAiSettings, useAdminAiUsage, useSaveAiSettings } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/client";
import { useAiStatus } from "@/lib/api/tutor";
import type { AdminAiSettings } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const schema = z.object({
  provider: z.string().trim().min(1, "Provider is required"),
  model: z.string().trim(),
  enabled: z.boolean(),
  features: z.object({ explain: z.boolean(), translate: z.boolean(), correctWriting: z.boolean(), examples: z.boolean() }),
  rateLimitPerMinute: z.number({ message: "Enter a number" }).int().min(1, "At least 1").max(1000),
});

const FEATURES: { key: keyof AdminAiSettings["features"]; label: string; help: string }[] = [
  { key: "explain", label: "Explain and simplify", help: "Explain grammar, words and sentences from the lesson." },
  { key: "translate", label: "Translate", help: "Translate selected text and break it down." },
  { key: "correctWriting", label: "Correct writing", help: "Give feedback on learners' writing answers." },
  { key: "examples", label: "Extra examples", help: "Generate additional examples, labelled as AI-generated." },
];

const PROVIDERS = [
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai-compatible", label: "OpenAI-compatible (e.g. vLLM)" },
  { value: "dev-adapter", label: "Development adapter (no AI model)" },
];

/** Known providers, plus the saved value if it's something else, so it's never silently changed. */
function providerOptions(current: string) {
  return PROVIDERS.some((p) => p.value === current) || !current ? PROVIDERS : [...PROVIDERS, { value: current, label: current }];
}

function SettingsForm({ settings }: { settings: AdminAiSettings }) {
  const save = useSaveAiSettings();
  const { register, handleSubmit, formState, reset } = useForm<AdminAiSettings>({ resolver: zodResolver(schema), defaultValues: settings });
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={handleSubmit((v) =>
        save.mutate(v, {
          onSuccess: (s) => {
            reset(s);
            toast.success("AI settings saved");
          },
          onError: (err) => toast.error(errorMessage(err)),
        }),
      )}
    >
      <label className="flex items-center gap-2 text-[14px] font-bold text-ink">
        <input type="checkbox" className="size-4 accent-brand" {...register("enabled")} />
        AI Tutor enabled for learners
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Provider" htmlFor="ai-provider" error={e.provider?.message} hint="The AI service that answers learners.">
          <NativeSelect id="ai-provider" {...register("provider")}>
            {providerOptions(settings.provider).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Model" htmlFor="ai-model" error={e.model?.message} hint="Leave empty for the provider's default.">
          <Input id="ai-model" placeholder="Provider default" {...register("model")} />
        </Field>
        <Field label="Rate limit" htmlFor="ai-rate" error={e.rateLimitPerMinute?.message} hint="Questions per learner, per minute.">
          <Input id="ai-rate" type="number" min={1} {...register("rateLimitPerMinute", { valueAsNumber: true })} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-[13px] font-bold text-ink">Features</legend>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f.key}>
              <label className="flex items-start gap-2 rounded-xl border border-sky p-3 text-[14px] text-ink">
                <input type="checkbox" className="mt-0.5 size-4 accent-brand" {...register(`features.${f.key}`)} />
                <span>
                  <span className="font-bold">{f.label}</span>
                  <span className="block text-[12px] text-text-muted">{f.help}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="text-[12px] text-text-muted">API keys are configured through server environment variables, never here.</p>
      <Button type="submit" size="lg" disabled={save.isPending || !formState.isDirty}>
        {save.isPending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}

export default function AdminAiPage() {
  const settings = useAdminAiSettings();
  const usage = useAdminAiUsage();
  const status = useAiStatus();

  return (
    <div>
      <PageHeader title="AI configuration" description="The AI Tutor only explains existing lesson content. It never writes official lessons." />
      {status.data?.devAdapter ? (
        <div role="note" className="mb-6 rounded-2xl border border-cream-line bg-cream p-4 text-[14px] text-amber">
          No LLM is configured: the AI service is running the <strong>development adapter</strong>. Replies say so, and learners see a note.
        </div>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <SectionCard>
          <h2 className="mb-4 text-[17px] font-bold text-ink">Provider and features</h2>
          {settings.isLoading ? (
            <CardSkeleton lines={5} className="border-0 p-0" />
          ) : settings.isError ? (
            <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
          ) : settings.data ? (
            <SettingsForm settings={settings.data} />
          ) : null}
        </SectionCard>
        <SectionCard>
          <h2 className="text-[17px] font-bold text-ink">Usage</h2>
          {usage.isLoading ? (
            <CardSkeleton lines={4} className="mt-3 border-0 p-0" />
          ) : usage.isError ? (
            <ErrorState error={usage.error} onRetry={() => usage.refetch()} className="mt-3" />
          ) : usage.data ? (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[13px] text-text">Last 7 days</dt>
                  <dd className="text-[28px] font-bold text-ink tabular-nums">{usage.data.requests7d}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-text">Today</dt>
                  <dd className="text-[28px] font-bold text-ink tabular-nums">{usage.data.requestsToday}</dd>
                </div>
              </dl>
              {usage.data.byDay.length > 0 ? (
                <div className="mt-4 h-40" role="img" aria-label={`Requests per day: ${usage.data.byDay.map((d) => `${formatDate(d.date)} ${d.count}`).join(", ")}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={usage.data.byDay.map((d) => ({ ...d, label: formatDate(d.date) }))}>
                      <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--rh-sky)" }} tick={{ fill: "var(--rh-text-muted)", fontSize: 11 }} />
                      <YAxis hide allowDecimals={false} />
                      <Tooltip cursor={{ fill: "var(--rh-pale)" }} contentStyle={{ borderRadius: 12, borderColor: "var(--rh-sky)" }} />
                      <Bar dataKey="count" name="Requests" fill="var(--rh-sky)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}
              <h3 className="mt-5 mb-2 text-[13px] font-bold text-ink">Most-asked lessons</h3>
              {usage.data.topLessons.length === 0 ? (
                <EmptyState title="No tutor requests yet" className="py-6" />
              ) : (
                <ol className="space-y-1.5 text-[14px]">
                  {usage.data.topLessons.map((l) => (
                    <li key={l.lessonId} className="flex justify-between gap-3">
                      <Link href={`/admin/lessons/${l.lessonId}`} lang="ko" className="focus-ring truncate rounded text-ink hover:underline">
                        {l.title}
                      </Link>
                      <span className="font-bold text-ink tabular-nums">{l.count}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}
        </SectionCard>
      </div>
    </div>
  );
}

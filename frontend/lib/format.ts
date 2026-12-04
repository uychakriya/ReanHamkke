import type { Skill } from "./api/types";

export const SKILL_LABEL: Record<Skill, { en: string; ko: string }> = {
  GRAMMAR: { en: "Grammar", ko: "문법" },
  VOCABULARY: { en: "Vocabulary", ko: "어휘" },
  READING: { en: "Reading", ko: "읽기" },
  LISTENING: { en: "Listening", ko: "듣기" },
  SPEAKING: { en: "Speaking", ko: "말하기" },
  WRITING: { en: "Writing", ko: "쓰기" },
  PRONUNCIATION: { en: "Pronunciation", ko: "발음" },
};

export const SKILLS = Object.keys(SKILL_LABEL) as Skill[];

export function formatMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", opts);
}

export function formatDateTime(iso: string) {
  return formatDate(iso, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function pluralize(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

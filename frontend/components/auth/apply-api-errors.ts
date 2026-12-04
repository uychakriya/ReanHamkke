import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { errorMessage, isApiError } from "@/lib/api/client";

/** Maps ApiError.fieldErrors onto form fields; returns a message for the form-level alert. */
export function applyApiErrors<T extends FieldValues>(
  e: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
  overrides: Partial<Record<number, string>> = {},
): string {
  if (isApiError(e)) {
    let mapped = 0;
    for (const fe of e.fieldErrors) {
      if ((fields as readonly string[]).includes(fe.field)) {
        setError(fe.field as Path<T>, { type: "server", message: fe.message });
        mapped++;
      }
    }
    if (overrides[e.status]) return overrides[e.status] as string;
    if (mapped > 0) return "Please fix the highlighted fields.";
  }
  return errorMessage(e);
}

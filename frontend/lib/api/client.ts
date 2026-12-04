import type { ApiError, AuthResponse } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1").replace(/\/$/, "");

const ACCESS_KEY = "rh.accessToken";
const REFRESH_KEY = "rh.refreshToken";
const USER_KEY = "rh.user";

/**
 * Token storage. Tokens are kept in localStorage for now; moving the refresh
 * token to an httpOnly cookie is a planned hardening step (see README).
 */
export const tokenStore = {
  get access(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(ACCESS_KEY);
  },
  get refresh(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(REFRESH_KEY);
  },
  set(auth: Pick<AuthResponse, "accessToken" | "refreshToken" | "user">) {
    window.localStorage.setItem(ACCESS_KEY, auth.accessToken);
    window.localStorage.setItem(REFRESH_KEY, auth.refreshToken);
    window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
    notify();
  },
  setUser(user: AuthResponse["user"]) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    notify();
  },
  get user(): AuthResponse["user"] | null {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthResponse["user"];
    } catch {
      return null;
    }
  },
  clear() {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
    window.localStorage.removeItem(USER_KEY);
    notify();
  },
};

type Listener = () => void;
const listeners = new Set<Listener>();
function notify() {
  listeners.forEach((l) => l());
}
export function onAuthChange(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Error thrown for every non-2xx response, carrying the contract's ApiError body. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiError;
  constructor(body: ApiError) {
    super(body.message || body.error || `Request failed (${body.status})`);
    this.name = "ApiRequestError";
    this.status = body.status;
    this.body = body;
  }
  get code() {
    return this.body.error;
  }
  get fieldErrors() {
    return this.body.fieldErrors ?? [];
  }
}

export function isApiError(e: unknown): e is ApiRequestError {
  return e instanceof ApiRequestError;
}

/** Human-readable message for any thrown value. */
export function errorMessage(e: unknown, fallback = "Something went wrong. Please try again."): string {
  if (isApiError(e)) {
    if (e.status === 0) return e.message;
    return e.message || fallback;
  }
  if (e instanceof Error) return e.message || fallback;
  return fallback;
}

async function parseError(res: Response, path: string): Promise<ApiRequestError> {
  let body: Partial<ApiError> = {};
  try {
    body = (await res.json()) as Partial<ApiError>;
  } catch {
    /* non-JSON error body */
  }
  // Keep any extra fields the backend adds (e.g. `prerequisites` on 423 LESSON_LOCKED).
  return new ApiRequestError({
    ...body,
    status: body.status ?? res.status,
    error: body.error ?? res.statusText ?? "ERROR",
    message: body.message ?? `Request failed with status ${res.status}`,
    path: body.path ?? path,
    timestamp: body.timestamp ?? new Date().toISOString(),
    fieldErrors: body.fieldErrors,
  });
}

// ---- single-flight refresh ----
let refreshInFlight: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = tokenStore.refresh;
  if (!refreshToken) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          tokenStore.clear();
          return false;
        }
        const auth = (await res.json()) as AuthResponse;
        tokenStore.set(auth);
        return true;
      } catch {
        return false;
      } finally {
        // release on next tick so concurrent awaiters all see the same result
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      }
    })();
  }
  return refreshInFlight;
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Skip the Authorization header (public endpoints). */
  anonymous?: boolean;
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | null | undefined>;
};

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const url = `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export async function apiFetch<T>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  const token = opts.anonymous ? null : tokenStore.access;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiRequestError({
      status: 0,
      error: "NETWORK_ERROR",
      message: "Can't reach the ReanHamkke server. Check your connection and try again.",
      path,
      timestamp: new Date().toISOString(),
    });
  }

  if (res.status === 401 && !opts.anonymous && !retried && tokenStore.refresh) {
    const ok = await refreshTokens();
    if (ok) return apiFetch<T>(path, opts, true);
  }
  if (res.status === 401 && !opts.anonymous) {
    tokenStore.clear();
  }

  if (!res.ok) throw await parseError(res, path);
  if (res.status === 204 || res.status === 202) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) => apiFetch<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiFetch<T>(path, { ...opts, method: "POST", body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiFetch<T>(path, { ...opts, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiFetch<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiFetch<T>(path, { ...opts, method: "DELETE" }),
};

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/lib/api/auth";
import { api, onAuthChange, tokenStore } from "@/lib/api/client";
import type { LoginRequest, RegisterRequest, UserDto } from "@/lib/api/types";

type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  status: AuthStatus;
  user: UserDto | null;
  isAdmin: boolean;
  login: (body: LoginRequest) => Promise<UserDto>;
  register: (body: RegisterRequest) => Promise<UserDto>;
  loginWithGoogle: (credential: string) => Promise<UserDto>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function subscribe(callback: () => void) {
  const off = onAuthChange(callback);
  window.addEventListener("storage", callback);
  return () => {
    off();
    window.removeEventListener("storage", callback);
  };
}

// Raw JSON string is stable by value, so it is a safe external-store snapshot.
const getSnapshot = () => (tokenStore.access ? (window.localStorage.getItem("rh.user") ?? "") : "");
const getServerSnapshot = () => null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const user = useMemo<UserDto | null>(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserDto;
    } catch {
      return null;
    }
  }, [raw]);

  const status: AuthStatus = raw === null ? "loading" : user ? "authenticated" : "anonymous";

  // Refresh the cached user once per session so role/profile changes are picked up.
  const hasUser = Boolean(user);
  useEffect(() => {
    if (!hasUser) return;
    let cancelled = false;
    api
      .get<UserDto>("/users/me")
      .then((fresh) => {
        if (!cancelled && fresh) tokenStore.setUser(fresh);
      })
      .catch(() => {
        /* 401 handling (refresh / clear) lives in the client */
      });
    return () => {
      cancelled = true;
    };
  }, [hasUser]);

  const login = useCallback(
    async (body: LoginRequest) => {
      const auth = await authApi.login(body);
      qc.clear();
      tokenStore.set(auth);
      return auth.user;
    },
    [qc],
  );

  const register = useCallback(
    async (body: RegisterRequest) => {
      const auth = await authApi.register(body);
      qc.clear();
      tokenStore.set(auth);
      return auth.user;
    },
    [qc],
  );

  const loginWithGoogle = useCallback(
    async (credential: string) => {
      const auth = await authApi.google(credential);
      qc.clear();
      tokenStore.set(auth);
      return auth.user;
    },
    [qc],
  );

  const logout = useCallback(async () => {
    const refresh = tokenStore.refresh;
    try {
      if (refresh) await authApi.logout(refresh);
    } catch {
      /* logging out locally is enough if the server is unreachable */
    } finally {
      tokenStore.clear();
      qc.clear();
    }
  }, [qc]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, isAdmin: Boolean(user?.roles.includes("ADMIN")), login, register, loginWithGoogle, logout }),
    [status, user, login, register, loginWithGoogle, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

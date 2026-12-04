"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { isApiError } from "@/lib/api/client";
import { useTheme } from "@/lib/theme";

/** OAuth 2.0 Web client id. When unset, Sign in with Google is hidden (the backend also reports it as not set up). */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

// Minimal typing for the Google Identity Services script (https://accounts.google.com/gsi/client).
type CredentialResponse = { credential: string };
type GoogleId = {
  initialize: (opts: { client_id: string; callback: (r: CredentialResponse) => void; ux_mode?: "popup" }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, string | number>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

export const googleSignInEnabled = CLIENT_ID.length > 0;

function messageFor(e: unknown): string {
  if (isApiError(e)) {
    switch (e.code) {
      case "GOOGLE_EMAIL_UNVERIFIED":
        return "Your Google account's email isn't verified yet. Verify it with Google, then try again.";
      case "ACCOUNT_DISABLED":
        return "This account has been deactivated. Contact an administrator.";
      case "GOOGLE_NOT_CONFIGURED":
        return "Sign in with Google isn't set up on the server yet.";
      case "NETWORK_ERROR":
        return "Can't reach the ReanHamkke server. Check your connection and try again.";
      default:
        return "Google sign-in didn't work. Please try again.";
    }
  }
  return "Google sign-in didn't work. Please try again.";
}

/**
 * Google's official "Continue with Google" button (Google Identity Services). On success the ID token is
 * sent to POST /auth/google, which verifies it and returns our own tokens.
 */
export function GoogleSignIn({ onError, text = "continue_with" }: { onError: (message: string | null) => void; text?: "continue_with" | "signup_with" | "signin_with" }) {
  const { loginWithGoogle } = useAuth();
  const { resolvedTheme } = useTheme();
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(() => typeof window !== "undefined" && Boolean(window.google?.accounts?.id));
  const [busy, setBusy] = useState(false);

  const onCredential = useCallback(
    async ({ credential }: CredentialResponse) => {
      onError(null);
      setBusy(true);
      try {
        await loginWithGoogle(credential);
        // RedirectIfAuthenticated sends the user on (respecting ?next=).
      } catch (e) {
        onError(messageFor(e));
      } finally {
        setBusy(false);
      }
    },
    [loginWithGoogle, onError],
  );

  useEffect(() => {
    const el = slot.current;
    const gid = window.google?.accounts?.id;
    if (!ready || !el || !gid || !CLIENT_ID) return;
    gid.initialize({ client_id: CLIENT_ID, callback: onCredential, ux_mode: "popup" });
    el.replaceChildren();
    gid.renderButton(el, {
      type: "standard",
      theme: resolvedTheme === "dark" ? "filled_black" : "outline",
      size: "large",
      shape: "pill",
      text,
      logo_alignment: "center",
      width: Math.min(400, Math.max(200, Math.round(el.getBoundingClientRect().width))),
    });
  }, [ready, onCredential, resolvedTheme, text]);

  if (!CLIENT_ID) return null;

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div className="flex min-h-11 w-full justify-center" aria-busy={busy}>
        <div ref={slot} className="flex w-full justify-center" />
        {!ready ? <span className="text-[13px] text-text-muted">Loading Google sign-in…</span> : null}
      </div>
    </>
  );
}

/** "or" divider shown between the email form and the Google button. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-[12px] text-text-muted" role="separator" aria-label="or">
      <span className="h-px flex-1 bg-sky" />
      or
      <span className="h-px flex-1 bg-sky" />
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { EnvelopeSimple, PaperPlaneTilt } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { primary } from "@/components/listing-ui";
import { Spinner } from "@/components/states";
import { api, SIGN_UP_HREF } from "@/lib/sawa/client";
import { errorMessage, useSession } from "@/lib/sawa/hooks";
import { safeNext } from "@/lib/sawa/redirect";

export const authCard = "card-surface mx-auto grid w-full max-w-md gap-5 p-5 sm:p-6";
const linkClass = "font-medium text-(--brand) underline underline-offset-2 hover:text-(--brand-ink)";

/** Errors from the reset-link route (?error=…). */
const linkErrors: Record<string, string> = {
  "reset-link": "This password reset link is invalid or has expired. Request a new one below.",
};

function friendly(e: unknown): string {
  const msg = errorMessage(e);
  if (/invalid login credentials/i.test(msg)) return "Email or password is wrong.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first – open the link we sent you.";
  return msg;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { loading, signedIn } = useSession();
  const [mode, setMode] = useState<"login" | "reset">(params.get("error") ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkErrors[params.get("error") ?? ""] ?? "");
  const [resetSentTo, setResetSentTo] = useState("");

  // Already signed in (or just signed in) → leave the login page.
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  async function logIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setBusy(true);
    setError("");
    try {
      await api.signIn(email.trim(), password);
      router.replace(next); // useSession also redirects once the auth change arrives
    } catch (e) {
      setError(friendly(e));
      setBusy(false);
    }
  }

  async function sendReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.sendPasswordReset(email.trim(), `${window.location.origin}/reset-password/confirm`);
      setResetSentTo(email.trim());
    } catch (e) {
      setError(friendly(e));
    } finally {
      setBusy(false);
    }
  }

  function switchMode(to: "login" | "reset") {
    setMode(to);
    setError("");
    setResetSentTo("");
  }

  if (loading || signedIn) {
    return (
      <div className="grid place-items-center py-16 text-muted-foreground" role="status">
        <Spinner className="size-6" />
        <span className="sr-only">{signedIn ? "Signed in, redirecting…" : "Checking login…"}</span>
      </div>
    );
  }

  if (mode === "reset" && resetSentTo) {
    return (
      <section className={authCard} role="status">
        <span className="grid size-12 place-items-center rounded-full bg-(--brand-tint) text-(--brand)">
          <EnvelopeSimple weight="duotone" aria-hidden="true" className="size-6" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          If an account exists for {resetSentTo}, we sent a link to set a new password. Open it in this browser.
        </p>
        <button type="button" className={`justify-self-start text-sm ${linkClass}`} onClick={() => switchMode("login")}>
          Back to log in
        </button>
      </section>
    );
  }

  if (mode === "reset") {
    return (
      <form onSubmit={sendReset} className={authCard} aria-labelledby="reset-title">
        <div className="grid gap-1">
          <h1 id="reset-title" className="text-2xl font-semibold tracking-tight">Reset your password</h1>
          <p className="text-sm text-muted-foreground">Enter your login email and we’ll send you a link to set a new password.</p>
        </div>
        <label className="grid gap-1 text-sm">
          Email
          <Input className="h-9" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <Button className={`h-10 ${primary}`} disabled={busy} type="submit">
            {busy ? <><Spinner /> Sending…</> : <><PaperPlaneTilt weight="duotone" aria-hidden="true" /> Send reset link</>}
          </Button>
          <button type="button" className={`text-sm ${linkClass}`} onClick={() => switchMode("login")}>Back to log in</button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={logIn} className={authCard} aria-labelledby="login-title">
      <h1 id="login-title" className="text-2xl font-semibold tracking-tight">Log in</h1>
      <label className="grid gap-1 text-sm">
        Email
        <Input className="h-9" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div className="grid gap-1 text-sm">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="login-password">Password</label>
          <button type="button" className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => switchMode("reset")}>
            Forgot password?
          </button>
        </div>
        <Input className="h-9" id="login-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <Button className={`h-10 justify-self-start ${primary}`} disabled={busy} type="submit">
        {busy && <Spinner />} {busy ? "Logging in…" : "Log in"}
      </Button>
      <p className="border-t pt-4 text-sm text-muted-foreground">
        New to Sawa? <Link className={linkClass} href={SIGN_UP_HREF}>Register clinic</Link>
      </p>
    </form>
  );
}

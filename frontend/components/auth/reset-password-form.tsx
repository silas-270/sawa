"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FloppyDisk } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { primary } from "@/components/listing-ui";
import { EmptyState, Spinner } from "@/components/states";
import { authCard } from "@/components/auth/login-form";
import { api } from "@/lib/sawa/client";
import { errorMessage, useSession } from "@/lib/sawa/hooks";
import { AFTER_LOGIN } from "@/lib/sawa/redirect";

/** Reached via /reset-password/confirm (mail link → session). Sets a new password for the signed-in user. */
export function ResetPasswordForm() {
  const router = useRouter();
  const { loading, signedIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password"));
    if (password !== String(fields.get("confirm"))) {
      setError("The two passwords don’t match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.updateCredentials({ password });
      router.replace(AFTER_LOGIN);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-16 text-muted-foreground" role="status">
        <Spinner className="size-6" />
        <span className="sr-only">Checking reset link…</span>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <EmptyState
        className="mx-auto w-full max-w-md"
        title="Reset link expired"
        action={<Link href="/login?error=reset-link" className="font-medium text-(--brand) underline underline-offset-2">Request a new link</Link>}
      >
        Open the link from the email in the same browser where you requested it, or request a new one.
      </EmptyState>
    );
  }

  return (
    <form onSubmit={save} className={authCard} aria-labelledby="new-password-title">
      <div className="grid gap-1">
        <h1 id="new-password-title" className="text-2xl font-semibold tracking-tight">Set a new password</h1>
        <p className="text-sm text-muted-foreground">You’ll stay logged in on this device.</p>
      </div>
      <label className="grid gap-1 text-sm">
        New password
        <Input className="h-9" name="password" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      <label className="grid gap-1 text-sm">
        Repeat new password
        <Input className="h-9" name="confirm" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <Button className={`h-10 justify-self-start ${primary}`} disabled={busy} type="submit">
        {busy ? <><Spinner /> Saving…</> : <><FloppyDisk weight="duotone" aria-hidden="true" /> Save password</>}
      </Button>
    </form>
  );
}

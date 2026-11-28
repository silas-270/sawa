"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { LocationField } from "@/components/location-field";
import { Button } from "@/components/ui/button";
import { primary } from "@/components/listing-ui";
import { isClinicLocation, type ClinicLocation } from "@/lib/clinic-location";
import { createSawaApi } from "@/lib/sawa/api";
import { getSawaBrowserClient } from "@/lib/sawa/browser";
import { LOGIN_HREF } from "@/lib/sawa/client";
import { AFTER_LOGIN } from "@/lib/sawa/redirect";

const fieldClass =
  "h-9 w-full rounded-lg border border-input bg-card px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ClinicSignupForm() {
  const submitting = useRef(false);
  const [location, setLocation] = useState<ClinicLocation | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [error, setError] = useState("");

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    const email = String(fields.get("email")).trim();
    const password = String(fields.get("password"));
    const owner_type = fields.get("owner_type");
    const position = location;

    if (!name || !position || !isClinicLocation(position)) {
      setError("Enter your clinic name and set its location on the map.");
      return;
    }
    if (owner_type !== "public" && owner_type !== "ngo" && owner_type !== "private_non_profit") return;

    submitting.current = true;
    setError("");
    setPending(true);
    try {
      const supabase = getSawaBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setError("You’re already signed in to a clinic account.");
        return;
      }
      const result = await createSawaApi(supabase).signUp(
        email,
        password,
        { name, owner_type, ...position },
        `${window.location.origin}/sign-up/confirm`,
      );
      if (result.session) {
        // Email confirmation is off on the project → signed in right away. Start a fresh request
        // with the session cookies set by signup and continue to the clinic's listings.
        window.location.assign(AFTER_LOGIN);
      } else {
        // Email confirmation on → the link leads to /sign-up/confirm, which signs in.
        setConfirmationEmail(email);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Clinic registration failed. Try again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  if (confirmationEmail) {
    return (
      <main className="mx-auto grid max-w-lg gap-4 px-5 py-12" role="status">
        <h1 className="text-2xl font-semibold">Check your email</h1>
        <p>Open the confirmation link sent to {confirmationEmail} in this browser to finish registration.</p>
        <Link className="font-medium text-(--brand) underline underline-offset-2" href="/">Back to Sawa</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-5 py-10 sm:px-8">
      <form onSubmit={register} className="card-surface grid gap-5 p-5 sm:p-6" aria-labelledby="register-title">
        <h1 id="register-title" className="text-2xl font-semibold tracking-tight">Register your clinic</h1>
        <label className="grid gap-1 text-sm">
          Clinic name
          <input className={fieldClass} name="name" autoComplete="organization" required />
        </label>
        <label className="grid gap-1 text-sm">
          Clinic type
          <select className={`select-chevron pr-9 ${fieldClass}`} name="owner_type" defaultValue="" required>
            <option value="" disabled>Select type</option>
            <option value="public">Public</option>
            <option value="ngo">NGO</option>
            <option value="private_non_profit">Private nonprofit</option>
          </select>
        </label>
        <fieldset className="grid gap-2 text-sm">
          <legend className="mb-1">
            Location <span className="text-muted-foreground">– used to show distances, never shown publicly</span>
          </legend>
          <LocationField value={location} onChange={(pin) => { setLocation(pin); setError(""); }} required />
        </fieldset>
        <label className="grid gap-1 text-sm">
          Email
          <input className={fieldClass} name="email" type="email" autoComplete="email" required />
        </label>
        <label className="grid gap-1 text-sm">
          Password
          <input className={fieldClass} name="password" type="password" autoComplete="new-password" minLength={6} required />
        </label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button className={`h-10 justify-self-start ${primary}`} disabled={pending} type="submit">
          {pending ? "Registering…" : "Register clinic"}
        </Button>
        <p className="border-t pt-4 text-sm text-muted-foreground">
          Already registered?{" "}
          <Link className="font-medium text-(--brand) underline underline-offset-2 hover:text-(--brand-ink)" href={LOGIN_HREF}>Log in</Link>
        </p>
      </form>
    </main>
  );
}

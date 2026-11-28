"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { isClinicLocation } from "@/lib/clinic-location";
import { createSawaApi } from "@/lib/sawa/api";
import { getSawaBrowserClient } from "@/lib/sawa/browser";

const fieldClass = "w-full rounded-lg border border-input bg-background px-3 py-2";

export function ClinicSignupForm() {
  const map = useRef<HTMLIFrameElement>(null);
  const submitting = useRef(false);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    function receivePin(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== map.current?.contentWindow) return;
      if (event.data?.type !== "sawa:clinic-location" || !isClinicLocation(event.data.position)) return;

      setLatitude(event.data.position.lat.toFixed(6));
      setLongitude(event.data.position.lng.toFixed(6));
    }
    window.addEventListener("message", receivePin);
    return () => window.removeEventListener("message", receivePin);
  }, []);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name")).trim();
    const email = String(fields.get("email")).trim();
    const password = String(fields.get("password"));
    const owner_type = fields.get("owner_type");
    const position = { lat: Number(latitude), lng: Number(longitude) };

    if (!name || !latitude || !longitude || !isClinicLocation(position)) {
      setError("Enter your clinic name and choose a valid location.");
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
        // Start a fresh request with the session cookies set by signup.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      } else {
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
        <Link className="text-emerald-800 underline" href="/">Back to Sawa</Link>
      </main>
    );
  }

  return (
    <form onSubmit={register} className="flex flex-1 flex-col bg-background">
      <section className="shrink-0 border-b" aria-labelledby="register-title">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 py-4 sm:px-8">
          <h1 id="register-title" className="text-xl font-semibold tracking-tight">Register your clinic</h1>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="grid gap-1 text-sm">
              Clinic name
              <input className={fieldClass} name="name" autoComplete="organization" required />
            </label>
            <label className="grid gap-1 text-sm">
              Clinic type
              <select className={fieldClass} name="owner_type" defaultValue="" required>
                <option value="" disabled>Select type</option>
                <option value="public">Public</option>
                <option value="ngo">NGO</option>
                <option value="private_non_profit">Private nonprofit</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Email
              <input className={fieldClass} name="email" type="email" autoComplete="email" required />
            </label>
            <label className="grid gap-1 text-sm">
              Password
              <input className={fieldClass} name="password" type="password" autoComplete="new-password" minLength={6} required />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {latitude && longitude
                ? `Clinic location: ${latitude}, ${longitude}`
                : "Drop a pin on your clinic."}
            </p>
            <Button className="h-10 bg-emerald-800 text-white hover:bg-emerald-900" disabled={pending} type="submit">
              {pending ? "Registering…" : "Register clinic"}
            </Button>
          </div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        </div>
      </section>

      <main className="relative min-h-[260px] flex-1" aria-label="Clinic location">
        <iframe
          className="absolute inset-0 block size-full border-0"
          ref={map}
          src="/sign-up/map"
          title="Choose your clinic location on the map"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </main>
    </form>
  );
}

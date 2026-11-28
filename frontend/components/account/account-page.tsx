"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocationField } from "@/components/location-field";
import { RequireLogin } from "@/components/require-login";
import { ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import { api } from "@/lib/sawa/client";
import { errorMessage, useLoader } from "@/lib/sawa/hooks";
import { ownerTypeLabel } from "@/lib/sawa/format";
import type { MyFacility, OwnerType } from "@/lib/sawa/api";
import type { ClinicLocation } from "@/lib/clinic-location";

const card = "grid gap-4 rounded-xl border bg-card p-5";

export function AccountPage() {
  return (
    <div className="grid gap-8">
      <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
      <RequireLogin what="manage your account" fallback={<AccountSkeleton />}>
        <AccountSections />
      </RequireLogin>
    </div>
  );
}

function AccountSections() {
  const facility = useLoader(() => api.getMyFacility(), []);
  if (facility.error && !facility.data) return <ErrorState message={facility.error} onRetry={facility.reload} />;
  if (!facility.data) return <AccountSkeleton />;
  return (
    <>
      <FacilityForm facility={facility.data!} />
      <CredentialsForm />
      <DangerZone />
    </>
  );
}

function AccountSkeleton() {
  return (
    <LoadingRegion label="Loading your account" className="grid gap-8">
      {[5, 2].map((fields, i) => (
        <div key={i} className={card}>
          <Skeleton className="h-5 w-32" />
          {Array.from({ length: fields }, (_, j) => (
            <span key={j} className="grid gap-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-full" />
            </span>
          ))}
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </LoadingRegion>
  );
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-800" : "text-destructive"}`}>{msg.text}</p>;
}

function FacilityForm({ facility }: { facility: MyFacility }) {
  const [location, setLocation] = useState<ClinicLocation | null>(
    facility.lat != null && facility.lng != null ? { lat: facility.lat, lng: facility.lng } : null,
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      await api.updateMyFacility({
        name: String(f.get("name")),
        organisation_name: String(f.get("organisation_name")) || null,
        owner_type: f.get("owner_type") as OwnerType,
        contact_mail: String(f.get("contact_mail")) || null,
        lat: location?.lat ?? null,
        lng: location?.lng ?? null,
      });
      setMsg({ ok: true, text: "Saved." });
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="facility" className={card}>
      <h2 id="facility" className="text-lg font-semibold">Your clinic</h2>
      <form onSubmit={save} className="grid gap-4 text-sm">
        <label className="grid gap-1">Name<Input name="name" required defaultValue={facility.name} /></label>
        <label className="grid gap-1">Organisation<Input name="organisation_name" defaultValue={facility.organisation_name ?? ""} /></label>
        <label className="grid gap-1">Type
          <select name="owner_type" defaultValue={facility.owner_type} className="h-8 rounded-lg border border-input bg-background px-2">
            {(Object.keys(ownerTypeLabel) as OwnerType[]).map((t) => <option key={t} value={t}>{ownerTypeLabel[t]}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Contact email (shared with clinics you match with)<Input name="contact_mail" type="email" defaultValue={facility.contact_mail ?? ""} /></label>
        <fieldset className="grid gap-1">
          <legend>Location <span className="text-muted-foreground">– used to show distances, never shown publicly</span></legend>
          <div className="mt-1">
            <LocationField value={location} onChange={(pin) => { setLocation(pin); setMsg(null); }} />
          </div>
        </fieldset>
        <Status msg={msg} />
        <Button type="submit" disabled={busy} className="justify-self-start bg-emerald-800 text-white hover:bg-emerald-900">{busy ? <><Spinner /> Saving…</> : "Save"}</Button>
      </form>
    </section>
  );
}

function CredentialsForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password"));
    if (!email && !password) return setMsg({ ok: false, text: "Nothing to change." });
    setBusy(true);
    setMsg(null);
    try {
      await api.updateCredentials({ ...(email ? { email } : {}), ...(password ? { password } : {}) });
      setMsg({ ok: true, text: email ? "Saved. Check your inbox to confirm the new email." : "Password changed." });
      form.reset();
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="login-data" className={card}>
      <h2 id="login-data" className="text-lg font-semibold">Login</h2>
      <form onSubmit={save} className="grid gap-4 text-sm">
        <label className="grid gap-1">New email<Input name="email" type="email" autoComplete="email" /></label>
        <label className="grid gap-1">New password<Input name="password" type="password" minLength={6} autoComplete="new-password" /></label>
        <Status msg={msg} />
        <Button type="submit" variant="outline" disabled={busy} className="justify-self-start">{busy ? <><Spinner /> Saving…</> : "Update login"}</Button>
      </form>
    </section>
  );
}

function DangerZone() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount();
      router.push("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="danger" className={`${card} border-destructive/30`}>
      <h2 id="danger" className="text-lg font-semibold">Delete account</h2>
      <p className="text-sm text-muted-foreground">Deletes your clinic, all listings and all matches. This cannot be undone.</p>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Really delete everything?</span>
          <Button variant="destructive" disabled={busy} onClick={remove}>{busy ? <><Spinner /> Deleting…</> : "Yes, delete my account"}</Button>
          <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
        </div>
      ) : (
        <Button variant="destructive" className="justify-self-start" onClick={() => setConfirming(true)}>Delete account</Button>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}

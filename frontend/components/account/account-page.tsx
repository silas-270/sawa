"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Buildings, Camera, CheckCircle, EnvelopeSimple, Eye, EyeSlash, FloppyDisk, Key, MapPin, ShieldCheck, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocationField } from "@/components/location-field";
import { RequireLogin } from "@/components/require-login";
import { ClinicProfileDialog } from "@/components/clinic-profile";
import { ClinicAvatar, primary, secondary } from "@/components/listing-ui";
import { ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyFacilityChanged, useLoader } from "@/lib/sawa/hooks";
import { ownerTypeLabel } from "@/lib/sawa/format";
import type { MyFacility, OwnerType } from "@/lib/sawa/api";
import type { ClinicLocation } from "@/lib/clinic-location";

const card = "card-surface";

type Msg = { ok: boolean; text: string } | null;

export function AccountPage() {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-8">
      <RequireLogin what="manage your account" fallback={<AccountSkeleton />}>
        <AccountSections />
      </RequireLogin>
    </div>
  );
}

function AccountSections() {
  const facility = useLoader(() => api.getMyFacility(), []);
  const session = useLoader(() => api.getSession(), []);
  const [current, setCurrent] = useState<MyFacility | null>(null);
  if (facility.error && !facility.data) return <ErrorState message={facility.error} onRetry={facility.reload} />;
  if (!facility.data) return <AccountSkeleton />;
  const f = current ?? facility.data;
  const saved = (next: MyFacility) => { setCurrent(next); notifyFacilityChanged(); };
  return (
    <>
      <Greeting facility={f} onChange={saved} />
      <FacilityForm facility={f} onSaved={saved} />
      <CredentialsCard email={session.data?.user.email ?? null} />
      <DangerZone clinicName={f.name} />
    </>
  );
}

function AccountSkeleton() {
  return (
    <LoadingRegion label="Loading your account" className="grid gap-8">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="grid min-w-0 flex-1 gap-2">
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      {[4, 2].map((fields, i) => (
        <div key={i} className={cn(card, "grid gap-4 p-6")}>
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: fields }, (_, j) => (
            <span key={j} className="grid gap-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full" />
            </span>
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

/* ── Greeting ─────────────────────────────────────────────────────────── */

function Greeting({ facility, onChange }: { facility: MyFacility; onChange: (f: MyFacility) => void }) {
  const [preview, setPreview] = useState(false);
  const since = new Date(facility.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  const pill = "rounded-full border bg-background px-2.5 py-0.5 whitespace-nowrap";
  return (
    <header className="flex items-center gap-4">
      <PhotoPicker facility={facility} onChange={onChange} />
      <div className="grid min-w-0 gap-1.5">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight">{facility.name}</h1>
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          {facility.organisation_name && <span className={pill}>{facility.organisation_name}</span>}
          <span className={pill}>{ownerTypeLabel[facility.owner_type]}</span>
          <span className="px-1 whitespace-nowrap text-muted-foreground">On Sawa since {since}</span>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className="flex items-center gap-1 rounded-sm px-1 whitespace-nowrap text-(--brand) underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Eye weight="duotone" aria-hidden="true" className="size-3.5" /> Preview profile
          </button>
        </p>
      </div>
      <ClinicProfileDialog facility={preview ? facility : null} onClose={() => setPreview(false)} />
    </header>
  );
}

/* ── Clinic photo ─────────────────────────────────────────────────────── */

const PHOTO_MAX_PX = 800;

/** Downscale to max 800 px (longest side) as JPEG – keeps uploads small on slow connections. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the image"))), "image/jpeg", 0.85),
  );
}

/** Avatar with a camera button: pick a photo → resized → uploaded. Remove link below if there is one. */
function PhotoPicker({ facility, onChange }: { facility: MyFacility; onChange: (f: MyFacility) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (task: () => Promise<MyFacility>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await task());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image.");
    void run(async () => api.uploadClinicPhoto(await shrink(file)));
  };

  return (
    <div className="grid shrink-0 justify-items-center gap-1">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        aria-label={facility.photo_url ? "Change clinic photo" : "Add clinic photo"}
        title={facility.photo_url ? "Change photo" : "Add a photo of your clinic"}
        className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait"
      >
        <ClinicAvatar name={facility.name} photo={facility.photo_url} large />
        <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border bg-card text-(--brand) shadow-sm transition-colors group-hover:bg-(--brand-tint)">
          {busy ? <Spinner className="size-3.5" /> : <Camera weight="duotone" aria-hidden="true" className="size-3.5" />}
        </span>
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={pick} />
      {facility.photo_url && !busy && (
        <button
          type="button"
          onClick={() => run(() => api.removeClinicPhoto())}
          className="rounded-sm text-xs text-muted-foreground underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Remove
        </button>
      )}
      {error && <p role="alert" className="max-w-32 text-center text-xs text-destructive">{error}</p>}
    </div>
  );
}

/* ── Building blocks ──────────────────────────────────────────────────── */

/** One topic inside a card: icon + heading, content below. */
function Topic({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-4 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <span className="grid size-8 place-items-center rounded-full bg-(--brand-tint) text-(--brand) [&_svg]:size-4">{icon}</span>
        {title}
      </h2>
      {children}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Status({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p role={msg.ok ? "status" : "alert"} className={cn("flex items-center gap-1.5 text-sm", msg.ok ? "text-(--brand)" : "text-destructive")}>
      {msg.ok && <CheckCircle weight="duotone" aria-hidden="true" className="size-4" />}
      {msg.text}
    </p>
  );
}

const input = "h-9";

/* ── Clinic details ───────────────────────────────────────────────────── */

function FacilityForm({ facility, onSaved }: { facility: MyFacility; onSaved: (f: MyFacility) => void }) {
  const initialLocation = facility.lat != null && facility.lng != null ? { lat: facility.lat, lng: facility.lng } : null;
  const [location, setLocation] = useState<ClinicLocation | null>(initialLocation);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  function changed() {
    setDirty(true);
    setMsg(null);
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      const saved = await api.updateMyFacility({
        name: String(f.get("name")).trim(),
        organisation_name: String(f.get("organisation_name")).trim() || null,
        owner_type: f.get("owner_type") as OwnerType,
        contact_mail: String(f.get("contact_mail")).trim() || null,
        lat: location?.lat ?? null,
        lng: location?.lng ?? null,
      });
      onSaved(saved);
      setDirty(false);
      setMsg({ ok: true, text: "All changes saved." });
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  // The native form reset restores the inputs' default values; the map pin is React state.
  function discard() {
    setLocation(initialLocation);
    setDirty(false);
    setMsg(null);
  }

  return (
    <form onSubmit={save} onReset={discard} onInput={changed} className={cn(card, "divide-y")}>
      <Topic icon={<Buildings weight="duotone" />} title="Your clinic">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Clinic name">
            <Input name="name" required defaultValue={facility.name} autoComplete="organization" className={input} />
          </Field>
          <Field label="Organisation">
            <Input name="organisation_name" defaultValue={facility.organisation_name ?? ""} placeholder="e.g. Ministry of Health" className={input} />
          </Field>
        </div>
        <fieldset className="grid gap-1.5 text-sm">
          <legend className="mb-1.5 font-medium">Who runs the clinic?</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ownerTypeLabel) as OwnerType[]).map((t) => (
              <label
                key={t}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 font-medium whitespace-nowrap transition-colors hover:bg-(--paper-deep) has-checked:border-(--brand) has-checked:bg-(--brand-tint) has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input type="radio" name="owner_type" value={t} defaultChecked={facility.owner_type === t} className="accent-(--brand)" />
                {ownerTypeLabel[t]}
              </label>
            ))}
          </div>
        </fieldset>
      </Topic>

      <Topic icon={<EnvelopeSimple weight="duotone" />} title="How clinics reach you">
        <Field label="Contact email">
          <Input name="contact_mail" type="email" defaultValue={facility.contact_mail ?? ""} placeholder="pharmacy@yourclinic.org" className={input} />
        </Field>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck weight="duotone" aria-hidden="true" className="size-3.5 shrink-0 text-(--brand)" />
          Only shared with clinics you&apos;re in contact with.
        </p>
      </Topic>

      <Topic icon={<MapPin weight="duotone" />} title="Where you are">
        <LocationField value={location} onChange={(pin) => { setLocation(pin); changed(); }} />
      </Topic>

      <div className="flex flex-wrap items-center justify-end gap-3 rounded-b-xl bg-(--paper) px-5 py-4 sm:px-6">
        <div className="mr-auto" aria-live="polite">
          {msg ? <Status msg={msg} /> : dirty && <p className="text-sm text-(--ochre-ink)">You have unsaved changes.</p>}
        </div>
        {dirty && <Button type="reset" variant="ghost" disabled={busy}>Discard</Button>}
        <Button type="submit" size="lg" disabled={busy || !dirty} className={primary}>
          {busy ? <><Spinner /> Saving…</> : <><FloppyDisk weight="duotone" aria-hidden="true" /> Save changes</>}
        </Button>
      </div>
    </form>
  );
}

/* ── Sign-in ──────────────────────────────────────────────────────────── */

function CredentialsCard({ email }: { email: string | null }) {
  return (
    <section className={card}>
      <Topic icon={<Key weight="duotone" />} title="Signing in">
        <div className="grid gap-4 sm:grid-cols-2">
          <EmailForm current={email} />
          <PasswordForm />
        </div>
      </Topic>
    </section>
  );
}

function useSubmit(run: (f: FormData) => Promise<string | null>) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMsg(null);
    try {
      const text = await run(new FormData(form));
      if (text) {
        setMsg({ ok: true, text });
        form.reset();
      }
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }
  return { busy, msg, setMsg, onSubmit };
}

function EmailForm({ current }: { current: string | null }) {
  const { busy, msg, setMsg, onSubmit } = useSubmit(async (f) => {
    await api.updateCredentials({ email: String(f.get("email")).trim() });
    return "Almost done – open the link we sent to your new address to confirm it.";
  });
  return (
    <form onSubmit={onSubmit} onInput={() => setMsg(null)} className="grid gap-2">
      <Field label="Login email">
        <div className="flex gap-2">
          <Input name="email" type="email" required autoComplete="email" placeholder={current ?? "New email"} className={input} />
          <Button type="submit" variant="outline" size="lg" disabled={busy} className={secondary}>{busy ? <Spinner /> : "Change"}</Button>
        </div>
      </Field>
      <Status msg={msg} />
    </form>
  );
}

function PasswordForm() {
  const [show, setShow] = useState(false);
  const { busy, msg, setMsg, onSubmit } = useSubmit(async (f) => {
    await api.updateCredentials({ password: String(f.get("password")) });
    return "Password changed. Use it next time you sign in.";
  });
  return (
    <form onSubmit={onSubmit} onInput={() => setMsg(null)} className="grid gap-2">
      <Field label="Password">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input name="password" type={show ? "text" : "password"} required minLength={6} autoComplete="new-password" placeholder="New password (min. 6)" className={cn(input, "pr-9")} />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {show ? <EyeSlash weight="duotone" aria-hidden="true" className="size-4" /> : <Eye weight="duotone" aria-hidden="true" className="size-4" />}
            </button>
          </div>
          <Button type="submit" variant="outline" size="lg" disabled={busy} className={secondary}>{busy ? <Spinner /> : "Change"}</Button>
        </div>
      </Field>
      <Status msg={msg} />
    </form>
  );
}

/* ── Delete ───────────────────────────────────────────────────────────── */

function DangerZone({ clinicName }: { clinicName: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === clinicName.trim().toLowerCase();

  async function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!matches) return;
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

  function cancel() {
    setConfirming(false);
    setTyped("");
    setError(null);
  }

  return (
    <section className={cn(card, "border-destructive/30")}>
      <Topic icon={<Trash weight="duotone" />} title="Delete account">
        <p className="text-sm text-muted-foreground">Removes your clinic, all listings and all conversations with other clinics. This can’t be undone.</p>
        {confirming ? (
          <form onSubmit={remove} className="grid gap-3 rounded-lg border-2 border-destructive/30 bg-destructive/5 p-4">
            <Field label={`To confirm, type “${clinicName}”`}>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" className={cn(input, "bg-background")} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="destructive" size="lg" disabled={busy || !matches}>
                {busy ? <><Spinner /> Deleting…</> : "Delete my account"}
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={cancel}>Keep my account</Button>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </form>
        ) : (
          <Button variant="outline" size="lg" className="justify-self-start border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setConfirming(true)}>
            Delete account…
          </Button>
        )}
      </Topic>
    </section>
  );
}

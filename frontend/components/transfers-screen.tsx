"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { luanda } from "@/lib/clinic-location";
import { useState, type FormEvent } from "react";
import { ArrowRight, PackagePlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Clinic, StockAlert, Transfer } from "@/lib/transfer-data";

import { useClinicSession } from "@/components/clinic-session";
import { getSection } from "@/lib/navigation";

const fieldClass = "w-full rounded-lg border border-input bg-background px-3 py-2";

function getClinicMapUrl({ latitude, longitude }: Clinic) {
  const center = `${latitude ?? luanda.lat},${longitude ?? luanda.lng}`;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY?.trim();

  if (key) {
    const params = new URLSearchParams({ key, center, zoom: "13" });
    return `https://www.google.com/maps/embed/v1/view?${params}`;
  }

  const params = new URLSearchParams({ q: center, z: "13", output: "embed" });
  return `https://maps.google.com/maps?${params}`;
}

type Props = {
  clinic: Clinic;
  alerts: StockAlert[];
  transfers: Transfer[];
  nearbyClinics: string[];
};

export function TransfersScreen({ demoClinic, alerts, transfers, nearbyClinics }: Omit<Props, "clinic"> & { demoClinic: Clinic }) {
  const { clinic } = useClinicSession();
  return (
    <ClinicWorkspace
      key={clinic?.id ?? demoClinic.id}
      clinic={clinic ?? demoClinic}
      alerts={clinic ? [] : alerts}
      transfers={clinic ? [] : transfers}
      nearbyClinics={clinic ? [] : nearbyClinics}
    />
  );
}

function ClinicWorkspace({ clinic, alerts, transfers, nearbyClinics }: Props) {
  const section = getSection(useSearchParams().get("view"));
  const [draft, setDraft] = useState<StockAlert | null>(null);
  const [drafts, setDrafts] = useState<Transfer[]>([]);
  const [inventory, setInventory] = useState<{ medicine: string; packs: number; expiry: string }[]>([]);

  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;

    const fields = new FormData(event.currentTarget);
    const isOffer = draft.kind === "expiry";
    const transfer: Transfer = {
      id: crypto.randomUUID(),
      clinic: String(fields.get("clinic")),
      direction: isOffer ? "outgoing" : "incoming",
      medicine: draft.medicine,
      packs: Number(fields.get("packs")),
      status: isOffer ? "Offer drafted" : "Request drafted",
    };
    setDrafts((current) => [transfer, ...current]);
    setDraft(null);
  }

  function saveInventory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const medicine = String(fields.get("medicine")).trim();
    if (!medicine) return;

    const entry = { medicine, packs: Number(fields.get("packs")), expiry: String(fields.get("expiry")) };
    setInventory((current) => [entry, ...current.filter(
      (item) => item.medicine.toLowerCase() !== medicine.toLowerCase() || item.expiry !== entry.expiry,
    )]);
    event.currentTarget.reset();
  }

  return (
    <div className={section === "Map" ? "flex min-h-[260px] flex-1 flex-col" : "flex-1 bg-emerald-50/40 text-foreground"}>
      {section === "Map" ? (
        <main className="relative min-h-0 flex-1">
          <iframe
            className="absolute inset-0 block size-full border-0"
            title={`Google Maps near ${clinic.name}`}
            src={getClinicMapUrl(clinic)}
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </main>
      ) : (
        <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">{section}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {clinic.name} · {
                  inventory.length ? "Inventory updated just now"
                    : clinic.inventoryUpdated ? `Inventory updated ${clinic.inventoryUpdated.toLowerCase()}`
                    : "No inventory updates yet"
                }
              </p>
            </div>
            {section === "Transfers" && (
              <Link href="/?view=inventory" scroll={false} className={buttonVariants({ size: "lg", className: "bg-emerald-800 text-white hover:bg-emerald-900" })}>
                <PackagePlus aria-hidden="true" /> Update inventory
              </Link>
            )}
          </div>

          {section === "Transfers" && (
            <>
              <section aria-label="Stock alerts" className="grid gap-4 sm:grid-cols-2">
                {alerts.map((alert) => (
                  <article key={alert.id} className="rounded-xl border bg-card p-5">
                    <Badge className={alert.kind === "expiry" ? "bg-amber-100 text-amber-950" : "bg-rose-100 text-rose-950"}>
                      {alert.kind === "expiry" ? "Expiring soon" : "Stockout risk"}
                    </Badge>
                    <h2 className="mt-3 font-semibold">{alert.medicine}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {alert.kind === "expiry"
                        ? `${alert.packs} packs in a batch expiring in ${alert.days} days`
                        : `Estimated ${alert.days} days of stock at recent usage`}
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => setDraft(alert)}
                    >
                      {alert.kind === "expiry" ? "Offer stock" : "Request stock"}
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  </article>
                ))}
              </section>
              {draft && (
                <section className="mt-4 max-w-xl rounded-xl border bg-card p-5" aria-labelledby="transfer-draft">
                  <form key={draft.id} onSubmit={saveDraft} className="grid gap-4">
                    <h2 id="transfer-draft" className="font-semibold">
                      {draft.kind === "expiry" ? "Offer" : "Request"} {draft.medicine}
                    </h2>
                    <label className="grid gap-1">Clinic
                      <select className={fieldClass} name="clinic" required defaultValue="">
                        <option value="" disabled>Select a clinic</option>
                        {nearbyClinics.map((name) => <option key={name}>{name}</option>)}
                      </select>
                    </label>
                    <label className="grid gap-1">Packs
                      <input className={fieldClass} type="number" name="packs" min="1" required
                        max={draft.kind === "expiry" ? draft.packs : undefined}
                        defaultValue={draft.kind === "expiry" ? draft.packs : undefined} />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={nearbyClinics.length === 0}>Save draft</Button>
                      <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
                    </div>
                  </form>
                </section>
              )}
              <section aria-labelledby="active-transfers" className="mt-4 rounded-xl border bg-card p-5">
                <h2 id="active-transfers" className="font-semibold">Active transfers</h2>
                {drafts.length + transfers.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No active transfers.</p>}
                <ul className="mt-3 divide-y border-t">
                  {[...drafts, ...transfers].map((transfer) => (
                    <li key={transfer.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span>{transfer.direction === "outgoing" ? "To" : "From"} {transfer.clinic} · {transfer.packs} {transfer.packs === 1 ? "pack" : "packs"} of {transfer.medicine}</span>
                      <span className="text-muted-foreground">{transfer.status}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {section === "Inventory" && (
            <section className="max-w-xl rounded-xl border bg-card p-5" aria-labelledby="inventory-entry">
              <h2 id="inventory-entry" className="font-semibold">Record a batch</h2>
              <form onSubmit={saveInventory} className="mt-4 grid gap-4">
                <label className="grid gap-1">Medicine<input className={fieldClass} name="medicine" required /></label>
                <label className="grid gap-1">Packs on hand<input className={fieldClass} type="number" name="packs" min="0" required /></label>
                <label className="grid gap-1">Expiration date<input className={fieldClass} type="date" name="expiry" required /></label>
                <Button className="justify-self-start" type="submit">Save batch</Button>
              </form>
              <ul aria-live="polite" className="mt-4 space-y-2 text-sm text-muted-foreground">
                {inventory.map((item) => (
                  <li key={JSON.stringify([item.medicine, item.expiry])}>
                    {item.medicine} · {item.packs} packs · Expires {item.expiry}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      )}
    </div>
  );
}

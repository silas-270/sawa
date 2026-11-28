"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged, useLoader } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, qty, urgencyLabel } from "@/lib/sawa/format";
import type { MyListings, Urgency } from "@/lib/sawa/api";

type OfferRow = MyListings["offers"][number];
type DemandRow = MyListings["demands"][number];

export function ListingList({ refreshKey }: { refreshKey: number }) {
  const [localKey, setLocalKey] = useState(0);
  const data = useLoader(() => api.myListings(), [refreshKey, localKey]);
  const reload = () => { setLocalKey((k) => k + 1); notifyDataChanged(); };

  if (data.loading && !data.data) return <p className="text-sm text-muted-foreground">Loading your listings…</p>;
  if (data.error) return <p role="alert" className="text-sm text-destructive">{data.error}</p>;
  const { offers, demands } = data.data!;
  const activeOffers = offers.filter((o) => o.status === "active");
  const activeDemands = demands.filter((d) => d.status === "active");
  const closed = [...offers.filter((o) => o.status === "closed"), ...demands.filter((d) => d.status === "closed")];

  return (
    <div className="grid gap-6">
      <section aria-labelledby="my-offers" className="grid gap-2">
        <h2 id="my-offers" className="text-lg font-semibold">My surplus <span className="text-muted-foreground">({activeOffers.length})</span></h2>
        {activeOffers.length === 0 && <p className="text-sm text-muted-foreground">Nothing offered right now.</p>}
        {activeOffers.map((o) => <OfferItem key={o.id} o={o} onChange={reload} />)}
      </section>

      <section aria-labelledby="my-needs" className="grid gap-2">
        <h2 id="my-needs" className="text-lg font-semibold">My needs <span className="text-muted-foreground">({activeDemands.length})</span></h2>
        {activeDemands.length === 0 && <p className="text-sm text-muted-foreground">No open needs.</p>}
        {activeDemands.map((d) => <DemandItem key={d.id} d={d} onChange={reload} />)}
      </section>

      {closed.length > 0 && (
        <details className="rounded-xl border bg-card p-4 text-sm">
          <summary className="cursor-pointer font-medium">Closed ({closed.length})</summary>
          <ul className="mt-2 divide-y">
            {closed.map((l) => (
              <li key={l.id} className="py-2 text-muted-foreground">
                {"expiry_date" in l ? "Surplus" : "Need"} · {l.product.name} · {l.quantity === 0 ? "fully handed over" : `${qty(l.quantity, l.product.base_unit)} left`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Stats({ matchCount, openMatches }: { matchCount: number; openMatches: number }) {
  return (
    <span className="flex gap-1.5">
      {matchCount > 0 && <Badge className="bg-emerald-100 text-emerald-950">{matchCount} {matchCount === 1 ? "match" : "matches"}</Badge>}
      {openMatches > 0 && <Badge className="bg-sky-100 text-sky-950">{openMatches} in progress</Badge>}
    </span>
  );
}

function useRowActions(onChange: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try { await fn(); onChange(); return true; } catch (e) { setError(errorMessage(e)); return false; } finally { setBusy(false); }
  }
  return { busy, error, run };
}

function OfferItem({ o, onChange }: { o: OfferRow; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useRowActions(onChange);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await run(() => api.updateOffer(o.id, { quantity: Number(f.get("quantity")), expiry_date: String(f.get("expiry")) || null }))) setEditing(false);
  }
  return (
    <div className="grid gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{o.product.name}</p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {qty(o.quantity, o.product.base_unit)} · {expiryText(o.expiry_date)}
            {expiresSoon(o.expiry_date) && <Badge className="bg-amber-100 text-amber-950">Expiring soon</Badge>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Stats matchCount={o.matchCount} openMatches={o.openMatches} />
          <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>Edit</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => api.closeOffer(o.id))}>Close</Button>
        </div>
      </div>
      {editing && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-3 border-t pt-3 text-sm">
          <label className="grid gap-1">Quantity<Input name="quantity" type="number" min={1} required defaultValue={o.quantity} className="w-32" /></label>
          <label className="grid gap-1">Expiry<Input name="expiry" type="date" defaultValue={o.expiry_date ?? ""} className="w-44" /></label>
          <Button type="submit" size="sm" disabled={busy}>Save</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function DemandItem({ d, onChange }: { d: DemandRow; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useRowActions(onChange);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await run(() => api.updateDemand(d.id, { quantity: Number(f.get("quantity")), urgency: f.get("urgency") as Urgency }))) setEditing(false);
  }
  return (
    <div className="grid gap-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{d.product.name}</p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {qty(d.quantity, d.product.base_unit)} · {urgencyLabel[d.urgency]}
            {d.urgency === "high" && <Badge className="bg-rose-100 text-rose-950">Urgent</Badge>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Stats matchCount={d.matchCount} openMatches={d.openMatches} />
          <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>Edit</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => api.closeDemand(d.id))}>Close</Button>
        </div>
      </div>
      {editing && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-3 border-t pt-3 text-sm">
          <label className="grid gap-1">Quantity<Input name="quantity" type="number" min={1} required defaultValue={d.quantity} className="w-32" /></label>
          <label className="grid gap-1">Urgency
            <select name="urgency" defaultValue={d.urgency} className="h-8 rounded-lg border border-input bg-background px-2">
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">Urgent</option>
            </select>
          </label>
          <Button type="submit" size="sm" disabled={busy}>Save</Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

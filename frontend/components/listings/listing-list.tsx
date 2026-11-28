"use client";

import { useState, type FormEvent } from "react";
import { ArrowDownLeftIcon, ArrowUpRightIcon, ChatTextIcon } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ReachOutForm } from "@/components/reach-out-form";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged, useDataVersion, useLoader } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, km, matchReasons, qty, urgencyLabel } from "@/lib/sawa/format";
import type { FeedItem, MyListings, Urgency } from "@/lib/sawa/api";

type OfferRow = MyListings["offers"][number];
type DemandRow = MyListings["demands"][number];

export function ListingList({ refreshKey, onCreate }: { refreshKey: number; onCreate: () => void }) {
  const [localKey, setLocalKey] = useState(0);
  const version = useDataVersion();
  const data = useLoader(() => api.myListings(), [refreshKey, localKey, version]);
  const [contact, setContact] = useState<FeedItem | null>(null);
  const reload = () => { setLocalKey((k) => k + 1); notifyDataChanged(); };

  if (data.loading && !data.data) return <p className="text-sm text-muted-foreground">Loading your listings…</p>;
  if (data.error) return <p role="alert" className="text-sm text-destructive">{data.error}</p>;
  const { offers, demands } = data.data!;
  const activeOffers = offers.filter((o) => o.status === "active");
  const activeDemands = demands.filter((d) => d.status === "active");
  const closed = [...offers.filter((o) => o.status === "closed"), ...demands.filter((d) => d.status === "closed")];

  if (!offers.length && !demands.length) {
    return (
      <div className="grid gap-3 rounded-xl border bg-card p-6">
        <p>Nothing listed yet. Add what you need or what you have too much of – we&apos;ll show matching clinics right here.</p>
        <Button className="justify-self-start bg-emerald-800 text-white hover:bg-emerald-900" onClick={onCreate}>Create your first listing</Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <section aria-labelledby="my-needs" className="grid gap-2">
        <h2 id="my-needs" className="text-lg font-semibold">My needs <span className="text-muted-foreground">({activeDemands.length})</span></h2>
        {activeDemands.length === 0 && <p className="text-sm text-muted-foreground">No open needs.</p>}
        {activeDemands.map((d) => <DemandItem key={d.id} d={d} onChange={reload} onContact={setContact} />)}
      </section>

      <section aria-labelledby="my-offers" className="grid gap-2">
        <h2 id="my-offers" className="text-lg font-semibold">My surplus <span className="text-muted-foreground">({activeOffers.length})</span></h2>
        {activeOffers.length === 0 && <p className="text-sm text-muted-foreground">Nothing offered right now.</p>}
        {activeOffers.map((o) => <OfferItem key={o.id} o={o} onChange={reload} onContact={setContact} />)}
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

      <Dialog open={!!contact} onOpenChange={(open) => { if (!open) { setContact(null); reload(); } }}>
        <DialogContent className="sm:max-w-lg">
          {contact && (
            <>
              <DialogHeader>
                <DialogTitle>Reach out to {contact.partner.name}</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                {contact.product.name} ·{" "}
                {contact.direction === "incoming"
                  ? `they have ${qty(contact.offer.quantity, contact.product.base_unit)}`
                  : `they need ${qty(contact.demand.quantity, contact.product.base_unit)}`}
                {km(contact.distance_km) ? ` · ${km(contact.distance_km)}` : ""}
              </p>
              <ReachOutForm
                key={`${contact.offer.id}:${contact.demand.id}`}
                to={contact.partner.name}
                intent={contact.direction === "incoming" ? "request" : "offer"}
                unit={contact.product.base_unit}
                maxQty={Math.min(contact.offer.quantity, contact.demand.quantity)}
                defaultQty={Math.min(contact.offer.quantity, contact.demand.quantity)}
                onSend={(q, msg) => api.proposeMatch(contact.offer.id, contact.demand.id, q, msg)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Matching clinics for one listing, with "Reach out". */
function Matches({ matches, onContact }: { matches: FeedItem[]; onContact: (f: FeedItem) => void }) {
  if (!matches.length) return <p className="border-t pt-2 text-xs text-muted-foreground">No matching clinic yet.</p>;
  return (
    <ul className="grid gap-1 border-t pt-2">
      {matches.map((f) => {
        const incoming = f.direction === "incoming";
        const unit = f.product.base_unit;
        return (
          <li key={`${f.offer.id}:${f.demand.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50">
            <span className="grid text-sm">
              <span className="flex items-center gap-1.5">
                {incoming ? <ArrowDownLeftIcon weight="duotone" aria-hidden="true" className="size-4 text-emerald-700" /> : <ArrowUpRightIcon weight="duotone" aria-hidden="true" className="size-4 text-amber-700" />}
                <span className="font-medium">{f.partner.name}</span>
                {incoming ? ` has ${qty(f.offer.quantity, unit)}` : ` needs ${qty(f.demand.quantity, unit)}`}
              </span>
              <span className="pl-5.5 text-xs text-muted-foreground">{matchReasons(f.factors, f.distance_km).join(" · ")}</span>
            </span>
            {f.match ? (
              <a href="#messages" className="text-sm text-emerald-800 underline underline-offset-2">In contact · see messages</a>
            ) : (
              <Button size="sm" variant="outline" onClick={() => onContact(f)}>
                <ChatTextIcon weight="duotone" aria-hidden="true" /> Reach out
              </Button>
            )}
          </li>
        );
      })}
    </ul>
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

function OfferItem({ o, onChange, onContact }: { o: OfferRow; onChange: () => void; onContact: (f: FeedItem) => void }) {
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
      <Matches matches={o.matches} onContact={onContact} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function DemandItem({ d, onChange, onContact }: { d: DemandRow; onChange: () => void; onContact: (f: FeedItem) => void }) {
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
      <Matches matches={d.matches} onContact={onContact} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

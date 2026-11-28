"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage, useLoader } from "@/lib/sawa/hooks";
import { matchReasons, qty } from "@/lib/sawa/format";
import type { FeedItem, Inbox } from "@/lib/sawa/api";

const card = "rounded-xl border bg-card p-4";

export function ForYou({ refreshKey, onChange }: { refreshKey: number; onChange: () => void }) {
  const [localKey, setLocalKey] = useState(0);
  const data = useLoader(async () => {
    const [inbox, suggestions] = await Promise.all([api.getInbox(), api.getSuggestions(20)]);
    return { inbox, suggestions };
  }, [refreshKey, localKey]);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, fn: () => Promise<unknown>) {
    setBusy(id);
    setError(null);
    try {
      await fn();
      setLocalKey((k) => k + 1);
      onChange();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (data.loading && !data.data) return <section className={cn(card, "text-sm text-muted-foreground")}>Loading your matches…</section>;
  if (data.error) return <p role="alert" className="text-sm text-destructive">{data.error}</p>;
  const { inbox, suggestions } = data.data!;
  const visible = showAll ? suggestions : suggestions.slice(0, 3);
  const empty = !inbox.actionNeeded.length && !inbox.waiting.length && !suggestions.length;

  return (
    <section aria-labelledby="for-you" className="grid gap-6">
      <h2 id="for-you" className="text-xl font-semibold tracking-tight">For you</h2>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {empty && (
        <div className={cn(card, "grid gap-3 p-6")}>
          <p>No matches yet. Tell us what you have too much of or what you need – we&apos;ll find clinics that match.</p>
          <Link href="/listings" className={cn(buttonVariants(), "justify-self-start bg-emerald-800 text-white hover:bg-emerald-900")}>
            Create a listing
          </Link>
        </div>
      )}

      {inbox.actionNeeded.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium text-emerald-900">Needs your action</h3>
          {inbox.actionNeeded.map((m) => (
            <ActionItem key={m.id} m={m} busy={busy === m.id} act={(fn) => act(m.id, fn)} />
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium text-emerald-900">Matches for your listings</h3>
          {visible.map((s) => (
            <Suggestion key={`${s.offer.id}:${s.demand.id}`} s={s} busy={busy === s.offer.id + s.demand.id}
              onPropose={() => act(s.offer.id + s.demand.id, () => api.proposeMatch(s.offer.id, s.demand.id))} />
          ))}
          {suggestions.length > 3 && (
            <Button variant="ghost" className="justify-self-start" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show all ${suggestions.length} matches`}
            </Button>
          )}
        </div>
      )}

      {inbox.waiting.length > 0 && (
        <div className="grid gap-1">
          <h3 className="text-sm font-medium text-emerald-900">In progress</h3>
          <ul className={cn(card, "divide-y py-1")}>
            {inbox.waiting.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  {m.role === "recipient" ? "← " : "→ "}
                  {qty(m.quantity, m.product.base_unit)} {m.product.name}{" "}
                  {m.role === "recipient" ? `from ${m.offer.facility.name}` : `to ${m.demand.facility.name}`}
                  <span className="text-muted-foreground">
                    {" · "}
                    {m.status === "proposed" ? "waiting for their answer" : "accepted – hand over, they confirm receipt"}
                  </span>
                </span>
                <Button size="sm" variant="ghost" disabled={busy === m.id} onClick={() => act(m.id, () => api.cancelMatch(m.id))}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ActionItem({ m, busy, act }: { m: Inbox["actionNeeded"][number]; busy: boolean; act: (fn: () => Promise<unknown>) => void }) {
  const amount = `${qty(m.quantity, m.product.base_unit)} ${m.product.name}`;
  const text =
    m.action === "confirm_receipt"
      ? <>{m.offer.facility.name} is handing over <strong>{amount}</strong>. Received it?</>
      : m.role === "donor"
        ? <>{m.demand.facility.name} requests <strong>{amount}</strong> from you.</>
        : <>{m.offer.facility.name} offers you <strong>{amount}</strong>.</>;

  return (
    <div className={cn(card, "flex flex-wrap items-center justify-between gap-3 border-emerald-300 bg-emerald-50/60")}>
      <p className="text-sm">{text}</p>
      <div className="flex gap-2">
        {m.action === "confirm_receipt" ? (
          <Button disabled={busy} className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => act(() => api.completeMatch(m.id))}>
            Confirm receipt
          </Button>
        ) : (
          <>
            <Button disabled={busy} className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => act(() => api.acceptMatch(m.id))}>
              Accept
            </Button>
            <Button disabled={busy} variant="outline" onClick={() => act(() => api.rejectMatch(m.id))}>
              Decline
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Suggestion({ s, busy, onPropose }: { s: FeedItem; busy: boolean; onPropose: () => void }) {
  const unit = s.product.base_unit;
  const incoming = s.direction === "incoming";
  return (
    <div className={cn(card, "flex flex-wrap items-center justify-between gap-3")}>
      <div className="grid gap-0.5">
        <p className="flex items-center gap-1.5 font-medium">
          {incoming ? <ArrowDownLeft aria-hidden="true" className="size-4 text-emerald-700" /> : <ArrowUpRight aria-hidden="true" className="size-4 text-amber-700" />}
          {s.product.name}
        </p>
        <p className="text-sm">
          {incoming
            ? <>{s.partner.name} has {qty(s.offer.quantity, unit)} – you need {qty(s.demand.quantity, unit)}</>
            : <>{s.partner.name} needs {qty(s.demand.quantity, unit)} – you have {qty(s.offer.quantity, unit)}</>}
        </p>
        <p className="text-xs text-muted-foreground">{matchReasons(s.factors, s.distance_km).join(" · ")}</p>
      </div>
      <Button disabled={busy} variant="outline" onClick={onPropose}>
        {incoming ? "Request" : "Offer"}
      </Button>
    </div>
  );
}

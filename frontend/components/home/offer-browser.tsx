"use client";

import { useEffect, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OfferDetailDialog } from "@/components/offer-detail-dialog";
import { api } from "@/lib/sawa/client";
import { errorMessage, useDebounced } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, km, qty } from "@/lib/sawa/format";
import type { BrowseItem, BrowseSort } from "@/lib/sawa/api";

const PAGE = 20;
const UNITS = ["tablet", "capsule", "ml", "vial", "ampoule", "sachet", "unit"];
const selectClass = "h-8 rounded-lg border border-input bg-background px-2 text-sm";

function isoInDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function OfferBrowser({ signedIn, onRequested }: { signedIn: boolean; onRequested: () => void }) {
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState("");
  const [minDays, setMinDays] = useState("");
  const [maxKm, setMaxKm] = useState("");
  const [sort, setSort] = useState<BrowseSort>("expiry");
  const debouncedQuery = useDebounced(query.trim());

  const [items, setItems] = useState<BrowseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<BrowseItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const filters = {
    query: debouncedQuery,
    unit,
    expiresAfter: minDays ? isoInDays(Number(minDays)) : undefined,
    maxKm: signedIn && maxKm ? Number(maxKm) : undefined,
    sort,
  };
  const filterKey = JSON.stringify([filters, signedIn, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for an external fetch
    setLoading(true);
    api
      .browseOffers({ ...filters, limit: PAGE, offset: 0 })
      .then((r) => { if (!cancelled) { setItems(r.items); setTotal(r.total); setError(null); } })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  async function loadMore() {
    setLoading(true);
    try {
      const r = await api.browseOffers({ ...filters, limit: PAGE, offset: items.length });
      setItems((cur) => [...cur, ...r.items]);
      setTotal(r.total);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="available-medicines">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 id="available-medicines" className="text-xl font-semibold tracking-tight">Available medicines</h2>
        {!loading && !error && <span className="text-sm text-muted-foreground">{total} {total === 1 ? "offer" : "offers"}</span>}
      </div>

      <div className="mb-4 grid gap-3 rounded-xl border bg-card p-4">
        <label className="relative">
          <span className="sr-only">Search medicines</span>
          <MagnifyingGlassIcon weight="duotone" aria-hidden="true" className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-10 pl-8" placeholder="Search a medicine, e.g. amoxicillin" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2 text-sm">
          <select aria-label="Form" className={selectClass} value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="">All forms</option>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <select aria-label="Expiry" className={selectClass} value={minDays} onChange={(e) => setMinDays(e.target.value)}>
            <option value="">Any expiry date</option>
            <option value="30">Usable for 30+ days</option>
            <option value="90">Usable for 90+ days</option>
            <option value="180">Usable for 180+ days</option>
          </select>
          {signedIn && (
            <select aria-label="Distance" className={selectClass} value={maxKm} onChange={(e) => setMaxKm(e.target.value)}>
              <option value="">Any distance</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
            </select>
          )}
          <select aria-label="Sort" className={`${selectClass} ml-auto`} value={sort} onChange={(e) => setSort(e.target.value as BrowseSort)}>
            <option value="expiry">Sort: expiring first</option>
            {signedIn && <option value="distance">Sort: nearest first</option>}
            <option value="quantity">Sort: largest quantity</option>
          </select>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}

      {!error && !loading && items.length === 0 && (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">No offers match your search.</p>
      )}

      <ul className="grid gap-2" aria-busy={loading}>
        {items.map((item) => (
          <li key={item.offer.id}>
            <button
              type="button"
              onClick={() => setSelected(item)}
              className="grid w-full gap-1 rounded-xl border bg-card p-4 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-medium">{item.product.name}</span>
                <span className="text-sm font-medium text-emerald-900">{qty(item.offer.quantity, item.product.base_unit)}</span>
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span>{item.facility.name}</span>
                {km(item.distance_km) && <span>· {km(item.distance_km)}</span>}
                <span>· {expiryText(item.offer.expiry_date)}</span>
                {expiresSoon(item.offer.expiry_date) && <Badge className="bg-amber-100 text-amber-950">Expiring soon</Badge>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {items.length < total && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={loading}>{loading ? "Loading…" : "Load more"}</Button>
        </div>
      )}

      <OfferDetailDialog
        item={selected}
        signedIn={signedIn}
        onClose={() => setSelected(null)}
        onRequested={() => { setReloadKey((k) => k + 1); onRequested(); }}
      />
    </section>
  );
}

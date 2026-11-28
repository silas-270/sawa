"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CaretDownIcon, ChatTextIcon, MagnifyingGlassIcon, MagnifyingGlassMinusIcon, PackageIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OfferDetailDialog } from "@/components/offer-detail-dialog";
import { ClinicName } from "@/components/clinic-profile";
import { BigQuantity, CardStripe, ClinicAvatar, SectionLabel, SortSelect } from "@/components/listing-ui";
import { EmptyState, ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SIGN_UP_HREF } from "@/lib/sawa/client";
import { api } from "@/lib/sawa/client";
import { errorMessage, useDebounced } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, km } from "@/lib/sawa/format";
import type { BrowseItem, BrowseSort } from "@/lib/sawa/api";

const PAGE = 20;
const UNITS = ["tablet", "capsule", "ml", "vial", "ampoule", "sachet", "unit"];
const selectClass = "h-8 rounded-lg border border-input bg-background px-2 text-sm";

const sortLabels: Record<BrowseSort, string> = { expiry: "Expiring first", distance: "Nearest first", quantity: "Largest quantity" };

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
  const [loadingMore, setLoadingMore] = useState(false);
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

  const hasFilters = !!(query.trim() || unit || minDays || maxKm);
  function clearFilters() { setQuery(""); setUnit(""); setMinDays(""); setMaxKm(""); }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const r = await api.browseOffers({ ...filters, limit: PAGE, offset: items.length });
      setItems((cur) => [...cur, ...r.items]);
      setTotal(r.total);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  }

  const firstLoad = loading && items.length === 0 && !error;

  return (
    <section aria-labelledby="available-medicines">
      <h1 id="available-medicines" className="mb-6 text-3xl font-semibold tracking-tight">Available medicines</h1>

      <div className="mb-8 grid gap-3 rounded-xl border bg-card p-4">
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
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-4">
        {firstLoad ? (
          <Skeleton className="h-5 w-28" />
        ) : (
          <SectionLabel count={error ? undefined : total} refreshing={loading && <Spinner className="size-3.5" />}>
            <span aria-live="polite">Offers</span>
          </SectionLabel>
        )}
        <SortSelect
          value={sort}
          onChange={setSort}
          options={signedIn ? sortLabels : { expiry: sortLabels.expiry, quantity: sortLabels.quantity }}
        />
      </div>

      {error && <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} className="mb-3" />}

      {firstLoad && (
        <LoadingRegion label="Loading available medicines" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="relative grid gap-3 overflow-hidden rounded-xl border bg-card py-4 pl-5 pr-4">
              <CardStripe className="bg-muted" />
              <Skeleton className="h-4.5 w-3/4" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-3 h-8 w-28" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          ))}
        </LoadingRegion>
      )}

      {!error && !loading && items.length === 0 && (
        hasFilters ? (
          <EmptyState
            icon={MagnifyingGlassMinusIcon}
            title={query.trim() ? `No offers for “${query.trim()}”` : "No offers match these filters"}
            action={
              <>
                <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
                {signedIn && (
                  <Link href="/listings" className={buttonVariants({ variant: "ghost" })}>Post it as a need instead</Link>
                )}
              </>
            }
          >
            {signedIn
              ? "Try a broader search – or post a need, and we’ll show you as soon as a clinic offers it."
              : "Try a different spelling or the active ingredient, e.g. “paracetamol”."}
          </EmptyState>
        ) : (
          <EmptyState
            icon={PackageIcon}
            title="No surplus medicines listed right now"
            action={
              <Link href={signedIn ? "/listings" : SIGN_UP_HREF} className={cn(buttonVariants(), "bg-emerald-800 text-white hover:bg-emerald-900")}>
                {signedIn ? "List your surplus" : "Register your clinic"}
              </Link>
            }
          >
            Clinics list what they have too much of here. Be the first to share yours.
          </EmptyState>
        )
      )}

      <ul className={cn("grid gap-3 transition-opacity sm:grid-cols-2 lg:grid-cols-3", loading && !loadingMore && items.length > 0 && "opacity-60")} aria-busy={loading || loadingMore}>
        {items.map((item) => {
          const soon = expiresSoon(item.offer.expiry_date);
          const exp = expiryText(item.offer.expiry_date);
          const distance = km(item.distance_km);
          return (
            <li key={item.offer.id} className="flex">
              <article className="group relative flex w-full flex-col gap-1 overflow-hidden rounded-xl border bg-card py-4 pl-5 pr-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
                {/* Covers the whole card; only the clinic name sits above it (no button inside a button). */}
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  aria-label={`Reach out about ${item.product.name} from ${item.facility.name}, ${exp}`}
                  title={item.product.name}
                  className="absolute inset-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                />
                <CardStripe className={soon ? "bg-amber-400" : "bg-emerald-600"} />
                <span className="line-clamp-2 font-semibold">{item.product.name}</span>
                <span className="text-xs text-muted-foreground">
                  <span className={cn(soon && "font-medium text-amber-800")}>{exp}</span>
                </span>
                <span className="mt-auto pt-4 pb-3">
                  <BigQuantity kind="surplus" quantity={item.offer.quantity} unit={item.product.base_unit} />
                </span>
                <span className="flex min-w-0 items-center gap-2 border-t border-border/60 pt-3 text-sm">
                  <ClinicAvatar id={item.facility.id} name={item.facility.name} small />
                  <span className="min-w-0 flex-1">
                    <ClinicName facility={item.facility} className="relative z-10 truncate" />
                  </span>
                  {distance && <span className="shrink-0 text-xs text-muted-foreground">{distance}</span>}
                </span>
                <span className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-800/15 bg-emerald-50 py-1.5 text-sm font-medium text-emerald-900 transition-colors group-hover:border-emerald-800 group-hover:bg-emerald-800 group-hover:text-white">
                  <ChatTextIcon weight="duotone" aria-hidden="true" className="size-4" /> Reach out
                </span>
              </article>
            </li>
          );
        })}
      </ul>

      {items.length < total && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" className="rounded-full bg-card" onClick={loadMore} disabled={loading || loadingMore}>
            {loadingMore ? <><Spinner /> Loading…</> : <>Show {Math.min(PAGE, total - items.length)} more <CaretDownIcon weight="duotone" aria-hidden="true" /></>}
          </Button>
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

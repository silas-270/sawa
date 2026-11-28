"use client";

/**
 * Browse: public list of available medicines (search, filters, sort, "Show more"),
 * a one-line intro when logged out, click → detail overlay with *Reach out*.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { CaretDown, ChatCircleDots, MagnifyingGlass, MagnifyingGlassMinus, Package } from "@phosphor-icons/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OfferDetailDialog } from "@/components/offer-detail-dialog";
import { ClinicName } from "@/components/clinic-profile";
import { EmptyState, ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import { cn } from "@/lib/utils";
import { api, SIGN_UP_HREF } from "@/lib/sawa/client";
import { errorMessage, useDebounced, useSession } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, km } from "@/lib/sawa/format";
import type { BrowseItem, BrowseSort } from "@/lib/sawa/api";
import { ClinicPhoto } from "@/components/clinic-photo";
import { BigQuantity, CountPill, duotone, FormTile, primary, ProductName, secondary, SortSelect, SurplusIcon } from "@/components/listing-ui";

const PAGE = 20;
const UNITS = ["tablet", "capsule", "ml", "vial", "ampoule", "sachet", "unit"];
const selectClass = "select-chevron h-9 cursor-pointer rounded-lg border bg-card pl-2.5 pr-8 text-sm outline-none hover:bg-(--paper-deep) focus-visible:ring-2 focus-visible:ring-ring";
const sortLabels: Record<BrowseSort, string> = { expiry: "Expiring first", distance: "Nearest first", quantity: "Largest quantity" };

const NoResultsIcon = duotone(MagnifyingGlassMinus);
const EmptyIcon = duotone(Package);

function isoInDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function BrowsePage() {
  const { signedIn, loading } = useSession();

  return (
    <div className="grid gap-10">
      {!loading && !signedIn && (
        <section className="card-surface flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Share surplus medicines before they expire.</h2>
            <p className="mt-1 text-muted-foreground">
              Clinics offer what they have too much of – and find what they are missing nearby.{" "}
              <Link href="/" className="text-(--brand) underline underline-offset-2">Why Sawa?</Link>
            </p>
          </div>
          <Link href={SIGN_UP_HREF} className={cn(buttonVariants({ size: "lg" }), primary)}>Register your clinic</Link>
        </section>
      )}

      <OfferBrowser key={String(signedIn)} signedIn={signedIn} />
    </div>
  );
}

function OfferBrowser({ signedIn }: { signedIn: boolean }) {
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

      <div className="card-surface mb-8 grid gap-3 p-4">
        <label className="relative">
          <span className="sr-only">Search medicines</span>
          <MagnifyingGlass weight="duotone" aria-hidden="true" className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 rounded-lg pl-10 text-base md:text-base" placeholder="Search a medicine, e.g. amoxicillin" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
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
          <Skeleton className="h-6 w-28" />
        ) : (
          <h2 className="flex items-center gap-2">
            <SurplusIcon className="size-5" />
            <span className="text-lg font-semibold" aria-live="polite">Offers</span>
            {!error && <CountPill count={total} />}
            {loading && <Spinner className="size-3.5 text-muted-foreground" />}
          </h2>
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
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="card-surface grid gap-3 p-4">
              <span className="flex gap-3">
                <Skeleton className="size-12 rounded-xl" />
                <span className="grid flex-1 content-start gap-2">
                  <Skeleton className="h-4.5 w-3/4" />
                  <Skeleton className="h-3.5 w-24" />
                </span>
              </span>
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          ))}
        </LoadingRegion>
      )}

      {!error && !loading && items.length === 0 && (
        hasFilters ? (
          <EmptyState
            icon={NoResultsIcon}
            title={query.trim() ? `No offers for “${query.trim()}”` : "No offers match these filters"}
            action={
              <>
                <Button variant="outline" className={secondary} onClick={clearFilters}>Clear filters</Button>
                {signedIn && <Link href="/listings" className={buttonVariants({ variant: "ghost" })}>Post it as a need instead</Link>}
              </>
            }
          >
            {signedIn
              ? "Try a broader search – or post a need, and we’ll show you as soon as a clinic offers it."
              : "Try a different spelling or the active ingredient, e.g. “paracetamol”."}
          </EmptyState>
        ) : (
          <EmptyState
            icon={EmptyIcon}
            title="No surplus medicines listed right now"
            action={
              <Link href={signedIn ? "/listings" : SIGN_UP_HREF} className={cn(buttonVariants(), primary)}>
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
              <article className="card-surface group relative flex w-full flex-col gap-4 p-4 transition-colors hover:border-(--brand)/35">
                {/* Covers the whole card; only the clinic name sits above it (no button inside a button). */}
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  aria-label={`Reach out about ${item.product.name} from ${item.facility.name}, ${exp}`}
                  title={item.product.name}
                  className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                />
                <span className="flex items-start gap-3">
                  <FormTile product={item.product} tone={soon ? "ochre" : "green"} />
                  <span className="grid min-w-0 gap-1 pt-0.5">
                    <ProductName product={item.product} />
                    <span className="text-xs text-muted-foreground">
                      <span className={cn(soon && "rounded-full bg-(--ochre-tint) px-2 py-0.5 font-medium text-(--ochre-ink)")}>{exp}</span>
                    </span>
                  </span>
                </span>
                <span className="mt-auto">
                  <BigQuantity kind="surplus" quantity={item.offer.quantity} unit={item.product.base_unit} />
                </span>
                <span className="flex min-w-0 items-center gap-2 border-t pt-3 text-sm">
                  <ClinicPhoto name={item.facility.name} photo={item.facility.photo_url} size={24} />
                  <span className="min-w-0 flex-1">
                    <ClinicName facility={item.facility} className="relative z-10 truncate" />
                  </span>
                  {distance && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{distance}</span>}
                </span>
                <span className="-mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-(--brand-tint) py-2 text-sm font-medium text-(--brand-ink) transition-colors group-hover:bg-(--brand) group-hover:text-white">
                  <ChatCircleDots weight="duotone" aria-hidden="true" className="size-4.5" /> Reach out
                </span>
              </article>
            </li>
          );
        })}
      </ul>

      {items.length < total && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" className={cn(secondary, "rounded-full")} onClick={loadMore} disabled={loading || loadingMore}>
            {loadingMore ? <><Spinner /> Loading…</> : <>Show {Math.min(PAGE, total - items.length)} more <CaretDown weight="bold" aria-hidden="true" /></>}
          </Button>
        </div>
      )}

      <OfferDetailDialog
        item={selected}
        signedIn={signedIn}
        onClose={() => setSelected(null)}
        onRequested={() => setReloadKey((k) => k + 1)}
      />
    </section>
  );
}

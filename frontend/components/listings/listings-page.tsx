"use client";

/**
 * Listings: my needs/surplus as cards (dosage-form tile, big quantity, matching clinics),
 * expandable contact rows with the match actions, and the closed listings as History.
 */

import { Children, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CaretDown, ChatCircleDots, Check, EnvelopeSimple, FloppyDisk, Handshake, PencilSimple, Plus, Trash, XCircle } from "@phosphor-icons/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ReachOutForm } from "@/components/reach-out-form";
import { ClinicName } from "@/components/clinic-profile";
import { RequireLogin } from "@/components/require-login";
import { NewListingForm, type Mode } from "./new-listing-form";
import { MY_OFFERS_ANCHOR, MY_REQUESTS_ANCHOR } from "./anchors";
import { ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged, useDataVersion, useLoader, useSession } from "@/lib/sawa/hooks";
import { expiryText, km, qty, urgencyLabel } from "@/lib/sawa/format";
import type { ContactState, FeedItem, ListingContact, MyListings, Urgency } from "@/lib/sawa/api";
import { markSeen, newsFor, syncSeen, type News, type SeenStore } from "@/lib/sawa/seen";
import { BigQuantity, CountPill, ExpiryLabel, FormTile, NeedIcon, offerTone, UrgencyIcon, primary, ProductName, secondary, SortSelect, SurplusIcon, type ListingProduct, type Tone } from "@/components/listing-ui";
import { ClinicPhoto } from "@/components/clinic-photo";

type OfferRow = MyListings["offers"][number];
type DemandRow = MyListings["demands"][number];


// ─── Page ───────────────────────────────────────────────────────────────

export function ListingsPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<{ kind: Mode; n: number }>({ kind: "offer", n: 0 });
  const create = (kind: Mode) => { setMode((m) => ({ kind, n: m.n + 1 })); setCreating(true); };
  const { signedIn } = useSession();

  const [localKey, setLocalKey] = useState(0);
  const version = useDataVersion();
  const data = useLoader(() => (signedIn ? api.myListings() : Promise.resolve(null)), [signedIn, refreshKey, localKey, version]);
  const reload = () => { setLocalKey((k) => k + 1); notifyDataChanged(); };

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">My listings</h1>
          {signedIn && <MyImpact version={version} />}
        </div>
        <RequireLogin what="" quiet>
          <Button size="lg" className={primary} onClick={() => create("offer")}>
            <Plus weight="duotone" aria-hidden="true" /> New listing
          </Button>
        </RequireLogin>
      </div>

      <RequireLogin what="manage your listings" fallback={<ListingsSkeleton />}>
        <ListingList data={data} reload={reload} onCreate={create} />
      </RequireLogin>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New listing</DialogTitle>
          </DialogHeader>
          <NewListingForm key={mode.n} initialMode={mode.kind} onCreated={() => setRefreshKey((k) => k + 1)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One line of my clinic's track record (completed handovers). Hidden until there is one. */
function MyImpact({ version }: { version: number }) {
  const stats = useLoader(() => api.getImpactStats(), [version]);
  const mine = stats.data?.mine;
  if (!mine || mine.given + mine.received === 0) return null;
  const parts: ReactNode[] = [];
  if (mine.given) parts.push(<><strong className="font-semibold text-foreground tabular-nums">{mine.given}</strong> handed over{mine.given_near_expiry ? <> ({mine.given_near_expiry} before expiry)</> : null}</>);
  if (mine.received) parts.push(<><strong className="font-semibold text-foreground tabular-nums">{mine.received}</strong> received</>);
  parts.push(<><strong className="font-semibold text-foreground tabular-nums">{mine.partners}</strong> partner {mine.partners === 1 ? "clinic" : "clinics"}</>);
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      <Handshake weight="duotone" aria-hidden="true" className="size-4 text-(--brand)" />
      <span>So far:</span>
      {parts.map((p, i) => <span key={i}>{p}{i < parts.length - 1 ? " ·" : ""}</span>)}
    </p>
  );
}

// ─── List ───────────────────────────────────────────────────────────────

function ListingList({ data, reload, onCreate }: { data: ReturnType<typeof useLoader<MyListings | null>>; reload: () => void; onCreate: (kind: Mode) => void }) {
  const [contact, setContact] = useState<FeedItem | null>(null);
  const [needSort, setNeedSort] = useState<NeedSort>("relevance");
  const [surplusSort, setSurplusSort] = useState<SurplusSort>("relevance");

  const facilityId = data.data ? (data.data.offers[0]?.facility_id ?? data.data.demands[0]?.facility_id ?? null) : null;
  // Read state from the DB, loaded once per facility (fixed snapshot for this visit).
  // `undefined` = still loading → no orange circles yet instead of a flash of false news.
  const [seen, setSeen] = useState<{ facilityId: string; snapshot: SeenStore | null } | undefined>();
  const seenLoaded = seen?.facilityId === facilityId;
  useEffect(() => {
    if (!facilityId || !data.data || seenLoaded) return;
    let live = true;
    syncSeen(facilityId, [...data.data.offers, ...data.data.demands])
      .then((snapshot) => { if (live) setSeen({ facilityId, snapshot }); })
      .catch(() => { if (live) setSeen({ facilityId, snapshot: null }); });
    return () => { live = false; };
  }, [facilityId, data.data, seenLoaded]);

  // Listings load client-side, so the browser can't jump to `#my-offers` by itself: do it once they are there.
  const loaded = !!data.data;
  useEffect(() => {
    if (!loaded || !window.location.hash) return;
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [loaded]);

  if (data.error && !data.data) return <ErrorState message={data.error} onRetry={data.reload} />;
  if (!data.data) return <ListingsSkeleton />;
  const { offers, demands } = data.data;
  const activeOffers = offers.filter((o) => o.status === "active");
  const activeDemands = demands.filter((d) => d.status === "active");
  const closed = [...offers.filter((o) => o.status === "closed"), ...demands.filter((d) => d.status === "closed")];

  const news = (l: { id: string; contacts: ListingContact[] }) => (seen && seenLoaded ? newsFor(seen.snapshot, l.id, l.contacts) : []);
  const read = (l: { id: string; contacts: ListingContact[] }) => () => { if (facilityId) markSeen(facilityId, l.id, l.contacts); };

  if (!offers.length && !demands.length) {
    return (
      <div className="grid gap-4">
        <div>
          <p className="font-medium">Start with your first listing</p>
          <p className="text-sm text-muted-foreground">We match it with other clinics right away and show them here.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <StartTile kind="need" title="Submit a request" text="Tell nearby clinics what you are running out of." onClick={() => onCreate("demand")} />
          <StartTile kind="surplus" title="Submit an offer" text="Share stock you won't use before it expires." onClick={() => onCreate("offer")} />
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10" aria-busy={data.loading}>
      {data.error && <ErrorState message={data.error} onRetry={data.reload} />}
      <Section
        id={MY_REQUESTS_ANCHOR} kind="need" title="My requests" count={activeDemands.length} refreshing={data.loading}
        empty={<SectionEmpty text="No open requests. Running low on something?" cta="Add a request" onClick={() => onCreate("demand")} />}
        action={<SortSelect value={needSort} options={needSortLabels} onChange={setNeedSort} />}
      >
        {sortNeeds(activeDemands, needSort, (d) => news(d).length).map((d) => <DemandItem key={d.id} d={d} onChange={reload} onContact={setContact} onOpen={read(d)} news={news(d)} />)}
      </Section>

      <Section
        id={MY_OFFERS_ANCHOR} kind="surplus" title="My offers" count={activeOffers.length} refreshing={data.loading}
        empty={<SectionEmpty text="Nothing offered right now. Have stock that will expire unused?" cta="Add an offer" onClick={() => onCreate("offer")} />}
        action={<SortSelect value={surplusSort} options={surplusSortLabels} onChange={setSurplusSort} />}
      >
        {sortSurplus(activeOffers, surplusSort, (o) => news(o).length).map((o) => <OfferItem key={o.id} o={o} onChange={reload} onContact={setContact} onOpen={read(o)} news={news(o)} />)}
      </Section>

      {closed.length > 0 && <History items={closed} />}

      <Dialog open={!!contact} onOpenChange={(open) => { if (!open) { setContact(null); reload(); } }}>
        <DialogContent className="sm:max-w-lg">
          {contact && (
            <>
              <DialogHeader>
                <DialogTitle>Reach out to <ClinicName facility={contact.partner} /></DialogTitle>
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
                to={contact.partner}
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

// ─── Building blocks ────────────────────────────────────────────────────

function Section({ id, kind, title, count, empty, action, refreshing, children }: { id: string; kind: "need" | "surplus"; title: string; count: number; empty: ReactNode; action?: ReactNode; refreshing?: boolean; children: ReactNode }) {
  const [showAll, setShowAll] = useState(false);
  const items = Children.toArray(children);
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id={id} className="flex items-center gap-2">
          {kind === "need"
            ? <NeedIcon className="size-5" />
            : <SurplusIcon className="size-5" />}
          <span className="text-lg font-semibold">{title}</span>
          <CountPill count={count} />
          {refreshing && <Spinner className="size-3.5 text-muted-foreground" />}
        </h2>
        {count > 1 && action}
      </div>
      {count === 0 ? empty : showAll ? items : items.slice(0, SECTION_LIMIT)}
      {items.length > SECTION_LIMIT && (
        <Button variant="outline" className={cn(secondary, "justify-self-center rounded-full")} onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show less" : `Show ${items.length - SECTION_LIMIT} more`}
          <CaretDown weight="duotone" aria-hidden="true" className={cn("transition-transform", showAll && "rotate-180")} />
        </Button>
      )}
    </section>
  );
}

const SECTION_LIMIT = 5;

function History({ items }: { items: (OfferRow | DemandRow)[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="history" className="grid gap-3">
      <h2 id="history">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2.5 text-muted-foreground hover:text-foreground"
        >
          <span className="text-lg font-semibold">History</span>
          <CountPill count={items.length} />
          <CaretDown weight="duotone" aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </h2>
      {open && (
        <ul className="card-surface divide-y text-sm">
          {items.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
              <FormTile product={l.product} tone="stone" size="sm" />
              {"expiry_date" in l
                ? <SurplusIcon label="Offer" className="size-4" />
                : <NeedIcon label="Request" className="size-4" />}
              <ProductName product={l.product} className="flex-1" />
              <span className="shrink-0 text-xs text-muted-foreground">
                {l.quantity === 0 ? "fully handed over" : `${qty(l.quantity, l.product.base_unit)} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ListingsSkeleton() {
  return (
    <LoadingRegion label="Loading your listings" className="grid gap-10">
      {[3, 2].map((cards, s) => (
        <div key={s} className="grid gap-3">
          <Skeleton className="h-6 w-36" />
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="card-surface flex gap-4 p-4">
              <Skeleton className="size-12 rounded-xl" />
              <span className="grid min-w-0 flex-1 gap-3">
                <span className="flex justify-between gap-4">
                  <Skeleton className="h-4.5 w-1/2" />
                  <Skeleton className="h-3.5 w-14" />
                </span>
                <span className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
                  <Skeleton className="h-8 w-28" />
                  <Skeleton className="h-8 w-32 rounded-full max-sm:h-9 max-sm:w-full" />
                </span>
              </span>
            </div>
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

function StartTile({ kind, title, text, onClick }: { kind: "need" | "surplus"; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card-surface group grid gap-2 p-5 text-left transition-colors hover:border-(--brand)/40">
      <span className={cn("grid size-10 place-items-center rounded-xl", kind === "need" ? "bg-(--need-tint)" : "bg-(--brand-tint)")} aria-hidden="true">
        {kind === "need"
          ? <NeedIcon className="size-6" />
          : <SurplusIcon className="size-6" />}
      </span>
      <span className="font-semibold">{title}</span>
      <span className="text-sm text-muted-foreground">{text}</span>
      <span className="mt-1 flex items-center gap-1 text-sm font-medium text-(--brand)">
        <Plus weight="duotone" aria-hidden="true" className="size-4" /> Create listing
      </span>
    </button>
  );
}

function SectionEmpty({ text, cta, onClick }: { text: string; cta: string; onClick: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-dashed px-5 py-4 text-sm text-muted-foreground">
      <span>{text}</span>
      <Button size="sm" variant="outline" className={secondary} onClick={onClick}><Plus weight="duotone" /> {cta}</Button>
    </div>
  );
}

// ─── Sorting (unchanged) ────────────────────────────────────────────────
type NeedSort = "relevance" | "urgency" | "newest" | "name";
type SurplusSort = "relevance" | "expiry" | "newest" | "name";
const needSortLabels: Record<NeedSort, string> = { relevance: "Relevance", urgency: "Urgency", newest: "Newest", name: "A–Z" };
const surplusSortLabels: Record<SurplusSort, string> = { relevance: "Relevance", expiry: "Expiry", newest: "Newest", name: "A–Z" };

const urgencyRank: Record<Urgency, number> = { high: 0, medium: 1, low: 2 };
const byNewest = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);
const byName = (a: { product: { name: string } }, b: { product: { name: string } }) => a.product.name.localeCompare(b.product.name);
const pending = (l: { contacts: ListingContact[] }) => l.contacts.filter((c) => c.state === "incoming").length;
const byExpiry = (a: OfferRow, b: OfferRow) => (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999");
const byUrgency = (a: DemandRow, b: DemandRow) => urgencyRank[a.urgency] - urgencyRank[b.urgency];

function sortNeeds(list: DemandRow[], sort: NeedSort, unread: (d: DemandRow) => number): DemandRow[] {
  const cmp: Record<NeedSort, (a: DemandRow, b: DemandRow) => number> = {
    relevance: (a, b) => unread(b) - unread(a) || pending(b) - pending(a) || byUrgency(a, b) || byNewest(a, b),
    urgency: (a, b) => byUrgency(a, b) || byNewest(a, b),
    newest: byNewest,
    name: byName,
  };
  return [...list].sort(cmp[sort]);
}

function sortSurplus(list: OfferRow[], sort: SurplusSort, unread: (o: OfferRow) => number): OfferRow[] {
  const cmp: Record<SurplusSort, (a: OfferRow, b: OfferRow) => number> = {
    relevance: (a, b) => unread(b) - unread(a) || pending(b) - pending(a) || byExpiry(a, b) || byNewest(a, b),
    expiry: (a, b) => byExpiry(a, b) || byNewest(a, b),
    newest: byNewest,
    name: byName,
  };
  return [...list].sort(cmp[sort]);
}

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

// ─── Card ───────────────────────────────────────────────────────────────

function ListingCard({
  kind, product, quantity, unit, tone, label, aside, contacts, onEdit, onChange, onContact, onOpen, news,
}: {
  kind: "need" | "surplus";
  product: ListingProduct;
  quantity: number;
  unit: string;
  tone: Tone;
  label: string;
  aside: ReactNode;
  contacts: ListingContact[];
  onEdit: () => void;
  onChange: () => void;
  onContact: (f: FeedItem) => void;
  onOpen?: () => void;
  news?: News[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState(false);
  const unread = opened ? 0 : (news?.length ?? 0);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? contacts : contacts.slice(0, 4);
  const matchesLabel = `${contacts.length} ${contacts.length === 1 ? "match" : "matches"}`;

  return (
    <article className="card-surface relative overflow-hidden" title={label} aria-label={label}>
      <div className="flex gap-4 p-4">
        <FormTile product={product} tone={tone} />
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1.5">
          <div className="flex items-start gap-2 sm:gap-3">
            <h3 className="flex min-w-0 flex-1"><ProductName product={product} /></h3>
            <span className="shrink-0 whitespace-nowrap pt-0.5 text-xs text-muted-foreground">{aside}</span>
            <Button size="icon-sm" variant="ghost" aria-label="Edit" title="Edit" onClick={onEdit} className="-mt-1 text-muted-foreground hover:bg-(--paper-deep)"><PencilSimple weight="duotone" /></Button>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <BigQuantity kind={kind} quantity={quantity} unit={unit} />
            {contacts.length === 0 ? (
              <span className="pb-1 text-right text-sm text-muted-foreground" title={kind === "need" ? "As soon as a clinic offers this, it shows up here." : "As soon as a clinic needs this, it shows up here."}>
                No matches yet
                <span className="block text-xs">we keep looking</span>
              </span>
            ) : (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => { setExpanded((v) => !v); setOpened(true); onOpen?.(); }}
                className={cn(
                  "relative flex items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-3 text-sm font-medium transition-colors hover:bg-(--paper-deep)",
                  "max-sm:w-full max-sm:py-1.5 max-sm:pl-1.5 max-sm:active:bg-(--paper-deep)",
                  expanded && "bg-(--paper-deep)",
                )}
              >
                <span aria-hidden="true" className="flex -space-x-2">
                  {contacts.slice(0, 3).map((c) => <ClinicPhoto key={c.key} name={c.partner.name} photo={c.partner.photo_url} size={24} ring />)}
                </span>
                {matchesLabel}
                <CaretDown weight="duotone" aria-hidden="true" className={cn("size-4 text-muted-foreground transition-transform max-sm:ml-auto", expanded && "rotate-180")} />
                {unread > 0 && (
                  <span
                    className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-(--ochre) text-[11px] font-semibold text-white tabular-nums ring-2 ring-card"
                    aria-label={`${unread} new`}
                    title={`${unread} new`}
                  >
                    {unread}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {expanded && contacts.length > 0 && (
        <div className="border-t">
          <ul className="divide-y divide-border/70">
            {visible.map((c) => <ContactRow key={c.key} c={c} unit={unit} myQuantity={quantity} onChange={onChange} onContact={onContact} />)}
          </ul>
          {contacts.length > 4 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full border-t border-border/70 px-4 py-2 text-left text-sm text-(--brand) hover:bg-muted/60">
              {showAll ? "Show less" : `Show ${contacts.length - 4} more`}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

const urgencyTone: Record<Urgency, Tone> = { low: "stone", medium: "ochre", high: "brick" };

function DemandItem({ d, onChange, onContact, onOpen, news }: { d: DemandRow; onChange: () => void; onContact: (f: FeedItem) => void; onOpen?: () => void; news?: News[] }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <ListingCard
        kind="need"
        product={d.product}
        quantity={d.quantity}
        unit={d.product.base_unit}
        tone={urgencyTone[d.urgency]}
        label={`${d.product.name}, urgency ${urgencyLabel[d.urgency]}`}
        aside={timeAgo(d.created_at)}
        contacts={d.contacts}
        onEdit={() => setEditing(true)}
        onChange={onChange}
        onContact={onContact}
        onOpen={onOpen}
        news={news}
      />
      <EditDemandDialog d={d} open={editing} onOpenChange={setEditing} onChange={onChange} />
    </>
  );
}

function OfferItem({ o, onChange, onContact, onOpen, news }: { o: OfferRow; onChange: () => void; onContact: (f: FeedItem) => void; onOpen?: () => void; news?: News[] }) {
  const [editing, setEditing] = useState(false);
  const exp = expiryText(o.expiry_date);
  return (
    <>
      <ListingCard
        kind="surplus"
        product={o.product}
        quantity={o.quantity}
        unit={o.product.base_unit}
        tone={offerTone(o.expiry_date)}
        label={`${o.product.name}, ${exp}`}
        aside={<ExpiryLabel date={o.expiry_date} />}
        contacts={o.contacts}
        onEdit={() => setEditing(true)}
        onChange={onChange}
        onContact={onContact}
        onOpen={onOpen}
        news={news}
      />
      <EditOfferDialog o={o} open={editing} onOpenChange={setEditing} onChange={onChange} />
    </>
  );
}

// ─── Dialogs (logic unchanged) ──────────────────────────────────────────

function useDialogAction(onDone: () => void) {
  const [pendingKey, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, key = "default") {
    setPending(key);
    setError(null);
    try { await fn(); onDone(); } catch (e) { setError(errorMessage(e)); } finally { setPending(null); }
  }
  const label = (key: string, text: ReactNode, icon?: ReactNode) => (pendingKey === key ? <><Spinner /> {text}</> : <>{icon}{text}</>);
  return { busy: pendingKey !== null, error, run, label };
}

const toggleClass =
  "flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium aria-pressed:border-(--brand) aria-pressed:bg-(--brand-tint) aria-pressed:text-(--brand-ink)";

function EditDemandDialog({ d, open, onOpenChange, onChange }: { d: DemandRow; open: boolean; onOpenChange: (o: boolean) => void; onChange: () => void }) {
  const [quantity, setQuantity] = useState(String(d.quantity));
  const [urgency, setUrgency] = useState<Urgency>(d.urgency);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useDialogAction(() => { setConfirmDelete(false); onOpenChange(false); onChange(); });

  function save(e: FormEvent) {
    e.preventDefault();
    run(() => api.updateDemand(d.id, { quantity: Number(quantity), urgency }));
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <FormTile product={d.product} tone={urgencyTone[urgency]} size="sm" />
              <ProductName product={d.product} />
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="grid gap-4">
            <label className="grid gap-1 text-sm">
              Quantity
              <span className="flex items-center gap-2">
                <Input type="number" min={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-36" />
                <span className="text-muted-foreground">{d.product.base_unit}</span>
              </span>
            </label>
            <fieldset className="grid gap-1 text-sm">
              <legend>How urgent?</legend>
              <div className="mt-1 flex gap-2">
                {(["low", "medium", "high"] as Urgency[]).map((u) => (
                  <button key={u} type="button" className={toggleClass} aria-pressed={urgency === u} onClick={() => setUrgency(u)}>
                    <UrgencyIcon urgency={u} /> {urgencyLabel[u]}
                  </button>
                ))}
              </div>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}><Trash weight="duotone" aria-hidden="true" /> Delete</Button>
              <Button type="submit" disabled={busy} className={primary}>{busy ? <><Spinner /> Saving…</> : <><FloppyDisk weight="duotone" aria-hidden="true" /> Save</>}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this request?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {d.product.name} will be removed, including all contacts with other clinics about it. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" className={secondary} onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" disabled={busy} onClick={() => run(() => api.deleteDemand(d.id))}>{busy ? <><Spinner /> Deleting…</> : <><Trash weight="duotone" aria-hidden="true" /> Delete</>}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function EditOfferDialog({ o, open, onOpenChange, onChange }: { o: OfferRow; open: boolean; onOpenChange: (o: boolean) => void; onChange: () => void }) {
  const { busy, error, run, label } = useDialogAction(() => { onOpenChange(false); onChange(); });

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => api.updateOffer(o.id, { quantity: Number(f.get("quantity")), expiry_date: String(f.get("expiry")) || null }));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <FormTile product={o.product} tone={offerTone(o.expiry_date)} size="sm" />
            <ProductName product={o.product} />
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <label className="grid gap-1 text-sm">
            Quantity
            <span className="flex items-center gap-2">
              <Input name="quantity" type="number" min={1} required defaultValue={o.quantity} className="w-36" />
              <span className="text-muted-foreground">{o.product.base_unit}</span>
            </span>
          </label>
          <label className="grid gap-1 text-sm">
            Expiry date
            <Input name="expiry" type="date" defaultValue={o.expiry_date ?? ""} className="w-44" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="outline" className={secondary} disabled={busy} onClick={() => run(() => api.closeOffer(o.id), "close")}>{label("close", "Close listing")}</Button>
            <Button type="submit" disabled={busy} className={primary}>{label("default", "Save", <FloppyDisk weight="duotone" aria-hidden="true" />)}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Contact row ────────────────────────────────────────────────────────

/** Share of my listing this contact covers: green ≥ 80 %, ochre ≥ 50 %, brick below. */
function coverageColor(ratio: number): string {
  if (ratio >= 0.8) return "text-(--brand)";
  if (ratio >= 0.5) return "text-(--ochre-ink)";
  return "text-(--brick)";
}

const stateStamp: Partial<Record<ContactState, { label: string; className: string }>> = {
  accepted: { label: "Agreed", className: "bg-(--brand-tint) text-(--brand-ink)" },
  outgoing: { label: "Request sent", className: "bg-(--need-tint) text-(--need)" },
};

function ContactRow({ c, unit, myQuantity, onChange, onContact }: { c: ListingContact; unit: string; myQuantity: number; onChange: () => void; onContact: (f: FeedItem) => void }) {
  const { busy, error, run, label } = useDialogAction(onChange);
  const m = c.match;
  const mailto = c.partner.contact_mail
    ? `mailto:${c.partner.contact_mail}?subject=${encodeURIComponent(`Sawa: ${m?.product.name ?? ""}`)}`
    : null;
  const stamp = stateStamp[c.state];
  const amount = m?.quantity ?? Math.min(c.theirQuantity, myQuantity);
  const smallPrimary = primary;
  const smallSecondary = secondary;

  return (
    <li className={cn("grid gap-2 px-4 py-3", c.state === "incoming" && "bg-(--ochre-tint)/40")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ClinicPhoto name={c.partner.name} photo={c.partner.photo_url} size={40} shape="tile" />
        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-3.25rem)]">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <ClinicName facility={c.partner} className="truncate text-sm" />
            {stamp && <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", stamp.className)}>{stamp.label}</span>}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            <span className={cn("font-medium", coverageColor(amount / myQuantity))}>
              {amount.toLocaleString("en")}/{myQuantity.toLocaleString("en")}
            </span>{" "}
            {qty(myQuantity, unit).replace(/^[\d,.]+\s/, "")}
            {km(c.distance_km) ? ` · ${km(c.distance_km)} away` : ""}
          </p>
        </div>
        <div className="ml-13 flex shrink-0 flex-wrap items-center gap-1.5 max-sm:*:h-9 max-sm:*:px-3.5 sm:ml-0">
          {c.state === "possible" && c.feed && (
            <Button size="sm" variant="outline" className={smallSecondary} onClick={() => onContact(c.feed!)}><ChatCircleDots weight="duotone" /> Reach out</Button>
          )}
          {c.state === "incoming" && m && (
            <>
              <Button size="sm" disabled={busy} variant="outline" className={smallSecondary} onClick={() => run(() => api.rejectMatch(m.id), "reject")}>{label("reject", "Decline", <XCircle weight="duotone" aria-hidden="true" />)}</Button>
              <Button size="sm" disabled={busy} className={smallPrimary} onClick={() => run(() => api.acceptMatch(m.id), "accept")}>{label("accept", "Accept", <Handshake weight="duotone" aria-hidden="true" />)}</Button>
            </>
          )}
          {c.state === "accepted" && m && m.role === "recipient" && (
            <Button size="sm" disabled={busy} className={smallPrimary} onClick={() => run(() => api.completeMatch(m.id), "complete")}>{label("complete", "Received", <Check weight="duotone" />)}</Button>
          )}
          {c.state === "accepted" && m && (
            <Button size="sm" disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id), "cancel")}>{label("cancel", "Cancel")}</Button>
          )}
          {c.state === "outgoing" && m && (
            <Button size="sm" disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id), "withdraw")}>{label("withdraw", "Withdraw")}</Button>
          )}
          {mailto && (
            <a href={mailto} aria-label={`Email ${c.partner.name}`} title={`Email ${c.partner.name}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })}><EnvelopeSimple weight="duotone" /></a>
          )}
        </div>
      </div>
      {m?.message && (c.state === "incoming" || c.state === "outgoing") && (
        <p className="ml-13 line-clamp-3 rounded-lg border-l-2 border-(--ochre) bg-muted/70 px-3 py-2 text-sm text-(--ink-soft)">{m.message}</p>
      )}
      {error && <p role="alert" className="ml-13 text-sm text-destructive">{error}</p>}
    </li>
  );
}

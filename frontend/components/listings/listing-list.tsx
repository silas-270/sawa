"use client";

import { Children, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, ArrowUpDown, ArrowUpFromLine, Check, ChevronDown, Mail, MessageSquare, Pencil, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ReachOutForm } from "@/components/reach-out-form";
import { ErrorState, LoadingRegion, Skeleton, Spinner } from "@/components/states";
import type { Mode } from "./new-listing-form";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged, useDataVersion, useLoader } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, km, qty, urgencyLabel } from "@/lib/sawa/format";
import type { FeedItem, ListingContact, MyListings, Urgency } from "@/lib/sawa/api";
import { ensureBaseline, loadSeen, markSeen, newsFor, type News } from "@/lib/sawa/seen";

type OfferRow = MyListings["offers"][number];
type DemandRow = MyListings["demands"][number];

const primary = "bg-emerald-800 text-white hover:bg-emerald-900";

export function ListingList({ refreshKey, onCreate }: { refreshKey: number; onCreate: (kind: Mode) => void }) {
  const [localKey, setLocalKey] = useState(0);
  const version = useDataVersion();
  const data = useLoader(() => api.myListings(), [refreshKey, localKey, version]);
  const [contact, setContact] = useState<FeedItem | null>(null);
  const [needSort, setNeedSort] = useState<NeedSort>("relevance");
  const [surplusSort, setSurplusSort] = useState<SurplusSort>("relevance");
  const reload = () => { setLocalKey((k) => k + 1); notifyDataChanged(); };

  // "Read" state: snapshot taken once per page load; opening a card's matches marks them read.
  const facilityId = data.data ? (data.data.offers[0]?.facility_id ?? data.data.demands[0]?.facility_id ?? null) : null;
  const seenSnapshot = useMemo(() => (facilityId ? loadSeen(facilityId) : null), [facilityId]);
  useEffect(() => {
    if (facilityId && data.data) ensureBaseline(facilityId, [...data.data.offers, ...data.data.demands]);
  }, [facilityId, data.data]);

  if (data.error && !data.data) return <ErrorState message={data.error} onRetry={data.reload} />;
  if (!data.data) return <ListingsSkeleton />;
  const { offers, demands } = data.data!;
  const activeOffers = offers.filter((o) => o.status === "active");
  const activeDemands = demands.filter((d) => d.status === "active");
  const closed = [...offers.filter((o) => o.status === "closed"), ...demands.filter((d) => d.status === "closed")];

  const news = (l: { id: string; contacts: ListingContact[] }) => newsFor(seenSnapshot, l.id, l.contacts);
  const read = (l: { id: string; contacts: ListingContact[] }) => () => { if (facilityId) markSeen(facilityId, l.id, l.contacts); };

  if (!offers.length && !demands.length) {
    return (
      <div className="grid gap-4">
        <div>
          <p className="font-medium">Start with your first listing</p>
          <p className="text-sm text-muted-foreground">We match it with other clinics right away and show them here.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <StartTile
            icon={<ArrowDownToLine className="size-5 text-sky-600" strokeWidth={2.25} />}
            title="I need a medicine"
            text="Tell nearby clinics what you are running out of."
            onClick={() => onCreate("demand")}
          />
          <StartTile
            icon={<ArrowUpFromLine className="size-5 text-emerald-600" strokeWidth={2.25} />}
            title="I have surplus"
            text="Share stock you won't use before it expires."
            onClick={() => onCreate("offer")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10" aria-busy={data.loading}>
      {data.error && <ErrorState message={data.error} onRetry={data.reload} />}
      <Section
        id="my-needs" title="My needs" count={activeDemands.length} refreshing={data.loading}
        empty={<SectionEmpty text="No open needs. Running low on something?" cta="Add a need" onClick={() => onCreate("demand")} />}
        action={<SortSelect value={needSort} options={needSortLabels} onChange={setNeedSort} />}
      >
        {sortNeeds(activeDemands, needSort, (d) => news(d).length).map((d) => <DemandItem key={d.id} d={d} onChange={reload} onContact={setContact} onOpen={read(d)} news={news(d)} />)}
      </Section>

      <Section
        id="my-offers" title="My surplus" count={activeOffers.length} refreshing={data.loading}
        empty={<SectionEmpty text="Nothing offered right now. Have stock that will expire unused?" cta="Offer surplus" onClick={() => onCreate("offer")} />}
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

/** Closed listings – collapsed by default, same heading style as the other sections. */
function History({ items }: { items: (OfferRow | DemandRow)[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="history" className="grid gap-3">
      <h2 id="history">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
        >
          History
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{items.length}</span>
          <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </h2>
      {open && (
        <ul className="divide-y rounded-xl border bg-card text-sm">
          {items.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-5 py-3">
              {"expiry_date" in l
                ? <ArrowUpFromLine role="img" aria-label="Surplus" className="size-4 shrink-0 text-emerald-600" />
                : <ArrowDownToLine role="img" aria-label="Need" className="size-4 shrink-0 text-sky-600" />}
              <span className="min-w-0 flex-1 truncate">{l.product.name}</span>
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

const SECTION_LIMIT = 5;

/** Same shape as the real page: two sections with a few cards each. */
export function ListingsSkeleton() {
  return (
    <LoadingRegion label="Loading your listings" className="grid gap-10">
      {[3, 2].map((cards, s) => (
        <div key={s} className="grid gap-3">
          <Skeleton className="h-4 w-28" />
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="relative grid gap-3 overflow-hidden rounded-xl border bg-card py-4 pl-5 pr-4">
              <span className="absolute inset-y-0 left-0 w-1 bg-muted" />
              <span className="flex justify-between gap-4">
                <Skeleton className="h-4.5 w-1/2" />
                <Skeleton className="h-3.5 w-14" />
              </span>
              <span className="flex items-end justify-between gap-4">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-8 w-32 rounded-full" />
              </span>
            </div>
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

function StartTile({ icon, title, text, onClick }: { icon: ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group grid gap-2 rounded-xl border bg-card p-5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
    >
      <span className="grid size-10 place-items-center rounded-full bg-muted" aria-hidden="true">{icon}</span>
      <span className="font-semibold">{title}</span>
      <span className="text-sm text-muted-foreground">{text}</span>
      <span className="mt-1 flex items-center gap-1 text-sm font-medium text-emerald-800">
        <Plus aria-hidden="true" className="size-4" /> Create listing
      </span>
    </button>
  );
}

function SectionEmpty({ text, cta, onClick }: { text: string; cta: string; onClick: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-5 py-4 text-sm text-muted-foreground">
      <span>{text}</span>
      <Button size="sm" variant="outline" className="bg-background" onClick={onClick}><Plus /> {cta}</Button>
    </div>
  );
}

// ─── Sorting ────────────────────────────────────────────────────────────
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

/** Relevance = unread news first, then open requests, then the section's own criterion, then newest. */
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

function SortSelect<T extends string>({ value, options, onChange }: { value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <ArrowUpDown aria-hidden="true" className="size-3.5" />
      <span className="sr-only">Sort by</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="cursor-pointer rounded-md bg-transparent py-1 pr-1 font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}
      </select>
    </label>
  );
}

function Section({ id, title, count, empty, action, refreshing, children }: { id: string; title: string; count: number; empty: ReactNode; action?: ReactNode; refreshing?: boolean; children: ReactNode }) {
  const [showAll, setShowAll] = useState(false);
  const items = Children.toArray(children);
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id={id} className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{count}</span>
          {refreshing && <Spinner className="size-3.5" />}
        </h2>
        {count > 1 && action}
      </div>
      {count === 0 ? empty : showAll ? items : items.slice(0, SECTION_LIMIT)}
      {items.length > SECTION_LIMIT && (
        <Button variant="outline" className="justify-self-center rounded-full bg-card" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show less" : `Show ${items.length - SECTION_LIMIT} more`}
          <ChevronDown aria-hidden="true" className={cn("transition-transform", showAll && "rotate-180")} />
        </Button>
      )}
    </section>
  );
}

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", className)}>{children}</span>;
}

/** Shared card layout for a need or a surplus listing: stripe + big quantity on top, clinics below. */
export function ListingCard({
  kind, name, quantity, unit, stripe, label, aside, contacts, onEdit, onChange, onContact, onOpen, news,
}: {
  kind: "need" | "surplus";
  name: string;
  quantity: number;
  unit: string;
  stripe: string; // bg-* color of the left stripe
  label: string; // tooltip / aria-label
  aside: ReactNode; // small text bottom right
  contacts: ListingContact[];
  onEdit: () => void;
  onChange: () => void;
  onContact: (f: FeedItem) => void;
  /** Opening the matches counts as "read". */
  onOpen?: () => void;
  /** Unread changes (new match, message, acceptance) – shown as a count on the matches button. */
  news?: News[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState(false);
  const unread = opened ? 0 : (news?.length ?? 0);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? contacts : contacts.slice(0, 4);
  const unitLabel = qty(quantity, unit).replace(/^[\d,.]+\s/, "");
  const matchesLabel = `${contacts.length} ${contacts.length === 1 ? "match" : "matches"}`;

  return (
    <article className="relative overflow-hidden rounded-xl border bg-card" title={label} aria-label={label}>
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-1", stripe)} />
      <div className="grid gap-1 py-4 pl-5 pr-4">
        <div className="flex items-start gap-3">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{name}</h3>
          <span className="pt-0.5 text-xs text-muted-foreground">{aside}</span>
          <Button size="icon-sm" variant="ghost" aria-label="Edit" title="Edit" onClick={onEdit} className="-mt-1"><Pencil /></Button>
        </div>
        <div className="flex items-end justify-between gap-4">
          <p className="flex items-center gap-2">
            {kind === "need" ? (
              <ArrowDownToLine role="img" aria-label="Needed" className="size-6 shrink-0 text-sky-600" strokeWidth={2.25} />
            ) : (
              <ArrowUpFromLine role="img" aria-label="Available" className="size-6 shrink-0 text-emerald-600" strokeWidth={2.25} />
            )}
            <span className="flex items-baseline gap-1.5">
              <span className="text-3xl font-semibold tabular-nums tracking-tight">{quantity.toLocaleString("en")}</span>
              <span className="text-sm text-muted-foreground">{unitLabel}</span>
            </span>
          </p>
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
                "relative flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-medium transition-colors hover:bg-muted",
                expanded && "bg-muted",
              )}
            >
              <span aria-hidden="true" className="flex -space-x-2">
                {contacts.slice(0, 3).map((c) => <Avatar key={c.key} c={c} small />)}
              </span>
              {matchesLabel}
              <ChevronDown aria-hidden="true" className={cn("size-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
              {unread > 0 && (
                <span
                  className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-amber-500 text-[11px] font-semibold text-white ring-2 ring-card"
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

      {expanded && contacts.length > 0 && (
        <div className="pl-1">
          <ul className="divide-y divide-border/60 border-t">
            {visible.map((c) => <ContactRow key={c.key} c={c} unit={unit} myQuantity={quantity} onChange={onChange} onContact={onContact} />)}
          </ul>
          {contacts.length > 4 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full border-t border-border/60 px-4 py-2 text-left text-sm text-emerald-800 hover:bg-muted/50">
              {showAll ? "Show less" : `Show ${contacts.length - 4} more`}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

/** Urgency is shown as the colored left stripe (tooltip/aria for accessibility). */
const urgencyStripe: Record<Urgency, string> = {
  low: "bg-stone-300",
  medium: "bg-amber-400",
  high: "bg-rose-500",
};

function DemandItem({ d, onChange, onContact, onOpen, news }: { d: DemandRow; onChange: () => void; onContact: (f: FeedItem) => void; onOpen?: () => void; news?: News[] }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <ListingCard
        kind="need"
        name={d.product.name}
        quantity={d.quantity}
        unit={d.product.base_unit}
        stripe={urgencyStripe[d.urgency]}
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
        name={o.product.name}
        quantity={o.quantity}
        unit={o.product.base_unit}
        stripe={expiresSoon(o.expiry_date) ? "bg-amber-400" : "bg-emerald-600"}
        label={`${o.product.name}, ${exp}`}
        aside={<span className={cn(expiresSoon(o.expiry_date) && "font-medium text-amber-800")}>{exp}</span>}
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

function useDialogAction(onDone: () => void) {
  const [pending, setPending] = useState<string | null>(null); // which action is running
  const [error, setError] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, key = "default") {
    setPending(key);
    setError(null);
    try { await fn(); onDone(); } catch (e) { setError(errorMessage(e)); } finally { setPending(null); }
  }
  /** Button content: spinner on the button whose action is running. */
  const label = (key: string, text: ReactNode, icon?: ReactNode) => (pending === key ? <><Spinner /> {text}</> : <>{icon}{text}</>);
  return { busy: pending !== null, pending, error, run, label };
}

const toggleClass =
  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium aria-pressed:border-emerald-700 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-950";

/** Edit a need (quantity, urgency) – with delete + confirmation. */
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
            <DialogTitle>{d.product.name}</DialogTitle>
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
                    {urgencyLabel[u]}
                  </button>
                ))}
              </div>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>Delete</Button>
              <Button type="submit" disabled={busy} className={primary}>{busy ? <><Spinner /> Saving…</> : "Save"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this need?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {d.product.name} will be removed, including all requests with other clinics about it. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" disabled={busy} onClick={() => run(() => api.deleteDemand(d.id))}>{busy ? <><Spinner /> Deleting…</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Edit a surplus listing (quantity, expiry) – or close it. */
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
          <DialogTitle>{o.product.name}</DialogTitle>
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
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => api.closeOffer(o.id), "close")}>{label("close", "Close listing")}</Button>
            <Button type="submit" disabled={busy} className={primary}>{label("default", "Save")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^[A-ZÀ-Ý]/.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

const avatarColors = ["bg-violet-100 text-violet-900", "bg-sky-100 text-sky-900", "bg-rose-100 text-rose-900", "bg-amber-100 text-amber-900", "bg-teal-100 text-teal-900"];
function avatarColor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return avatarColors[h % avatarColors.length];
}

function Avatar({ c, small }: { c: ListingContact; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        small ? "size-6 text-[10px] ring-2 ring-card" : "size-9 text-xs",
        avatarColor(c.partner.id),
      )}
    >
      {initials(c.partner.name)}
    </span>
  );
}

/** How much of my listing this contact covers: green = all, amber = at least half, red = less. */
function coverageColor(ratio: number): string {
  if (ratio >= 1) return "text-emerald-700";
  if (ratio >= 0.5) return "text-amber-700";
  return "text-rose-600";
}

const statePill: Partial<Record<ListingContact["state"], { label: string; className: string }>> = {
  accepted: { label: "Agreed", className: "bg-emerald-100 text-emerald-900" },
  outgoing: { label: "Request sent", className: "bg-sky-100 text-sky-900" },
};

/** One clinic in a listing's contact list: possible match or ongoing contact. */
function ContactRow({ c, unit, myQuantity, onChange, onContact }: { c: ListingContact; unit: string; myQuantity: number; onChange: () => void; onContact: (f: FeedItem) => void }) {
  const { busy, error, run, label } = useDialogAction(onChange);
  const m = c.match;
  const mailto = c.partner.contact_mail
    ? `mailto:${c.partner.contact_mail}?subject=${encodeURIComponent(`Sawa: ${m?.product.name ?? ""}`)}`
    : null;
  const pill = statePill[c.state];
  // Proposed quantity for ongoing contacts, otherwise what could be handed over at most.
  const amount = m?.quantity ?? Math.min(c.theirQuantity, myQuantity);

  return (
    <li className={cn("grid gap-2 px-4 py-3", c.state === "incoming" && "bg-amber-50/70")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Avatar c={c} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-medium">{c.partner.name}</span>
            {pill && <Pill className={pill.className}>{pill.label}</Pill>}
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            <span className={cn("font-medium", coverageColor(amount / myQuantity))}>
              {amount.toLocaleString("en")}/{myQuantity.toLocaleString("en")}
            </span>{" "}
            {qty(myQuantity, unit).replace(/^[\d,.]+\s/, "")}
            {km(c.distance_km) ? ` · ${km(c.distance_km)} away` : ""}
          </p>
        </div>
        {/* On narrow screens the buttons wrap onto their own line, aligned with the name. */}
        <div className="ml-12 flex shrink-0 items-center gap-1.5 sm:ml-0">
          {c.state === "possible" && c.feed && (
            <Button size="sm" variant="outline" className="bg-background" onClick={() => onContact(c.feed!)}><MessageSquare /> Reach out</Button>
          )}
          {c.state === "incoming" && m && (
            <>
              <Button size="sm" disabled={busy} variant="outline" className="bg-background" onClick={() => run(() => api.rejectMatch(m.id), "reject")}>{label("reject", "Decline")}</Button>
              <Button size="sm" disabled={busy} className={primary} onClick={() => run(() => api.acceptMatch(m.id), "accept")}>{label("accept", "Accept")}</Button>
            </>
          )}
          {c.state === "accepted" && m && m.role === "recipient" && (
            <Button size="sm" disabled={busy} className={primary} onClick={() => run(() => api.completeMatch(m.id), "complete")}>{label("complete", "Received", <Check />)}</Button>
          )}
          {c.state === "accepted" && m && (
            <Button size="sm" disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id), "cancel")}>{label("cancel", "Cancel")}</Button>
          )}
          {c.state === "outgoing" && m && (
            <Button size="sm" disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id), "withdraw")}>{label("withdraw", "Withdraw")}</Button>
          )}
          {mailto && (
            <a href={mailto} aria-label={`Email ${c.partner.name}`} title={`Email ${c.partner.name}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })}><Mail /></a>
          )}
        </div>
      </div>
      {m?.message && (c.state === "incoming" || c.state === "outgoing") && (
        <p className="ml-12 line-clamp-3 rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground">{m.message}</p>
      )}
      {error && <p role="alert" className="ml-12 text-sm text-destructive">{error}</p>}
    </li>
  );
}

// "Read" state for Listings – which matches/contacts per listing the user has already looked at.
// Stored in the DB per facility (table facility_seen, via `api`), so it is the same on every device.
// A module cache keeps the sync helpers below working; `syncSeen()` fills it once per page load.
import { api } from "./client";
import type { ListingContact } from "./api";

export type SeenStore = Record<string, string[]>; // listingId → seen signatures

/** facilityId → store; `null` = facility never opened Listings (no baseline yet). */
const cache = new Map<string, SeenStore | null>();

/** What counts as news for one contact – `null` if nothing to notice (e.g. my own request). */
function signature(c: ListingContact): string | null {
  if (c.state === "incoming") return `${c.key}:incoming`; // someone wrote to me
  if (c.state === "accepted" && c.match?.sentByMe) return `${c.key}:accepted`; // they accepted my request
  if (c.state === "possible") return `${c.key}:possible`; // new match
  return null;
}

const signatures = (contacts: ListingContact[]) => contacts.map(signature).filter((s): s is string => s !== null);

/** Cached snapshot (after `syncSeen`), or `null` if there is none yet. */
export function loadSeen(facilityId: string): SeenStore | null {
  return cache.get(facilityId) ?? null;
}

/**
 * Loads the read state from the DB and stores a baseline on the very first visit.
 * Resolves to the snapshot BEFORE the baseline (`null` on the first visit), which is what
 * `newsFor` expects: on the first visit only messages/acceptances count.
 */
export async function syncSeen(facilityId: string, listings: { id: string; contacts: ListingContact[] }[]): Promise<SeenStore | null> {
  const before = await api.getSeen();
  if (before) {
    cache.set(facilityId, before);
    return before;
  }
  const baseline: SeenStore = {};
  for (const l of listings) baseline[l.id] = signatures(l.contacts).filter((s) => s.endsWith(":possible"));
  cache.set(facilityId, await api.ensureSeenBaseline(baseline));
  window.dispatchEvent(new Event(SEEN_EVENT));
  return null;
}

/** Fired whenever the read state changes (header badge listens). */
export const SEEN_EVENT = "sawa:seen";

/** Total unread items across listings, against the CURRENT read state (header badge = sum of the orange circles). */
export function unreadTotal(facilityId: string, listings: { id: string; contacts: ListingContact[] }[]): number {
  const store = loadSeen(facilityId);
  return listings.reduce((n, l) => n + newsFor(store, l.id, l.contacts).length, 0);
}

export type NewsKind = "message" | "accepted" | "match";
export type News = { kind: NewsKind; contact: ListingContact };

/**
 * What is new in this listing compared to the snapshot.
 * Without a baseline (first visit), only messages/acceptances count – not every existing match.
 */
export function newsFor(snapshot: SeenStore | null, listingId: string, contacts: ListingContact[]): News[] {
  const seen = new Set(snapshot?.[listingId] ?? []);
  const news: News[] = [];
  for (const c of contacts) {
    const sig = signature(c);
    if (!sig || seen.has(sig)) continue;
    if (c.state === "incoming") news.push({ kind: "message", contact: c });
    else if (c.state === "accepted") news.push({ kind: "accepted", contact: c });
    else if (snapshot !== null) news.push({ kind: "match", contact: c });
  }
  return news;
}

/** Mark everything currently in this listing as read (cache right away, DB in the background). */
export function markSeen(facilityId: string, listingId: string, contacts: ListingContact[]) {
  const sigs = signatures(contacts);
  cache.set(facilityId, { ...(cache.get(facilityId) ?? {}), [listingId]: sigs });
  window.dispatchEvent(new Event(SEEN_EVENT));
  api.markSeen(listingId, sigs).catch(() => { /* not critical – shows up as unread again next time */ });
}

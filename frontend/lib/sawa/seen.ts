// "Read" state for My listings – which matches/contacts per listing the user has already looked at.
// Stored in localStorage per facility (per device; good enough for the MVP, no DB table needed).
import type { ListingContact } from "./api";

type SeenStore = Record<string, string[]>; // listingId → seen signatures

const storageKey = (facilityId: string) => `sawa:seen:${facilityId}`;

/** What counts as news for one contact – `null` if nothing to notice (e.g. my own request). */
function signature(c: ListingContact): string | null {
  if (c.state === "incoming") return `${c.key}:incoming`; // someone wrote to me
  if (c.state === "accepted" && c.match?.sentByMe) return `${c.key}:accepted`; // they accepted my request
  if (c.state === "possible") return `${c.key}:possible`; // new match
  return null;
}

const signatures = (contacts: ListingContact[]) => contacts.map(signature).filter((s): s is string => s !== null);

/** Snapshot of the store, or `null` if this facility never opened the page (no baseline yet). */
export function loadSeen(facilityId: string): SeenStore | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(facilityId));
    return raw ? (JSON.parse(raw) as SeenStore) : null;
  } catch {
    return null;
  }
}

/** Fired whenever the read state changes (header badge listens). */
export const SEEN_EVENT = "sawa:seen";

function save(facilityId: string, store: SeenStore) {
  try { window.localStorage.setItem(storageKey(facilityId), JSON.stringify(store)); } catch { /* storage full/blocked */ }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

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

/** Mark everything currently in this listing as read. */
export function markSeen(facilityId: string, listingId: string, contacts: ListingContact[]) {
  const store = loadSeen(facilityId) ?? {};
  store[listingId] = signatures(contacts);
  save(facilityId, store);
}

/** First visit: remember existing matches as already known, so only real changes show up later. */
export function ensureBaseline(facilityId: string, listings: { id: string; contacts: ListingContact[] }[]) {
  if (loadSeen(facilityId) !== null) return;
  const store: SeenStore = {};
  for (const l of listings) store[l.id] = signatures(l.contacts).filter((s) => s.endsWith(":possible"));
  save(facilityId, store);
}

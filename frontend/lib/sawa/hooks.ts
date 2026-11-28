"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./client";
import type { Facility } from "./api";

type SessionState = { loading: boolean; signedIn: boolean; facility: Facility | null };

const FACILITY_EVENT = "sawa:facility";

/** Call after changing my facility (name, photo, …) – every `useSession()` reloads it (e.g. the header). */
export function notifyFacilityChanged() {
  window.dispatchEvent(new Event(FACILITY_EVENT));
}

/** Current login state + my facility. Re-renders on login/logout. */
export function useSession(): SessionState & { refresh: () => void } {
  const [state, setState] = useState<SessionState>({ loading: true, signedIn: false, facility: null });

  const load = useCallback(async () => {
    const session = await api.getSession();
    if (!session) return setState({ loading: false, signedIn: false, facility: null });
    try {
      setState({ loading: false, signedIn: true, facility: await api.getMyFacility() });
    } catch {
      setState({ loading: false, signedIn: true, facility: null });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from an external system
    load();
    window.addEventListener(FACILITY_EVENT, load);
    const off = api.onAuthChange(() => load());
    return () => { off(); window.removeEventListener(FACILITY_EVENT, load); };
  }, [load]);

  return { ...state, refresh: load };
}

/** Run an async loader on mount / when deps change. Returns data, error, loading and reload(). */
export function useLoader<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for an external fetch
    setLoading(true);
    loader()
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e: unknown) => { if (!cancelled) setError(errorMessage(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

/** Debounce a value (e.g. search input). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Tell other components (e.g. the header badge) that matches/listings changed. */
export function notifyDataChanged() {
  window.dispatchEvent(new Event("sawa:changed"));
}

/** Counter that increments whenever notifyDataChanged() is called – use it as a loader dependency. */
export function useDataVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const h = () => setV((x) => x + 1);
    window.addEventListener("sawa:changed", h);
    return () => window.removeEventListener("sawa:changed", h);
  }, []);
  return v;
}

/**
 * Live updates while signed in: DB changes by other clinics (and returning to the tab)
 * → debounced notifyDataChanged(), which reloads Listings + the header badge.
 * Mount once per tab (AppShell).
 */
export function useLiveUpdates() {
  const { signedIn } = useSession();
  useEffect(() => {
    if (!signedIn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // One action (e.g. completing a match) touches several rows → reload once.
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(notifyDataChanged, 400);
    };
    const onVisible = () => { if (document.visibilityState === "visible") changed(); };
    const unsubscribe = api.onDataChange(changed);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn]);
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}

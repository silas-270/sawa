// Edge Function `sync-routes`: fills public.facility_routes with real road distances.
//
//   POST {}            → routes from the caller's facility to all others (missing pairs only)
//   POST {"all": true} → all missing pairs between all facilities
//
// Any signed-in user may call it (JWT required). It only fetches pairs that are not
// cached yet, so repeated calls are cheap. The trigger `facilities_invalidate_routes`
// deletes a facility's routes when it moves; the next call fetches them again.
//
// Provider: OpenRouteService Matrix API if the secret ORS_API_KEY is set
// (ORS_URL optional, default https://api.openrouteservice.org), otherwise the
// public OSRM demo server (no key, fair use only).
import { createClient } from "npm:@supabase/supabase-js@2";

type Facility = { id: string; lat: number; lng: number };
type Leg = { to: string; km: number; min: number | null };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const ORS_KEY = Deno.env.get("ORS_API_KEY");
const ORS_URL = Deno.env.get("ORS_URL") ?? "https://api.openrouteservice.org";
const CHUNK = 50; // destinations per request
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Road distance from one facility to several others. Unroutable pairs are left out. */
async function legs(from: Facility, to: Facility[]): Promise<Leg[]> {
  const out: Leg[] = [];
  for (let i = 0; i < to.length; i += CHUNK) {
    const batch = to.slice(i, i + CHUNK);
    let km: (number | null)[], sec: (number | null)[];
    if (ORS_KEY) {
      const res = await fetch(`${ORS_URL}/v2/matrix/driving-car`, {
        method: "POST",
        headers: { Authorization: ORS_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          locations: [from, ...batch].map((f) => [f.lng, f.lat]),
          sources: [0],
          destinations: batch.map((_, j) => j + 1),
          metrics: ["distance", "duration"],
          units: "km",
        }),
      });
      if (!res.ok) throw new Error(`ORS ${res.status}: ${await res.text()}`);
      const m = await res.json();
      km = m.distances[0];
      sec = m.durations[0];
    } else {
      const coords = [from, ...batch].map((f) => `${f.lng},${f.lat}`).join(";");
      const res = await fetch(
        `https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=distance,duration`,
        { headers: { "User-Agent": "sawa-route-sync" } },
      );
      if (!res.ok) throw new Error(`OSRM ${res.status}: ${await res.text()}`);
      const m = await res.json();
      if (m.code !== "Ok") throw new Error(`OSRM ${m.code}`);
      km = (m.distances[0] as (number | null)[]).map((d) => (d == null ? null : d / 1000));
      sec = m.durations[0];
    }
    batch.forEach((f, j) => {
      const d = ORS_KEY ? km[j] : km[j + 1]; // OSRM includes the source itself as destination 0
      const s = ORS_KEY ? sec[j] : sec[j + 1];
      if (d != null) out.push({ to: f.id, km: round1(d), min: s == null ? null : round1(s / 60) });
    });
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const { data: auth } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
  if (!auth.user) return json({ error: "not signed in" }, 401);
  const body = await req.json().catch(() => ({}));
  const all = body?.all === true;

  const [{ data: facs, error: fErr }, { data: routes, error: rErr }] = await Promise.all([
    admin.from("facilities").select("id, lat, lng").not("lat", "is", null).not("lng", "is", null),
    admin.from("facility_routes").select("from_id, to_id"),
  ]);
  if (fErr || rErr) return json({ error: (fErr ?? rErr)!.message }, 500);

  const have = new Set<string>();
  for (const r of routes ?? []) have.add(`${r.from_id}|${r.to_id}`).add(`${r.to_id}|${r.from_id}`);
  const list = (facs ?? []) as Facility[];
  const sources = all ? list : list.filter((f) => f.id === auth.user!.id);

  // each unordered pair once: from the source to every facility without a cached route
  const done = new Set<string>();
  let fetched = 0, skipped = 0;
  const errors: string[] = [];
  for (const src of sources) {
    const targets = list.filter((t) => {
      if (t.id === src.id || have.has(`${src.id}|${t.id}`) || done.has(`${t.id}|${src.id}`)) return false;
      done.add(`${src.id}|${t.id}`);
      return true;
    });
    if (!targets.length) continue;
    try {
      const rows = (await legs(src, targets)).map((l) => ({
        from_id: src.id, to_id: l.to, distance_km: l.km, duration_min: l.min,
        source: ORS_KEY ? "ors" : "osrm", updated_at: new Date().toISOString(),
      }));
      skipped += targets.length - rows.length;
      if (rows.length) {
        const { error } = await admin.from("facility_routes").upsert(rows);
        if (error) throw error;
      }
      fetched += rows.length;
    } catch (e) {
      errors.push(`${src.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return json({ provider: ORS_KEY ? "ors" : "osrm", fetched, unroutable: skipped, errors }, errors.length ? 502 : 200);
});

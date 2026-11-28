"use client";

/**
 * Landing page (`/`). One hand-composed page on purpose: no shared section/card components, every section has its
 * own composition. Numbers + sources: ./facts.ts · colours + keyframes: ./styles.ts
 */
import { api, LOGIN_HREF, SIGN_UP_HREF } from "@/lib/sawa/client";
import { useDataVersion, useLoader } from "@/lib/sawa/hooks";
import appShot from "@/public/landing/app-listings.jpg";
import blisters from "@/public/landing/blisters.jpg";
import portrait from "@/public/landing/doctor-portrait.jpg";
import workers from "@/public/landing/health-workers.jpg";
import motherChild from "@/public/landing/mother-child.jpg";
import nurseChild from "@/public/landing/nurse-child.jpg";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SOURCES } from "./facts";
import { LANDING_CSS, LANDING_VARS } from "./styles";

function Fn({ n }: { n: number }) {
  return (
    <a href={`#source-${n}`} className="ml-0.5 align-super text-[0.6em] opacity-60 hover:underline">
      {n}
    </a>
  );
}

/** Web-Mercator pixel position of a point at a (fractional) zoom level, like the OSM tile servers. */
function mercator(lat: number, lng: number, zoom: number) {
  const size = 256 * 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * size, y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size };
}

type MapPin = { lat: number; lng: number; label?: string; big?: boolean; side?: "right" | "left" };

/**
 * A real map (OpenStreetMap tiles, loaded by the browser) toned down to the page palette, with pins at their true
 * positions. Fractional zoom: tiles of the floor zoom, scaled. The box is sized by the parent (absolute inset-0).
 */
function TileMap({ center, zoom: baseZoom, width, pins = [] }: { center: { lat: number; lng: number }; zoom: number; width: number; pins?: MapPin[] }) {
  // `zoom` is meant for a box `width` px wide; scale it with the real width so the same area always fits
  const ref = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(width);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width || width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  const zoom = baseZoom + Math.log2(boxWidth / width);
  const z = Math.floor(zoom);
  const scale = 2 ** (zoom - z);
  const c = mercator(center.lat, center.lng, z);
  const tx = Math.floor(c.x / 256);
  const ty = Math.floor(c.y / 256);
  const range = [-2, -1, 0, 1, 2];
  const at = (lat: number, lng: number) => {
    const p = mercator(lat, lng, zoom);
    const m = mercator(center.lat, center.lng, zoom);
    return { left: `calc(50% + ${(p.x - m.x).toFixed(1)}px)`, top: `calc(50% + ${(p.y - m.y).toFixed(1)}px)` };
  };
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-[#e4ece5]">
      <div className="absolute top-1/2 left-1/2 [filter:grayscale(1)_sepia(0.35)_hue-rotate(90deg)_saturate(0.7)_contrast(0.9)_brightness(1.04)]" style={{ transform: `scale(${scale})`, transformOrigin: "0 0" }} aria-hidden>
        {range.map((dy) =>
          range.map((dx) => (
            // eslint-disable-next-line @next/next/no-img-element -- plain OSM tiles
            <img
              key={`${dx}/${dy}`}
              src={`https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png`}
              alt=""
              width={256}
              height={256}
              loading="lazy"
              draggable={false}
              className="absolute max-w-none select-none"
              style={{ left: (tx + dx) * 256 - c.x, top: (ty + dy) * 256 - c.y }}
            />
          )),
        )}
      </div>
      {pins.map((pin) => (
        <span key={`${pin.lat},${pin.lng}`} className="absolute" style={at(pin.lat, pin.lng)}>
          <span className={`absolute -translate-1/2 rounded-full border-[3px] border-[var(--forest)] bg-[var(--amber)] ${pin.big ? "size-5" : "size-3.5"}`} />
          {pin.label && (
            <span className={`absolute top-2 rounded-md bg-[var(--forest)] px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-[#f3f7f2] ${pin.side === "left" ? "right-2" : "left-2"}`}>
              {pin.label}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

/** The demo clinics (same coordinates as the demo dataset). */
const PILOT: MapPin[] = [
  { lat: 0.279, lng: 32.587, label: "Makindye", big: true, side: "left" },
  { lat: 0.379, lng: 32.624, label: "Najjera" },
  { lat: 0.38, lng: 32.557, label: "Kawempe" },
  { lat: 0.329, lng: 32.616 },
  { lat: 0.397, lng: 32.64 },
  { lat: 0.26, lng: 32.633 },
  { lat: 0.404, lng: 32.459, label: "Wakiso" },
  { lat: 0.35, lng: 32.564 },
];

/** Smooth curve (Catmull-Rom → cubic Bézier) through the given points. */
function curveThrough(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * The winding line in the numbers section: runs through the `[data-anchor]` markers (placed in the gaps between the
 * text blocks, so it never crosses text) and draws itself as the section scrolls by.
 */
function useWindingPath<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [path, setPath] = useState({ d: "", w: 0, h: 0 });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const pts = [...el.querySelectorAll<HTMLElement>("[data-anchor]")].map((a) => {
        const r = a.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top };
      });
      setPath({ d: curveThrough(pts), w: box.width, h: box.height });
    };
    let frame = 0;
    const scroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        setProgress(Math.min(1, Math.max(0, (window.innerHeight * 0.7 - r.top) / (r.height * 0.85))));
      });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return [ref, path, progress] as const;
}

/** Live counts from the database (RPC impact_stats, public). Hidden until loaded / on error. */
function LiveCounts() {
  const version = useDataVersion(); // refreshes after the demo handover when logged in
  const stats = useLoader(() => api.getImpactStats(), [version]);
  const n = stats.data?.network;
  if (!n) return null;
  const items = [
    { value: n.offers_active, label: "medicines on offer right now" },
    { value: n.demands_open, label: "open requests" },
    { value: n.handovers, label: n.handovers === 1 ? "handover confirmed" : "handovers confirmed" },
    { value: n.km, label: "km of road between them" },
  ];
  return (
    <div className="border-t-2 border-dashed border-[var(--forest)]/25 pt-6 md:order-3 md:col-span-2">
      <p className="text-sm font-medium tracking-wide text-[var(--forest)] uppercase">Live on Sawa</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
        {items.map((it) => (
          <div key={it.label} className="flex flex-col-reverse">
            <dt className="mt-1 text-sm leading-snug">{it.label}</dt>
            <dd className="text-4xl leading-none font-bold text-[var(--forest)] tabular-nums md:text-5xl">{it.value.toLocaleString("en")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Landing() {
  const [numbersRef, winding, progress] = useWindingPath<HTMLElement>();

  return (
    <div className="overflow-x-clip" style={LANDING_VARS}>
      <style href="sawa-landing-v3" precedence="default">{LANDING_CSS}</style>

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <section className="relative bg-[var(--forest)] text-[#f3f7f2]">
        <div className="mx-auto grid max-w-6xl items-center gap-20 px-6 pt-16 pb-44 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pt-20 md:pb-48 lg:gap-16 lg:pt-24 lg:pb-52">
          <div>
            <h1 className="text-[clamp(2.7rem,5.4vw,4.8rem)] leading-[1.03] font-semibold tracking-[-0.02em] text-balance">
              No medicine should expire while{" "}
              <span className="relative inline-block text-[var(--amber)]">
                someone needs it.
                <svg viewBox="0 0 320 24" preserveAspectRatio="none" className="lp-scribble absolute -bottom-4 left-0 h-5 w-full" aria-hidden>
                  <path d="M3 15 C 60 6, 120 20, 175 11 S 280 4, 316 13" pathLength={1} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-10 max-w-[32rem] text-lg leading-relaxed text-[#c9dcd0]">
              Somewhere a clinic is about to throw away boxes it never needed. A few kilometres away, another one has
              nothing left. Sawa shows them to each other – before the expiry date, not after.
            </p>
            <div className="mt-11 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                href={SIGN_UP_HREF}
                className="rounded-2xl bg-[var(--amber)] px-7 py-4 text-lg font-semibold text-[var(--forest-deep)] transition hover:-rotate-2 hover:bg-[#f7c75f] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[var(--amber)]"
              >
                Register your clinic
              </Link>
              <Link href={LOGIN_HREF} className="text-lg underline decoration-[var(--amber)] decoration-2 underline-offset-[6px] hover:decoration-4">
                Log in
              </Link>
            </div>
          </div>

          {/* arch photo, two clinics in circles, a dotted route looping between them */}
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[25rem]">
            <svg viewBox="0 0 400 500" className="absolute -inset-x-16 -inset-y-10 z-10 h-[calc(100%+5rem)] w-[calc(100%+8rem)] overflow-visible" aria-hidden>
              <path
                d="M40 70 C -30 200, 90 260, 60 340 S 150 520, 300 470 S 470 420, 450 380"
                fill="none"
                stroke="var(--amber)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="2 9"
                opacity="0.85"
              />
            </svg>
            <div className="lp-arch relative size-full overflow-hidden rounded-t-full rounded-b-3xl">
              <Image src={workers} alt="Two health workers in green scrubs walking along a busy street" fill preload sizes="(min-width: 1024px) 25rem, 90vw" placeholder="blur" className="object-cover" />
            </div>

            <figure className="lp-bob absolute -top-6 -left-2 z-20 sm:-left-16 md:-left-4 xl:-left-24">
              <div className="relative size-28 overflow-hidden rounded-full border-4 border-[var(--amber)] sm:size-32">
                <Image src={blisters} alt="" fill sizes="13rem" className="object-cover" />
              </div>
              <figcaption className="mt-2 w-36 -rotate-3 rounded-md bg-[var(--forest)]/85 px-2 py-1 text-sm leading-snug text-[#e8efe9] italic xl:-ml-12 xl:bg-transparent xl:p-0">
                1,200 tablets, expiring in ten weeks
              </figcaption>
            </figure>
            <figure className="lp-bob absolute -right-2 -bottom-16 z-20 text-right [animation-delay:-3.5s] sm:-right-16 md:-right-4 xl:-right-20">
              <figcaption className="mb-2 ml-auto w-fit max-w-36 rotate-2 rounded-md bg-[var(--forest)]/85 px-2 py-1 text-sm leading-snug text-[#e8efe9] italic xl:-mr-10 xl:w-36 xl:bg-transparent xl:p-0">
                none left – 12 km away
              </figcaption>
              <div className="relative ml-auto size-28 overflow-hidden rounded-full border-4 border-[var(--red)] sm:size-32">
                <Image src={motherChild} alt="" fill sizes="13rem" className="object-cover" />
              </div>
            </figure>
          </div>
        </div>

        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-20 w-full text-[var(--mint)] sm:h-28" aria-hidden>
          <path fill="currentColor" d="M0,70 C200,130 420,10 700,52 C960,92 1180,118 1440,36 L1440,120 L0,120 Z" />
        </svg>
      </section>

      {/* ── Numbers along a winding line ─────────────────────────────────────── */}
      <section ref={numbersRef} className="relative mx-auto max-w-6xl px-6 pt-20 pb-36">
        {winding.d && (
          <svg viewBox={`0 0 ${winding.w} ${winding.h}`} className="pointer-events-none absolute inset-0 hidden size-full md:block" aria-hidden>
            <path
              d={winding.d}
              pathLength={1}
              fill="none"
              stroke="var(--forest)"
              strokeOpacity="0.3"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="lp-draw"
              style={{ "--p": progress } as React.CSSProperties}
            />
          </svg>
        )}

        <div className="relative">
          <p className="max-w-xl text-[clamp(1.6rem,2.8vw,2.3rem)] leading-tight font-medium text-balance">
            Medicine is scarce. And yet, every year, perfectly good boxes are burned because they sat on the wrong shelf.
          </p>
          <span data-anchor className="absolute top-1/2 right-[18%]" />
        </div>

        <div className="relative mt-24 md:ml-[46%]">
          <span data-anchor className="absolute top-[30%] -left-14" />
          <p className="text-[clamp(4.5rem,10vw,8.5rem)] leading-none font-bold tracking-tight text-[var(--forest)]">2 billion</p>
          <p className="mt-3 max-w-sm text-lg leading-relaxed">
            people – about a quarter of humanity – can’t count on getting the medicines WHO calls essential.
            <Fn n={1} />
          </p>
          <span data-anchor className="absolute -bottom-20 -left-6" />
        </div>

        <div className="relative mt-28 flex flex-col gap-10 md:mt-36 md:flex-row md:items-center">
          <div role="img" aria-label="Map of Uganda" className="relative size-56 shrink-0 overflow-hidden rounded-[46%_54%_38%_62%/55%_42%_58%_45%] md:size-72">
            <TileMap center={{ lat: 1.25, lng: 32.45 }} zoom={6.35} width={288} pins={[{ lat: 0.3476, lng: 32.5825, big: true }]} />
          </div>
          <div className="relative">
            <p className="text-[clamp(4rem,8vw,7rem)] leading-none font-bold tracking-tight text-[var(--red)]">
              84 <span className="text-[0.5em]">in 100</span>
            </p>
            <p className="mt-3 max-w-md text-lg leading-relaxed">
              health facilities in Uganda ran out of essential medicines at least once in six months – mostly because
              demand jumped or a delivery came late.
              <Fn n={2} />
            </p>
          </div>
          <span data-anchor className="absolute top-1/2 right-[6%] hidden md:block" />
        </div>

        <div className="relative mt-28 md:mt-40 md:ml-[44%]">
          <span data-anchor className="absolute top-1/2 -left-20" />
          <p className="text-[clamp(4rem,8vw,7rem)] leading-none font-bold tracking-tight text-[var(--forest)]">740,000</p>
          <p className="mt-3 max-w-sm text-lg leading-relaxed">
            children under five died of pneumonia in 2019. WHO’s first choice of treatment: amoxicillin, a few days of
            tablets that dissolve in water.
            <Fn n={3} />
          </p>
        </div>

        <div className="relative mt-28 grid items-center gap-10 md:mt-36 md:grid-cols-[1fr_auto]">
          <div className="md:pl-[8%]">
            <p className="text-[clamp(4rem,8vw,7rem)] leading-none font-bold tracking-tight text-[var(--amber)] [-webkit-text-stroke:2px_var(--forest)]">
              up to 8 %
            </p>
            <p className="mt-3 max-w-md text-lg leading-relaxed">
              of the stock in public medicine stores expires before anyone uses it. Not stolen, not broken – just in the
              wrong building.
              <Fn n={4} />
            </p>
          </div>
          <span data-anchor className="absolute top-[38%] left-[63%] hidden md:block" />
          <div className="relative h-80 w-64 -rotate-3 overflow-hidden rounded-t-full rounded-b-[2rem] md:mr-[6%]">
            <Image src={nurseChild} alt="A nurse in green scrubs hands tablets to a young girl" fill sizes="16rem" className="object-cover object-[50%_25%]" />
          </div>
        </div>

        <span data-anchor className="relative mx-auto mt-24 block size-0" />
        <p className="relative mt-10 text-center text-[clamp(1.5rem,2.6vw,2.1rem)] leading-snug font-medium text-balance">
          Nobody is doing anything wrong.
          <br />
          The two clinics just <span className="text-[var(--forest)] underline decoration-[var(--amber)] decoration-4 underline-offset-8">can’t see each other’s shelves.</span>
        </p>
      </section>

      {/* ── How it works: the real app, annotated by hand ────────────────────── */}
      <section className="relative bg-[var(--forest)] text-[#f3f7f2]">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute -top-px left-0 h-20 w-full rotate-180 text-[var(--mint)] sm:h-28" aria-hidden>
          <path fill="currentColor" d="M0,40 C260,120 560,110 820,60 C1060,16 1260,40 1440,90 L1440,120 L0,120 Z" />
        </svg>

        <div className="mx-auto max-w-6xl px-6 pt-40 pb-44">
          <h2 className="max-w-2xl text-[clamp(2.2rem,4.4vw,3.6rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance">
            Sawa is the shelf they share.
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#c9dcd0]">
            Each clinic lists what it has too much of and what it’s running out of. Sawa does the rest – and it takes about
            as long as writing it on the storeroom whiteboard.
          </p>

          <div className="relative mx-auto mt-24 max-w-4xl lg:max-w-3xl 2xl:max-w-4xl">
            {/* the screenshot, slightly turned like a print-out on a desk */}
            <div className="relative rotate-[1.5deg] overflow-hidden rounded-2xl border-[6px] border-[#f3f7f2] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.5)]">
              <Image src={appShot} alt="Sawa's Listings screen: an amoxicillin request with three matching clinics around Kampala" sizes="(min-width: 1024px) 56rem, 95vw" className="block h-auto w-full" />
            </div>

            {/* hand-drawn notes around it */}
            <div className="absolute -top-24 left-[2%] hidden w-60 -rotate-[4deg] lg:block">
              <p className="text-[var(--amber)] italic">“We need 500 amoxicillin tablets – urgently.”</p>
              <svg viewBox="0 0 120 80" className="mt-1 ml-6 h-16 w-24 text-[var(--amber)]" aria-hidden>
                <path d="M10 4 C 6 30, 30 60, 80 70" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M68 60 L 82 71 L 66 78" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <div className="absolute top-[18%] -right-60 hidden w-52 rotate-[3deg] xl:block 2xl:-right-64 2xl:w-56">
              <svg viewBox="0 0 120 60" className="-ml-10 h-12 w-24 text-[var(--amber)]" aria-hidden>
                <path d="M115 30 C 80 6, 40 50, 8 34" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M20 26 L 7 34 L 20 44" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="text-[var(--amber)] italic">Three clinics have it. Ranked by how much they cover, how soon it expires, how close they are.</p>
            </div>

            <div className="absolute -bottom-32 left-[12%] hidden w-72 rotate-[-2deg] lg:block">
              <svg viewBox="0 0 80 70" className="ml-24 h-14 w-16 text-[var(--amber)]" aria-hidden>
                <path d="M40 66 C 20 50, 50 26, 36 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M26 16 L 36 4 L 46 15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="text-[var(--amber)] italic">One short message. The email address only appears once the other side accepts.</p>
            </div>
          </div>

          <p className="mt-16 max-w-md text-[#c9dcd0] lg:mt-44 lg:ml-auto lg:text-right">
            Every product comes from the WHO Essential Medicines List, so “Amox 250” means the same in every clinic.
            <Fn n={5} /> When the box arrives, the receiving clinic confirms – and both stock counts update. Clinics that
            still keep paper stock cards, like the fiche de stock used in Médecins Sans Frontières field projects, can
            simply photograph them: Sawa reads the movements and recalculates the balance.
          </p>
        </div>

        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-20 w-full text-[var(--mint)] sm:h-28" aria-hidden>
          <path fill="currentColor" d="M0,90 C300,20 520,30 760,70 C1020,112 1240,96 1440,30 L1440,120 L0,120 Z" />
        </svg>
      </section>

      {/* ── Kampala ─────────────────────────────────────────────────────────── */}
      <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 px-6 pt-32 pb-24 md:grid-cols-[1fr_1.15fr] md:gap-x-12 lg:gap-x-16">
        <div className="md:order-2">
          <div role="img" aria-label="Map of Kampala with the eight pilot clinics" className="relative aspect-[5/4] overflow-hidden rounded-[58%_42%_47%_53%/44%_56%_44%_56%]">
            <TileMap center={{ lat: 0.335, lng: 32.552 }} zoom={11.15} width={540} pins={PILOT} />
          </div>
        </div>
        <div className="md:order-1">
          <h2 className="text-[clamp(2.4rem,4.6vw,3.8rem)] leading-[1.05] font-semibold tracking-[-0.02em]">
            Starting in <span className="text-[var(--red)]">Kampala.</span>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed">
            The pilot links eight health facilities around the city – public health centres, NGO clinics in Kawempe and
            Bwaise, a non-profit hospital in Najjera. Places where shelves are full and empty at the same time.
          </p>
          <p className="mt-5 max-w-md text-lg leading-relaxed">
            Uganda has asked its clinics to pass surplus stock to each other since 2012. In one district only a third do,
            and clinics that never received the guidelines rarely do.
            <Fn n={6} /> Sawa turns that rule into a list anyone can open.
          </p>
        </div>
        <LiveCounts />
      </section>

      {/* ── Join ────────────────────────────────────────────────────────────── */}
      <section className="relative bg-[var(--forest)] text-[#f3f7f2]">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute -top-px left-0 h-20 w-full rotate-180 text-[var(--mint)] sm:h-28" aria-hidden>
          <path fill="currentColor" d="M0,60 C240,0 520,110 820,70 C1080,36 1260,10 1440,50 L1440,120 L0,120 Z" />
        </svg>
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 pt-40 pb-28 md:grid-cols-[auto_1fr] md:gap-20">
          <div className="relative mx-auto size-64 md:size-80">
            <div className="absolute inset-0 overflow-hidden rounded-full border-[6px] border-[var(--amber)]">
              <Image src={portrait} alt="A smiling doctor in a white coat" fill sizes="20rem" className="object-cover object-top" />
            </div>
            <svg viewBox="0 0 200 200" className="absolute -inset-6 size-[calc(100%+3rem)] -rotate-12" aria-hidden>
              <path d="M30 40 A 90 90 0 0 1 175 60" fill="none" stroke="var(--amber)" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-[clamp(2.4rem,4.8vw,4rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance">
              Your surplus is <span className="text-[var(--amber)]">someone else’s supply.</span>
            </p>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#c9dcd0]">
              Registering takes two minutes: name, type of facility, a pin on the map. Free for every public, NGO and
              non-profit health facility.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                href={SIGN_UP_HREF}
                className="rounded-2xl bg-[var(--amber)] px-7 py-4 text-lg font-semibold text-[var(--forest-deep)] transition hover:rotate-2 hover:bg-[#f7c75f]"
              >
                Register your clinic
              </Link>
              <Link href={LOGIN_HREF} className="text-lg underline decoration-[var(--amber)] decoration-2 underline-offset-[6px] hover:decoration-4">
                Already registered? Log in
              </Link>
            </div>
          </div>
        </div>

        {/* sources + credits as running text */}
        <div className="mx-auto max-w-6xl border-t border-white/10 px-6 py-12 text-sm leading-relaxed text-[#9fbcac]">
          <p>
            <span className="font-medium text-[#f3f7f2]">Sources </span>
            {SOURCES.map((src, i) => (
              <span key={src.href} id={`source-${i + 1}`} className="scroll-mt-24 target:text-[var(--amber)]">
                <sup>{i + 1}</sup>{" "}
                <a href={src.href} target="_blank" rel="noreferrer" className="hover:text-[#f3f7f2] hover:underline">
                  {src.label}
                </a>
                .{" "}
              </span>
            ))}
          </p>
        </div>
      </section>
    </div>
  );
}

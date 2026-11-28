"use client";

import { useId } from "react";

/**
 * Decorative line drawings in the header's empty space, one theme per page:
 * Browse → microscopes, Listings → speech bubbles, Inventory → pills & medicine.
 *
 * One colour (--stone, faded), stroke only, behind the whole header incl. the nav pills. A tile of a few
 * large motifs is sized in CSS pixels and repeated horizontally, so it fills any width without
 * stretching (responsive); the header clips what sticks out. Purely decorative → aria-hidden.
 */

type Theme = "browse" | "listings" | "inventory";

const THEMES: Record<string, Theme> = {
  "/browse": "browse",
  "/listings": "listings",
  "/inventory": "inventory",
};

/** Placement of a symbol inside a tile: position, size, optional rotation (deg) and mirroring. */
type Place = { id: string; x: number; y: number; w: number; h: number; r?: number; flip?: boolean };

/** Taller than the header on purpose: the SVG is centred and the header clips it, so motifs at the edges are cut off. */
const HEIGHT = 96;
/** Enough tiles to cover very wide screens; the overflow is clipped. */
const REPEAT = 7;

const TILES: Record<Theme, { width: number; items: Place[] }> = {
  browse: {
    width: 560,
    items: [
      { id: "microscope", x: 20, y: 18, w: 64, h: 64, r: -6 },
      { id: "slide", x: 250, y: 60, w: 66, h: 26, r: -14 },
      { id: "cell", x: 420, y: 0, w: 38, h: 38 },
    ],
  },
  listings: {
    width: 560,
    items: [
      { id: "bubble-lines", x: 20, y: 22, w: 60, h: 53, r: -4 },
      { id: "envelope", x: 250, y: 52, w: 56, h: 39, r: -8 },
      { id: "bubble-dots", x: 420, y: 4, w: 50, h: 46, flip: true },
    ],
  },
  inventory: {
    width: 560,
    items: [
      { id: "capsule", x: 14, y: 38, w: 66, h: 29, r: -30 },
      { id: "bottle", x: 250, y: 30, w: 50, h: 62, r: 6 },
      { id: "tablet", x: 420, y: 4, w: 32, h: 32 },
    ],
  },
};

/** The drawings themselves. Each symbol has its own viewBox; strokes don't scale (vector-effect). */
function Symbols({ prefix }: { prefix: string }) {
  const id = (name: string) => `${prefix}-${name}`;
  return (
    <>
      {/* — Browse — */}
      <symbol id={id("microscope")} viewBox="0 0 40 40">
        <path d="M7 37h24M10 37v-3h17v3" />
        <path d="M24 34c5.5-3.5 7-11.5 1.5-18" />
        <path d="M10 27h13" />
        <path d="M13.5 6.5 18 4.6l6.2 14.6-4.5 1.9z" />
        <path d="M12 5.2 11 2.8l5-2.1 1 2.4" />
        <path d="M21.8 20.4 22 24.5" />
        <circle cx="26.5" cy="25.5" r="1.8" />
      </symbol>
      <symbol id={id("cell")} viewBox="0 0 20 20">
        <path d="M10 2c4.6 0 8 3.2 8 7.6 0 4.8-3.6 8.4-8.2 8.4C5.4 18 2 14.6 2 10.2 2 5.6 5.4 2 10 2z" />
        <circle cx="11.5" cy="8.5" r="2.6" />
        <circle cx="6.5" cy="12.5" r=".8" />
        <circle cx="12.5" cy="14" r=".6" />
      </symbol>
      <symbol id={id("slide")} viewBox="0 0 30 12">
        <rect x="1" y="1" width="28" height="10" rx="1.5" />
        <circle cx="15" cy="6" r="2.4" />
        <path d="M4 3.5v5" />
      </symbol>

      {/* — Listings — */}
      <symbol id={id("bubble-lines")} viewBox="0 0 34 30">
        <path d="M5 1h24a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H14l-7 6.5V22H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" />
        <path d="M7 8.5h20M7 14.5h12" />
      </symbol>
      <symbol id={id("bubble-dots")} viewBox="0 0 26 24">
        <path d="M13 1c6.6 0 12 4.2 12 9.4s-5.4 9.4-12 9.4c-1.5 0-3-.2-4.3-.6L3 23l1.8-5.2C2.4 16 1 13.4 1 10.4 1 5.2 6.4 1 13 1z" />
        <circle cx="8" cy="10.5" r=".9" />
        <circle cx="13" cy="10.5" r=".9" />
        <circle cx="18" cy="10.5" r=".9" />
      </symbol>
      <symbol id={id("bubble-round")} viewBox="0 0 16 14">
        <path d="M8 1c3.9 0 7 2.4 7 5.4s-3.1 5.4-7 5.4c-.8 0-1.6-.1-2.3-.3L2 13l.8-3C1.7 9 1 7.8 1 6.4 1 3.4 4.1 1 8 1z" />
      </symbol>
      <symbol id={id("envelope")} viewBox="0 0 26 18">
        <rect x="1" y="1" width="24" height="16" rx="2" />
        <path d="m2 2.5 11 8 11-8" />
      </symbol>

      {/* — Inventory — */}
      <symbol id={id("capsule")} viewBox="0 0 36 16">
        <rect x="1" y="1" width="34" height="14" rx="7" />
        <path d="M18 1v14" />
        <path d="M6 5.5c.8-.6 1.8-1 3-1" />
      </symbol>
      <symbol id={id("bottle")} viewBox="0 0 28 35">
        <rect x="6" y="1" width="16" height="6" rx="1.5" />
        <path d="M8 7v3l-4 4.5V31a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V14.5L20 10V7" />
        <rect x="7" y="17" width="14" height="10" rx="1" />
        <path d="M14 19.5v5M11.5 22h5" />
      </symbol>
      <symbol id={id("tablet")} viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="7" />
        <path d="M3.5 8h9" />
      </symbol>
      <symbol id={id("blister")} viewBox="0 0 24 31">
        <rect x="1" y="1" width="22" height="29" rx="3" />
        <circle cx="7.5" cy="8" r="3" />
        <circle cx="16.5" cy="8" r="3" />
        <circle cx="7.5" cy="15.5" r="3" />
        <circle cx="16.5" cy="15.5" r="3" />
        <circle cx="7.5" cy="23" r="3" />
        <path d="M14.5 21.5l4 3" />
      </symbol>

      <symbol id={id("dot")} viewBox="0 0 6 6">
        <circle cx="3" cy="3" r="2" />
      </symbol>
    </>
  );
}

export function HeaderDoodles({ pathname, className }: { pathname: string; className?: string }) {
  const prefix = useId().replace(/:/g, "");
  const theme = THEMES[pathname];
  if (!theme) return null;
  const tile = TILES[theme];

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={HEIGHT}
      className={[
        "pointer-events-none block text-(--stone) opacity-25 [&_*]:[vector-effect:non-scaling-stroke]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <Symbols prefix={prefix} />
        <g id={`${prefix}-tile`}>
          {tile.items.map((p, i) => {
            const cx = p.x + p.w / 2;
            const cy = p.y + p.h / 2;
            const transform = [
              p.r ? `rotate(${p.r} ${cx} ${cy})` : "",
              p.flip ? `translate(${2 * cx} 0) scale(-1 1)` : "",
            ].join(" ");
            return (
              <use
                key={i}
                href={`#${prefix}-${p.id}`}
                x={p.x}
                y={p.y}
                width={p.w}
                height={p.h}
                transform={transform.trim() || undefined}
              />
            );
          })}
        </g>
      </defs>
      {Array.from({ length: REPEAT }, (_, i) => (
        <use key={i} href={`#${prefix}-tile`} x={i * tile.width} />
      ))}
    </svg>
  );
}

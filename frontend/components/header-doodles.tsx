"use client";

import { useId } from "react";

/**
 * Decorative line drawings in the header's empty space, one theme per page:
 * Browse → magnifying glasses, compasses, and brochures, Listings → speech bubbles, Stock cards → pills & medicine.
 *
 * One colour (--stone, faded), stroke only, behind the whole header incl. the nav pills. A tile of a few
 * large motifs is sized in CSS pixels and repeated horizontally, so it fills any width without
 * stretching (responsive); the header clips what sticks out. Purely decorative → aria-hidden.
 */

type Theme = "browse" | "listings" | "stockCards";

const THEMES: Record<string, Theme> = {
  "/browse": "browse",
  "/listings": "listings",
  "/stock-cards": "stockCards",
};

/** Placement of a symbol inside a tile: position, size, optional rotation (deg) and mirroring. */
type Place = { id: string; x: number; y: number; w: number; h: number; r?: number; flip?: boolean };

/** Taller than the header on purpose: the SVG is centred and the header clips it, so motifs at the edges are cut off. */
const HEIGHT = 96;
const MOTIF_SCALE = 1.12;
/** Enough tiles to cover very wide screens; the overflow is clipped. */
const REPEAT = 7;

const TILES: Record<Theme, { width: number; items: Place[] }> = {
  browse: {
    width: 560,
    items: [
      { id: "magnifying-glass", x: 20, y: 18, w: 64, h: 64, r: -8 },
      { id: "trifold-brochure", x: 250, y: 49, w: 66, h: 38, r: -14 },
      { id: "compass", x: 420, y: 6, w: 46, h: 46, r: 12 },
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
  stockCards: {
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
      <symbol id={id("magnifying-glass")} viewBox="0 0 40 40">
        <circle cx="16" cy="16" r="12" />
        <path d="M8.5 16a7.5 7.5 0 0 1 7.5-7.5m8.5 16 2 2m1-1L36 34a1.4 1.4 0 0 1 0 2l-1 1a1.4 1.4 0 0 1-2 0l-8.5-8.5z" />
      </symbol>
      <symbol id={id("compass")} viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="14" />
        <path d="m22 10-3.5 8.5L10 22l3.5-8.5L22 10Zm-8.5 3.5 5 5M16 2v2.5m0 23V30M2 16h2.5m23 0H30" />
      </symbol>
      <symbol id={id("trifold-brochure")} viewBox="0 0 45 27">
        <path d="m2 6 13-4 14 4 14-4v19l-14 4-14-4-13 4zM15 2v19M29 6v19" />
        <path d="m5 10 7-2m-7 6 7-2m6-4 8 2v5l-8-2zm0 9 8 2m6-9 8-2m-8 6 8-2m-8 6 5-1" />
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

      {/* — Stock cards — */}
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

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={HEIGHT}
      className={[
        "pointer-events-none block text-(--stone) opacity-20 [&_*]:[vector-effect:non-scaling-stroke]",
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
      </defs>
      {Object.entries(TILES).map(([name, tile]) => {
        const tileId = `${prefix}-${name}-tile`;
        return (
          <g
            key={name}
            data-header-theme={name}
            className={`motion-safe:transition-opacity motion-safe:duration-150 ${theme === name ? "opacity-100 motion-safe:delay-150" : "opacity-0"}`}
          >
            <defs>
              <g id={tileId}>
                {tile.items.map((p, i) => {
                  const cx = p.x + p.w / 2;
                  const cy = p.y + p.h / 2;
                  const width = p.w * MOTIF_SCALE;
                  const height = p.h * MOTIF_SCALE;
                  const transform = [
                    p.r ? `rotate(${p.r} ${cx} ${cy})` : "",
                    p.flip ? `translate(${2 * cx} 0) scale(-1 1)` : "",
                  ].join(" ");
                  return (
                    <use
                      key={i}
                      href={`#${prefix}-${p.id}`}
                      x={cx - width / 2}
                      y={cy - height / 2}
                      width={width}
                      height={height}
                      transform={transform.trim() || undefined}
                    />
                  );
                })}
              </g>
            </defs>
            {Array.from({ length: REPEAT }, (_, i) => (
              <use key={i} href={`#${tileId}`} x={i * tile.width} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

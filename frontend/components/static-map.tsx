/* eslint-disable @next/next/no-img-element -- plain OSM tiles, no Next image optimisation wanted */
import { MapPin } from "@phosphor-icons/react/ssr"; // ssr build: no React context, works without "use client"
import { cn } from "@/lib/utils";
import type { ClinicLocation } from "@/lib/clinic-location";

const TILE = 256;
const COLS = [-2, -1, 0, 1, 2];
const ROWS = [-1, 0, 1];

/** World pixel position of a point at a zoom level (Web Mercator, like the tile servers). */
function project({ lat, lng }: ClinicLocation, zoom: number) {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n * TILE,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n * TILE,
  };
}

/**
 * Non-interactive map with a pin in the middle (OpenStreetMap tiles, up to ~1280×768 px).
 * Size it via className (default height h-40).
 */
export function StaticMap({ location, zoom = 15, className }: { location: ClinicLocation; zoom?: number; className?: string }) {
  const n = 2 ** zoom;
  const p = project(location, zoom);
  const tx = Math.floor(p.x / TILE);
  const ty = Math.floor(p.y / TILE);
  // offset of the point inside its tile
  const ox = p.x - tx * TILE;
  const oy = p.y - ty * TILE;

  return (
    <div role="img" aria-label="Map showing the clinic's location" className={cn("relative h-40 overflow-hidden rounded-lg border-2 bg-muted", className)}>
      <div className="absolute top-1/2 left-1/2" aria-hidden="true">
        {ROWS.map((dy) =>
          COLS.map((dx) => {
            const y = ty + dy;
            if (y < 0 || y >= n) return null;
            const x = (((tx + dx) % n) + n) % n;
            return (
              <img
                key={`${dx}/${dy}`}
                src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`}
                alt=""
                width={TILE}
                height={TILE}
                loading="lazy"
                draggable={false}
                className="absolute max-w-none select-none"
                style={{ left: dx * TILE - ox, top: dy * TILE - oy }}
              />
            );
          }),
        )}
      </div>
      <MapPin
        weight="duotone"
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-full text-(--brand) drop-shadow-[0_1px_1px_rgb(255_255_255/0.9)]"
      />
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-0 bottom-0 rounded-tl bg-white/80 px-1 text-[10px] text-(--ink-soft)"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}

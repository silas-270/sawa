"use client";

import { cn } from "@/lib/utils";

/** Up to two initials from the clinic name ("São Lucas Mission Hospital" → "SL"). */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/**
 * Photo of the clinic (`facilities.photo_url`: Storage upload, or `/clinics/…` for the demo
 * clinics – Wikimedia Commons, credits in SiteFooter), or its initials on a paper tint.
 */
export function ClinicPhoto({
  name, photo, size = 36, shape = "circle", ring, className,
}: { name: string; photo?: string | null; size?: number; shape?: "circle" | "tile"; ring?: boolean; className?: string }) {
  const src = photo || null;
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.32)) }}
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden bg-(--paper-deep) font-semibold text-(--ink-soft)",
        shape === "circle" ? "rounded-full" : "rounded-lg",
        ring && "ring-2 ring-card",
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- small avatar, local file or Storage URL
        <img src={src} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <span>{initials(name)}</span>
      )}
      {/* inner hairline so photos sit on the paper like prints */}
      <span className={cn("pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]", shape === "circle" ? "rounded-full" : "rounded-lg")} />
    </span>
  );
}

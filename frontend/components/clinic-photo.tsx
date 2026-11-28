"use client";

import { cn } from "@/lib/utils";

/**
 * Photos for the demo clinics, keyed by facility id (Wikimedia Commons, credits in SiteFooter).
 * Real clinics would upload their own (Supabase Storage) – then this lookup goes away.
 */
type DemoClinic = { photo: string };

export const DEMO_CLINICS: Record<string, DemoClinic> = {
  // Talatona Health Post
  "9fa53862-ba15-4490-ba3a-726634e4b293": { photo: "/clinics/posto-medico.jpg" },
  // São Lucas Mission Hospital
  "c4381cea-f4f2-4e54-98bd-0ab81171955a": { photo: "/clinics/mission-gate.jpg" },
  // Cazenga Community Clinic
  "65797aa8-a8c1-4c06-b486-81477aa5d31a": { photo: "/clinics/consultation.jpg" },
  // Viana Health Centre
  "7ecc60d3-ee51-47ac-9b35-f90ddbbc74dd": { photo: "/clinics/red-block.jpg" },
  // Bairro Cazenga
  "c1509241-a48f-4327-8e21-8d99b47955df": { photo: "/clinics/avenue.jpg" },
  // Huambo Clinic
  "d9358385-01c7-4bd6-ae42-edd81a0d62b9": { photo: "/clinics/courtyard.jpg" },
};

/** Up to two initials from the clinic name ("São Lucas Mission Hospital" → "SL"). */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

export function clinicPhoto(id: string): string | null {
  return DEMO_CLINICS[id]?.photo ?? null;
}

/** Photo of the clinic, or its initials on a paper tint if there is none. */
export function ClinicPhoto({
  id, name, size = 36, shape = "circle", ring, className,
}: { id: string; name: string; size?: number; shape?: "circle" | "tile"; ring?: boolean; className?: string }) {
  const src = clinicPhoto(id);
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
        // eslint-disable-next-line @next/next/no-img-element -- small local mock photos
        <img src={src} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <span>{initials(name)}</span>
      )}
      {/* inner hairline so photos sit on the paper like prints */}
      <span className={cn("pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]", shape === "circle" ? "rounded-full" : "rounded-lg")} />
    </span>
  );
}

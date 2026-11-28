import { cn } from "@/lib/utils";

/**
 * Sawa mark: one capsule, split in two halves that sit slightly apart – one clinic's surplus
 * becomes another clinic's supply. Green half = giving, ochre half = receiving.
 */
export function SawaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("shrink-0", className)}>
      <g transform="rotate(-38 16 16)">
        <path d="M14.6 10.2H9.4a5.8 5.8 0 0 0 0 11.6h5.2z" fill="var(--brand)" />
        <path d="M17.4 10.2h5.2a5.8 5.8 0 0 1 0 11.6h-5.2z" fill="var(--ochre)" />
      </g>
    </svg>
  );
}

export function SawaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <SawaMark className="size-7" />
      <span className="text-xl font-semibold tracking-tight text-(--brand-ink)">Sawa</span>
    </span>
  );
}

"use client";

import type { ReactNode } from "react";
import { AuthLinks } from "@/components/auth-links";
import { useSession } from "@/lib/sawa/hooks";

/** Renders children only when logged in; otherwise a short hint with a login link. */
export function RequireLogin({ children, what, quiet = false }: { children: ReactNode; what: string; quiet?: boolean }) {
  const { loading, signedIn } = useSession();
  if (quiet && !signedIn) return null; // render nothing instead of a hint
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!signedIn) {
    return (
      <div className="grid gap-3 rounded-xl border bg-card p-6">
        <p>Log in or register your clinic to {what}.</p>
        <AuthLinks />
      </div>
    );
  }
  return <>{children}</>;
}

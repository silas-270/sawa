"use client";

import type { ReactNode } from "react";
import { LockSimple } from "@phosphor-icons/react";
import { AuthLinks } from "@/components/auth-links";
import { EmptyState } from "@/components/states";
import { duotone } from "@/components/listing-ui";

const LockIcon = duotone(LockSimple);
import { useSession } from "@/lib/sawa/hooks";

/** Renders children only when logged in; otherwise a short hint with a login link. */
export function RequireLogin({
  children, what, quiet = false, fallback = null,
}: { children: ReactNode; what: string; quiet?: boolean; /** shown while the session is checked */ fallback?: ReactNode }) {
  const { loading, signedIn } = useSession();
  if (quiet && !signedIn) return null; // render nothing instead of a hint
  if (loading) return <>{fallback}</>;
  if (!signedIn) {
    return (
      <EmptyState icon={LockIcon} title="This page is for registered clinics" action={<AuthLinks />}>
        Log in or register your clinic to {what}. Browsing available medicines works without an account.
      </EmptyState>
    );
  }
  return <>{children}</>;
}

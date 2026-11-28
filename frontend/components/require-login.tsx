"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LockSimple } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/states";
import { duotone, primary, secondary } from "@/components/listing-ui";
import { cn } from "@/lib/utils";
import { SIGN_UP_HREF } from "@/lib/sawa/client";
import { useSession } from "@/lib/sawa/hooks";
import { loginHref } from "@/lib/sawa/redirect";

const LockIcon = duotone(LockSimple);

/** Renders children only when logged in; otherwise a hint with "Log in" (back to this page afterwards). */
export function RequireLogin({
  children, what, quiet = false, fallback = null,
}: { children: ReactNode; what: string; quiet?: boolean; /** shown while the session is checked */ fallback?: ReactNode }) {
  const pathname = usePathname();
  const { loading, signedIn } = useSession();
  if (quiet && !signedIn) return null; // render nothing instead of a hint
  if (loading) return <>{fallback}</>;
  if (!signedIn) {
    return (
      <EmptyState
        icon={LockIcon}
        title="Log in to continue"
        action={
          <>
            <Link href={loginHref(pathname)} className={cn(buttonVariants({ size: "lg" }), primary)}>Log in</Link>
            <Link href={SIGN_UP_HREF} className={cn(buttonVariants({ variant: "outline", size: "lg" }), secondary)}>Register clinic</Link>
          </>
        }
      >
        This page is for registered clinics. Log in or register your clinic to {what}. Browsing available medicines works
        without an account.
      </EmptyState>
    );
  }
  return <>{children}</>;
}

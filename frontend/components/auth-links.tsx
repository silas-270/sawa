import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SIGN_UP_HREF } from "@/lib/sawa/client";
import { loginHref } from "@/lib/sawa/redirect";

// Same as `primary` in listing-ui.tsx (that module is a client module, so it can't be imported here).
const primary = "bg-(--brand) text-white hover:bg-(--brand-ink)";

/** "Log in" + "Register clinic". `next` = page to return to after login (default: /listings). */
export function AuthLinks({ className, next }: { className?: string; next?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Link href={loginHref(next)} className={buttonVariants({ variant: "ghost" })}>Log in</Link>
      <Link href={SIGN_UP_HREF} className={cn(buttonVariants(), primary)}>Register clinic</Link>
    </div>
  );
}

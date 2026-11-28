import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LOGIN_HREF, SIGN_UP_HREF } from "@/lib/sawa/client";

const primary = "bg-emerald-800 text-white hover:bg-emerald-900";

/** "Log in" + "Register clinic" – login is disabled until a login page exists (LOGIN_HREF). */
export function AuthLinks({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {LOGIN_HREF ? (
        <Link href={LOGIN_HREF} className={buttonVariants({ variant: "ghost" })}>Log in</Link>
      ) : (
        <Button variant="ghost" type="button" disabled aria-label="Log in (coming soon)">Log in</Button>
      )}
      <Link href={SIGN_UP_HREF} className={cn(buttonVariants(), primary)}>Register clinic</Link>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { useDataVersion, useLoader, useSession } from "@/lib/sawa/hooks";

// The pill nav buttons from the original design – keep this styling.
const pillClass =
  "rounded-full px-4 text-muted-foreground aria-[current=page]:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] aria-[current=page]:text-emerald-950 hover:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] hover:text-emerald-950 motion-safe:duration-200 motion-safe:hover:[&:not([aria-current=page])]:-rotate-3";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, facility, loading } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const version = useDataVersion();
  const inbox = useLoader(() => (signedIn ? api.getInbox() : Promise.resolve(null)), [signedIn, pathname, version]);
  const actionCount = inbox.data?.actionCount ?? 0;

  const nav = [
    { href: "/", label: "Medicines", badge: 0 },
    ...(signedIn
      ? [
          { href: "/listings", label: "My listings", badge: actionCount },
        ]
      : []),
  ];

  async function signOut() {
    setMenuOpen(false);
    await api.signOut();
    router.push("/");
  }

  return (
    <header className="shrink-0 border-b bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4 sm:px-8">
        <Link href="/" className="text-xl font-semibold tracking-tight text-emerald-800">
          Sawa
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap gap-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(buttonVariants({ variant: "ghost" }), pillClass)}
            >
              {item.label}
              {item.badge > 0 && (
                <span className="ml-1 rounded-full bg-emerald-800 px-1.5 text-xs text-white" aria-label={`${item.badge} need your action`}>
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto">
          {loading ? null : signedIn ? (
            <div className="relative">
              <Button variant="outline" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-haspopup="menu">
                {facility?.name ?? "My clinic"} <ChevronDown aria-hidden="true" />
              </Button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 z-20 mt-1 grid min-w-40 rounded-lg border bg-popover p-1 shadow-md">
                  <Link role="menuitem" href="/account" onClick={() => setMenuOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                    Account
                  </Link>
                  <button role="menuitem" type="button" onClick={signOut} className="rounded-md px-3 py-2 text-left text-sm hover:bg-muted">
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login" className={cn(buttonVariants(), "bg-emerald-800 text-white hover:bg-emerald-900")}>
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AuthLinks } from "@/components/auth-links";
import { api } from "@/lib/sawa/client";
import { useDataVersion, useLoader, useSession } from "@/lib/sawa/hooks";
import { SEEN_EVENT, unreadTotal } from "@/lib/sawa/seen";

// The pill nav buttons from the original design – keep this styling.
const pillClass =
  "rounded-full px-4 text-muted-foreground aria-[current=page]:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] aria-[current=page]:text-emerald-950 hover:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] hover:text-emerald-950 motion-safe:duration-200 motion-safe:hover:[&:not([aria-current=page])]:-rotate-3";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, facility, loading } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const version = useDataVersion();
  // Badge = sum of the orange "new" circles on My listings (active listings only).
  const listings = useLoader(() => (signedIn ? api.myListings() : Promise.resolve(null)), [signedIn, pathname, version]);
  const [, setSeenVersion] = useState(0); // re-render when cards are marked read
  useEffect(() => {
    const h = () => setSeenVersion((v) => v + 1);
    window.addEventListener(SEEN_EVENT, h);
    return () => window.removeEventListener(SEEN_EVENT, h);
  }, []);
  const active = listings.data ? [...listings.data.offers, ...listings.data.demands].filter((l) => l.status === "active") : [];
  const actionCount = facility ? unreadTotal(facility.id, active) : 0;

  const nav = [
    { href: "/", label: "Browse", badge: 0 },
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
                <span className="ml-1 rounded-full bg-emerald-800 px-1.5 text-xs text-white" aria-label={`${item.badge} new on My listings`}>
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
            <AuthLinks />
          )}
        </div>
      </div>
    </header>
  );
}

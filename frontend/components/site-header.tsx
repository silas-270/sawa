"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CaretDownIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { AuthLinks } from "@/components/auth-links";
import { Skeleton } from "@/components/states";
import { api } from "@/lib/sawa/client";
import { useDataVersion, useLoader, useSession } from "@/lib/sawa/hooks";
import { SEEN_EVENT, unreadTotal } from "@/lib/sawa/seen";

const pillClass =
  "rounded-full border-2 px-4 text-muted-foreground aria-[current=page]:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] aria-[current=page]:text-emerald-950 hover:border-[#7b8881] hover:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] hover:text-emerald-950 motion-safe:duration-200 motion-safe:hover:-rotate-3";

/** Up to two initials from the clinic name ("São Lucas Mission Hospital" → "SL"). */
function initials(name: string) {
  const words = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, facility, loading } = useSession();
  const version = useDataVersion();
  // Badge = sum of the orange "new" circles on Listings (active listings only).
  const listings = useLoader(() => (signedIn ? api.myListings() : Promise.resolve(null)), [signedIn, pathname, version]);
  const [, setSeenVersion] = useState(0); // re-render when cards are marked read
  useEffect(() => {
    const h = () => setSeenVersion((v) => v + 1);
    window.addEventListener(SEEN_EVENT, h);
    return () => window.removeEventListener(SEEN_EVENT, h);
  }, []);
  const active = listings.data ? [...listings.data.offers, ...listings.data.demands].filter((l) => l.status === "active") : [];
  const actionCount = facility ? unreadTotal(facility.id, active) : 0;

  const clinicName = facility?.name ?? "My clinic";
  const onAccount = pathname.startsWith("/account");

  const nav = [
    { href: "/", label: "Browse", badge: 0 },
    { href: "/inventory", label: "Inventory", badge: 0 },
    ...(signedIn
      ? [
          { href: "/listings", label: "Listings", badge: actionCount },
        ]
      : []),
  ];

  async function signOut() {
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
                <>
                  <span className="sr-only">, {item.badge} new</span>
                  {/* "Listings · 3" at rest, pill on hover. Both share one grid cell so the width never jumps. */}
                  <span aria-hidden="true" className="grid place-items-center tabular-nums">
                    <span className="flex gap-1.5 [grid-area:1/1] group-hover/button:invisible">
                      <span>·</span>
                      {item.badge}
                    </span>
                    <span className="invisible rounded-full bg-emerald-800 px-1.5 text-xs text-white [grid-area:1/1] group-hover/button:visible">
                      {item.badge}
                    </span>
                  </span>
                </>
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto">
          {loading ? (
            <span className="flex items-center gap-2 py-1 pl-1" aria-hidden="true">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="hidden h-4 w-32 sm:block" />
            </span>
          ) : signedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                title={clinicName}
                data-current={onAccount || undefined}
                className={cn(
                  "group flex items-center gap-1 rounded-full py-1 pr-2 pl-1 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-colors",
                  "hover:bg-emerald-50 hover:text-emerald-950 data-popup-open:bg-emerald-50 data-popup-open:text-emerald-950",
                  "data-current:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] data-current:text-emerald-950",
                )}
              >
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-800 text-xs font-semibold text-white"
                >
                  {initials(clinicName)}
                </span>
                <span className="sr-only">{clinicName}, account menu</span>
                <CaretDownIcon weight="duotone" aria-hidden="true" className="size-4 motion-safe:transition-transform group-data-popup-open:rotate-180" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <div className="px-2 py-1.5">
                  <p className="truncate text-sm font-medium text-foreground" title={clinicName}>{clinicName}</p>
                  {facility?.organisation_name && (
                    <p className="truncate text-xs text-muted-foreground">{facility.organisation_name}</p>
                  )}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/account")}>
                  <UserIcon weight="duotone" aria-hidden="true" /> Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <SignOutIcon weight="duotone" aria-hidden="true" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <AuthLinks />
          )}
        </div>
      </div>
    </header>
  );
}

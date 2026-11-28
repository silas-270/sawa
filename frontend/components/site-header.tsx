"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CaretDown, SignOut, UserCircle } from "@phosphor-icons/react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthLinks } from "@/components/auth-links";
import { ClinicPhoto } from "@/components/clinic-photo";
import { SawaLogo } from "@/components/logo";
import { Skeleton } from "@/components/states";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { useDataVersion, useLoader, useSession } from "@/lib/sawa/hooks";
import { SEEN_EVENT, unreadTotal } from "@/lib/sawa/seen";

const headerArtwork = [
  { href: "/browse", image: "/header-browse.png" },
  { href: "/inventory", image: "/header-inventory.png" },
  { href: "/listings", image: "/header-listings.png" },
];

// The pill nav buttons from the original design (two-tone fill, slight tilt on hover) – keep this styling.
const pillClass =
  "rounded-full border-2 px-4 text-(--ink-soft) aria-[current=page]:bg-[linear-gradient(90deg,var(--brand-tint)_50%,var(--brand-tint-deep)_50%)] aria-[current=page]:text-(--brand-ink) hover:bg-[linear-gradient(90deg,var(--brand-tint)_50%,var(--brand-tint-deep)_50%)] hover:text-(--brand-ink) hover:border-[#7b8881] motion-safe:duration-200 motion-safe:hover:-rotate-3";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, facility, loading } = useSession();
  const version = useDataVersion();
  const listings = useLoader(() => (signedIn ? api.myListings() : Promise.resolve(null)), [signedIn, pathname, version]);
  const [, setSeenVersion] = useState(0);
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
    { href: "/browse", label: "Browse", badge: 0 },
    ...(signedIn
      ? [
          { href: "/listings", label: "Listings", badge: actionCount },
          { href: "/inventory", label: "Inventory", badge: 0 },
        ]
      : []),
  ];

  async function signOut() {
    await api.signOut();
    router.push("/");
  }

  return (
    <header className="relative isolate shrink-0 border-b bg-card">
      {headerArtwork.map(({ href, image }) => (
        <span
          key={href}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-contain bg-center bg-no-repeat mix-blend-multiply sm:bg-[length:min(100%,72rem)_auto] motion-safe:transition-opacity motion-safe:duration-150 dark:mix-blend-screen dark:invert",
            pathname === href ? "opacity-100 motion-safe:delay-150" : "opacity-0",
          )}
          style={{ backgroundImage: `url(${image})` }}
        />
      ))}
      <div className="relative mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3.5 sm:px-8">
        <Link href="/" aria-label="Sawa" className="-ml-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <SawaLogo />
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
                  <span aria-hidden="true" className="grid place-items-center tabular-nums">
                    <span className="flex gap-1.5 tabular-nums [grid-area:1/1] group-hover/button:invisible">
                      <span>·</span>
                      {item.badge}
                    </span>
                    <span className="invisible rounded-full bg-(--brand) px-1.5 text-xs text-white tabular-nums [grid-area:1/1] group-hover/button:visible">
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
              <Skeleton className="size-9 rounded-full" />
            </span>
          ) : signedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                title={clinicName}
                data-current={onAccount || undefined}
                className={cn(
                  "group flex items-center gap-1 rounded-full py-1 pr-2 pl-1 text-sm text-(--ink-soft) outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-colors",
                  "hover:bg-(--brand-tint) data-popup-open:bg-(--brand-tint) data-current:bg-(--brand-tint)",
                )}
              >
                {facility && <ClinicPhoto id={facility.id} name={clinicName} size={32} />}
                <span className="sr-only">{clinicName}, account menu</span>
                <CaretDown weight="bold" aria-hidden="true" className="size-4 motion-safe:transition-transform group-data-popup-open:rotate-180" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <div className="flex items-center gap-2.5 px-2 py-1.5">
                  {facility && <ClinicPhoto id={facility.id} name={clinicName} size={36} shape="tile" />}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground" title={clinicName}>{clinicName}</p>
                    {facility?.organisation_name && (
                      <p className="truncate text-xs text-muted-foreground">{facility.organisation_name}</p>
                    )}
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/account")}>
                  <UserCircle weight="duotone" aria-hidden="true" /> Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <SignOut weight="duotone" aria-hidden="true" /> Log out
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

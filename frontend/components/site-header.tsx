"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
import { HeaderDoodles } from "@/components/header-doodles";
import { ClinicPhoto } from "@/components/clinic-photo";
import { SawaLogo } from "@/components/logo";
import { Skeleton } from "@/components/states";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { useSession } from "@/lib/sawa/hooks";

// The pill nav buttons from the original design (two-tone fill, slight tilt on hover) – keep this styling.
const pillClass =
  "rounded-full border-2 px-4 text-(--ink-soft) aria-[current=page]:bg-[linear-gradient(90deg,var(--brand-tint)_50%,var(--brand-tint-deep)_50%)] aria-[current=page]:text-(--brand-ink) hover:bg-[linear-gradient(90deg,var(--brand-tint)_50%,var(--brand-tint-deep)_50%)] hover:text-(--brand-ink) hover:border-[#7b8881] motion-safe:duration-200 motion-safe:hover:-rotate-3";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, facility, loading } = useSession();
  const clinicName = facility?.name ?? "My clinic";
  const onAccount = pathname.startsWith("/account");

  const nav = [
    { href: "/browse", label: "Browse" },
    ...(signedIn
      ? [
          { href: "/listings", label: "Listings" },
          { href: "/inventory", label: "Inventory" },
        ]
      : []),
  ];

  // Leave protected pages behind; replace() so "back" doesn't return to them.
  async function signOut() {
    try {
      await api.signOut();
    } finally {
      router.replace("/browse");
    }
  }

  return (
    <header className="relative isolate shrink-0 overflow-hidden border-b bg-card">
      <HeaderDoodles pathname={pathname} className="absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2" />
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3.5 sm:px-8">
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
            <AuthLinks next={pathname} />
          )}
        </div>
      </div>
    </header>
  );
}

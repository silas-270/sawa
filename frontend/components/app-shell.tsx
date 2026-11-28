"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { MobileTabBar, SiteHeader } from "@/components/site-header";
import { useLiveUpdates } from "@/lib/sawa/hooks";
import { cn } from "@/lib/utils";

/**
 * Page chrome.
 *  - /sign-up/map is the map picker inside the LocationField modal's iframe → no chrome at all
 *  - /sign-up renders its own <main> → header, no content container
 *  - / is the full-bleed landing page → header, no content container, footer
 *  - everything else → header, centered content container, footer
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useLiveUpdates(); // one Realtime connection per tab (header badge + Listings)
  if (pathname === "/sign-up/map") return children;
  if (pathname.startsWith("/sign-up")) {
    return (
      <>
        <SiteHeader />
        {children}
        <MobileTabBar />
      </>
    );
  }
  if (pathname === "/") {
    return (
      <>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <MobileTabBar />
      </>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className={cn("mx-auto w-full flex-1 px-4 py-6 sm:px-8 sm:py-10", pathname === "/stock-cards" ? "max-w-7xl" : "max-w-5xl")}>{children}</main>
      <SiteFooter />
      <MobileTabBar />
    </>
  );
}

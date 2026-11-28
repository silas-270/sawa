"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { useLiveUpdates } from "@/lib/sawa/hooks";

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
  if (pathname.startsWith("/lab")) return children; // style lab brings its own chrome (components/lab/lab-shell.tsx)
  if (pathname.startsWith("/sign-up")) {
    return (
      <>
        <SiteHeader />
        {children}
      </>
    );
  }
  if (pathname === "/") {
    return (
      <>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">{children}</main>
      <SiteFooter />
    </>
  );
}

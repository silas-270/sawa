"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

/**
 * Page chrome.
 *  - /sign-up/map is rendered inside an iframe of the signup form → no chrome at all
 *  - /sign-up uses the full width (form + map) → header, no content container
 *  - everything else → header, centered content container, footer
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/sign-up/map") return children;
  if (pathname.startsWith("/sign-up")) {
    return (
      <>
        <SiteHeader />
        {children}
      </>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className={cn("mx-auto w-full flex-1 px-5 py-8 sm:px-8 sm:py-10", pathname === "/inventory" ? "max-w-7xl" : "max-w-5xl")}>{children}</main>
      <SiteFooter />
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ClinicSessionProvider, useClinicSession } from "@/components/clinic-session";
import { getSection, sections } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const pillClass =
  "rounded-full px-4 text-muted-foreground aria-[current=page]:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] aria-[current=page]:text-emerald-950 hover:bg-[linear-gradient(90deg,var(--color-emerald-100)_50%,var(--color-emerald-200)_50%)] hover:text-emerald-950 motion-safe:duration-200 motion-safe:hover:[&:not([aria-current=page])]:-rotate-3";

function Header({ isHome, isSignup }: { isHome: boolean; isSignup: boolean }) {
  const section = getSection(useSearchParams().get("view"));
  const { clinic, ready } = useClinicSession();

  return (
    <header className="shrink-0 border-b bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4 sm:px-8">
        <Link href="/" className="text-xl font-semibold tracking-tight text-emerald-800">Sawa</Link>
        <nav aria-label="Main navigation" className="flex flex-wrap gap-1">
          {sections.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              scroll={false}
              aria-current={isHome && section === label ? "page" : undefined}
              className={cn(buttonVariants({ variant: "ghost" }), pillClass)}
            >
              {label}
            </Link>
          ))}
        </nav>
        {ready && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {clinic ? (
              <span className="text-sm font-medium text-emerald-800">{clinic.name}</span>
            ) : (
              <>
                <Button variant="ghost" className="rounded-full px-4" type="button" disabled aria-label="Log in (coming soon)">
                  Log in
                </Button>
                <Link
                  href="/sign-up"
                  aria-current={isSignup ? "page" : undefined}
                  className={cn(buttonVariants({ variant: "outline" }), pillClass)}
                >
                  Register clinic
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

export function SawaShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/sign-up/map") return children;

  return (
    <Suspense>
      <ClinicSessionProvider>
        <Header isHome={pathname === "/"} isSignup={pathname === "/sign-up"} />
        {children}
      </ClinicSessionProvider>
    </Suspense>
  );
}

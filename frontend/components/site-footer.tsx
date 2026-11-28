import { SawaLogo } from "@/components/logo";
import { LOGIN_HREF, SIGN_UP_HREF } from "@/lib/sawa/client";
import Link from "next/link";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Medicines",
    links: [
      { href: "/browse", label: "Browse offers" },
      { href: "/listings", label: "My listings" },
      { href: "/inventory", label: "Stock-card scan" },
    ],
  },
  {
    title: "Clinics",
    links: [
      { href: SIGN_UP_HREF, label: "Register clinic" },
      { href: LOGIN_HREF, label: "Log in" },
      { href: "/account", label: "Account" },
    ],
  },
];

const linkClass =
  "rounded-sm underline-offset-2 outline-none hover:text-(--brand-ink) hover:underline focus-visible:ring-2 focus-visible:ring-ring";

/** Site footer: brand + short navigation, then the required attributions (WHO eEML data, clinic photos). */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-card text-sm">
      <div className="mx-auto max-w-5xl px-4 sm:px-8">
        <div className="grid gap-8 py-10 sm:grid-cols-[1fr_auto_auto] sm:gap-16">
          <div className="max-w-xs">
            <Link href="/" aria-label="Sawa home" className="-ml-1 inline-block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <SawaLogo />
            </Link>
            <p className="mt-3 leading-relaxed text-(--ink-soft)">
              Clinics share surplus medicines with neighbours who need them, before they expire.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{col.title}</h2>
              <ul className="mt-3 grid gap-2 text-(--ink-soft)">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </footer>
  );
}

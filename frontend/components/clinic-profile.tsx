"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthLinks } from "@/components/auth-links";
import { StaticMap } from "@/components/static-map";
import { ClinicAvatar, CountPill, expiryTextClass, NeedIcon, primary, SurplusIcon, UrgencyIcon } from "@/components/listing-ui";
import { ErrorState, LoadingRegion, Skeleton } from "@/components/states";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { useLoader, useSession } from "@/lib/sawa/hooks";
import { expiryText, km, ownerTypeLabel, qty, urgencyLabel } from "@/lib/sawa/format";
import type { ClinicProfile, PublicFacility, Urgency } from "@/lib/sawa/api";

/**
 * Clinic profile ("Steckbrief").
 *   <ClinicName facility={…} />    clickable name, opens the profile as a modal
 *   <ClinicProfileDialog />        the modal on its own (controlled)
 *   <ClinicProfileCard />          the card content, data comes in as props
 * `facility` only needs the public fields; everything else is loaded when signed in.
 */

/**
 * The clinic's name as a subtle link (dotted underline). Don't put it inside a button, link or label.
 * Add `truncate` via className where the name must stay on one line.
 */
export function ClinicName({ facility, className }: { facility: PublicFacility; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "max-w-full cursor-pointer rounded-sm text-left align-bottom font-medium underline decoration-muted-foreground/50 decoration-dotted underline-offset-3 outline-none",
          "hover:text-(--brand) hover:decoration-current hover:decoration-solid focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {facility.name}
      </button>
      <ClinicProfileDialog facility={open ? facility : null} onClose={() => setOpen(false)} />
    </>
  );
}

export function ClinicProfileDialog({ facility, onClose }: { facility: PublicFacility | null; onClose: () => void }) {
  return (
    <Dialog open={!!facility} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        {facility && <ClinicProfileLoader key={facility.id} facility={facility} />}
      </DialogContent>
    </Dialog>
  );
}

function ClinicProfileLoader({ facility }: { facility: PublicFacility }) {
  const session = useSession();
  const profile = useLoader(
    () => (session.signedIn ? api.getClinicProfile(facility.id) : Promise.resolve(null)),
    [facility.id, session.signedIn],
  );

  return (
    <ClinicProfileCard
      facility={facility}
      profile={profile.data}
      isMe={session.facility?.id === facility.id}
      signedIn={session.loading || session.signedIn}
      error={profile.error && <ErrorState message={profile.error} onRetry={profile.reload} />}
    />
  );
}

/** Must be rendered inside a Dialog (uses DialogTitle). No `profile` yet → skeleton. */
export function ClinicProfileCard({
  facility,
  profile,
  signedIn,
  isMe,
  error,
}: {
  facility: PublicFacility;
  profile?: ClinicProfile | null;
  signedIn: boolean;
  isMe?: boolean;
  error?: ReactNode;
}) {
  const pathname = usePathname();
  return (
    <article>
      <header className="grid justify-items-center gap-2 rounded-t-xl border-b bg-(--paper) px-6 pt-8 pb-5 text-center">
        <ClinicAvatar name={facility.name} photo={facility.photo_url} large />
        <DialogTitle className="text-xl leading-tight font-semibold">{facility.name}</DialogTitle>
        <DialogDescription className={cn(!facility.organisation_name && "sr-only")}>
          {facility.organisation_name ?? `Profile of ${facility.name}`}
        </DialogDescription>
        <p className="flex flex-wrap justify-center gap-1.5 text-xs font-medium">
          <span className="rounded-full border bg-background px-2.5 py-0.5">{ownerTypeLabel[facility.owner_type]}</span>
          {isMe && <span className="rounded-full bg-(--brand) px-2.5 py-0.5 text-white">Your clinic</span>}
        </p>
      </header>

      <div className="grid gap-5 p-5">
        {!signedIn ? (
          <div className="grid justify-items-center gap-3 text-center">
            <p className="text-muted-foreground">Log in or register your clinic to see distance, surplus and needs.</p>
            <AuthLinks next={pathname} />
          </div>
        ) : error ? (
          error
        ) : !profile ? (
          <LoadingRegion label="Loading clinic profile" className="grid gap-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </LoadingRegion>
        ) : (
          <ProfileDetails profile={profile} isMe={isMe} />
        )}
      </div>
    </article>
  );
}

const urgencyText: Record<Urgency, string> = { low: "text-muted-foreground", medium: "text-(--ochre-ink)", high: "font-medium text-(--brick)" };

function ProfileDetails({ profile, isMe }: { profile: ClinicProfile; isMe?: boolean }) {
  const { facility, offers, demands, distance_km } = profile;
  const hasLocation = facility.lat !== null && facility.lng !== null;
  const since = new Date(facility.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

  return (
    <>
      <dl className="grid grid-cols-2 divide-x rounded-lg border-2 text-center">
        <div className="px-3 py-2">
          <dt className="text-xs text-muted-foreground">Distance</dt>
          <dd className="font-semibold tabular-nums">{km(distance_km) ?? "–"}</dd>
        </div>
        <div className="px-3 py-2">
          <dt className="text-xs text-muted-foreground">On Sawa since</dt>
          <dd className="font-semibold">{since}</dd>
        </div>
      </dl>

      {hasLocation && <StaticMap location={{ lat: facility.lat!, lng: facility.lng! }} className="h-36" />}

      <ListingSection
        title="Surplus"
        empty="Nothing offered right now."
        icon={<SurplusIcon className="size-4" />}
        rows={offers.map((o) => ({
          id: o.id,
          name: o.product.name,
          amount: qty(o.quantity, o.product.base_unit),
          note: expiryText(o.expiry_date),
          noteClass: expiryTextClass(o.expiry_date) ?? "text-muted-foreground",
        }))}
      />
      <ListingSection
        title="Needs"
        empty="No open needs."
        icon={<NeedIcon className="size-4" />}
        rows={demands.map((d) => ({
          id: d.id,
          name: d.product.name,
          amount: qty(d.quantity, d.product.base_unit),
          note: d.urgency === "high" ? urgencyLabel.high : `${urgencyLabel[d.urgency]} priority`,
          noteClass: urgencyText[d.urgency],
          noteIcon: <UrgencyIcon urgency={d.urgency} className="size-3.5" />,
        }))}
      />

      {!isMe && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
          {
            (facility.contact_mail ? (
              <a href={`mailto:${facility.contact_mail}`} className={cn(buttonVariants(), primary)}>
                <EnvelopeSimple weight="duotone" aria-hidden="true" /> Email
              </a>
            ) : (
              <p className="text-xs text-muted-foreground">Email is shared once you&apos;re connected.</p>
            ))}
        </footer>
      )}
    </>
  );
}

const ROWS = 3;

type Row = { id: string; name: string; amount: string; note: string; noteClass: string; noteIcon?: ReactNode };

function ListingSection({ title, icon, rows, empty }: { title: string; icon: ReactNode; rows: Row[]; empty: string }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <section className="grid gap-1">
      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {icon}
        {title}
        <CountPill count={rows.length} />
      </h3>
      {rows.length === 0 ? (
        <p className="py-1 text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {(showAll ? rows : rows.slice(0, ROWS)).map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 py-2">
              <span className="truncate font-medium" title={r.name}>{r.name}</span>
              <span className="text-right font-semibold tabular-nums">{r.amount}</span>
              <span className={cn("col-span-2 flex items-center gap-1 text-xs", r.noteClass)}>{r.noteIcon}{r.note}</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > ROWS && (
        <Button variant="ghost" size="sm" className="justify-self-start text-(--brand)" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show less" : `Show ${rows.length - ROWS} more`}
        </Button>
      )}
    </section>
  );
}

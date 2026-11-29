import type { MatchFactors, OwnerType, Urgency } from "./api";

/** "1 tablet" / "1200 tablets" / "50 ml" */
export function qty(n: number, unit: string): string {
  const noPlural = ["ml", "unit"].includes(unit);
  return `${n.toLocaleString("en")} ${noPlural || n === 1 ? unit : `${unit}s`}`;
}

export function daysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const ms = new Date(isoDate + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime();
  return Math.round(ms / 86_400_000);
}

/** "expires in 33 days" / "expires today" / "no expiry date" */
export function expiryText(isoDate: string | null): string {
  const d = daysUntil(isoDate);
  if (d === null) return "no expiry date";
  if (d < 0) return "expired";
  if (d === 0) return "expires today";
  if (d < 60) return `expires in ${d} day${d === 1 ? "" : "s"}`;
  return `expires ${formatDate(isoDate!)}`;
}

/** Expiry date already passed (expiring today still counts as usable). */
export function isExpired(isoDate: string | null): boolean {
  const d = daysUntil(isoDate);
  return d !== null && d < 0;
}

/** Expiring within 60 days → worth highlighting. */
export function expiresSoon(isoDate: string | null): boolean {
  const d = daysUntil(isoDate);
  return d !== null && d >= 0 && d < 60;
}

export function formatDate(isoDate: string): string {
  return new Date(isoDate + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function km(distance: number | null | undefined): string | null {
  return distance === null || distance === undefined ? null : `${Number(distance).toLocaleString("en", { maximumFractionDigits: 1 })} km`;
}

export const ownerTypeLabel: Record<OwnerType, string> = {
  public: "Public",
  ngo: "NGO",
  private_non_profit: "Private non-profit",
};

export const urgencyLabel: Record<Urgency, string> = { low: "Low", medium: "Medium", high: "Urgent" };

/** Short human reasons for a match, from the ranking factors. */
export function matchReasons(f: MatchFactors, distanceKm: number | null): string[] {
  const reasons: string[] = [];
  if (f.coverage >= 0.999) reasons.push("covers the full need");
  else reasons.push(`covers ${Math.round(f.coverage * 100)} %`);
  if (f.expiry >= 0.5) reasons.push("expires soon");
  if (distanceKm !== null) reasons.push(`${km(distanceKm)} away`);
  if (f.urgency >= 1) reasons.push("urgent need");
  return reasons;
}

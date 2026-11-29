import type { StockCardTranscription } from "./stock-card";

const day = 86_400_000;
/** Same window as "expires soon" elsewhere in Sawa: enough time to arrange a handover. */
export const expiringWithinDays = 60;

function dateValue(value: string | null): number | null {
  if (!value || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : null;
}

function expiryValue(value: string): number | null {
  const month = /^([0-9]{4})-([0-9]{2})$/.exec(value.trim());
  if (month) {
    const year = Number(month[1]);
    const number = Number(month[2]);
    return number >= 1 && number <= 12 ? Date.UTC(year, number, 0) : null;
  }
  return dateValue(value.trim());
}

type Batch = { expiry: number | null; quantity: number };

export function forecastStockCard(card: StockCardTranscription, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const rows = card.rows.toSorted((a, b) => a.sourceRow - b.sourceRow);
  const stock = rows.findLast((row) => row.stock !== null)?.stock ?? card.carriedForwardStock;
  const batches: Batch[] = [];
  if (card.carriedForwardStock !== null && card.carriedForwardStock > 0) {
    const expiry = card.carriedForwardExpiryDates.length === 1 ? expiryValue(card.carriedForwardExpiryDates[0]) : null;
    batches.push({ expiry, quantity: card.carriedForwardStock });
  }

  const dailyOut = new Map<number, number>();
  for (const row of rows) {
    const expiry = row.expiryDates.length === 1 ? expiryValue(row.expiryDates[0]) : null;
    if (row.quantityIn && row.quantityIn > 0) batches.push({ expiry, quantity: row.quantityIn });

    let outgoing = Math.max(0, row.quantityOut ?? 0);
    if (outgoing > 0) {
      const date = dateValue(row.date.iso);
      if (date !== null) dailyOut.set(date, (dailyOut.get(date) ?? 0) + outgoing);
    }
    batches.sort((a, b) => (a.expiry ?? -Infinity) - (b.expiry ?? -Infinity));
    for (const batch of batches) {
      const used = Math.min(batch.quantity, outgoing);
      batch.quantity -= used;
      outgoing -= used;
      if (outgoing <= 0) break;
    }

    // A written physical count or corrected balance is authoritative. Its unexplained
    // difference has no known expiry, so keep it separate from dated deliveries.
    if (row.stock !== null) {
      const difference = row.stock - batches.reduce((total, batch) => total + batch.quantity, 0);
      if (difference > 0) batches.push({ expiry: null, quantity: difference });
      if (difference < 0) {
        let missing = -difference;
        for (const batch of batches) {
          const removed = Math.min(batch.quantity, missing);
          batch.quantity -= removed;
          missing -= removed;
          if (missing <= 0) break;
        }
      }
    }
  }

  const observations = [...dailyOut].sort(([a], [b]) => a - b);
  let rate: number | null = null;
  if (observations.length >= 2) {
    const first = observations[0][0];
    let cumulative = 0;
    const points = [[-1, 0], ...observations.map(([date, quantity]) => {
      cumulative += quantity;
      return [(date - first) / day, cumulative];
    })];
    const meanX = points.reduce((sum, [x]) => sum + x, 0) / points.length;
    const meanY = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
    const covariance = points.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0);
    const variance = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0);
    if (variance > 0 && covariance > 0) rate = covariance / variance;
  }

  const unknownStock = batches.filter((batch) => batch.expiry === null).reduce((sum, batch) => sum + batch.quantity, 0);

  // Batches past their expiry date are not usable stock.
  const expired = batches
    .filter((batch): batch is Batch & { expiry: number } => batch.expiry !== null && batch.expiry <= today && batch.quantity > 0)
    .sort((a, b) => a.expiry - b.expiry)
    .map((batch) => ({ expiry: isoDay(batch.expiry), quantity: Math.floor(batch.quantity) }));
  const usable = batches
    .filter((batch) => batch.quantity > 0 && (batch.expiry === null || batch.expiry > today))
    .sort((a, b) => (a.expiry ?? -Infinity) - (b.expiry ?? -Infinity));
  const usableStock = usable.reduce((sum, batch) => sum + batch.quantity, 0);

  // Walk forward from today, using batches in the same order as the history
  // (unknown expiry first, then earliest expiry). Whatever is left of a batch
  // when it expires is wasted, and time skips ahead to the next batch.
  let runout: number | null = stock === null ? null : usableStock <= 0 ? today : null;
  const wasted: { expiry: number; quantity: number }[] = [];
  // True when the last stock expires before it is used up: the runout date is then that expiry date.
  let endsAtExpiry = false;
  if (rate !== null && usableStock > 0) {
    let elapsed = 0;
    for (const batch of usable) {
      if (batch.expiry === null) {
        elapsed += batch.quantity / rate;
        endsAtExpiry = false;
        continue;
      }
      const daysUntilExpiry = (batch.expiry - today) / day;
      const left = batch.quantity - Math.max(0, daysUntilExpiry - elapsed) * rate;
      if (left > 0) {
        wasted.push({ expiry: batch.expiry, quantity: left });
        elapsed = Math.max(elapsed, daysUntilExpiry);
        endsAtExpiry = true;
      } else {
        elapsed += batch.quantity / rate;
        endsAtExpiry = false;
      }
    }
    // Expired leftovers never move `elapsed` past their expiry date, so they don't extend the runout.
    runout = today + Math.ceil(elapsed) * day;
  }

  let offerableStock = Math.max(0, Math.floor(usableStock - (card.warningLevel ?? 0)));
  const expiring = wasted
    .filter((batch) => batch.expiry - today <= expiringWithinDays * day)
    .flatMap((batch) => {
      const surplus = Math.min(Math.floor(batch.quantity), offerableStock);
      offerableStock -= surplus;
      return surplus > 0 ? [{ expiry: isoDay(batch.expiry), quantity: surplus }] : [];
    });

  return {
    stock,
    usableStock: stock === null ? null : Math.floor(usableStock),
    dailyUse: rate,
    runoutDate: runout === null ? null : isoDay(runout),
    endsAtExpiry,
    expired,
    expiring,
    unknownStock,
    // Earliest expiry among the stock that is left (earliest-expiring given out first) – what goes out next.
    nextExpiry: (() => {
      const next = usable.find((batch) => batch.expiry !== null)?.expiry;
      return next == null ? null : isoDay(next);
    })(),
  };
}

function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export type StockLevel = "out" | "low" | "ok";

/**
 * One status for the stock pill: based on stock that hasn't expired yet,
 * assuming the earliest-expiring stock was given out first (best case).
 */
export function stockStatus(forecast: ReturnType<typeof forecastStockCard>, warningLevel: number | null) {
  if (forecast.usableStock === null) return null;
  const usable = forecast.usableStock;
  const expired = forecast.expired.reduce((sum, batch) => sum + batch.quantity, 0);
  const level: StockLevel = usable <= 0 ? "out" : warningLevel !== null && usable <= warningLevel ? "low" : "ok";
  const headline = usable > 0
    ? `${usable} ${expired > 0 ? "usable" : "in stock"}`
    : expired > 0 ? "No usable stock" : "Out of stock";
  const details = [
    expired > 0 ? `${expired} of ${usable + expired} expired` : null,
    warningLevel !== null && usable > 0 ? `warning level ${warningLevel}` : null,
  ].filter((detail) => detail !== null);
  return { level, headline, details, expired, usable: Math.max(0, usable), warningLevel };
}

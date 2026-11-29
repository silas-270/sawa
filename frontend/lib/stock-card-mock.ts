import type { StockCardTranscription } from "./stock-card";

/**
 * Demo: three stock cards as an inventory system would export them. Dates are relative to `today`,
 * so the forecast always tells the same story:
 * - Artemether + lumefantrine: large batch expiring in ~40 days, slow use → surplus
 * - Amoxicillin: below the warning level, runs out within a week → request
 * - Metformin: healthy stock, fresh expiry → nothing to do
 */
export type MockStockCard = { eml: string; card: StockCardTranscription };

type Movement = { daysAgo: number; out?: number; in?: number; expiry?: string; ref?: string };

const day = 86_400_000;

function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function rawDay(time: number): string {
  const [year, month, date] = isoDay(time).split("-");
  return `${date}.${month}.${year.slice(2)}`;
}

function buildCard(today: number, card: {
  description: string;
  code: string;
  warningLevel: number;
  carriedForward: number;
  carriedForwardExpiry: string;
  movements: Movement[];
}): StockCardTranscription {
  let stock = card.carriedForward;
  const rows = card.movements
    .toSorted((a, b) => b.daysAgo - a.daysAgo)
    .map((movement, index) => {
      const time = today - movement.daysAgo * day;
      stock += (movement.in ?? 0) - (movement.out ?? 0);
      return {
        sourceRow: index + 1,
        date: { raw: rawDay(time), iso: isoDay(time) },
        originDestinationReference: movement.ref ?? (movement.in ? "Central pharmacy" : "Outpatient"),
        quantityIn: movement.in ?? null,
        quantityOut: movement.out ?? null,
        stock,
        expiryDates: movement.expiry ? [movement.expiry] : [],
      };
    });
  return {
    description: card.description,
    code: card.code,
    warningLevel: card.warningLevel,
    carriedForwardStock: card.carriedForward,
    carriedForwardExpiryDates: [card.carriedForwardExpiry],
    rows,
    reviewFlags: [],
  };
}

/** Issues on the given days ago, cycling through `amounts`. */
function issues(daysAgo: number[], amounts: number[], ref?: string): Movement[] {
  return daysAgo.map((ago, index) => ({ daysAgo: ago, out: amounts[index % amounts.length], ref }));
}

export function mockStockCards(now = new Date()): MockStockCard[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const inDays = (days: number) => isoDay(today + days * day);

  return [
    {
      eml: "373:oral-solid-tablet:20-mg-120-mg",
      card: buildCard(today, {
        description: "ARTEMETHER 20 mg / LUMEFANTRINE 120 mg, tab.",
        code: "DORAARLU2T-",
        warningLevel: 120,
        // Bought in for the rainy season; demand has dropped since.
        carriedForward: 960,
        carriedForwardExpiry: inDays(40),
        movements: issues([20, 18, 15, 13, 11, 8, 6, 4, 1], [12, 8, 10, 6, 12, 9, 7, 10, 8]),
      }),
    },
    {
      eml: "299:oral-solid-dosage-form:500-mg",
      card: buildCard(today, {
        description: "AMOXICILLIN 500 mg, caps.",
        code: "DORAAMOX5C-",
        warningLevel: 200,
        carriedForward: 260,
        carriedForwardExpiry: inDays(300),
        movements: [
          { daysAgo: 16, in: 240, expiry: inDays(330) },
          ...issues([20, 19, 18, 17, 15, 14, 13, 12, 11, 10, 8, 7, 6, 5, 4, 3, 1], [22, 18, 25, 20, 24, 19, 21]),
          { daysAgo: 9, out: 30, ref: "To Kasangati HC" },
        ],
      }),
    },
    {
      eml: "191:oral-solid:500-mg",
      card: buildCard(today, {
        description: "METFORMIN hydrochloride 500 mg, tab.",
        code: "DORAMETF5T-",
        warningLevel: 150,
        carriedForward: 320,
        carriedForwardExpiry: inDays(420),
        movements: [
          { daysAgo: 14, in: 600, expiry: inDays(540) },
          ...issues([21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], [16, 14, 18, 15, 17, 16, 14, 15, 18, 16, 15]),
        ],
      }),
    },
  ];
}

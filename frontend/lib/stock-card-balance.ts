import type { StockCardTranscription } from "./stock-card";

type MovementRow = StockCardTranscription["rows"][number];
export type StockQuantity = "quantityIn" | "quantityOut" | "stock";
export type StockAdjustment = "scan" | "edit";

export type BalancedStockCard = {
  card: StockCardTranscription;
  adjustments: Partial<Record<number, Partial<Record<StockQuantity, StockAdjustment>>>>;
};

const quantityFields = ["quantityIn", "quantityOut", "stock"] as const;

// Keep decimal display values free of floating-point artifacts.
function decimal(value: number) {
  return Number(value.toPrecision(15));
}

function movement(value: number | null, amount: number) {
  return value === null && amount === 0 ? null : amount;
}

function isPhysicalCount(row: MovementRow) {
  return (row.quantityIn ?? 0) === 0 && (row.quantityOut ?? 0) === 0
    && /^(?:physical\s+count|count|inventaire)(?:\b|$)/i.test(row.originDestinationReference?.trim() ?? "");
}

function reconcileRow(row: MovementRow, previousStock: number | null): MovementRow {
  if (previousStock === null || row.stock === null) return row;

  const amountIn = row.quantityIn ?? 0;
  const amountOut = row.quantityOut ?? 0;
  const difference = decimal(row.stock - previousStock);
  if (decimal(amountIn - amountOut) === difference) return row;

  if (isPhysicalCount(row)) return row;

  // With only one movement direction to infer, use the direction of the written balance change.
  if (amountIn <= 0 || amountOut <= 0) {
    return {
      ...row,
      quantityIn: movement(row.quantityIn, Math.max(0, difference)),
      quantityOut: movement(row.quantityOut, Math.max(0, -difference)),
    };
  }

  // If both movements are recorded, keep one and adjust the other without making it negative.
  const out = decimal(amountIn - difference);
  return out >= 0
    ? { ...row, quantityOut: movement(row.quantityOut, out) }
    : { ...row, quantityIn: movement(row.quantityIn, decimal(difference + amountOut)) };
}

function markChanges(
  adjustments: BalancedStockCard["adjustments"],
  before: MovementRow,
  after: MovementRow,
  origin: StockAdjustment,
  editedField?: StockQuantity,
) {
  const marks = { ...adjustments[before.sourceRow] };
  if (editedField) delete marks[editedField];
  for (const field of quantityFields) {
    if (field !== editedField && before[field] !== after[field]) marks[field] = origin;
  }
  adjustments[before.sourceRow] = marks;
}

export function reconcileStockCard(card: StockCardTranscription): BalancedStockCard {
  const adjustments: BalancedStockCard["adjustments"] = {};
  let previousStock = card.carriedForwardStock;
  const rows = card.rows.toSorted((first, second) => first.sourceRow - second.sourceRow).map((row) => {
    const reconciled = reconcileRow(row, previousStock);
    previousStock = row.stock;
    if (reconciled !== row) markChanges(adjustments, row, reconciled, "scan");
    return reconciled;
  });
  return { card: { ...card, rows }, adjustments };
}

export function editStockCardQuantity(
  state: BalancedStockCard,
  sourceRow: number | null,
  field: StockQuantity,
  value: number | null,
): BalancedStockCard {
  const { card } = state;
  const rows = [...card.rows];
  const adjustments = { ...state.adjustments };
  let carriedForwardStock = card.carriedForwardStock;
  let nextIndex = 0;

  if (sourceRow === null) {
    if (carriedForwardStock === value) return state;
    carriedForwardStock = value;
  } else {
    const index = rows.findIndex((row) => row.sourceRow === sourceRow);
    const row = rows[index];
    if (!row || row[field] === value) return state;

    let previousStock = index === 0 ? carriedForwardStock : rows[index - 1].stock;
    const edited = { ...row, [field]: value };
    if (field !== "stock") {
      rows[index] = edited;
      markChanges(adjustments, row, edited, "edit", field);

      // Keep every movement fixed and roll the edited balance forward to the next physical count.
      for (let i = index; i < rows.length && previousStock !== null; i++) {
        const movement = rows[i];
        if (isPhysicalCount(movement) || (movement.stock === null && movement.quantityIn === null && movement.quantityOut === null)) break;

        const stock = decimal(previousStock + (movement.quantityIn ?? 0) - (movement.quantityOut ?? 0));
        if (stock === movement.stock) break;
        const updated = { ...movement, stock };
        markChanges(adjustments, movement, updated, "edit");
        rows[i] = updated;
        previousStock = stock;
      }

      return { card: { ...card, rows }, adjustments };
    }

    const updated = reconcileRow(edited, previousStock);
    markChanges(adjustments, row, updated, "edit", field);
    rows[index] = updated;
    nextIndex = index + 1;
    if (row.stock === updated.stock) return { card: { ...card, rows }, adjustments };
  }

  // A changed balance alters the opening stock of the following row, whose written stock stays fixed.
  const next = rows[nextIndex];
  if (next) {
    const previousStock = nextIndex === 0 ? carriedForwardStock : rows[nextIndex - 1].stock;
    const updated = reconcileRow(next, previousStock);
    if (updated !== next) {
      markChanges(adjustments, next, updated, "edit");
      rows[nextIndex] = updated;
    }
  }

  return { card: { ...card, carriedForwardStock, rows }, adjustments };
}

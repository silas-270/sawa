import { createSawaServerClient } from "@/lib/sawa/server";
import type { Json } from "@/lib/sawa/database.types";
import { mockStockCards } from "@/lib/stock-card-mock";

/** Demo "import from inventory system": saves three mock stock cards (surplus, shortage, healthy). */
export async function POST() {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to import stock cards." }, { status: 401 });

  const cards = mockStockCards();
  const { data: products, error: productError } = await supabase.from("products")
    .select("id, external_ids")
    .in("external_ids->>eml", cards.map((card) => card.eml));
  if (productError) return Response.json({ error: "Could not import stock cards." }, { status: 500 });
  const productIds = new Map(products.map((product) => [(product.external_ids as { eml?: string }).eml, product.id]));

  // A second apart, so the import keeps its order on the page (newest first).
  const now = Date.now();
  const { data, error } = await supabase.from("stock_card_scans")
    .insert(cards.map(({ eml, card }, index) => ({
      facility_id: user.id,
      scanned_at: new Date(now - index * 1000).toISOString(),
      source: "import",
      transcription: card as Json,
      adjustments: {},
      product_id: productIds.get(eml) ?? null,
    })))
    .select("id, scanned_at, source, transcription, adjustments, next_delivery_date, pages, product:products(*)");
  if (error) {
    console.error("Could not import stock cards", error);
    return Response.json({ error: "Could not import stock cards." }, { status: 500 });
  }
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

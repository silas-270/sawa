// Shared types for product import adapters.

/** A product as every source adapter must deliver it (maps 1:1 to public.products). */
export type NormalizedProduct = {
  name: string
  base_unit: string // 'tablet', 'capsule', 'ml', 'vial', 'sachet', 'unit', …
  /** Stable identity across re-imports. `eml` is the upsert key (unique). */
  external_ids: { eml: string; atc?: string; rxcui?: string; msf?: string; [source: string]: string | undefined }
  attributes: Record<string, unknown>
  source: string // 'eml', 'wikidata', …
}

/** One adapter per data source. Add a file in ./sources and register it in import-products.ts. */
export type SourceAdapter = {
  name: string
  /** Attribution text that must be shown in the app if this data is used. */
  attribution?: string
  fetchProducts(): Promise<NormalizedProduct[]>
}

/** Optional second pass that adds data to already normalized products (e.g. ATC codes). */
export type Enricher = {
  name: string
  enrich(products: NormalizedProduct[]): Promise<NormalizedProduct[]>
}

/** fetch with a hard timeout – never hang on a slow source. */
export async function fetchWithTimeout(url: string, ms = 20_000, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(ms),
    headers: { 'User-Agent': 'sawa-catalogue-import/0.1', ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`)
  return res
}

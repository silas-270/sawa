// Product catalogue importer.
//
//   node backend/scripts/import-products.ts eeml                 # dry run → prints stats + writes preview JSON
//   node backend/scripts/import-products.ts eeml --apply         # upserts into Supabase
//
// --apply needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment
// (service role key: Dashboard → Project Settings → API keys; NEVER commit it, never ship it to the frontend).
// Upsert key is external_ids.eml → re-running is safe.
//
// Extend: new source → add ./sources/<name>.ts exporting a SourceAdapter and register it below.
//         enrichment (e.g. ATC/RxNorm via Wikidata) → implement an Enricher and add it to ENRICHERS.

import { writeFileSync } from 'node:fs'
import type { Enricher, NormalizedProduct, SourceAdapter } from './types.ts'
import { eeml } from './sources/eeml.ts'

const SOURCES: Record<string, SourceAdapter> = { eeml }
const ENRICHERS: Enricher[] = [] // TODO: wikidata (P267 ATC, P3345 RxNorm, P2275 INN) – lookup by medicine name

const BATCH = 500

async function upsert(products: NormalizedProduct[]) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for --apply')
  const isJwt = key.startsWith('eyJ')
  if (!isJwt && !key.startsWith('sb_secret_')) {
    throw new Error(`SUPABASE_SERVICE_ROLE_KEY looks wrong (${key.length} chars). Expected "sb_secret_…" or a legacy service_role JWT "eyJ…".`)
  }
  // New sb_secret_ keys go in the apikey header only; legacy JWT keys also as Bearer token.
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', ...(isJwt ? { Authorization: `Bearer ${key}` } : {}) }
  let total = 0
  for (let i = 0; i < products.length; i += BATCH) {
    const res = await fetch(`${url}/rest/v1/rpc/import_products`, {
      method: 'POST',
      signal: AbortSignal.timeout(30_000),
      headers,
      body: JSON.stringify({ items: products.slice(i, i + BATCH) }),
    })
    if (!res.ok) throw new Error(`import_products → HTTP ${res.status}: ${await res.text()}`)
    total += Number(await res.json())
    console.log(`  upserted ${Math.min(i + BATCH, products.length)}/${products.length}`)
  }
  return total
}

async function main() {
  const [sourceName, ...flags] = process.argv.slice(2)
  const source = SOURCES[sourceName ?? '']
  if (!source) {
    console.error(`usage: import-products.ts <${Object.keys(SOURCES).join('|')}> [--apply] [--out file.json]`)
    process.exit(1)
  }

  console.log(`→ fetching from ${source.name} …`)
  let products = await source.fetchProducts()
  for (const e of ENRICHERS) products = await e.enrich(products)

  const medicines = new Set(products.map(p => p.attributes.eml_medicine_id ?? p.name)).size
  const units = Object.entries(products.reduce<Record<string, number>>((a, p) => ((a[p.base_unit] = (a[p.base_unit] ?? 0) + 1), a), {}))
  console.log(`  ${products.length} products from ${medicines} medicines`)
  console.log(`  base units: ${units.map(([u, n]) => `${u}=${n}`).join(', ')}`)
  console.log(`  examples:\n${products.slice(0, 5).map(p => `    - ${p.name} [${p.base_unit}]`).join('\n')}`)
  if (source.attribution) console.log(`  attribution required: ${source.attribution}`)

  const outIdx = flags.indexOf('--out')
  const out = outIdx >= 0 ? flags[outIdx + 1] : `products-${source.name}.preview.json`
  writeFileSync(out, JSON.stringify(products, null, 2))
  console.log(`  preview written to ${out}`)

  if (flags.includes('--apply')) {
    console.log('→ upserting …')
    console.log(`  done: ${await upsert(products)} rows`)
  } else {
    console.log('  (dry run – pass --apply to write to Supabase)')
  }
}

main().catch(e => { console.error(e); process.exit(1) })

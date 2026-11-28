// Source adapter: WHO electronic Essential Medicines List (eEML)
// https://list.essentialmeds.org – CC BY 3.0 IGO (attribution required, no endorsement implied).
// No official API: the start page server-renders the full list as HTML, which we parse.
//
// One medicine has several formulations ("Oral > Solid > tablet: 250 mg; 500 mg").
// We emit ONE product per medicine × dosage form × strength, because that is what
// facilities stock and what matching must distinguish.

import { fetchWithTimeout, type NormalizedProduct, type SourceAdapter } from '../types.ts'

const URL = 'https://list.essentialmeds.org/'

const decode = (s: string) =>
  s.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
   .replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Heuristic base unit from route path + strength text. Good enough for a demo; refine later. */
function baseUnit(route: string[], strength: string): string {
  const r = route.join(' ').toLowerCase()
  const s = strength.toLowerCase()
  if (/\bper\s*(1\s*)?ml\b|\/\s*ml\b|% /.test(s) || /\bliquid\b/.test(r)) return 'ml'
  if (/\bin vial\b/.test(s)) return 'vial'
  if (/\bampoule\b/.test(s)) return 'ampoule'
  if (/\bsachet\b/.test(s)) return 'sachet'
  if (/\bcapsule\b/.test(r + ' ' + s)) return 'capsule'
  if (/\btablet\b/.test(r + ' ' + s) || /\bsolid\b/.test(r)) return 'tablet'
  return 'unit'
}

type Formulation = { route: string[]; strength: string; notes: string }

function parseFormulation(li: string): Formulation[] {
  // "Oral > Solid > dispersible tablet: 250 mg (scored) (as trihydrate); 500 mg (scored) (as trihydrate)"
  const idx = li.indexOf(':')
  if (idx < 0) return []
  const route = li.slice(0, idx).split('>').map(s => s.trim()).filter(Boolean)
  return li.slice(idx + 1).split(';').map(s => s.trim()).filter(Boolean).map(part => {
    const notes = (part.match(/\([^)]*\)/g) ?? []).join(' ')
    const strength = part.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
    return { route, strength, notes }
  })
}

export function parseEemlHtml(html: string): NormalizedProduct[] {
  const products = new Map<string, NormalizedProduct>()
  const blocks = html.split('<h5 class="medicine-name"').slice(1)

  for (const block of blocks) {
    const id = block.match(/list\.essentialmeds\.org\/medicines\/(\d+)/)?.[1]
    const name = decode(block.match(/title="([^"]+)"/)?.[1] ?? '')
    if (!id || !name) continue

    const sections = [...block.matchAll(/class="section-name">([^<]+)</g)].map(m => decode(m[1]))
    const indications = [...new Set([...block.matchAll(/class="indication-text">([^<]+)</g)].map(m => decode(m[1])))]
    const formulations = [...block.matchAll(/<div class="formulations">([\s\S]*?)<\/div>/g)]
      .flatMap(m => [...m[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(li => decode(li[1].replace(/<[^>]+>/g, ' '))))
      .flatMap(parseFormulation)

    for (const f of formulations) {
      const form = f.route[f.route.length - 1] ?? ''
      const key = `${id}:${slug(f.route.join(' '))}:${slug(f.strength)}`
      if (products.has(key)) continue // same formulation listed in several sections
      const generic = /^(solid|liquid|dosage form|unspecified|general injections|oral|parenteral|local)$/i.test(form)
      const formLabel = form && !generic && !f.strength.toLowerCase().includes(form.toLowerCase()) ? ` ${form}` : ''
      products.set(key, {
        name: `${name} ${f.strength}${formLabel}`.replace(/\s+/g, ' ').trim(),
        base_unit: baseUnit(f.route, f.strength + ' ' + f.notes),
        external_ids: { eml: key },
        attributes: {
          medicine: name,
          eml_medicine_id: id,
          route: f.route,
          strength: f.strength,
          ...(f.notes ? { notes: f.notes } : {}),
          eml_sections: sections,
          indications,
        },
        source: 'eml',
      })
    }
  }
  return [...products.values()]
}

export const eeml: SourceAdapter = {
  name: 'eeml',
  attribution: 'WHO Electronic Essential Medicines List (eEML), World Health Organization – list.essentialmeds.org (CC BY 3.0 IGO)',
  async fetchProducts() {
    const html = await (await fetchWithTimeout(URL, 30_000)).text()
    return parseEemlHtml(html)
  },
}

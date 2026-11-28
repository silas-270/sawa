// Sawa API – the ONLY thing the frontend should talk to.
// Thin typed wrapper around supabase-js; hides table names / RPCs.
//
//   import { createClient } from '@supabase/supabase-js'
//   import { createSawaApi } from '@/lib/sawa/api'
//   const api = createSawaApi(createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY))

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Enums, Tables, TablesInsert, TablesUpdate } from './database.types'

// ─── Types ──────────────────────────────────────────────────────────────
export type Facility = Tables<'facilities'>
export type Product = Tables<'products'>
export type Offer = Tables<'offers'>
export type Demand = Tables<'demands'>
export type OwnerType = Enums<'owner_type'>
export type Urgency = Enums<'urgency'>
export type ListingStatus = Enums<'listing_status'>
export type Match = Tables<'matches'>
export type MatchStatus = Enums<'match_status'>

/** Known keys of products.external_ids – open for more sources. */
export type ProductExternalIds = { eml?: string; atc?: string; rxcui?: string; msf?: string; [source: string]: string | undefined }

/** Ranking factors, each 0..1. Keys can grow over time (see ranking_weights). */
export type MatchFactors = { coverage: number; expiry: number; distance: number; urgency: number; [factor: string]: number }

/** Facility data collected at signup (stored in user metadata, turned into a facility by a DB trigger). */
export type FacilitySignup = {
  name: string
  owner_type: OwnerType
  lat?: number
  lng?: number
  contact_mail?: string // defaults to the login email
  organisation_name?: string
}
export type FacilityUpdate = Omit<TablesUpdate<'facilities'>, 'id' | 'created_at'>

export type NewOffer = Omit<TablesInsert<'offers'>, 'id' | 'facility_id' | 'created_at' | 'status'>
export type OfferUpdate = Omit<TablesUpdate<'offers'>, 'id' | 'facility_id' | 'created_at'>
export type NewDemand = Omit<TablesInsert<'demands'>, 'id' | 'facility_id' | 'created_at' | 'status'>
export type DemandUpdate = Omit<TablesUpdate<'demands'>, 'id' | 'facility_id' | 'created_at'>
export type NewProduct = Omit<TablesInsert<'products'>, 'id' | 'created_at'>

export type OfferWithDetails = Offer & { product: Product; facility: Facility }
export type DemandWithProduct = Demand & { product: Product }

/**
 * One match in the feed.
 *  incoming = my demand ↔ someone else's offer  (I could receive)
 *  outgoing = my offer  ↔ someone else's demand (I could give)
 * `partner` is always the OTHER facility. `score` is 0..1, higher = better,
 * `factors` explains the score. `match` is the open match of this pair (or null).
 */
export type FeedItem = {
  direction: 'incoming' | 'outgoing'
  score: number
  factors: MatchFactors
  distance_km: number | null
  offer: Offer
  demand: Demand
  product: Product
  partner: Facility
  match: Match | null
}

export type MatchWithDetails = Match & {
  offer: Offer & { facility: Facility }
  demand: Demand & { facility: Facility }
  product: Product
}

export type BrowseSort = 'expiry' | 'distance' | 'quantity'

export type BrowseOptions = {
  query?: string // matches product name (case-insensitive, substring)
  unit?: string // products.base_unit, e.g. 'tablet', 'ml', 'vial'
  expiresAfter?: string // ISO date 'YYYY-MM-DD'
  maxKm?: number // only works when logged in
  sort?: BrowseSort // default 'expiry'
  limit?: number // default 20, max 100
  offset?: number
}

/** Public facility fields (what logged-out visitors may see). */
export type PublicFacility = Pick<Facility, 'id' | 'name' | 'owner_type' | 'organisation_name'>

/** One row of the public offer list. */
export type BrowseItem = {
  offer: Pick<Offer, 'id' | 'quantity' | 'expiry_date' | 'batch_no' | 'created_at'>
  product: Pick<Product, 'id' | 'name' | 'base_unit' | 'attributes'>
  facility: PublicFacility
  distance_km: number | null // null when logged out or coordinates missing
}

/** Open matches split by "do I have to do something?". */
export type Inbox = {
  /** Someone requested/offered → accept or decline; or accepted and I'm the recipient → confirm receipt. */
  actionNeeded: (MatchWithDetails & { action: 'respond' | 'confirm_receipt'; role: 'donor' | 'recipient' })[]
  /** Waiting for the other side. */
  waiting: (MatchWithDetails & { role: 'donor' | 'recipient' })[]
}

export type ListingStats = { matchCount: number; openMatches: number }
export type MyListings = {
  offers: (OfferWithDetails & ListingStats)[]
  demands: (DemandWithProduct & ListingStats)[]
}

// ─── Helpers ────────────────────────────────────────────────────────────
function unwrap<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error
  return res.data as T
}

const OFFER_DETAILS = '*, product:products!inner(*), facility:facilities!inner(*)'

// ─── API ────────────────────────────────────────────────────────────────
export function createSawaApi(supabase: SupabaseClient<Database>) {
  async function myId(): Promise<string> {
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session) throw error ?? new Error('Not signed in')
    return data.session.user.id
  }

  const api = {
    // ── Session (for header / guards; the login UI lives elsewhere) ───
    async getSession() {
      const { data } = await supabase.auth.getSession()
      return data.session
    },

    /** Subscribe to login/logout. Returns an unsubscribe function. */
    onAuthChange(cb: (signedIn: boolean) => void): () => void {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(!!session))
      return () => data.subscription.unsubscribe()
    },

    // ── Account (1 account = 1 facility) ──────────────────────────────
    async signUp(email: string, password: string, facility: FacilitySignup) {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: facility } })
      if (error) throw error
      return data // data.session is null if email confirmation is enabled
    },

    async signIn(email: string, password: string) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      return data
    },

    async signOut() {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },

    async getMyFacility(): Promise<Facility> {
      const id = await myId()
      return unwrap(await supabase.from('facilities').select('*').eq('id', id).single())
    },

    async updateMyFacility(patch: FacilityUpdate): Promise<Facility> {
      const id = await myId()
      return unwrap(await supabase.from('facilities').update(patch).eq('id', id).select().single())
    },

    /** Change login email / password. */
    async updateCredentials(changes: { email?: string; password?: string }) {
      const { data, error } = await supabase.auth.updateUser(changes)
      if (error) throw error
      return data
    },

    /** Deletes the account incl. facility, offers and demands. */
    async deleteAccount() {
      unwrap(await supabase.rpc('delete_my_account'))
      await supabase.auth.signOut({ scope: 'local' })
    },

    // ── Products (shared catalogue) ───────────────────────────────────
    /** Catalogue search (logged in). Default limit 20 – it is a picker, not a dump. */
    async listProducts(query?: string, limit = 20): Promise<Product[]> {
      let q = supabase.from('products').select('*').order('name').limit(limit)
      if (query) q = q.ilike('name', `%${query}%`)
      return unwrap(await q)
    },

    async createProduct(product: NewProduct): Promise<Product> {
      return unwrap(await supabase.from('products').insert(product).select().single())
    },

    // ── Offers (surplus) ──────────────────────────────────────────────
    async createOffer(offer: NewOffer): Promise<Offer> {
      return unwrap(await supabase.from('offers').insert(offer).select().single())
    },

    async updateOffer(id: string, patch: OfferUpdate): Promise<Offer> {
      return unwrap(await supabase.from('offers').update(patch).eq('id', id).select().single())
    },

    async closeOffer(id: string): Promise<Offer> {
      return unwrap(await supabase.from('offers').update({ status: 'closed' }).eq('id', id).select().single())
    },

    async deleteOffer(id: string): Promise<void> {
      unwrap(await supabase.from('offers').delete().eq('id', id))
    },

    async myOffers(): Promise<OfferWithDetails[]> {
      const id = await myId()
      return unwrap(
        await supabase.from('offers').select(OFFER_DETAILS).eq('facility_id', id).order('created_at', { ascending: false }),
      ) as unknown as OfferWithDetails[]
    },

    // ── Demands (active searches) ─────────────────────────────────────
    async createDemand(demand: NewDemand): Promise<Demand> {
      return unwrap(await supabase.from('demands').insert(demand).select().single())
    },

    async updateDemand(id: string, patch: DemandUpdate): Promise<Demand> {
      return unwrap(await supabase.from('demands').update(patch).eq('id', id).select().single())
    },

    async closeDemand(id: string): Promise<Demand> {
      return unwrap(await supabase.from('demands').update({ status: 'closed' }).eq('id', id).select().single())
    },

    async deleteDemand(id: string): Promise<void> {
      unwrap(await supabase.from('demands').delete().eq('id', id))
    },

    async myDemands(): Promise<DemandWithProduct[]> {
      const id = await myId()
      return unwrap(
        await supabase.from('demands').select('*, product:products!inner(*)').eq('facility_id', id).order('created_at', { ascending: false }),
      ) as unknown as DemandWithProduct[]
    },

    // ── Feed: top-n matches (ranking lives in SQL: match_score) ───────
    async getFeed(n = 20): Promise<FeedItem[]> {
      return unwrap(await supabase.rpc('get_feed', { n })) as unknown as FeedItem[]
    },

    // ── Matches: propose → accept/reject → complete (or cancel) ───────
    /** Either side may propose. quantity defaults to min(offer, demand). */
    async proposeMatch(offerId: string, demandId: string, quantity?: number): Promise<Match> {
      return unwrap(await supabase.rpc('propose_match', { p_offer_id: offerId, p_demand_id: demandId, p_quantity: quantity }))
    },
    /** Only the counterparty (not the proposer). */
    async acceptMatch(matchId: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'accepted' }))
    },
    /** Only the counterparty (not the proposer). */
    async rejectMatch(matchId: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'rejected' }))
    },
    /** Either side, while proposed or accepted. */
    async cancelMatch(matchId: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'cancelled' }))
    },
    /** Only the recipient (demand owner) confirms receipt; deducts quantities, closes used-up listings. */
    async completeMatch(matchId: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'completed' }))
    },
    /** All matches I'm involved in (as donor or recipient), newest first. */
    async myMatches(status?: MatchStatus[]): Promise<MatchWithDetails[]> {
      let q = supabase
        .from('matches')
        .select('*, offer:offers!inner(*, facility:facilities!inner(*), product:products!inner(*)), demand:demands!inner(*, facility:facilities!inner(*))')
        .order('updated_at', { ascending: false })
      if (status?.length) q = q.in('status', status)
      const rows = unwrap(await q) as unknown as (Match & { offer: Offer & { facility: Facility; product: Product }; demand: Demand & { facility: Facility } })[]
      return rows.map(({ offer: { product, ...offer }, ...rest }) => ({ ...rest, offer, product }))
    },

    /** Request an offer straight from the list – creates/reuses my demand and proposes the match. */
    async requestOffer(offerId: string, quantity?: number): Promise<Match> {
      return unwrap(await supabase.rpc('request_offer', { p_offer_id: offerId, p_quantity: quantity }))
    },

    /** Open matches, split into "needs my action" and "waiting for the other side". */
    async getInbox(): Promise<Inbox> {
      const [me, open] = await Promise.all([myId(), api.myMatches(['proposed', 'accepted'])])
      const inbox: Inbox = { actionNeeded: [], waiting: [] }
      for (const m of open) {
        const role = m.demand.facility_id === me ? 'recipient' : 'donor'
        if (m.status === 'proposed' && m.proposed_by !== me) inbox.actionNeeded.push({ ...m, role, action: 'respond' })
        else if (m.status === 'accepted' && role === 'recipient') inbox.actionNeeded.push({ ...m, role, action: 'confirm_receipt' })
        else inbox.waiting.push({ ...m, role })
      }
      return inbox
    },

    /** Feed items without an open match yet (those show up in the inbox instead). */
    async getSuggestions(n = 20): Promise<FeedItem[]> {
      return (await api.getFeed(100)).filter((f) => !f.match).slice(0, n)
    },

    /** My active offers & demands with match statistics. */
    async myListings(): Promise<MyListings> {
      const [offers, demands, feed, open] = await Promise.all([
        api.myOffers(), api.myDemands(), api.getFeed(100), api.myMatches(['proposed', 'accepted']),
      ])
      const count = (ids: string[]) => ids.reduce<Record<string, number>>((a, id) => ((a[id] = (a[id] ?? 0) + 1), a), {})
      const feedOffers = count(feed.map((f) => f.offer.id))
      const feedDemands = count(feed.map((f) => f.demand.id))
      const openOffers = count(open.map((m) => m.offer_id))
      const openDemands = count(open.map((m) => m.demand_id))
      return {
        offers: offers.map((o) => ({ ...o, matchCount: feedOffers[o.id] ?? 0, openMatches: openOffers[o.id] ?? 0 })),
        demands: demands.map((d) => ({ ...d, matchCount: feedDemands[d.id] ?? 0, openMatches: openDemands[d.id] ?? 0 })),
      }
    },

    // ── Browse: public list of available offers (works logged out) ────
    async browseOffers(opts: BrowseOptions = {}): Promise<{ items: BrowseItem[]; total: number }> {
      const rows = unwrap(
        await supabase.rpc('browse_offers', {
          p_query: opts.query || undefined,
          p_unit: opts.unit || undefined,
          p_expires_after: opts.expiresAfter || undefined,
          p_max_km: opts.maxKm,
          p_sort: opts.sort ?? 'expiry',
          p_limit: opts.limit ?? 20,
          p_offset: opts.offset ?? 0,
        }),
      )
      return {
        items: rows.map((r) => ({ offer: r.offer, product: r.product, facility: r.facility, distance_km: r.distance_km }) as unknown as BrowseItem),
        total: rows[0]?.total_count ?? 0,
      }
    },
  }
  return api
}

export type SawaApi = ReturnType<typeof createSawaApi>

// Sawa API – the ONLY thing the frontend should talk to.
// Thin typed wrapper around supabase-js; hides table names / RPCs.
//
//   import { createClient } from '@supabase/supabase-js'
//   import { createSawaApi } from '../backend/api'
//   const api = createSawaApi(createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY))

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Enums, Tables, TablesInsert, TablesUpdate } from './supabase/database.types'

// ─── Types ──────────────────────────────────────────────────────────────
export type Facility = Tables<'facilities'>
export type Product = Tables<'products'>
export type Offer = Tables<'offers'>
export type Demand = Tables<'demands'>
export type OwnerType = Enums<'owner_type'>
export type Urgency = Enums<'urgency'>
export type ListingStatus = Enums<'listing_status'>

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
 * `partner` is always the OTHER facility. `score` is 0..1, higher = better.
 */
export type FeedItem = {
  direction: 'incoming' | 'outgoing'
  score: number
  offer: Offer
  demand: Demand
  product: Product
  partner: Facility
}

export type BrowseOptions = {
  query?: string // matches product name (case-insensitive, substring)
  productId?: string
  expiresAfter?: string // ISO date 'YYYY-MM-DD'
  includeOwn?: boolean // default false
  limit?: number // default 50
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
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) throw error ?? new Error('Not signed in')
    return data.user.id
  }

  return {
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
    async listProducts(query?: string): Promise<Product[]> {
      let q = supabase.from('products').select('*').order('name')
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

    // ── Browse: search active offers ──────────────────────────────────
    async browseOffers(opts: BrowseOptions = {}): Promise<OfferWithDetails[]> {
      let q = supabase
        .from('offers')
        .select(OFFER_DETAILS)
        .eq('status', 'active')
        .order('expiry_date', { ascending: true, nullsFirst: false })
        .limit(opts.limit ?? 50)
      if (opts.query) q = q.ilike('product.name', `%${opts.query}%`)
      if (opts.productId) q = q.eq('product_id', opts.productId)
      if (opts.expiresAfter) q = q.gte('expiry_date', opts.expiresAfter)
      if (!opts.includeOwn) {
        const { data } = await supabase.auth.getUser()
        if (data.user) q = q.neq('facility_id', data.user.id)
      }
      return unwrap(await q) as unknown as OfferWithDetails[]
    },
  }
}

export type SawaApi = ReturnType<typeof createSawaApi>

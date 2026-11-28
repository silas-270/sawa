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
export type FacilityUpdate = Omit<TablesUpdate<'facilities'>, 'id' | 'created_at'> & { contact_mail?: string | null }
/** My own facility incl. my (private) contact email. */
export type MyFacility = Facility & { contact_mail: string | null }
/** A partner facility; contact_mail is only filled when I'm allowed to see it (see AGENTS.md). */
export type PartnerFacility = Facility & { contact_mail: string | null }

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
  offer: Offer & { facility: PartnerFacility }
  demand: Demand & { facility: PartnerFacility }
  product: Product
}

/** A match from my point of view. */
export type InboxItem = MatchWithDetails & {
  role: 'donor' | 'recipient' // donor = I give (my offer), recipient = I receive (my demand)
  partner: PartnerFacility // the other facility
  sentByMe: boolean
}

/** Data behind the clinic profile card (logged in only). */
export type ClinicProfile = {
  facility: PartnerFacility // contact_mail only if I'm allowed to see it
  distance_km: number | null // null for my own clinic or missing coordinates
  offers: (Offer & { product: Product })[] // active and not expired, expiring first
  demands: DemandWithProduct[] // active, newest first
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
export type PublicFacility = Pick<Facility, 'id' | 'name' | 'owner_type' | 'organisation_name' | 'photo_url'>

/** One row of the public offer list. */
export type BrowseItem = {
  offer: Pick<Offer, 'id' | 'quantity' | 'expiry_date' | 'batch_no' | 'created_at'>
  product: Pick<Product, 'id' | 'name' | 'base_unit' | 'attributes'>
  facility: PublicFacility
  distance_km: number | null // null when logged out or coordinates missing
}

export type Inbox = {
  /** Someone reached out to me → read message, accept or decline. */
  received: InboxItem[]
  /** I reached out → waiting for their answer. */
  sent: InboxItem[]
  /** Accepted → hand over; recipient confirms receipt. Both see each other's email. */
  active: InboxItem[]
  /** Completed, declined or cancelled. */
  history: InboxItem[]
  /** Number of items that need my action (received + active where I confirm receipt). */
  actionCount: number
}

/** Matching counterpart listings for one of my listings (from the feed). */
/**
 * One clinic in the contact list of a listing – a possible match OR an ongoing contact, never both.
 *   incoming = they reached out to me → I accept/decline
 *   accepted = agreed → hand-over (recipient confirms receipt)
 *   outgoing = I reached out → waiting for them
 *   possible = matching listing, no contact yet → I can reach out
 */
export type ContactState = 'incoming' | 'accepted' | 'outgoing' | 'possible'
export type ListingContact = {
  key: string
  state: ContactState
  partner: PartnerFacility
  theirQuantity: number // what they have (for my need) / what they need (for my surplus)
  distance_km: number | null
  score: number | null // ranking score of the match (null if unknown)
  feed: FeedItem | null // for "reach out" on possible matches
  match: InboxItem | null // for accept/decline/received/email on contacts
}
export type ListingContacts = { matches: FeedItem[]; contacts: ListingContact[] }
export type MyListings = {
  offers: (OfferWithDetails & ListingContacts)[]
  demands: (DemandWithProduct & ListingContacts)[]
}

/** Live counts from completed handovers (RPC impact_stats). `mine` only when logged in. */
export type ImpactStats = {
  network: {
    clinics: number
    offers_active: number
    demands_open: number
    /** Completed handovers (receiver confirmed *Received*). */
    handovers: number
    /** … of which the medicine would have expired within 180 days. */
    handovers_near_expiry: number
    /** Distinct clinics that gave or received at least once. */
    clinics_connected: number
    /** Road (or straight-line) km between giver and receiver, summed. */
    km: number
  }
  mine: { given: number; given_near_expiry: number; received: number; partners: number } | null
}

const contactOrder: Record<ContactState, number> = { incoming: 0, accepted: 1, outgoing: 2, possible: 3 }

// ─── Helpers ────────────────────────────────────────────────────────────
function unwrap<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error
  return res.data as T
}

const OFFER_DETAILS = '*, product:products!inner(*), facility:facilities!inner(*)'

// ─── API ────────────────────────────────────────────────────────────────
const PHOTO_BUCKET = 'clinic-photos'
const STOCK_CARD_BUCKET = 'stock-cards' // = stockCardBucket in lib/stock-card.ts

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

    /**
     * Live updates: calls cb whenever matches/offers/demands visible to me change
     * (Supabase Realtime, filtered by RLS), and once after every (re)connect so
     * changes missed while offline are caught up. Returns an unsubscribe function.
     */
    onDataChange(cb: () => void): () => void {
      const channel = supabase.channel(`sawa-live-${Math.random().toString(36).slice(2)}`)
      for (const table of ['matches', 'offers', 'demands'] as const) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => cb())
      }
      let connectedBefore = false
      channel.subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        if (connectedBefore) cb()
        connectedBefore = true
      })
      return () => { void supabase.removeChannel(channel) }
    },

    // ── Account (1 account = 1 facility) ──────────────────────────────
    async signUp(email: string, password: string, facility: FacilitySignup, emailRedirectTo?: string) {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: facility, emailRedirectTo } })
      if (error) throw error
      if (data.session) void api.syncRoutes() // facility exists now (trigger) → fetch road distances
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

    async getMyFacility(): Promise<MyFacility> {
      const id = await myId()
      const row = unwrap(
        await supabase.from('facilities').select('*, contact:facility_contacts(contact_mail)').eq('id', id).maybeSingle(),
      ) as unknown as (Facility & { contact: { contact_mail: string | null } | null }) | null
      if (!row) {
        // Session of a deleted account (e.g. demo accounts after load_demo_state()): the token is
        // still valid for up to an hour, but the facility is gone → log out locally, show "Log in".
        await supabase.auth.signOut({ scope: 'local' })
        throw new Error('This account no longer exists. Please log in again.')
      }
      const { contact, ...facility } = row
      return { ...facility, contact_mail: contact?.contact_mail ?? null }
    },

    async updateMyFacility({ contact_mail, ...patch }: FacilityUpdate): Promise<MyFacility> {
      const id = await myId()
      if (Object.keys(patch).length) unwrap(await supabase.from('facilities').update(patch).eq('id', id))
      if (contact_mail !== undefined) {
        unwrap(await supabase.from('facility_contacts').upsert({ facility_id: id, contact_mail }))
      }
      // moving deletes the cached routes (DB trigger) → fetch new ones in the background
      if ('lat' in patch || 'lng' in patch) void api.syncRoutes()
      return api.getMyFacility()
    },

    /** Upload a new clinic photo (replaces the old one). Resize before, max 5 MB, jpeg/png/webp. */
    async uploadClinicPhoto(file: Blob): Promise<MyFacility> {
      const id = await myId()
      const bucket = supabase.storage.from(PHOTO_BUCKET)
      const { data: old } = await bucket.list(id)
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${id}/${Date.now()}.${ext}` // new name each time → no stale CDN/browser cache
      const { error } = await bucket.upload(path, file, { contentType: file.type || 'image/jpeg', cacheControl: '31536000' })
      if (error) throw error
      unwrap(await supabase.from('facilities').update({ photo_url: bucket.getPublicUrl(path).data.publicUrl }).eq('id', id))
      if (old?.length) await bucket.remove(old.map((o) => `${id}/${o.name}`))
      return api.getMyFacility()
    },

    async removeClinicPhoto(): Promise<MyFacility> {
      const id = await myId()
      const bucket = supabase.storage.from(PHOTO_BUCKET)
      unwrap(await supabase.from('facilities').update({ photo_url: null }).eq('id', id))
      const { data: old } = await bucket.list(id)
      if (old?.length) await bucket.remove(old.map((o) => `${id}/${o.name}`))
      return api.getMyFacility()
    },

    /**
     * Fetch real road distances for my facility (Edge Function `sync-routes`, only missing pairs).
     * Called automatically after sign-up and after moving; never throws (straight line is the fallback).
     */
    async syncRoutes(): Promise<{ fetched: number } | null> {
      const { data, error } = await supabase.functions.invoke('sync-routes', { body: {} })
      return error ? null : (data as { fetched: number })
    },

    // ── Read state (orange circles in Listings) ───────────────────────
    /** My read state, or null if I never opened Listings. */
    async getSeen(): Promise<Record<string, string[]> | null> {
      const id = await myId()
      const row = unwrap(await supabase.from('facility_seen').select('store').eq('facility_id', id).maybeSingle()) as { store: unknown } | null
      return (row?.store as Record<string, string[]> | undefined) ?? null
    },

    /** Store the baseline unless there is one already; returns the current store. */
    async ensureSeenBaseline(store: Record<string, string[]>): Promise<Record<string, string[]>> {
      return unwrap(await supabase.rpc('ensure_seen_baseline', { p_store: store })) as Record<string, string[]>
    },

    /** Mark one listing as read (merges into the store). */
    async markSeen(listingId: string, signatures: string[]) {
      unwrap(await supabase.rpc('mark_seen', { p_listing_id: listingId, p_signatures: signatures }))
    },

    // ── Impact (public; `mine` when logged in) ──────────────────────────
    async getImpactStats(): Promise<ImpactStats> {
      return unwrap(await supabase.rpc('impact_stats')) as unknown as ImpactStats
    },

    /** Change login email / password. */
    async updateCredentials(changes: { email?: string; password?: string }) {
      const { data, error } = await supabase.auth.updateUser(changes)
      if (error) throw error
      return data
    },

    /**
     * Sends a password-reset mail. The link leads to `redirectTo?code=…` (PKCE) – open it in the
     * same browser; the route exchanges the code for a session, then set the new password with
     * updateCredentials({ password }).
     */
    async sendPasswordReset(email: string, redirectTo: string) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
      if (error) throw error
    },

    /** Deletes the account incl. facility, offers and demands. */
    async deleteAccount() {
      // Storage files don't cascade with the account: remove them first (best effort).
      const id = await myId()
      await Promise.all([
        supabase.from('stock_card_scans').select('pages').then(async ({ data }) => {
          const paths = (data ?? []).flatMap((scan) =>
            Array.isArray(scan.pages) ? scan.pages.flatMap((page) => (page && typeof page === 'object' && 'path' in page && typeof page.path === 'string' ? [page.path] : [])) : [])
          if (paths.length) await supabase.storage.from(STOCK_CARD_BUCKET).remove(paths)
        }),
        supabase.storage.from(PHOTO_BUCKET).list(id).then(async ({ data }) => {
          if (data?.length) await supabase.storage.from(PHOTO_BUCKET).remove(data.map((o) => `${id}/${o.name}`))
        }),
      ]).catch(() => {})
      unwrap(await supabase.rpc('delete_my_account'))
      await supabase.auth.signOut({ scope: 'local' })
    },

    // ── Clinic profile (any facility) ─────────────────────────────────
    async getClinicProfile(facilityId: string): Promise<ClinicProfile> {
      const me = await myId()
      const today = new Date().toISOString().slice(0, 10)
      const [facilityRes, offersRes, demandsRes, distanceRes] = await Promise.all([
        supabase.from('facilities').select('*, contact:facility_contacts(contact_mail)').eq('id', facilityId).single(),
        supabase
          .from('offers')
          .select('*, product:products!inner(*)')
          .eq('facility_id', facilityId)
          .eq('status', 'active')
          .or(`expiry_date.is.null,expiry_date.gte.${today}`)
          .order('expiry_date', { ascending: true, nullsFirst: false }),
        supabase
          .from('demands')
          .select('*, product:products!inner(*)')
          .eq('facility_id', facilityId)
          .eq('status', 'active')
          .order('created_at', { ascending: false }),
        me === facilityId ? null : supabase.rpc('facility_distance', { a: me, b: facilityId }),
      ])
      const { contact, ...facility } = unwrap(facilityRes) as unknown as Facility & { contact: { contact_mail: string | null } | null }
      return {
        facility: { ...facility, contact_mail: contact?.contact_mail ?? null },
        distance_km: distanceRes ? unwrap(distanceRes) : null,
        offers: unwrap(offersRes) as unknown as ClinicProfile['offers'],
        demands: unwrap(demandsRes) as unknown as ClinicProfile['demands'],
      }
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
    /** "Reach out" for a feed match (either side). quantity defaults to min(offer, demand). */
    async proposeMatch(offerId: string, demandId: string, quantity?: number, message?: string): Promise<Match> {
      return unwrap(await supabase.rpc('propose_match', { p_offer_id: offerId, p_demand_id: demandId, p_quantity: quantity, p_message: message }))
    },
    /** Only the counterparty (not the proposer). Optional short reply. */
    async acceptMatch(matchId: string, reply?: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'accepted', p_reply: reply }))
    },
    /** Only the counterparty (not the proposer). Optional short reply. */
    async rejectMatch(matchId: string, reply?: string): Promise<Match> {
      return unwrap(await supabase.rpc('transition_match', { p_match_id: matchId, p_status: 'rejected', p_reply: reply }))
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
        .select(
          '*, offer:offers!inner(*, facility:facilities!inner(*, contact:facility_contacts(contact_mail)), product:products!inner(*)), demand:demands!inner(*, facility:facilities!inner(*, contact:facility_contacts(contact_mail)))',
        )
        .order('updated_at', { ascending: false })
      if (status?.length) q = q.in('status', status)
      type RawFacility = Facility & { contact: { contact_mail: string | null } | null }
      const flat = ({ contact, ...f }: RawFacility): PartnerFacility => ({ ...f, contact_mail: contact?.contact_mail ?? null })
      const rows = unwrap(await q) as unknown as (Match & {
        offer: Offer & { facility: RawFacility; product: Product }
        demand: Demand & { facility: RawFacility }
      })[]
      return rows.map(({ offer: { product, facility: of, ...offer }, demand: { facility: df, ...demand }, ...rest }) => ({
        ...rest,
        offer: { ...offer, facility: flat(of) },
        demand: { ...demand, facility: flat(df) },
        product,
      }))
    },

    /** "Reach out" from the offer list – creates/reuses my demand and sends the request with a message. */
    async requestOffer(offerId: string, quantity?: number, message?: string): Promise<Match> {
      return unwrap(await supabase.rpc('request_offer', { p_offer_id: offerId, p_quantity: quantity, p_message: message }))
    },

    /** All my matches, sorted into inbox sections. */
    async getInbox(): Promise<Inbox> {
      const [me, all] = await Promise.all([myId(), api.myMatches()])
      const inbox: Inbox = { received: [], sent: [], active: [], history: [], actionCount: 0 }
      for (const m of all) {
        const role = m.demand.facility_id === me ? 'recipient' : 'donor'
        const item: InboxItem = {
          ...m,
          role,
          partner: role === 'recipient' ? m.offer.facility : m.demand.facility,
          sentByMe: m.proposed_by === me,
        }
        if (m.status === 'proposed') (item.sentByMe ? inbox.sent : inbox.received).push(item)
        else if (m.status === 'accepted') inbox.active.push(item)
        else inbox.history.push(item)
      }
      inbox.actionCount = inbox.received.length + inbox.active.filter((m) => m.role === 'recipient').length
      return inbox
    },

    /** My offers & demands, each with the matching listings of other clinics (from the feed). */
    /** My offers & demands, each with one merged, relevance-sorted contact list (matches + ongoing contacts). */
    async myListings(): Promise<MyListings> {
      const [offers, demands, feed, inbox] = await Promise.all([api.myOffers(), api.myDemands(), api.getFeed(100), api.getInbox()])
      const open = [...inbox.received, ...inbox.sent, ...inbox.active]

      function contactsFor(side: 'offer' | 'demand', listingId: string): ListingContact[] {
        const myKey = side === 'offer' ? 'offer_id' : 'demand_id'
        const theirSide = side === 'offer' ? 'demand' : 'offer'
        const feedItems = feed.filter((f) => f[side].id === listingId)
        const fromMatches: ListingContact[] = open
          .filter((m) => m[myKey] === listingId)
          .map((m) => {
            const f = feedItems.find((x) => x[theirSide].id === m[theirSide].id) ?? null
            return {
              key: m.id,
              state: m.status === 'accepted' ? 'accepted' : m.sentByMe ? 'outgoing' : 'incoming',
              partner: m.partner,
              theirQuantity: m[theirSide].quantity,
              distance_km: f?.distance_km ?? null,
              score: f?.score ?? null,
              feed: f,
              match: m,
            }
          })
        const contacted = new Set(fromMatches.map((c) => c.match![theirSide].id))
        const possible: ListingContact[] = feedItems
          .filter((f) => !contacted.has(f[theirSide].id))
          .map((f) => ({
            key: `${f.offer.id}:${f.demand.id}`,
            state: 'possible',
            partner: { ...f.partner, contact_mail: null },
            theirQuantity: f[theirSide].quantity,
            distance_km: f.distance_km,
            score: f.score,
            feed: f,
            match: null,
          }))
        return [...fromMatches, ...possible].sort(
          (a, b) => contactOrder[a.state] - contactOrder[b.state] || (b.score ?? 0) - (a.score ?? 0),
        )
      }

      return {
        offers: offers.map((o) => ({ ...o, matches: feed.filter((f) => f.offer.id === o.id), contacts: contactsFor('offer', o.id) })),
        demands: demands.map((d) => ({ ...d, matches: feed.filter((f) => f.demand.id === d.id), contacts: contactsFor('demand', d.id) })),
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

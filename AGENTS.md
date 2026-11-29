# Sawa

Hackathon-MVP: Medizinische Einrichtungen bieten **überschüssige Medikamente** an (Offers) und stellen **aktive Suchen** ein (Demands). Das Backend findet **Matches** dazwischen, rankt sie und bildet die Übergabe ab. Ziel ist eine überzeugende Demo – pragmatisch bauen, Architektur offen und erweiterbar halten.

## Features

1. **Account** erstellen / bearbeiten / löschen – **1 Account = 1 Einrichtung**
2. **Offer** (Überschuss) und **Demand** (Suche) einstellen
3. **Matching** im Backend (Postgres), gerankt über gewichtete Faktoren
4. **Feed**: Top-n Matches mit Score + Begründung (`factors`)
5. **Browse**: Angebote durchsuchen
6. **Match annehmen**: vorschlagen → annehmen/ablehnen → Übergabe bestätigen

## App-Struktur (Frontend, UI auf Englisch)

| Route | Inhalt | Login |
|---|---|---|
| `/` | **Landing Page** (`components/landing/landing.tsx`): bewusst *eine* handkomponierte Seite ohne wiederverwendbare Sektionen/Karten (Anti-„KI-Look“) · Fakten + Quellen in `facts.ts` (inkl. Kinder: WHO Pneumonie/Durchfall), Live-Zähler aus `impact_stats`, MSF nur als „liest deren Stock-Card-Format“ erwähnt (keine Partnerschaft behaupten), Fotos in `public/landing/` (Unsplash, Credits auf der Seite) · Karten (Uganda, Kampala mit den Demo-Kliniken) sind echte OSM-Kacheln im Browser (`TileMap` in `landing.tsx`, Zoom skaliert mit der Boxbreite), Attribution im Quellen-Block · App-Screenshot `public/landing/app-listings.jpg` = Listings von Makindye mit aufgeklapptem Amoxicillin-Bedarf · Styles als `<style>`-String in `styles.ts` (CSS-Modules gehen hier nicht: die Turbopack-Regel behandelt jede `.css` als globales CSS) | öffentlich |
| `/browse` | Intro (ausgeloggt) · **Available medicines** (Suche, Filter, Sortierung, „Load more“) · Klick → Detail-Overlay mit *Reach out* (Menge + kurze Nachricht) | öffentlich |
| `/listings` | *+ New listing* (Dialog, Produkt-Autovervollständigung aus dem WHO-Katalog) · *My requests* (Needs) / *My offers* (Surplus) als Karten (je 5 + „Show more“, Sortierung pro Abschnitt) · *History* (geschlossene Listings, aufklappbar) – Details s. „Listings“ unten | 🔒 |
| `/stock-cards` | **Stock cards** (`components/stock-cards-page.tsx`; früher *Inventory*, `/inventory` leitet um – bewusst umbenannt: schnelle Auswertung von Scans, **keine** Bestandsführung/Source of Truth): MSF-Fiche de Stock als Foto/PDF hochladen oder mehrseitig per Kamera scannen (`stock-card-camera.tsx`, PDF-Vorschau via `pdfjs-dist`) → Route `app/api/stock-cards/transcribe` (OpenAI Responses API, Schema in `lib/stock-card.ts`, braucht `OPENAI_API_KEY`) → editierbare Tabelle mit Bewegungen + Prüfhinweisen; Bestände werden in `lib/stock-card-balance.ts` nachgerechnet. Route prüft die Session (401 ohne Login). **Prognose** (`lib/stock-card-forecast.ts`): Verbrauch/Tag aus datierten Abgängen, Chargen nach FEFO → „hält bis <Datum>“ (endet spätestens mit dem Ablauf) + *Submit request*; abgelaufene Chargen zählen nicht als Bestand und werden rot gemeldet; was innerhalb von 60 Tagen ungenutzt abläuft (bis zur Warnschwelle) → *Submit offer*. Beide öffnen `NewListingForm` mit vorausgefüllter Menge und Medikament. **Medikament-Zuordnung** (`lib/stock-card-product.ts`): nach der Transkription ein zweiter OpenAI-Call, der aus dem ganzen Katalog (in den Instructions → Prompt-Cache, Katalog 1 h im Prozess gecacht) das passende Produkt wählt (auch FR/PT/MSF-Codes) oder null → `stock_card_scans.product_id`; im Scan-Dialog per `ProductCombobox` änderbar (PATCH `productId`). **Seiten-Bilder/PDF** liegen im **privaten** Bucket `stock-cards` (`<facility_id>/<scan_id>/<n>.<ext>`, nur eigener Ordner; Upload in der Transcribe-Route parallel zum OpenAI-Call, Pfade in `stock_card_scans.pages`); `GET /api/stock-cards` liefert 1 h gültige Signed URLs. `deleteAccount()` löscht die Dateien (und Klinikfotos) vor dem Account. **Demo-Import** *Import from inventory system* (`POST /api/stock-cards/import`, Daten in `lib/stock-card-mock.ts`, relativ zu heute, `source = import`, ohne Bilder): 3 Karten – Artemether/Lumefantrin → Surplus, Amoxicillin → unter Warnschwelle + läuft in ~5 Tagen aus, Metformin → unauffällig | 🔒 |
| `/account` | Klinikfoto (Kamera-Button am Avatar → auf 800 px verkleinert → Storage) · Klinikdaten + Standort (Karten-Pin im Modal, `components/location-field.tsx`) · Login ändern · Account löschen | 🔒 |
| `/sign-up` (+ `/sign-up/map` im iframe, `/sign-up/confirm` für den Mail-Link) | Registrierung; Standort per Karten-Pin im Modal (`LocationField` → iframe `/sign-up/map?lat=&lng=`, OpenStreetMap/Leaflet, auch unter *Account*) – keine Koordinaten-Eingabe. E-Mail-Bestätigung ist im Projekt **aus** (`mailer_autoconfirm`) → direkt eingeloggt, weiter zu `/listings`; wäre sie an, zeigt die Seite „Check your email“ | – |
| `/login` | Login (E-Mail + Passwort, `components/auth/login-form.tsx`) · leitet nach `?next=` weiter (nur relative Pfade, `safeNext()` in `lib/sawa/redirect.ts`), sonst `/listings`; eingeloggt → sofort weiter · *Forgot password?* schickt Reset-Mail | – |
| `/reset-password` (+ `/reset-password/confirm` für den Mail-Link) | Neues Passwort setzen: Confirm-Route tauscht den PKCE-Code gegen eine Session (wie `/sign-up/confirm`), dann `updateCredentials({ password })` → `/listings`. Link muss im selben Browser geöffnet werden | – |

Header: Logo (`components/logo.tsx`) + Pill-Nav (*Browse*, *My listings*, *Stock cards*; ohne Zähler; Seelöwe bellt beim Hover (`#seal-barking` in `sawa-seal.svg`); auf dem Handy stattdessen **Tab-Bar unten**, `MobileTabBar` in `site-header.tsx`, nur eingeloggt) + rechts *Log in*/*Register clinic* bzw. Klinikname-Menü (*Account*, *Log out* → `/browse`). Footer: WHO-eEML-Quellenangabe + Foto-Credits (beides Pflicht). Layout-Logik in `components/app-shell.tsx`. Hinter dem ganzen Header (auch hinter den Pills) liegen blasse Strichzeichnungen je Seite (`components/header-doodles.tsx`: Browse = Lupe/Kompass/Faltblatt, Listings = Sprechblasen/Brief, Stock cards = Pillen/Flasche/Blister) – eine Farbe (`--stone`), Kachel in CSS-px horizontal wiederholt, Header schneidet Überstand ab, Themen blenden beim Seitenwechsel über.

**Kontakt-Flow:** Nur die **erste** Kontaktaufnahme hat ein Textfeld (`matches.message`). Danach läuft alles per Mail (`mailto:`-Button). Die Kontakt-Mail liegt in `facility_contacts` und ist per RLS nur sichtbar für: die Klinik, die mich kontaktiert hat, und Partner nach *Accept*.

## Repo

```
frontend/                # Next.js 16 + shadcn (base-ui) – eigene Regeln: frontend/AGENTS.md
  app/                   # page.tsx (/), browse/, listings/, account/, login/, reset-password/ – dünne Server-Pages
  components/
    app-shell.tsx, site-header.tsx, site-footer.tsx, auth-links.tsx (Log in/Register, `next`-Prop)
    require-login.tsx    # geschützte Seiten: ausgeloggt → „Log in“ mit ?next=<aktuelle Seite>
    auth/                # login-form.tsx (inkl. Forgot password), reset-password-form.tsx
    states.tsx           # Skeleton, Spinner, EmptyState, ErrorState – für alle Lade-/Leer-/Fehlerzustände nutzen
    clinic-profile.tsx   # Klinik-Steckbrief: <ClinicName facility={…}/> → Modal. Kliniknamen immer damit anzeigen (nie in button/a/label)
    offer-detail-dialog.tsx, reach-out-form.tsx, product-combobox.tsx, clinic-signup-form.tsx
    listing-ui.tsx       # Bausteine für Listing-Karten: FormTile, BigQuantity, ProductName, NeedIcon/SurplusIcon, SortSelect, CountPill, primary/secondary
    pictograms.tsx       # eigene SVG-Piktogramme je Darreichungsform + dosageForm(product)
    clinic-photo.tsx     # <ClinicPhoto name photo={facility.photo_url}/>: Foto, sonst Initialen
    logo.tsx             # Sawa-Zeichen (Seelöwe, SVG in public/sawa-seal.svg) + Wortmarke
    browse/              # browse-page.tsx (Intro, Suche/Filter, Angebots-Kacheln)
    listings/            # listings-page.tsx (Karten, Kontakte, Sortierung, History), new-listing-form.tsx
    account/             # account-page.tsx
  lib/sawa/
    config.ts            # Supabase-URL + Publishable Key (Env-Vars NEXT_PUBLIC_SUPABASE_* mit Projekt-Defaults)
    browser.ts / server.ts # Browser- bzw. Server-Client (@supabase/ssr, Cookies)
    client.ts            # DER Browser-Client + `api` + Auth-Routen (SIGN_UP_HREF, LOGIN_HREF)
    redirect.ts          # safeNext(), loginHref(next), AFTER_LOGIN (= /listings) – ohne "use client", auch in Routes
    hooks.ts             # useSession, useLoader, useDebounced, notifyDataChanged/useDataVersion
    format.ts            # Mengen, Ablaufdatum, km, Labels, Match-Begründungen
    seen.ts              # Gelesen-Status je Listing (DB-Tabelle facility_seen, Cache im Modul) → orange Kreise
    api.ts               # typisierter API-Wrapper (createSawaApi) ← Komponenten nutzen NUR das
    database.types.ts    # generierte TS-Typen (beim Schema-Update hierhin neu generieren)
backend/
  supabase/
    migrations/          # Schema-Historie (alle bereits auf dem Projekt angewendet) – Quelle der Wahrheit
    functions/sync-routes/ # Edge Function: echte Straßendistanzen → facility_routes
    seed.sql             # Demo-Daten inkl. Demo-Logins (wiederholbar)
```

### Listings (Karten)

- Karte = ein Listing: Kachel links mit dem Piktogramm der Darreichungsform, getönt nach Dringlichkeit (Need: rot/ocker/grau) bzw. Ablauf (Surplus: grün, ocker wenn bald ablaufend) · fetter Medikamentenname (nur `attributes.medicine`, voller Name im Tooltip) · Icon vor der Menge (Hand blau = Need, Hand-Herz grün = Surplus) · rechts Button „x matches“ mit Klinikfotos. **Immer zugeklappt** beim Laden.
- Aufgeklappt: eine Zeile je Klinik. Menge als `angefragt/meine Menge` (bei bloßen Matches: max. möglich), grün ≥ 80 %, amber ≥ 50 %, rot < 50 %. Aktionen je Zustand: *Reach out* · *Decline*/*Accept* · *Received* (nur Empfänger) + *Cancel* · *Withdraw*. Erste Nachricht als Box darunter.
- **Neuigkeiten** (neue Nachricht, neues Match, Anfrage angenommen) → oranger Kreis mit Anzahl am Matches-Button; Klick darauf = gelesen. Gespeichert in der DB (`facility_seen`: eine Zeile je Facility, `store` = `{ listingId: [Signatur, …] }`, nur über die RPCs `ensure_seen_baseline` / `mark_seen`; `lib/sawa/seen.ts`) → gleich auf allen Geräten. Der Snapshot wird einmal pro Seitenaufruf geladen; bis dahin keine Kreise. Beim allerersten Besuch zählen nur Nachrichten/Zusagen, nicht alle bestehenden Matches.
- Sortierung „Relevance“: Neues zuerst → offene Anfragen → Dringlichkeit bzw. Ablauf → neueste.

### Design

Ruhig und professionell; Charakter kommt aus echtem Inhalt statt aus Deko.

- **Schrift:** Rubik (`next/font`, Variable `--font-rubik` = `font-sans`). Zahlen mit `tabular-nums`.
- **Farben:** Palette in `app/globals.css` (`:root`), nutzen als `bg-(--brand)`, `text-(--ochre-ink)` usw. – warmes Papier `--paper`, weiße Karten, **ein** Grün (`--brand`) + **ein** Ocker-Akzent (`--ochre`: Neuigkeiten, „expires soon“). Need = `--need` (blau), Surplus = `--surplus` (grün), dringend = `--brick`. Keine Verläufe, kein Glow, keine Emojis, Überschriften im Satzstil.
- **Modals:** `components/ui/dialog.tsx` ist auf dem Handy ein **Bottom-Sheet** (volle Breite, Griff, Safe-Area), ab `sm` eine zentrierte Karte. Hauptaktion im Dialog mit `sheetAction` aus `listing-ui.tsx` (Handy: volle Breite, 48 px hoch).
- **Flächen:** `card-surface` (weiß, Haarlinie, `rounded-xl`-Radius); Buttons über `primary`/`secondary` aus `listing-ui.tsx`.
- **Icons:** alle Icons aus **Phosphor, immer `weight="duotone"`** (`@phosphor-icons/react`; auch Pfeile/Plus/Haken/Spinner). *Save*-Buttons mit `FloppyDisk`, *Delete* mit `Trash`, *Accept* mit `Handshake`, *Decline* mit `XCircle`, *Send* mit `PaperPlaneTilt`, Dringlichkeit mit `UrgencyIcon` (Signalbalken), Ablauf mit Sanduhr (`ExpiryLabel`). Need = `Hand`, Offer/Surplus = `HandHeart` (`NeedIcon`/`SurplusIcon`). Medikamenten-spezifisch: eigene Piktogramme (`pictograms.tsx`). lucide wird nicht mehr verwendet. In Dateien ohne `"use client"` die Icons aus `@phosphor-icons/react/ssr` importieren (z. B. `static-map.tsx`).
- **Keine festen Tailwind-Farben** (`emerald-800` …): immer die Palette-Variablen. In Server-Komponenten lassen sich `primary`/`secondary` nicht aus `listing-ui.tsx` importieren, weil das eine Client-Datei ist. Dort die Klassen kopieren (wie in `auth-links.tsx`).
- **Demo-Namen neutral halten:** keine religiösen/politischen Organisationen (Challenge-Regeln), daher „Community Hospital“ statt „Mission“.
- **Fotos:** echte Fotos statt Initialen-Avatare (`ClinicPhoto`, Quelle `facilities.photo_url`). Kliniken laden ihr Foto unter *Account* hoch (öffentlicher Bucket `clinic-photos`, Pfad `<facility_id>/<timestamp>.jpg`, schreiben nur in den eigenen Ordner, max. 5 MB). Demo-Kliniken zeigen auf `/clinics/…` (Wikimedia Commons, CC BY-SA / Public Domain) → Credits im Footer pflegen.

## Backend: Supabase

Kein eigener Server: Postgres + Auth + RLS. Das Frontend spricht nur über `@/lib/sawa/api` – keine Tabellen-/RPC-Namen in Komponenten.

```ts
// In Client Components:
import { api } from '@/lib/sawa/client'      // fertiger Browser-Client (createBrowserClient, publishable key)
import { useSession, useLoader } from '@/lib/sawa/hooks'

const { signedIn, facility } = useSession()   // re-rendert bei Login/Logout
const feed = useLoader(() => api.getFeed(10), [])
```

Daten werden **client-seitig** geladen (Pages sind dünne Server-Components, die eine Client-Komponente rendern) – vermeidet `cacheComponents`/Suspense-Fallstricke mit userspezifischen Daten. `createSawaApi` nimmt auch einen `createServerClient` aus `@supabase/ssr`, falls später Server-Rendering nötig ist. Nach Änderungen an Matches/Listings `notifyDataChanged()` aufrufen (lädt *Listings* neu).

**Live-Updates:** `useLiveUpdates()` (einmal in `AppShell`) abonniert eingeloggt per Supabase Realtime (`postgres_changes`, RLS-gefiltert) `matches`/`offers`/`demands` und ruft gebündelt (400 ms) `notifyDataChanged()` auf – ebenso beim Zurückkehren in den Tab. *Listings* lädt dann neu. Browse (`/`) lädt bewusst nicht automatisch neu (würde „Load more“ zurücksetzen).

### API (`frontend/lib/sawa/api.ts`)

| Bereich | Funktionen |
|---|---|
| Session | `getSession()`, `onAuthChange(cb)` → unsubscribe, `onDataChange(cb)` → unsubscribe (Realtime-Signal) |
| Account | `signUp(email, pw, facility, emailRedirectTo?)`, `signIn`, `signOut`, `sendPasswordReset(email, redirectTo)`, `getMyFacility`, `updateMyFacility`, `updateCredentials({ email?, password? })` (auch für das neue Passwort nach Reset), `deleteAccount`, `uploadClinicPhoto(blob)`, `removeClinicPhoto()`, `syncRoutes()` (läuft automatisch nach Sign-up und Standortänderung) |
| Gelesen-Status | `getSeen()`, `ensureSeenBaseline(store)`, `markSeen(listingId, signatures)` – genutzt von `lib/sawa/seen.ts` |
| Katalog | `listProducts(query?, limit=20)`, `createProduct` |
| Offers | `createOffer`, `updateOffer`, `closeOffer`, `deleteOffer`, `myOffers` |
| Demands | `createDemand`, `updateDemand`, `closeDemand`, `deleteDemand`, `myDemands` |
| Feed | `getFeed(n)` → `FeedItem[]`: `direction`, `score`, `factors`, `distance_km`, `offer`, `demand`, `product`, `partner`, `match` |
| Steckbrief | `getClinicProfile(facilityId)` (eingeloggt) → Klinik, `distance_km`, aktive Offers/Demands; `contact_mail` nur falls sichtbar |
| Browse (**öffentlich**) | `browseOffers({ query, unit, expiresAfter, maxKm, sort, limit, offset })` → `{ items, total }` (RPC `browse_offers`: nur öffentliche Felder, ohne Kontakt-Mail/Koordinaten; eingeloggt ohne eigene Angebote + mit `distance_km`; `quantity` = verfügbare, nicht reservierte Menge) |
| Matches | `requestOffer(offerId, qty?, message?)` (legt Demand bei Bedarf selbst an), `proposeMatch(offerId, demandId, qty?, message?)`, `acceptMatch`, `rejectMatch`, `cancelMatch`, `completeMatch`, `myMatches(status?)` (Partner inkl. `contact_mail`, falls sichtbar) |
| Impact (**öffentlich**) | `getImpactStats()` → `{ network, mine }` (RPC `impact_stats`: live aus abgeschlossenen Matches gezählt, keine eigene Tabelle · `network`: Kliniken, aktive Angebote, offene Anfragen, Übergaben, davon vor Ablauf (≤ 180 Tage), beteiligte Kliniken, km · `mine` nur eingeloggt: gegeben / erhalten / Partner). Angezeigt auf `/` („Live on Sawa“) und unter dem Listings-Titel |
| Listings | `myListings()` → Offers/Demands, je mit `contacts: ListingContact[]` (Matches + laufende Kontakte zusammengeführt, `state`: `incoming` \| `accepted` \| `outgoing` \| `possible`, sortiert) · `getInbox()` → `{ received, sent, active, history, actionCount }` |

Alle Funktionen werfen bei Fehlern. `facility_id` wird nie mitgeschickt – die DB setzt sie auf den eingeloggten User.

## Datenmodell

```
auth.users 1─1 facilities ─┬─< offers  >─┐
                           ├─< demands >─┴── products
                           └── facility_routes (Distanz-Cache)
offers ─< matches >─ demands
```

| Tabelle | Zweck | Spalten |
|---|---|---|
| `facilities` | Einrichtung **= Account** (`id` = `auth.users.id`) | `name`, `lat`, `lng`, `owner_type` (`public` \| `ngo` \| `private_non_profit`), `organisation_name`, `photo_url` (öffentlich) |
| `facility_contacts` | Private Kontakt-Mail (1:1 zu `facilities`) | `contact_mail` – sichtbar nur für Match-Partner (s. Kontakt-Flow) |
| `products` | Medikamenten-Katalog (geteilt) | `name`, `base_unit`, `attributes` (jsonb), `external_ids` (jsonb: `eml`, `atc`, `rxcui`, `msf`, …), `source` |
| `offers` | Überschuss | `facility_id`, `product_id`, `batch_no`, `expiry_date`, `quantity`, `status` (`active` \| `closed`) |
| `demands` | Aktive Suche | `facility_id`, `product_id`, `quantity`, `urgency` (`low` \| `medium` \| `high`), `status` |
| `matches` | Kontaktaufnahme / Übergabe | `offer_id`, `demand_id`, `quantity`, `status`, `proposed_by`, `message` (erste Nachricht), `reply` (ungenutzt) |
| `ranking_weights` | Gewicht je Ranking-Faktor | `factor`, `weight` |
| `facility_routes` | Cache echter Routendistanzen (schreibt nur die Edge Function) | `from_id`, `to_id`, `distance_km`, `duration_min`, `source` (`ors` \| `osrm`) |
| `facility_seen` | Gelesen-Status je Facility (s. Listings) | `facility_id`, `store` (jsonb) |
| `stock_card_scans` | Gescannte Stock Cards (nur eigene sichtbar) | `transcription`, `adjustments` (jsonb), `product_id` (KI-Zuordnung, änderbar), `pages` (jsonb: Storage-Pfade), `source`, `scanned_at` |

- Mengen immer in `products.base_unit`. Aufgebrauchte Offers/Demands haben `quantity = 0` und `status = closed`.
- **Medikamenten-Eigenschaften gehören an `products`.** Nicht standardisierte Eigenschaften → `attributes`; Codes aus externen Katalogen → `external_ids` (unique je `eml` / `atc`).
- Signup: Facility-Daten als User-Metadata, Trigger `handle_new_user` legt die Facility an. Löschen: `delete_my_account()` (cascadet alles).

## Matching & Ranking

- Match-Kandidat = aktives Offer + aktive Demand, **gleiches Produkt**, verschiedene Einrichtungen, Offer nicht abgelaufen. Live berechnet in `get_feed(n)`.
- **Score = Σ weight × factor** (`score_from_factors`), jeder Faktor 0..1, berechnet in `match_factors(offer, demand)`:

| Faktor | Bedeutung | Gewicht |
|---|---|---|
| `coverage` | Anteil der Nachfrage, den das Offer deckt | 0.35 |
| `expiry` | je näher das Ablaufdatum (≤ 180 Tage), desto höher | 0.30 |
| `distance` | `1 / (1 + km/10)`, ohne Koordinaten 0.5 | 0.20 |
| `urgency` | high 1 / medium 0.5 / low 0 | 0.15 |

- **Erweiterungspunkte:**
  - Neuer Faktor → Key in `match_factors()` + Zeile in `ranking_weights`
  - Tuning → `update ranking_weights …` (keine Migration nötig)
  - Echte Routen: Edge Function `sync-routes` füllt `facility_routes` (nur fehlende Paare, je Paar eine Richtung). `facility_distance(a, b)` nimmt automatisch die Route statt Luftlinie (Haversine).
    - Provider: OpenRouteService Matrix API, wenn das Secret `ORS_API_KEY` gesetzt ist (`ORS_URL` optional), sonst der öffentliche OSRM-Demo-Server (kein Key, nur Fair Use).
    - Aufruf (eingeloggt, JWT): `{}` = eigene Facility zu allen anderen, `{"all": true}` = alle fehlenden Paare. Frontend: `api.syncRoutes()`.
    - Trigger `facilities_invalidate_routes` löscht die Routen einer Facility, wenn sich `lat`/`lng` ändert. Bis zum nächsten Sync gilt wieder die Luftlinie.
    - Nicht routbare Paare (z. B. anderer Kontinent) werden nicht gespeichert und bei jedem Sync neu versucht.

## Match-Ablauf

```
proposed ──accept──▶ accepted ──complete──▶ completed  (Mengen werden abgezogen)
   ├─reject─▶ rejected      └─cancel─▶ cancelled
   └─cancel─▶ cancelled
```

- **Vorschlagen:** beide Seiten (`propose_match`), Menge default `min(offer, demand)`. Pro Paar nur ein offener Match.
- **Annehmen/Ablehnen:** nur die Gegenseite. **Abbrechen:** beide, bis `completed`. **Abschließen:** nur der Empfänger (Demand-Besitzer) bestätigt den Erhalt.
- Alle Übergänge laufen über `transition_match` (eine Regeltabelle im Code → dort erweitern). Direkte Updates auf `matches` sind per RLS gesperrt; sehen können einen Match nur die zwei beteiligten Einrichtungen.
- **Reservierung:** `accepted`-Matches reservieren ihre Menge. `offer_available(id)` = Menge − Summe der akzeptierten Matches, `demand_open(id)` analog für den Bedarf. *Accept* schlägt fehl, wenn das Offer oder der offene Bedarf nicht mehr reicht (Offer + Demand werden dabei gesperrt, `for update`). Neue Anfragen sind auf die verfügbare Menge begrenzt. `browse_offers` zeigt die verfügbare Menge und blendet komplett reservierte Angebote aus.
- **Listing schließen** (`status → closed`, auch automatisch bei Menge 0 nach *Received*): Trigger `cancel_matches_on_close` bricht alle `proposed`/`accepted`-Matches dazu ab.

## Berechtigungen (RLS)

- Tabellen: nur **eingeloggte** User (`anon` sieht nichts direkt). Ausnahme: RPC `browse_offers` liefert ausgeloggt die öffentliche Angebotsliste (nur öffentliche Felder).
- Lesen (eingeloggt): alles außer fremden Matches. Schreiben: nur eigene Facility/Offers/Demands. Produkte darf jeder anlegen. Matches nur über die RPCs.

## Demo-Daten

**Laden / Zurücksetzen:** `select public.load_demo_state();` (SQL-Editor / MCP / Service Role; für `anon`/`authenticated` gesperrt). Löscht nur die `@demo.sawa.app`-Accounts (Cascade) und legt sie exakt neu an; `seed.sql` ruft nur diese Funktion auf (aktuelle Fassung: Migration `20261129000100_demo_kampala.sql`). Idempotent, alle Daten relativ zu `now()`/`current_date`. Danach Routen per Edge Function `sync-routes` (`{"all": true}`) – gecachte Routen zwischen Demo-Kliniken bleiben ohnehin erhalten.

8 fiktive Einrichtungen in **Kampala (Uganda)**. Haupt-Login **`demo@sawa.com` / `demo`** (Makindye), alle anderen `…@demo.sawa.app` / `sawa-demo-1234`. Feste IDs: Facilities `d0000000-0000-4000-8000-00000000000N`, Offers `d1…`, Demands `d2…` (Matches zufällig → Nachrichten erscheinen nach jedem Reset wieder als neu).

| Login | Einrichtung | Zeigt |
|---|---|---|
| `demo@sawa.com` (Passwort `demo`) | Makindye Health Centre (public) | **Haupt-Account:** Need Amoxicillin (high, 3 konkurrierende Angebote, noch kein Kontakt → Live-Story) · eingehende Anfrage (Kira, Paracetamol) · ausgehende Anfrage (ORS/Zinc bei Kawempe) · *Received* offen (AL von Nakawa) · eigene Zusage an Wakiso (Ceftriaxon, läuft bald ab, voll reserviert) · History: 2× übergeben, 1× geschlossen |
| `najjera@demo.sawa.app` | Najjera Community Hospital (private_non_profit) | Spender Amoxicillin 1200 (Live-Story) · eingehende Anfrage Nakawa (Paracetamol) · eigene Anfrage Insulin bei Kawempe · Sirup teilweise abgegeben |
| `kawempe@demo.sawa.app` | Kawempe Community Clinic (ngo) | eingehende Anfragen (Makindye ORS, Najjera Insulin) · konkurriert mit Makindye um Amoxicillin |
| `nakawa@demo.sawa.app` | Nakawa Health Centre (public) | zwei Zusagen als Spender (AL an Makindye, Metformin an Ggaba) · wartet auf Najjera |
| `kira@demo.sawa.app` | Kira Maternity Centre (public) | Spender-Vorschlag eingegangen (Bwaise bietet Amoxicillin an) · Oxytocin-Bedarf teilweise gedeckt |
| `ggaba@demo.sawa.app` | Ggaba Family Clinic (private_non_profit) | nächste Klinik zu Makindye (~6 km, kleines, bald ablaufendes Amoxicillin) · *Received* offen (Metformin) |
| `wakiso@demo.sawa.app` | Wakiso Town Health Centre (public) | *Received* offen (Ceftriaxon von Makindye) · weit entferntes Amoxicillin |
| `bwaise@demo.sawa.app` | Bwaise Children's Clinic (ngo) | Spender schlägt selbst vor · abgelehnte Anfrage (Co-trimoxazol) |

Inhalt: 43 Offers (41 aktiv, 40 auf `/browse` = 2 Seiten; alle Einheiten-Filter belegt, 8 laufen in < 60 Tagen ab), 23 Demands (high/medium/low), Matches in jedem Zustand (5 proposed, 3 accepted, 3 completed, 1 rejected, 2 cancelled), Mengen konsistent mit Reservierung/`complete`. Fotos: `photo_url` für 5 Kliniken aus `public/clinics/`, Nakawa, Wakiso + Bwaise mit Initialen (kein Foto mit angolanischer Beschilderung).

**Demo-Story (live, nicht vorab erledigt):** als Makindye → *Listings* → Need „Amoxicillin“ aufklappen (Najjera oben, Ggaba näher aber nur 40 %, Wakiso weit) → bei Najjera *Reach out* + Nachricht → als Najjera: oranger Kreis am Amoxicillin-Listing, Nachricht aufklappen → *Accept* / *Email* → als Makindye *Received* → Gesuch erledigt, steht in *History*; Najjera hat noch 700.

## Offen / Ideen

- **Produktdaten (importiert: 1371 Produkte aus dem eEML).** Neu importieren / aktualisieren: `node backend/scripts/import-products.ts eeml` (Dry-Run, schreibt Preview-JSON) bzw. `… --apply` (braucht `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, upsert per RPC `import_products`, Key = `external_ids.eml`).
  - Quelle WHO eEML (list.essentialmeds.org): keine API, aber die Startseite rendert die komplette Liste als HTML → Parser in `backend/scripts/sources/eeml.ts`. Ergebnis: ~1370 Produkte (Medikament × Darreichungsform × Stärke) aus ~490 Medikamenten, inkl. Route, Stärke, EML-Abschnitt, Indikationen in `attributes`.
  - Lizenz CC BY 3.0 IGO: **Quellenangabe in der App nötig** („WHO Electronic Essential Medicines List (eEML), World Health Organization“), kein Eindruck einer WHO-Empfehlung, keine Werbung.
  - `base_unit` ist heuristisch (~11 % landen auf `unit`) → bei Bedarf Regeln in `baseUnit()` schärfen.
  - Wikidata: kennt die EML-Zugehörigkeit praktisch nicht, liefert aber pro Wirkstoff ATC (P267), RxNorm (P3345), INN (P2275) → als `Enricher` vorgesehen (Platzhalter in `import-products.ts`). MSF-Listen nur als PDF.
  - Neue Quelle = neuer Adapter in `backend/scripts/sources/`.

## Schema-Änderungen

1. Neue Datei in `backend/supabase/migrations/` (`YYYYMMDDHHMMSS_name.sql`)
2. Anwenden (Claude via Supabase MCP `apply_migration`)
3. Security Advisor prüfen (neue Tabellen brauchen RLS + Policies)
4. `frontend/lib/sawa/database.types.ts` neu generieren, `frontend/lib/sawa/api.ts` anpassen
5. Diese Datei aktualisieren

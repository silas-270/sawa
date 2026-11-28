# Sawa

Hackathon-MVP: Medizinische Einrichtungen bieten **überschüssige Medikamente** an (Offers) und stellen **aktive Suchen** ein (Demands). Das Backend findet **Matches** dazwischen. Ziel ist eine überzeugende Demo, kein perfektes System – pragmatisch bauen, nichts überengineeren.

## Features

1. **Account** erstellen / bearbeiten / löschen – **1 Account = 1 Einrichtung**
2. **Offer** (Überschuss) und **Demand** (Suche) einstellen
3. **Matching** im Backend (Postgres)
4. **Feed**: Top-n Matches mit Score
5. **Browse**: Angebote durchsuchen

## Architektur

Kein eigener Server. Alles läuft in Supabase (Postgres + Auth + RLS). Das Frontend nutzt **nur `backend/api.ts`** – keine Tabellen-/RPC-Namen direkt im Frontend-Code.

```
backend/
  api.ts                 # typisierter API-Wrapper (createSawaApi) ← Frontend importiert das
  supabase/
    migrations/          # Schema-Historie (alle bereits auf dem Projekt angewendet)
    seed.sql             # Demo-Daten inkl. Demo-Logins (wiederholbar)
    database.types.ts    # generierte TS-Typen
```

```ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../backend/supabase/database.types'
import { createSawaApi } from '../backend/api'

const api = createSawaApi(createClient<Database>(
  'https://cbmnsqqrstbrhwibintl.supabase.co',
  'sb_publishable_HQ8IBGrc9AW0QKCdIpBPYw_CvXZ9DrZ',   // publishable key, darf ins Frontend
))
```

### API (`backend/api.ts`)

| Bereich | Funktionen |
|---|---|
| Account | `signUp(email, pw, facility)`, `signIn`, `signOut`, `getMyFacility`, `updateMyFacility`, `updateCredentials`, `deleteAccount` |
| Katalog | `listProducts(query?)`, `createProduct` |
| Offers | `createOffer`, `updateOffer`, `closeOffer`, `deleteOffer`, `myOffers` |
| Demands | `createDemand`, `updateDemand`, `closeDemand`, `deleteDemand`, `myDemands` |
| Feed | `getFeed(n)` → `FeedItem[]` (`direction`, `score`, `offer`, `demand`, `product`, `partner`) |
| Browse | `browseOffers({ query, productId, expiresAfter, includeOwn, limit })` |

Alle Funktionen werfen bei Fehlern (`try/catch` bzw. React-Query o. Ä.). `facility_id` wird nie mitgeschickt – das setzt die DB automatisch auf den eingeloggten User.

## Datenmodell

```
auth.users 1─1 facilities ─┬─< offers  >─┐
                           └─< demands >─┴── products
```

| Tabelle | Zweck | Spalten |
|---|---|---|
| `facilities` | Einrichtung **= Account** (`id` = `auth.users.id`) | `name`, `lat`, `lng`, `contact_mail`, `owner_type` (`public` \| `ngo` \| `private_non_profit`), `organisation_name` |
| `products` | Medikamenten-Katalog (geteilt) | `name`, `eml_code` (unique), `base_unit`, `attributes` (jsonb) |
| `offers` | Überschuss | `facility_id`, `product_id`, `batch_no`, `expiry_date`, `quantity`, `status` (`active` \| `closed`) |
| `demands` | Aktive Suche | `facility_id`, `product_id`, `quantity`, `urgency` (`low` \| `medium` \| `high`), `status` (`active` \| `closed`) |

- Mengen immer in `products.base_unit`.
- **Medikamenten-Eigenschaften gehören an `products`**, nicht an Offer/Demand. Noch nicht standardisierte Eigenschaften (Form, Stärke, Kühlkette, …) → `products.attributes`. Wenn ein Standard feststeht (z. B. MSF-Liste), werden daraus echte Spalten.
- Signup: Facility-Daten gehen als User-Metadata mit, ein DB-Trigger (`handle_new_user`) legt daraus die Facility an.
- Löschen: `delete_my_account()` löscht den Auth-User, Facility/Offers/Demands cascaden.

## Matching & Feed

- Match = aktives Offer + aktive Demand, **gleiches Produkt**, verschiedene Einrichtungen, Offer nicht abgelaufen.
- `get_feed(n)` liefert beide Richtungen: `incoming` (meine Demand ↔ fremdes Offer) und `outgoing` (mein Offer ↔ fremde Demand). `partner` = immer die andere Einrichtung.
- **Ranking nur in `match_score(offer, demand)`** (0..1): aktuell `0.7 × Abdeckung der Nachfrage + 0.3 × Dringlichkeit`. Distanz, Ablaufdatum etc. später nur dort ergänzen – API und Frontend bleiben gleich.
- Matches werden live berechnet, es gibt keine Match-Tabelle.

## Berechtigungen (RLS)

- Nur **eingeloggte** User sehen Daten (`anon` sieht nichts).
- Lesen: alles. Schreiben: nur eigene Facility, eigene Offers/Demands. Produkte darf jeder anlegen.

## Demo-Daten

`seed.sql` legt 4 fiktive Einrichtungen in Nairobi als **Demo-Logins** an (Passwort überall `sawa-demo-1234`):

| Login | Einrichtung |
|---|---|
| `kawangware@demo.sawa.app` | Kawangware Dispensary (hat die meisten Matches – gut für die Demo) |
| `kibera@demo.sawa.app` | Kibera Community Clinic |
| `mathare@demo.sawa.app` | Mathare Health Centre |
| `stmarys@demo.sawa.app` | St. Mary's Mission Hospital |

Dazu 6 Produkte, 7 Offers, 6 Demands. `eml_code`-Werte (`DEMO-…`) sind Platzhalter. `seed.sql` löscht beim erneuten Ausführen alle `@demo.sawa.app`-Accounts samt Daten.

## Schema-Änderungen

1. Neue Datei in `backend/supabase/migrations/` (`YYYYMMDDHHMMSS_name.sql`)
2. Anwenden (Claude via Supabase MCP `apply_migration`)
3. Security Advisor prüfen (neue Tabellen brauchen RLS + Policies)
4. `database.types.ts` neu generieren, `api.ts` anpassen
5. Diese Datei aktualisieren

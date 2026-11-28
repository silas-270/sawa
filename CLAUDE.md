# Sawa

Hackathon-MVP: Medizinische Einrichtungen bieten **überschüssige Medikamente** an und verteilen sie an Einrichtungen, die **Mangel** haben. Ziel ist eine überzeugende Demo, kein perfektes System – pragmatisch bauen, nichts überengineeren.

## Backend: Supabase

- Projekt-URL: `https://cbmnsqqrstbrhwibintl.supabase.co`
- Publishable/anon Key: Supabase Dashboard → Project Settings → API (oder Claude fragen, via Supabase MCP)
- Kein eigener Server: Das Frontend spricht direkt mit Supabase (`@supabase/supabase-js`), Auth über Supabase Auth.
- TypeScript-Typen: `backend/supabase/database.types.ts` → `createClient<Database>(url, key)`

```
backend/supabase/
  migrations/         # Schema-Änderungen, chronologisch (bereits auf dem Projekt angewendet)
  seed.sql            # Demo-Daten (wiederholbar, löscht vorher alle Demo-Tabellen!)
  database.types.ts   # generierte TS-Typen
```

## Datenmodell

```
facilities ──< stock_lots >── products ──< requests >── facilities
                    │                          │
                    └──────< transfers >───────┘
profiles (auth user → facility)
```

| Tabelle | Zweck | Wichtige Spalten |
|---|---|---|
| `facilities` | Einrichtung | `name`, `lat`, `lng`, `contact_mail`, `owner_type` (`public` \| `ngo` \| `private_non_profit`), `organisation_name` |
| `products` | Medikamenten-Katalog (geteilt) | `name`, `eml_code` (unique), `base_unit` (`tablet`, `capsule`, `ml`, `sachet`, …) |
| `profiles` | Verknüpft eingeloggten User mit Einrichtung | `id` (= `auth.users.id`), `facility_id` |
| `stock_lots` | **Angebotener Überschuss** (nicht das ganze Inventar) | `facility_id`, `product_id`, `batch_no`, `expiry_date`, `quantity` |
| `requests` | Bedarf einer Einrichtung | `facility_id`, `product_id`, `quantity`, `status` (`open` → `matched` → `fulfilled` / `cancelled`), `urgency` (`low` \| `medium` \| `high`) |
| `transfers` | Zuteilung Lot → Request | `stock_lot_id`, `request_id`, `quantity`, `status` (`proposed` → `accepted` → `shipped` → `received` / `cancelled`) |

- Alle Mengen sind in `products.base_unit` (keine Packungsgrößen/Umrechnung).
- IDs sind UUIDs, alle Tabellen haben `created_at`.
- Es gibt **keine Automatik**: Ein Transfer reduziert nicht automatisch `stock_lots.quantity` und setzt nicht den Request-Status. Das macht aktuell das Frontend (Spender reduziert sein Lot, Empfänger setzt seinen Request auf `fulfilled`). Falls nötig, später per Trigger/RPC.

## Berechtigungen (RLS)

Alles nur für **eingeloggte** User (`anon` sieht nichts).

- **Lesen:** alle Tabellen für alle eingeloggten User (außer `profiles`: nur das eigene).
- **Schreiben:** `stock_lots` / `requests` nur für die **eigene** Einrichtung (über `profiles.facility_id`).
- `facilities`: jeder darf anlegen, nur die eigene bearbeiten. `products`: jeder darf anlegen.
- `transfers`: anlegen/ändern darf Spender (besitzt das Lot) **oder** Empfänger (besitzt den Request).

### Onboarding-Flow
1. User registriert sich (Supabase Auth)
2. Einrichtung anlegen (`facilities` insert) **oder** bestehende auswählen
3. `profiles` insert: `{ id: user.id, facility_id }`

Ohne Profil kann der User lesen, aber nichts schreiben.

## Beispiel-Queries (supabase-js)

```ts
// Verfügbarer Überschuss, bald ablaufend zuerst
supabase.from('stock_lots')
  .select('*, product:products(*), facility:facilities(*)')
  .gt('quantity', 0)
  .order('expiry_date')

// Offene Anfragen
supabase.from('requests')
  .select('*, product:products(*), facility:facilities(*)')
  .eq('status', 'open')
  .order('urgency', { ascending: false })

// Transfer vorschlagen
supabase.from('transfers')
  .insert({ stock_lot_id, request_id, quantity })
```

## Demo-Daten

`seed.sql` enthält 4 fiktive Einrichtungen in Nairobi, 6 Produkte, 6 Lots, 5 Requests, 1 Transfer. Die `eml_code`-Werte (`DEMO-…`) sind **Platzhalter**, keine echten WHO-EML-Codes. Demo-User gibt es keine – einfach registrieren und per `profiles` einer Einrichtung zuordnen.

## Konventionen für Schema-Änderungen

1. Neue Datei in `backend/supabase/migrations/` (`YYYYMMDDHHMMSS_name.sql`)
2. Auf das Projekt anwenden (Claude via Supabase MCP `apply_migration`)
3. Security Advisor prüfen (neue Tabellen brauchen RLS + Policies!)
4. `database.types.ts` neu generieren
5. Diese Datei aktualisieren, wenn sich das Modell ändert

Hilfsfunktionen für RLS liegen im Schema `private` (nicht über die API erreichbar), z. B. `private.my_facility_id()`.

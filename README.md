# car-rental

A car rental request marketplace. See `PRODUCT.md` for the specification.

## Still to do

The manual test of phase 2 is still to do. It is in `TODO.md`, with the other
manual tests, the choices made and what needs a decision.

## Local setup (Windows)

Needs Node 26 (see `.nvmrc`), Git and Docker Desktop. Start Docker Desktop first.

```powershell
npm install
npm run db:start                     # first run downloads Docker images
Copy-Item .env.example .env.local    # then fill it from: npx supabase status -o env
npm run dev                          # http://localhost:3000
```

In `.env.local`, `NEXT_PUBLIC_SUPABASE_URL` is `API_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is `PUBLISHABLE_KEY` and
`SUPABASE_SECRET_KEY` is `SECRET_KEY`.

Use `localhost`, not `127.0.0.1`, or email links will not keep you signed in.
Local emails are not sent; read them at http://127.0.0.1:54324.
The database dashboard is at http://127.0.0.1:54323.

### First admin

```powershell
$env:ADMIN_EMAIL = "you@example.com"
$env:ADMIN_PASSWORD = "a-long-password-1"   # at least 12 characters
npm run create-admin
Remove-Item Env:ADMIN_PASSWORD
```

### Demo data

`npm run demo-data` adds approved agencies, cars and prices in four cities, so
search works without the admin screens. It only runs against a local database.
Running it again resets the demo rows; `npm run demo-data -- --remove` deletes them.

## Commands

- `npm run lint`, `npm run typecheck`
- `npm run test:unit`: no services needed
- `npm run test:db`: access rules, needs local Supabase
- `npm run test:e2e`: browser tests, needs local Supabase on the default ports.
  It reuses a running `npm run dev`. Run `npx playwright install chromium` once first.
- `npm run db:reset`: rebuild the local database (deletes local data)
- `npm run db:types`: regenerate types after a migration

## Agencies

- **Required documents** are rows in `document_requirements`, per two-letter
  country code. `*` is the default, used when a country has no rows of its own
  for agencies or for cars. A country's list replaces the default, so include
  everything it needs. A new type goes in `document_types`, with a label in
  `src/content/en.ts`. Admins can edit both tables; there is no screen yet.
  Adding a requirement makes affected cars unavailable until it is approved.
- **Expiry:** a document is valid through its expiry date (UTC). Agencies see a
  warning 30 days ahead (`document_types.warn_days`). Warnings appear in the
  app only; no email is sent.
- **Availability:** `car_is_available` and search share `private.window_is_free`.
  Booking code must use the same rule.
- **Retention:** run `npm run cleanup-documents` regularly (daily once hosted).
  It deletes the files of agencies rejected more than 90 days ago. Check that
  period with a legal adviser before launch.

## Search

- Visitors call the `search_*` and `car_*` database functions, which return
  listed cars and public details only. They cannot read the tables.
- The whole search is in the page address; `src/lib/search.ts` reads and writes it.
- The map is MapLibre with OpenFreeMap. `NEXT_PUBLIC_MAP_STYLE_URL` replaces it.

## Database changes

Add a new file in `supabase/migrations` (`npx supabase migration new <name>`).
Do not edit a migration that has been applied to a hosted project. Every new
table needs row-level security, explicit grants and tests in `tests/db`.

## Environments

| Environment | Database                | App         |
| ----------- | ----------------------- | ----------- |
| Development | Local Supabase (Docker) | `npm run dev` |
| Staging     | Its own Supabase project | Not yet set up |
| Production  | Its own Supabase project | Not yet set up |

To set up a hosted environment:

1. Create a separate Supabase project. Never share one between environments.
2. `npx supabase link --project-ref <ref>`, then `npx supabase db push`.
3. In the dashboard, under Authentication, copy these from `supabase/config.jsonc`:
   require email confirmation, password rules (8 characters, letters and
   digits), secure password change, and the two templates in
   `supabase/templates`. Also require phone confirmation, even with phone
   sign-in off, or Supabase reveals which emails have accounts. Set the site URL to the app's address.
4. Configure an SMTP provider. The built-in email service is for testing only.
5. Review the Auth rate limits. Sign-ins come from the app server's address, so
   all users share the per-address limits.
6. Set the variables from `.env.example` in the hosting provider. The web app
   does not need `SUPABASE_SECRET_KEY`; keep it off the app server.
7. Create the first admin with `npm run create-admin`, with the project's URL
   and secret key set in that terminal. Variables set there override
   `.env.local`.
8. Check the host accepts 9 MB request bodies, which document uploads need.
   Some serverless hosts stop at about 4.5 MB; uploads would then have to go
   straight to storage.
9. Confirm the database and storage are encrypted at rest, as `PRODUCT.md`
   requires for personal documents.

Do not run `supabase config push` as-is: `config.jsonc` holds local values.

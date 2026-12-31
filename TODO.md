# To do

## Manual tests waiting for you

Start with `npm run db:start`, `npx supabase migration up`, `npm install` and
`npm run dev`. `migration up` keeps your local data; `db:reset` deletes it.

### Phase 2: agencies (postponed)

Automated tests cover this, but nobody has tried it by hand.

- [ ] Create the first admin (see README). The local database has none now.
- [ ] Register an agency, upload its documents and submit it.
- [ ] Approve the documents and the agency as admin. Try a rejection too.
- [ ] Add a branch and a car, upload the car's documents and photos, approve them.
- [ ] Block dates and check the availability calendar.
- [ ] Invite a staff member and accept the invitation.

### Phase 3: search

Run `npm run demo-data` first. It prints the demo accounts and their password.

- [ ] Search London, Manchester, Paris and Tokyo at http://localhost:3000/search.
- [ ] Use "Use my location" and "Search this area" on the map.
- [ ] Try the filters, nearby dates and the price calendar.
- [ ] Compare two to four cars.
- [ ] Save cars as the demo customer and find them under Saved cars.
- [ ] As the demo agency, set a price for certain dates and insurance on a car.
- [ ] Try it on a phone-sized screen.

## GitHub commit setup

- Commits use the name and email in your global Git settings. GitHub links them
  to your account.
- [ ] **The repository is public, so that email address is visible in every
  commit.** To hide it from now on: in GitHub, open Settings, Emails, turn on
  "Keep my email addresses private", then run
  `git config --global user.email "<the noreply address shown there>"`.
  Existing commits keep the old address.
- [ ] Decide whether the repository should be private (GitHub: Settings,
  General, Danger Zone).
- [ ] Optional: commits are unsigned, so GitHub does not show "Verified".
- `feature/agencies` and `feature/search` are pushed and not merged. Merge
  agencies first; search builds on it.

## Choices made in phase 3

Each took the simpler, safer option. Tell me if you want one changed.

- **Visitors can search without an account.** Only saving a car needs one.
  They see public details only: no number plates, phone numbers or documents.
- **A day is 24 hours from pickup**, with at least one day charged. The car must
  be free on every date, return day included. A search covers up to 90 days.
- **Dated prices** were added, because one fixed price per car gives a calendar
  with no cheaper days. Agencies set them on the car page. "Cheaper" marks the
  lowest third of the month's price range.
- **Insurance and excess** were added for the comparison. They are optional, and
  empty ones show as "Not stated by the agency".
- **Deposit and card filters** were added, from section 5 of `PRODUCT.md`.
- **No currency conversion.** Each search uses one currency.
- **City search only knows cities with listed cars.** Free address search
  services limit use or need an account.
- **Map: MapLibre with OpenFreeMap.** Free, no account, commercial use allowed,
  but no uptime guarantee. The list works without it.
  `NEXT_PUBLIC_MAP_STYLE_URL` replaces it.
- **"Use my location" is rounded to about 1 km**, as it appears in the address.
- **Results stop at 100 cars**, with a note to use filters.
- **Demo data** refuses any database that is not on this computer. Its documents
  are records without files, so "View file" fails for them. Running it again
  resets the demo cars, including anything saved or changed on them.

## Needs you

- [ ] Launch country and city. This decides address search and the map service.
- [ ] Before launch: a map service with an uptime guarantee, and a mention in the
  privacy policy that the map service receives visitors' IP addresses.
- [ ] Agencies' legal names are public in search. Say if they need a trading name.
- [ ] Before launch: rate limits on search, which is open to everyone, and a load
  test with a realistic number of cars (phase 10).

## Left for later phases

- Ratings show "No ratings yet" until phase 6.
- Alerts for matching cars and price drops come in phase 4, booking in phase 5.
- After "Sign in to save", people land in their own area, not back on the car.

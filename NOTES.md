# NOTES

## Lessons from Deck Finder

Briefing carried over from the Deck Finder project (public repo DASatizabal/deck-finder). Read that repo's CLAUDE.md, NOTES.md, and worker/worker.js for reference only. Do not modify it.

### CruiseFeed (verified in Deck Finder)

- Base URL `https://api.cruisefeed.io`, docs at `/docs`, schema at `/openapi.json`, Bearer auth.
- The plan is the FREE tier: 1,000 results total, one time, never resets. Ignore the Apify per-1,000 pricing.
- Free endpoints that cost 0 results: `/v1/ship-names`, `/v1/cruise-lines`, `/v1/stats`. Use them to get the exact `ship_name` strings and to check the remaining allowance.
- One sailing lookup costs 1 result. `include_delisted` and `include_past` options exist.
- The key is the Windows user environment variable `CRUISEFEED_KEY` on the AI PC, and a secret in the Cloudflare Worker. Never print it or put it in any repo file.

### Pattern already built in Deck Finder

- Cloudflare Worker at `deck-finder.dasatizabal.workers.dev`, passphrase protected, holds the CruiseFeed key.
- KV namespace `ITINERARIES` caches each sailing (key `itin:<line>:<ship>:<YYYY-MM-DD>`). Check KV first, call CruiseFeed only on a miss, store only public data plus `source` and `saved_at`.
- `tools/kv_put.py` seeds KV using secrets in `D:\AI-VAULT\secrets`.

### NCL website gotchas

- Fetching `ncl.com/cruises/<CODE>` needs the header `Accept: */*`. `Accept: text/html` redirects to a stripped page missing the embedded JSON.
- `/api/v2/vacations/search` returns 404 when called from Cloudflare.
- NCL removes sailings from its site once they stop selling.

### How the owner works

- Semantic Versioning, CLAUDE.md rules, CHANGELOG.md, and a GitHub Actions gate that blocks bad releases. Add a format check for any data file the page reads.
- Steps for the owner must be written out in full: no "same as above", no "if you want X" left to the owner, and no em dashes.
- Household phones are Android, but some family members use iPhones. Plain GitHub Pages links worked best for non-tech family.
- A 24/7 AI PC is available that can run a self-hosted GitHub Actions runner or scheduled Python jobs.

## Current project direction

- Turn this app into a decision guide that presents the family with three options, all NCL, all round trip from Miami:
  1. 3 nights: Jun 11 to Jun 14, 2027, Norwegian Getaway (Great Stirrup Cay, Nassau).
  2. 5 nights: Jun 14 to Jun 19, 2027, Norwegian Aura (Puerto Plata, Great Stirrup Cay, 2 sea days).
  3. 8 nights: both cruises back to back, Jun 11 to Jun 19, 2027. Leave the Getaway in Miami on the morning of Jun 14 and board the Aura that afternoon.
- The 8-night option is two separate bookings on two different ships, so its price is the sum of both. It still needs only the same 2 sailing lookups from CruiseFeed.
- Pull cabins, prices, and availability as close to real time as possible, using CruiseFeed without spending the free allowance carelessly.

## Decisions (owner answers)

### 1. 8-night cabin toggle

Add a toggle with two choices. Show the 8-night total for whichever choice is active.

- **"Same cabin on both ships"**: the family picks one cabin type, and the page matches it like for like on both ships: inside with inside, oceanview with oceanview, balcony with balcony, suite with suite, and Haven with Haven.
  - Mini-suite rule: if both ships have a mini-suite category, match mini-suite with mini-suite. If only one ship has a mini-suite, treat that mini-suite as a balcony for matching.
  - For each ship, show the specific NCL category the page matched.
  - If the chosen type is available for the chosen party size on one ship but not the other, say so plainly.
- **"Different cabin on each ship"**: the family picks a cabin for the Getaway and a separate cabin for the Aura, from each ship's own categories. Example: a suite on the Getaway and an inside cabin on the Aura.

### 2. Price refresh: option A (scheduled job on the AI PC), NCL as the primary source

Superseded on 2026-10-07: the refresh now runs as a GitHub Actions workflow on GitHub's own runners. See "Refresh plan" below. The AI PC is the fallback if NCL blocks GitHub's runners.

- Daily: read NCL's sailing page for each sailing (header `Accept: */*`). This is free.
- Weekly: call CruiseFeed for both sailings, 2-guest price only, as a cross check.
- Budget guard: call `/v1/stats` first. If remaining is below 150, skip CruiseFeed and log a warning in the data file. The allowance may already be well under 1,000, because Deck Finder used some.

### 3. Branch

- Do not merge to `main` yet. Keep working on `claude/cabin-selector-improvements-08QHA`. Merge once at the end.

### 4. Guests

- No fixed group. Add a guest selector for 2, 3, 4, or 5 guests per cabin.

## Pricing rules

5. Every cabin category must be checked at 2, 3, 4, and 5 guests. For each, record whether it is available and its price. Some categories only hold 2.
6. Record the price of guests 3, 4, and 5 separately from the first two, so the page can show the add-on cost.
7. Taxes and fees are per guest: Getaway $200, Aura $210, so the 8-night option is $410 per guest. Store these per sailing with a source and date. If NCL shows a different amount, use NCL's number and flag it. (Updated 2026-10-07: NCL's prices already include taxes. See decision 5 below.)
8. The Free at Sea drink and food package is per guest and differs by ship. Find each ship's price on the NCL page. If it can't be found, leave it empty and say so. Do not guess.
9. Total for an option = cabin price for that party size + (taxes x guests) + (Free at Sea x guests), summed across both ships for 8 nights. Show taxes and Free at Sea as their own lines. Include cost per night. (Updated 2026-10-07: taxes are not added on top, and Free at Sea is a placeholder. See decisions 5 and 8 below.)
10. Port: both ships are expected to use Terminal B (Pearl of Miami), NCL's dedicated PortMiami terminal. Try to confirm the terminal for each sailing from NCL's pages. If it can't be confirmed, show "Expected: Terminal B (confirm on your eDocs)" on the page.

## NCL probe results (2026-10-06, from a Claude Code cloud session)

- NCL did not block the cloud session. `/api/v2/vacations/search` and `/cruises/<CODE>` (header `Accept: */*`) both returned 200.
- Sailings found:
  - Getaway Jun 11 to Jun 14, 2027: itinerary `GETAWAY3MIANPINASMIA`, packageId 24223992, sailId 60533. NCL titles it "3-Day Bahamas Round-Trip Miami: Great Stirrup Cay & Nassau". Miami 4:00 PM, Great Stirrup Cay Sat 7:00 AM to 5:00 PM, Nassau Sun 7:00 AM to 5:00 PM, Miami Mon 7:00 AM.
  - Aura Jun 14 to Jun 19, 2027: itinerary `AURA5MIAPOPNPIMIA`, packageId 25729291, sailId 62344. Miami Mon 4:00 PM, sea day, Puerto Plata Wed 7:00 AM to 4:00 PM, sea day, Great Stirrup Cay Fri 8:00 AM to 5:00 PM, Miami Sat 7:00 AM.
  - The Getaway arrives in Miami at 7:00 AM on Jun 14 and the Aura sails at 4:00 PM the same day.
- Where the prices are: the `data-pricing-sailings` attribute on the cruise page (HTML-escaped JSON). Each sailing has `staterooms`, one per broad category (NCL calls these metas): `code`, `title`, `status` (`AVAILABLE`, `SOLD_OUT`, `NOT_AVAILABLE`), `price` (per person, after the current discount), `basePrice` (per person, before the discount).
- Categories on the page: Getaway has STUDIO, INSIDE, OCEANVIEW, BALCONY, MINISUITE ("Club Balcony Suite"), HAVEN. No SUITE category is listed for this Getaway sailing. Aura has STUDIO, INSIDE, OCEANVIEW, BALCONY, MINISUITE ("Club Balcony Suite"), SUITE, HAVEN. Both ships have a mini-suite, so mini-suite matches mini-suite.
- Specific categories (like "Family Balcony" or a category code like BA) are not on the cruise page. They live in NCL's booking app (`/booking`), which is a JavaScript app shell. Not probed further.
- Guests: add `?numberOfGuests=N` to the cruise page URL. The page then reports `guestCount` N and per person prices for N guests. `guestCount=N` works the same. One page fetch per guest count, so 4 fetches per sailing per day (8 total).
- The per person "from" price for a category can be a different specific cabin at a different guest count, because the cheapest cabin may not hold that many people. Seen: Getaway Oceanview went from $429 pp at 2 guests to $466 pp at 3. Aura Haven went from $2,602 pp at 3 to $2,799 pp at 4. So "cabin total at N minus cabin total at 2" is an estimate of the add-on cost, not an exact one.
- Taxes: the grid header says "PP / INCLUDES TAXES, FEES AND PORT EXPENSES". NCL's prices already include taxes, and the page does not itemize them. Adding $200 or $210 per guest on top would count taxes twice. Decided 2026-10-07: use NCL's price as the total and show the tax amount only as a note. Correction (2026-10-07, AI PC test): the sailing page bundles taxes, but NCL's booking API shows taxes as their own line ($200 per guest on the Getaway, $210 on the Aura). Version 4.0.0 shows that line.
- Free at Sea: the page lists the four offers (open bar, specialty dining, excursion credits, Wi-Fi) and says "Simply pay the package gratuities in advance", but gives no dollar amount for that per guest charge on either ship. Leave it empty until a source is found.
- Terminal: neither page names a terminal. `/api/cruises/v1/route-events/<packageId>` gives port times but no terminal. Show "Expected: Terminal B (confirm on your eDocs)".

## Booking flow probe (2026-10-06, Getaway Jun 11 at 2 guests, from a Claude Code cloud session)

No login, no reservation, no cabin hold. Not used by the daily job (decision 3 below). A separate local session on the AI PC is rerunning this in a real browser.

- The booking app is an Angular app at `https://www.ncl.com/booking`. Its calls are POST requests with JSON bodies to `https://www.ncl.com/booking/api/<name>`.
- The four calls tried:
  1. `vacation-availability`: works. Returns the sailing and a `state` object.
  2. `pricing`: works. Returns about 2 MB: every sailing of the itinerary from Oct 2026 to Nov 2027, with broad cabin type prices (`metaPrice[].price`, `basePrice`, `status`) and the list of specific categories (`subMetas[].code`). The specific categories have no prices.
  3. `meta-availability`: failed with HTTP 500 "An unexpected error happened" on three body shapes (`{"state":...}` with `metaId` set, and `{"sailing":..., "metaId":"BALCONY" or "OCEANVIEW" or "GETAWAY.BALCONY.R1-2020-rev23", "state":...}`). This is the call the app makes after picking a cabin type, and where specific category prices most likely come from.
  4. `quote`: failed with HTTP 400 "At least one of the required parameters is missing(metasSelection)". `metasSelection` is not in the app's code, so the server probably builds it from choices saved in the state by the earlier steps.
- State object: there is no session token. Each response returns `state`, and the next request sends it back in the body as `{"state": ...}`. The starting body that works for `vacation-availability`:
  `{"state":{"staterooms":[{"itineraryCode":"GETAWAY3MIANPINASMIA","numberOfGuests":2,"sailing":{"sailingId":24223992}}]}}`
  The returned state adds `shipCode`, `metaId`, `sailing.departureDate`, `sailing.departureDateFormatted` ("2027-06-11"), `selectedStateroomId` "1", `agencyId`, `userFareCodes` ["BF"] and `updatedProperties`.
- `sailingId` in the booking app is NCL's packageId (24223992 for the Getaway Jun 11 sailing), not the sailId (60533). Using no sailing, or the wrong id, returns error 42 "The date you selected is no longer available".
- `pricing` body: `{"guestSelections":[{"selectedStateroomId":"1","numberOfGuests":2}],"selectedMonthFilters":[],"state":<state>}`.
- Specific categories for the Getaway Jun 11 sailing (from `pricing`): Inside IA/IB/IC/IF, Family Inside I4, Solo Inside IT, Sailaway Inside IX; Oceanview with Picture Window OA/OB, Family Oceanview O4/O5, Solo Oceanview OT, Sailaway Oceanview OX; Balcony BA/BB/BF, Large Balcony B6, Family Balcony B4, Aft-Facing Balcony B1, Solo Balcony BT, Sailaway Balcony BX; Club Balcony Suite MA/MB, Club Balcony Suite with Larger Balcony M6, Family Club Balcony Suite M4, Aft-Facing Club Balcony Suite M1, Sail Away Club Balcony Suite MX; The Haven HF, HA, H7, H2, HI, H6, H3, HG; Studio T1 (not available).
- Bot protection: Akamai Bot Manager. The booking page sets the cookies `_abck` and `bm_sz` (plus `ak_*` location cookies and `akaas_www_ncl_com_as`). Nothing returned 403 or a challenge page. The app is built to send `X-XSRF-TOKEN`, but NCL never set an `XSRF-TOKEN` cookie, so none was sent.
- Where it failed: `meta-availability` (HTTP 500). The cause is unknown: a wrong body shape, a skipped step, or Akamai quietly refusing a client that never ran its sensor script. A real browser run that records the `meta-availability` and `quote` request bodies will tell.
- Avoid `api/recommended-cabin` (its config name is `recommendedCabinHoldUrl`, so it likely holds a cabin) and `api/book`.
- Free at Sea: no dollar amount for the per guest charge in any response. It most likely appears in `quote`. Correction (2026-10-07, AI PC test): the Free at Sea gratuities do have dollar amounts, in the vacation-builder price summary (see below).

## Decisions (2026-10-07)

1. Branch: keep working on `claude/cabin-selector-improvements-08QHA`. Do not merge to `main` until the owner says so.
2. Build the decision guide with broad cabin types only.
3. Do not use NCL's booking app in the daily job.
4. Do not write a Playwright script here. The AI PC session is running the booking flow test.
5. Taxes: use NCL's price as the total. Do not add taxes on top. Under each total show "Includes about $200 per guest in taxes" (Getaway), "Includes about $210 per guest in taxes" (Aura), "Includes about $410 per guest in taxes" (8 nights).
6. Add-on cost label: "Estimated add-on (NCL's cheapest cabin for that party size)".
7. Same cabin mode, Suite: the Getaway has no Suite on this sailing. Show "Not offered on the Getaway" and "Switch to Different cabins to pair an Aura Suite with any Getaway cabin."
8. Free at Sea: leave empty and show "Free at Sea charge: not yet available".
9. Hide Studio on both ships (it fits one guest).

## Refresh plan (built in 3.0.0, replaced in 4.0.0)

Superseded: 4.0.0 reads the vacation-builder API instead of the sailing pages, and CruiseFeed was removed. See "Version 4.0.0" below.

- `.github/workflows/refresh-prices.yml` on GitHub's own runners, not the AI PC.
- Daily (10:17 UTC): `tools/fetch_prices.py` loads both sailing pages at 2, 3, 4 and 5 guests (8 page loads, free) and writes `data/prices.new.json`.
- Weekly (Mondays, and manual runs with the box ticked): CruiseFeed cross check, 2-guest price only, only when the `CRUISEFEED_KEY` repo secret exists. It calls `/v1/stats` first and skips CruiseFeed when fewer than 150 results remain or the number can't be read. Then `/v1/ship-names` (free) to confirm the exact ship names, then one `/v1/cruises` lookup per sailing (2 results a week, about 9 a month). The result or warning is stored in the data file's `cruisefeed` block and shown in the page footer.
- `tools/check_prices.py` checks the new file. If it fails (bad format or a missing sailing), the workflow fails and `data/prices.json` stays as it was.
- The workflow commits `data/prices.json` every day, because `saved_at` changes even when prices don't. That keeps "Prices as of" honest.
- Scheduled runs only fire on the default branch (`main`), so the daily schedule starts after the merge. Until then, pushes to this branch that change the fetch tools or the workflow run it once, to test GitHub's runners.
- If NCL blocks GitHub's runners, fall back to the AI PC (a self-hosted runner or a scheduled Python job running the same script).

## Booking flow test on the AI PC (2026-10-07, run by the owner's local session, nothing committed there)

1. Availability: POST `https://www.ncl.com/api/vacation-builder/v2/stateroom-types-availability`, body `{"sailingFilters":[{"packageId":"24223992","numberOfGuests":2,"filterId":"0"}]}`. Returns every broad type with each specific category. Per category, under `results[0].result.stateroomTypesPricing[].stateroomsPricing[].categoryPricing[]`: `isAvailable`, `isSoldOut`, and `standardOption` with `pricedCategoryCode`, `guestCapacity`, and `price` (average per person, includes taxes, not Free at Sea gratuities).
2. When a category can't take the party, it stays in the list, `isAvailable` becomes false, `isSoldOut` stays false, `standardOption.guestCapacity` becomes 0, and `price` and `fareCode` are removed. No field says why. Whole broad types can switch off the same way at 5 guests.
3. Capacity: use `standardOption.guestCapacity` from the 2-guest call only, since it reads 0 whenever unavailable. Do not use `stateroom.guestCapacity` one level up; it is wrong for some categories (example: Getaway "Oceanview with Picture Window" says 5 there, but OA and OB hold 2).
4. Price summary: POST `https://www.ncl.com/api/vacation-builder/price-summary`, body `{"packageId":"24223992","stateroomFilters":[{"id":"0","mainCabin":true,"numberOfGuests":2,"stateroomTypeCode":"BALCONY","pricedCategoryCode":"B4","fareCodes":["ALL4CHO"],"guests":[],"vouchers":[]}],"userFareCodes":[]}`. Returns the fare, taxes per guest as their own line, Free at Sea gratuities per guest, and the total. Getaway B4: 2 guests $1,230 total, 3 guests $1,715. Getaway gratuities: Open Bar $96 per guest, Specialty Dining $20 per guest; excursion credits and Wi-Fi included.
5. Both calls work as plain requests with no browser and no cookies, and neither holds a cabin.
6. NEVER call `cabin/manage-cabin`. It carries recommendAndHold and puts a temporary hold on a real cabin. `tools/fetch_prices.py` refuses any address containing "manage-cabin" or "hold".

Confirmed from the cloud session on 2026-10-07:
- The Aura's packageId is 25729291: `route-events/25729291` starts on 2027-06-14 in Miami, and the availability and price summary calls accept it.
- Aura gratuities: Open Bar $160 per guest ($32 per day for 5 nights), Specialty Dining - 2 Meals $40 per guest. Aura taxes $210 per guest.
- Gratuities are the same for every cabin type on a ship (checked Getaway B4 and Haven HI, Aura IF and Haven HE).
- `fareCodes` matters. The default Free at Sea promotion per cabin type is in the availability answer's `offerGroups` (`FREE-AT-SEA` group, `isDefaultInGroup` true): ALL4CHO for Studio, Inside, Oceanview, Balcony and Club Balcony Suite; CHOALL4M for Suite and Haven. With `BESTFARE` the price summary leaves out Free at Sea entirely.
- The price summary also shows a per guest fare: on Getaway B4 at 3 guests the third guest's fare is $169 against $299 for guests 1 and 2.
- NCL's Open Bar text says: "Guests 1 or 2 under age 21 will instead receive juice and unlimited fountain soda for $12.50 per person per day. Guests 3 to 8 under 21 will not receive a beverage package." The page does not charge this yet (the owner's age rules apply until the kid pricing test is done). It only matters when a kid is guest 1 or 2, which happens with 1 adult and kids.
- Sold out categories (`isSoldOut` true) also read `guestCapacity` 0 at 2 guests, so their capacity is unknown (null in the data file) and their reason is "Sold out".

## Decisions (2026-10-07, second set)

1. CruiseFeed removed from this project: no weekly check, no workflow option, no footer message, no repo secret. NCL's own API provides everything needed, and the CruiseFeed allowance is saved for Deck Finder.
2. `tools/fetch_prices.py` uses the vacation-builder calls instead of the sailing pages: availability once per ship at 2, 3, 4 and 5 guests (8 calls), price summary once per ship per party size for the cheapest available category (8 calls), 2 seconds between calls.
3. Capacity and reasons: capacity from the 2-guest call. At N guests, unavailable and capacity below N: "Holds only X guests". Capacity N or more and still unavailable: "Sold out for this party size".
4. Daily cross checks, logged in the data file: extra guest price ((total at N minus total at 2) / (N minus 2) within $5 across 3, 4 and 5; log mismatches, keep the real per N numbers), and the formula check (average per person price x guests + gratuities x guests within $5 of the price summary total; fail the run if not).
5. Show specific categories under each broad type, cheapest first. Pickers show only available ones; the full tables show unavailable ones greyed out with the reason. Hide Solo and Studio (T1, IT, OT, BT). Label Guarantee categories (IX, OX, BX, MX) "Guarantee: NCL picks your cabin location". Show the real added cost for guests 3, 4 and 5 in the same category. Same cabin mode: match by broad type, default to the cheapest available category on each ship, tap to pick another. Different cabins mode: any available category on each ship.
6. Guests: "Adults (21+)" and "Kids (under 21)" counters, an age dropdown per kid (0 to 20), total 2 to 5 with at least 1 adult. Prices and fit use the total guest count. Gratuities per person: 21 and over pay Open Bar and Specialty Dining; 13 to 20 pay Specialty Dining only; 12 and under pay neither. Show who is charged for what. The AI PC session is testing whether NCL prices kids differently; an update may follow.
7. Each total shows its own lines: fare, NCL's tax line per ship, and each gratuity line. The tax notes and the Free at Sea placeholder are gone.
8. The old Norwegian Joy CSV files are deleted (git history keeps them).

## Version 4.0.0 refresh

- Daily on GitHub's runners (`.github/workflows/refresh-prices.yml`, 10:17 UTC once merged to `main`): 2 route-events calls, 8 availability calls, 8 price summary calls, 2 seconds apart, about 1 minute.
- The new file goes to `data/prices.new.json`; `tools/check_prices.py` checks it (including that every formula check passed); only then does it replace `data/prices.json`.

## Cabin descriptions (4.1.0, researched 2026-10-07)

Goal: plain descriptions instead of codes, for example "Balcony, Decks 12 to 14 (BA)". Never guess a deck or location.

What NCL provides:
- The availability call's `stateroom` object (per group of codes): `title` (like "Family Balcony", "Aft-Facing Balcony", "Oceanview with Picture Window"), `categoryIds`, `deckLocations` (decks with Forward, Mid or Aft), `sizeInfo` (room and balcony square feet), descriptions and images.
- NCL groups several codes under one description. Getaway: Inside IB, IA, IC, IF; Balcony BB, BA, BF; Oceanview with Picture Window OA, OB; Family Oceanview O4, O5; Club Balcony Suite MB, MA. Aura: Inside IF, IB, IA; Balcony BF, BB, BA. For those, NCL's decks, location and size cover the whole group, not one code.
- The public pages say the same thing per group: `ncl.com/cruise-ships/norwegian-getaway/staterooms/options` ("Category IB, IA, IC, IF") and `ncl.com/cruise-ships/<ship>/deck-plans` (one entry per group with its decks and Forward, Mid, Aft). The Aura has no staterooms/options page (404). The deck plan legends only explain symbols; the per-deck plans are images (for example `Aura_Deck_14_01062026.png`), so per-code decks can't be read from NCL as text.

What Deck Finder provides (Getaway only, read only, `https://raw.githubusercontent.com/DASatizabal/deck-finder/main/ships/ncl/getaway/geometry.json`):
- Every cabin on decks 5 and 8 to 16 with its number, category code and position on the deck plan.
- Checked 2026-10-07: for every Getaway code, the decks in Deck Finder fall inside NCL's deck list for that code's group. So the per-code decks agree with NCL.
- Location is NOT derived from Deck Finder. Splitting each deck into front, middle and back thirds disagreed with NCL's own Forward, Mid, Aft labels for single-code groups (B4, HI, BT, M4), so that method is not reliable.

Rules in `tools/fetch_prices.py` (`describe_categories`), run on every refresh:
1. Description starts with NCL's title for the code.
2. If NCL's group has only that code: add NCL's decks, location and size (source "NCL").
3. If NCL's group has several codes: for the Getaway, add the code's decks from Deck Finder, only when they are inside NCL's deck list (source "Deck Finder (checked against NCL)"). No location and no size.
4. Guarantee cabins (IX, OX, BX, MX): no decks, no location, no size. The page says "Guarantee: NCL picks your cabin location".
5. When nothing else tells codes apart (the Aura's Inside IF, IB, IA and Balcony BF, BB, BA), add how many guests the cabin holds, from the 2-guest call. The Aura's BB and BA both hold 3, so only their prices differ.
6. If Deck Finder can't be read, the refresh still runs and those decks are left out that day.

## Layout changes (4.1.0)

- "Who is in the cabin": Adults counter, then Kids counter directly under it, then the kid age dropdowns.
- Cabin type is its own card below it.
- In each option card, the cabin selection lists (`div.card-picks`) sit between `div.card-head` and `div.card-body`. For the 3 and 5 night cards that is the list of categories in the chosen type. For the 8 night card it is the Same/Different toggle, then the category lists for both ships (Same) or the two cabin dropdowns (Different).

## Age rules (confirmed 2026-10-07 by price-summary tests on the AI PC, applied in 4.2.0)

Tests: Getaway B4, guests sent as `{"birthDate":"YYYY-MM-DD","reservationOwner":true or false}`, no names.

1. Fare is set by guest position, not age: positions 1 and 2 pay the base fare, position 3 and up pay the lower extra guest fare (Getaway B4: $299, $299, then $169).
2. Taxes are the same for every guest at any age.
3. Unlimited Open Bar gratuity:
   - 21 and over: full gratuity ($96 per guest on the Getaway, $160 on the Aura).
   - Under 21 in position 2 (only possible with 1 adult): $12.50 per day soda package, charged inside the same Open Bar line: $37.50 on the 3 night Getaway, $62.50 on the 5 night Aura. NCL's tooltip says under 21 guests receive a regular non-alcoholic beverage package. This applies at any age under 21, including a 7 year old.
   - Under 21 in position 3 or later: $0.
4. Specialty Dining gratuity: 13 and over pay, under 13 is free, in any position ($20 per guest on the Getaway, $40 on the Aura).
5. Test results (Getaway B4): 1 adult + 15 year old = $1,171.50; 1 adult + 15 + 7 = $1,540.50; 1 adult + 7 = $1,151.50; 2 adults + 15 + 7 = $1,988; 2 adults + 7 = $1,599. Reproduced from the cloud session on 2026-10-07 with the same results, and the page now shows exactly these totals.
6. Aura check from the cloud session: I4, 1 adult + 15 + 7 = $3,769.50 (fare $1,129, $1,129, $579; Open Bar $160, $62.50, $0; Specialty Dining $40, $40, $0; taxes $210 each).

Applied in 4.2.0:
- Page guest order: adults first, then kids oldest first. Kid ages are taken on Jun 11, 2027 (the Getaway's sail date); the dropdowns and a note under the Kids counter say so. A kid whose birthday falls between Jun 11 and Jun 14 could be one year older on the Aura; the page uses the Jun 11 age for both ships.
- The fetch script makes one extra price summary per ship (20 calls in all) with 1 adult (reservation owner), a 15 year old and a 7 year old, using birth dates 60 days before the sail date so the ages are exact. It reads the adult Open Bar, the soda package and Specialty Dining amounts from it, and stops the run if the amounts no longer follow the rules above.
- Age cross check (`checks.ages`): page formula for that party versus NCL's total, within $5, or the run fails.
- Rounding fix: NCL's availability average has cents (B4 at 3 guests: $455.66). `price_pp` now keeps the cents and `cabin_total` is rounded once, so it equals NCL's fare plus taxes ($1,367, not $1,368).
- The earlier NOTES line about the $12.50 soda package "not charged yet" is superseded by these rules.

## Publishing (4.3.0, researched 2026-10-07 and 2026-10-08)

Findings:
- GitHub Pages for this repo publishes from a branch today: every "pages build and deployment" run built `main`, and the live site at https://dasatizabal.github.io/cruise-cabin-comparison/ was byte-for-byte `main`'s top-level `index.html` (v2.5.0). `main` has no `docs` folder, so the folder is the root. `main` is not a protected branch.
- GitHub's docs (GITHUB_TOKEN page and the Pages publishing source page): "Commits pushed by a GitHub Actions workflow that uses the GITHUB_TOKEN do not trigger a GitHub Pages build." So with "Deploy from a branch", the daily data commits would never reach the family page.
- GitHub's docs on disabling workflows: "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." The docs don't define activity, so it's not documented whether the bot's daily commits count.
- The Pages docs don't say whether the currently published site stays live when the source is switched to GitHub Actions before a workflow deploys.

What was built:
- `.github/workflows/deploy-pages.yml` ("Deploy site"): on push to `main`, on demand (Run workflow), and as a reusable workflow. Checks out the commit, runs `tools/check_release.py`, copies `index.html` and `data/prices.json` into `_site`, then configure-pages, upload-pages-artifact and deploy-pages to the `github-pages` environment. The job only runs when the ref is `main`.
- `.github/workflows/refresh-prices.yml`: the `refresh` job outputs the commit it pushed (or the current commit when nothing changed); the `publish` job calls "Deploy site" with that commit, only on `main`; the `keepalive` job runs on scheduled runs on `main` and calls `gh workflow enable refresh-prices.yml` (needs `actions: write`; failures are ignored). Community keep-alive tools use this same API in their "no dummy commit" mode. It only helps while the workflow is still enabled, so the manual fallback is: Actions tab, "Refresh prices", "Enable workflow".
- Checked with actionlint 1.7.7: no problems.

Order for the switch (chosen so the family page relies only on documented behavior):
1. Merge the pull request first, while Pages still deploys from the `main` branch. The merge is a normal push by a person, so the branch build publishes the new page. The new "Deploy site" run on that push may fail, because Pages isn't set to GitHub Actions yet; that red mark is expected and harmless.
2. Right after, switch Settings, Pages, Source to "GitHub Actions".
3. Run "Deploy site" by hand once, so the next publish comes from GitHub Actions.
4. From then on, the daily refresh publishes the site itself.

## Cabin counts (4.4.0, 2026-10-08)

From the owner's AI PC test (plain requests, no cookies, no hold), confirmed from the cloud session:
- POST `https://www.ncl.com/api/vacation-builder/cabin/availability`, body `{"stateroomSearchFilter":{"stateroomTypeCode":"BALCONY","numberOfGuests":2,"pricedCategoryCode":"B4","accessibilityRequested":false,"filterId":"0","sailing":{"packageId":"24223992","shipCode":"GETAWAY","departureDate":"2027-06-11T00:00:00","destinationCodes":["BAHAMAS","WEEKEND"],"duration":3,"packageType":"CRUISE","sailingId":"60533"},"guests":[]}}`.
- The sailing part comes from the public GET `https://www.ncl.com/api/vacation-builder/itinerary/<itineraryCode>?packageId=<packageId>`: `ship.code`, `destinations[].code`, `duration`, `sailing.sailingId`, `sailing.sailStartDate`. Aura: AURA, ["CARIBBEAN"], 5, 62344, 2027-06-14T00:00:00. The fetch script reads these every run and checks packageId and date.
- The answer has `results.availablePositionInShip[]`: locations (Forward, Mid, Aft) with `numberOfCabins`, `lowestPriceCategory`, and `decks[]` with `cabins[]` (cabinNumber, deckNumber, shipLocation, shipSide, pricedCategoryCode, maxOccupancy, isADA, isGTY, extraPrice, price). It covers the requested category plus every pricier category of the same broad type.
- Cabin lists and deck `numberOfCabins` are capped at 15 per deck, so counts use only the location totals.
- Count for a category = its call's location totals minus those of the call for the next pricier non-Guarantee category (calls made from the most expensive down). Getaway Balcony at 2 guests: B4 call 139, B6 call 54, B1 call 30, so B4 85, B6 24, B1 30.
- No answer so far has contained "hold" or "heldUntil" (checked on every call; the run stops if one does).

Does numberOfGuests change the counts? Yes. Tested 2026-10-08: the Getaway B4 call returned 139 cabins at 2 guests and 97 at 4 guests (Aft dropped from 57 to 27, because B1 holds only 3 and some cabins can't take 4). So counts are fetched for every party size (2 to 5), only for categories available at that size: 141 calls on 2026-10-08 (74 Getaway, 67 Aura), about 19 minutes with the 2 second pauses (three calls timed out after 60 seconds and succeeded on retry).

Reliability rules (a count that fails one is stored as null and shows nothing):
- The call returned a location `lowestPriceCategory`, or a listed cabin, from another broad type. Seen on 2026-10-08: Getaway B6 (O4), MB (O4, O5), the Getaway Oceanview codes (MA, IA, B6), I4 (OA), IC (OX); Aura BB (O4), SK (M2). Deck-level `lowestPriceCategory` values are not used for this rule (the B4 call lists deck 9 Forward as O4 because its cabins are B6, which costs the same as O4).
- Two non-Guarantee categories of the same type have the same price for that party size (the subtraction order would be ambiguous). None on 2026-10-08.
- The subtraction is negative in a location or not positive in total. Seen: Getaway IF at 4 guests, Aura IF at 2 guests (0).
- 18 of 141 counts were unreliable on 2026-10-08. The list with reasons is in `checks.counts.unreliable` in the data file.

Descriptions from open cabins: for each category, the call at 2 guests lists its own open cabins (the category is the cheapest in its own call, so its cabins come first on each deck). Their decks and shipLocation fill a description's missing decks (the Aura's IB, IA, BF, BB, BA) and missing location (the Getaway's grouped codes). These describe where cabins are open now, so they can change from day to day. Nothing is filled when no open cabin of that code is listed (the Aura's IF on 2026-10-08).

Default cabin: every picker starts on the cheapest available non-Guarantee category; Guarantee categories stay in the lists.

## Resilience (4.4.0, 2026-10-08)

Two failures on `main` on 2026-10-08:
1. A manual "Refresh prices" run failed: NCL answered the availability POST with a 302, urllib followed it, and the new address gave 404. Fix: POST requests never follow redirects. A redirect, a 5xx or a network error is logged with the status code and Location header, then retried after 30, 60 and 120 seconds; after that the run fails. 401, 403 and 404 fail at once. Tested locally against a small test server (302 is never followed and fails after 4 tries; a 503 twice then 200 succeeds on the third try).
Follow-up, 2026-10-21 (5.0.1): the redirect retry had stopped working. When the hold guard was added to `request()` in 5.0.0, the HTTP error branch was left without `continue`, so a redirect fell through to `hold_signal()` with no answer and crashed with UnboundLocalError on the first 302 (the counts job, cabin/availability, Location https://www.ncl.com.mx/api/vacation-builder/cabin/availability). The price job that morning got no redirects. Fix: `continue` after logging, so a redirect is retried after 30, 60 and 120 seconds again and then fails with a clear "Request failed" error. `test_request_redirects` in `tools/test_tools.py` covers it (302 every time: 4 calls, then a clean failure; one 302 then an answer: succeeds). 0 extra NCL calls on a normal day.
2. On the re-run, "publish / deploy" failed: upload-pages-artifact succeeded (artifact id 11552464267), and about a second later deploy-pages listed 0 artifacts: "No artifacts named github-pages were found for this workflow run."

Research on the deploy failure:
- actions/deploy-pages issue 451 (opened 2026-10-07, still open) describes the same pattern: upload-pages-artifact and deploy-pages in the same job, and the artifact listing comes back empty for an artifact finalized a fraction of a second earlier (62 of 63 runs worked). Its reporter fixed it by moving the upload into an earlier job, as GitHub's own Pages starter workflows do. https://github.com/actions/deploy-pages/issues/451
- The same issue explains that re-running cannot recover that layout, because the re-run uploads a second artifact with the same name and deploy-pages then fails with "Multiple artifacts named github-pages were unexpectedly found" (issue 338). https://github.com/actions/deploy-pages/issues/338
- deploy-pages v5 source (`src/internal/api-client.js`): it lists all artifacts of the run and filters by name, failing on 0 or more than 1 match. It has an `artifact_name` input. https://github.com/actions/deploy-pages
- Older reports of the same message were version mismatches between upload-pages-artifact and deploy-pages (issue 305, community discussion 84008); the versions here match. https://github.com/actions/deploy-pages/issues/305 and https://github.com/orgs/community/discussions/84008

Fix in "Deploy site":
- A `build` job runs the release check, collects `_site`, configure-pages and upload-pages-artifact. A separate `deploy` job runs deploy-pages, so the listing happens seconds after the upload, in another job.
- The artifact is named `github-pages-<run attempt>`, reported by the build job and passed to deploy-pages as `artifact_name`. "Re-run all jobs" uploads a new name instead of a second `github-pages`; "Re-run failed jobs" reuses the build job's name from the first attempt.
- The deploy step is retried once after 30 seconds if the first attempt fails.

Workflow maintenance: actions/checkout v7, configure-pages v6, upload-pages-artifact v5 (composite; it uses upload-artifact v7) and deploy-pages v5 all run on Node.js 24 (checked in each release's action.yml on 2026-10-08). Every job is pinned to `ubuntu-24.04`, so GitHub's change of `ubuntu-latest` can't change anything unexpectedly. actionlint 1.7.7 reports no problems.

## Counts separated from prices (4.5.0, 2026-10-09)

Owner decisions:
1. Prices stay daily and never depend on counts. The price fetch (itineraries, availability, price summaries, age test) keeps its schedule and publishes even if counts fail.
2. Counts move to their own job and their own file, `data/counts.json`, with its own `saved_at`. The counts job runs after the price job, commits its file, then publishes. If it fails or NCL refuses it, the prices still publish and the page keeps the last good counts.
3. Schedule: a full sweep (all categories, all party sizes) every 3 days; on the other days, re-check only categories whose last count was under 50, plus the next pricier category each one needs for the subtraction. 3 second pauses between count calls.
4. The page shows "Cabins left as of [date]" from `counts.json` and hides every count label when the file is missing or more than 7 days old.
5. `counts.json` has its own format check (`tools/check_counts.py`), so a bad counts file never blocks a price publish.

How it's built:
- `tools/fetch_prices.py` no longer makes cabin calls. `data/prices.json` no longer holds `cabins_left`, `count_reliable` or open-cabin details; `tools/check_prices.py` rejects them if they reappear.
- `tools/fetch_counts.py --prices data/prices.json --previous data/counts.json --out data/counts.new.json --mode auto|full|light`. It reads today's categories, prices and availability from `prices.json`. `auto` is full when there's no usable previous file (missing or failing `check_counts.py`) or the last full sweep was 3 or more UTC calendar days ago; light otherwise. Light mode starts from the previous entries for categories still available today, re-checks the reliable counts under 50 (and calls the next pricier category for each), and keeps every other entry with its own `checked_at`. Unreliable counts are only retried on full sweeps.
- Workflow "Refresh prices": `refresh` (prices) then `publish` (label prices); `counts` (`if: !cancelled()`, so it runs even if `refresh` failed, and checks out the branch head so it sees today's prices) then `publish-counts` (label counts); `keepalive`. Two publishes in one run use different artifact names (`github-pages-prices-<attempt>`, `github-pages-counts-<attempt>`), and the deploy job's concurrency group `pages` makes the second wait for the first.
- Manual runs: Actions, "Refresh prices", "Run workflow", then choose the cabin counts mode (auto, full or light). Pushes to the development branch always did a full sweep until 5.0.0; they now skip counts (see "Branch test runs fetch prices only").
- How to tell the days apart: the counts commit message ends in "(full)" or "(light)"; `counts.json` has `mode`, `mode_reason`, `calls` and `last_full_sweep`; the counts job's log starts with "Mode: full (...)" or "Mode: light (...)".
- The page loads `counts.json` separately; any problem (missing, unreadable, wrong schema, more than 7 days old) hides the labels and the "Cabins left as of" date without touching prices. Descriptions are rebuilt on the page with the same rules as `fetch_prices.py`, filling missing decks or locations from `open_decks` and `open_locations` only while counts are fresh.

Volume (2026-10-08 data): a full sweep is 141 calls. 89 of those counts were under 50 (mostly small Haven, suite and Club Balcony categories), so a light day is about 100 calls including the subtrahend calls. Light days save roughly a quarter to a third of the calls; most of the saving comes from the 3 day full sweep cycle and the slower 3 second pace is a choice for gentleness, not speed.

## Free at Sea choices and gratuities (4.6.0, researched 2026-10-09)

Does the fare change when offers are declined? No. Price summaries for the Getaway Jun 11 sailing at 2 guests (cloud session, no cabin hold, no manage-cabin):
- B4 (Balcony): every Free at Sea promotion code NCL lists for the type gives the same fare, $299 per guest. ALL4CHO (all offers) $1,230 total = fare $598 + Open Bar $192 + Specialty Dining $40 + taxes $400. BVSXIN (Open Bar, Wi-Fi, excursions) $1,190: no dining line. DISXIN (Specialty Dining, Wi-Fi, excursions) $1,038: no Open Bar line. INTSHO (Wi-Fi, excursions) $998. BESTFARE and no fare code $998.
- HI (Haven): CHOALL4M $3,930, HSBVSXIN $3,890, HSINTSHO $3,698, all with a fare of $1,649 per guest. HSDISXIN returned an empty summary (all zeros), so it isn't usable.
- So turning off Open Bar or Specialty Dining only removes that gratuity. The page does this with the daily rates; it doesn't need extra calls.

Rates and their sources (read daily by `tools/fetch_prices.py`, stored in `rates` with `source` and `checked_at`):
- Free at Sea Plus, NCL promotion terms (https://www.ncl.com/cruise-deals/promotion-terms), "Prices are Per Person Per Day": guests 1 to 8 adult $49.99, guests 1 to 2 child $40 (USD). Terms: guests 2 and under are not eligible; 21 and over pay the adult rate; guests 1 and 2 aged 3 to 20 get the child version; guests 3 to 8 under 21 don't get it ("no substitutes, credits, or cash value"); all guests in a stateroom must choose the same offer. Plus includes "Prepaid Service Charge". The terms also say guests who already prepaid service charges get $15 ($20 child) off Plus; the page instead removes the service charge for Plus guests, which is the owner's rule.
- Open Bar gratuity, same terms page: $32 per person per day for 2 to 5 nights, $28.50 for 6 or more; Unlimited Soda package $12.50 per person per day. Cross check on 2026-10-09: the price summary amounts equal the rate x nights on both ships ($96 and $37.50 Getaway, $160 and $62.50 Aura).
- Specialty Dining: from the daily price summary age test ($20 Getaway, 1 meal; $40 Aura, 2 meals), with source and date. The terms page has no plain price table for it.
- Service charges, NCL FAQ (https://www.ncl.com/faq/what-is-onboard-service-charge redirects to https://www.ncl.com/faq/what-is-ncl-onboard-service-charge): "$25.00 USD per person per day for The Haven and Suites; $20.00 USD per person per day for Club Balcony Suite and below" (bookings on or after January 1, 2023), charged to "All guests 3 years or older", prepay up to 24 hours before sailing, adjustable onboard.
- The owner asked for the service charge "for every guest"; NCL's FAQ says guests 3 and older, so the page follows NCL and shows "(under 3: no charge)".

Page rules (4.6.0):
- Switches per cabin: Open Bar (on), Specialty Dining (on), Free at Sea Plus (off). For 8 nights, the Getaway and the Aura each have their own set. The 3 night card and the 8 night card share the Getaway's set, and the 5 night card and the 8 night card share the Aura's, because each is the same cabin booking.
- Free at Sea Plus on also turns Open Bar and Specialty Dining on, and turning either off turns Plus off. This follows the 2.x page's behavior (Plus is an upgrade of the Free at Sea beverage and dining offers); it is not separately confirmed in NCL's terms.
- Free at Sea Plus can't be priced through the price summary (it is not among the offer groups the availability call lists), so it is computed from the terms rates.
- Gratuities total = service charges + Open Bar gratuity + Specialty Dining gratuity. The prepay switch moves only the service charges between "Due before you sail" and "Charged onboard"; Free at Sea gratuities and Plus are always before sailing. (Changed in 5.0.0: see "Prepay gratuities off by default" at the end.)

Light count days: re-check only counts under 15 (was under 50), plus the next pricier category each one needs. On the 2026-10-09 counts that is 58 counts and about 75 calls (it was 87 counts and about 94 calls at under 50; a full sweep is about 140). Most remaining small counts are Haven and suite categories.

NCL glitch seen 2026-10-09 around 02:00 UTC: the availability call for the Getaway at 4 and 5 guests marked categories available at a price of $0 (fare code ALL4CHO), and the price summary briefly returned a $0 total at 3 guests and $150 taxes at 4 guests. The Aura and the Getaway at 2 and 3 guests were normal. It lasted at least 15 minutes. The price fetch now retries such answers after 30, 60 and 120 seconds and then fails, so the last good prices stay published (counts still run). The committed `data/prices.json` for 4.6.0 is the last good fetch from 01:28 UTC with the rates read from NCL's pages at about 02:00 UTC.

## To do (not built yet)

1. Built in 5.2.0 (see "Family price watch and booking emails"): price drop and low availability email alerts, for any family member who asks for them, through a Cloudflare Worker and the owner's Gmail (not Resend).
2. Built in 5.2.0 (see "Make Selection"): a "Make Selection" button. When a family member has picked a trip and cabin, it opens a form for each guest's full name, date of birth, email address, Latitudes number if they have one, and anything else NCL needs to create a reservation, and sends it to the owner so the owner's NCL cruise consultant can book it. These are personal details and the repo and page are public, so the form must never store anything in the repo (or in the data files, or in browser storage beyond the open form). Options to weigh later: a button that opens the family member's own email app with everything filled in and addressed to the owner (nothing leaves their device except through their own email), or sending it through the owner's Cloudflare Worker by email (needs spam protection, for example the family passphrase).
3. Done in 4.10.0 (see "Cloudflare refresh trigger"): a separate Cloudflare Worker, not the Deck Finder Worker, starts the refresh with workflow_dispatch and source "timer". If Cloudflare's cron ever proves unreliable too, the fallback is a scheduled task on the owner's AI PC making the same request.

## 4.7.0 findings (2026-10-09)

NCL $0 prices and the "Free 3rd & 4th Guest" idea:
- At 16:06 UTC the $0 prices were gone: every party size on both ships priced normally with fare code BESTFARE (Getaway 2: 32 categories, 3: 27, 4: 22, 5: 2; Aura 2: 28, 3: 20, 4: 16, 5: 3).
- The Getaway Jun 11 availability answer lists only the usual promotions (Free at Sea codes ALL4CHO, BVSXIN, CHOALL4M, HSBVSXIN, DISXIN, HSDISXIN, INTSHO, HSINTSHO; More Offers DISC50, 2-For-1 Deposits, Risk-Free Cancellation). Nothing in it mentions a free 3rd or 4th guest or kids sailing free.
- Price summaries now (fare per guest): B4 at 3 guests $299, $299, $169; at 4 guests $299, $299, $169, $169; O5 at 5 guests $329, $329, $159, $159, $159. Guests 3 and up pay a real (lower) fare, not $0.
- Conclusion: the $0 answers were a temporary NCL error, not a promotion. No badge. If NCL ever does switch on "Free 3rd & 4th Guest" for this sailing, the price summary's per guest fares would show $0 for guests 3 and 4; check that before adding the badge.

NCL tax change, 2026-10-09: taxes, fees and port expenses dropped by $50 per guest on both ships, Getaway $200 to $150 and Aura $210 to $160. The availability prices dropped by the same amount, and all formula and age checks match NCL exactly (Getaway B4 at 2 guests: price summary $890 total for the cheapest category IX, $1,250 on the page for 2 adults in B4 with service charges, Open Bar and dining).

Scheduled runs: as of 2026-10-09 16:06 UTC, GitHub had never started a scheduled "Refresh prices" run in this repository (the workflow is active, the file is on main, `schedule` runs total: 0). Expected runs on 2026-10-09 at 10:17 UTC did not happen. A GitHub staff note on a January 2026 community thread says any commit pushed to the default branch resyncs schedules that stopped firing (https://github.com/orgs/community/discussions/185212). The 4.6.0 merge at 15:57 UTC was such a push; the 2026-10-10 10:17 UTC run is the test. Sources on common causes: https://github.com/orgs/community/discussions/185355, https://steadycron.com/guides/github-actions-schedule-not-running/, https://latchkey.dev/learn/github-actions/github-actions-schedule-cron-default-branch-only. If it still never fires, fallbacks: run "Refresh prices" by hand, have the AI PC run `gh workflow run refresh-prices.yml` on a schedule, or ask GitHub Support with the repo, workflow path and cron line.

Free at Sea Plus coupling (kept on purpose): turning Free at Sea Plus on also turns on Open Bar and Specialty Dining, and turning either off turns Plus off. This comes from the 2.x page; NCL's terms describe Plus as an upgrade of Free at Sea but don't confirm this rule.

Per party size fallback (4.7.0): see CLAUDE.md, "Data". Tested locally on 2026-10-09 with simulated failures: one party size failing (Getaway 4 guests kept its earlier prices, run succeeded, file passed the format check), kept prices 8 days old (run failed), every party size failing on the Aura (run failed).

## Branch data conflicts (4.7.1, 2026-10-09)

GitHub reported that the branch couldn't merge into main automatically. Cause: the owner ran "Refresh prices" by hand on main (bot commits at 16:10 UTC), and the branch's push-triggered test runs committed their own `data/prices.json` and `data/counts.json` (16:16 UTC). Both sides changed the same files. Only those two files conflicted.

Resolution: merged main into the branch and kept the newer versions (the branch's: prices 2026-10-09T16:16:45Z with `party_sizes`, counts 2026-10-09T16:16:52Z full sweep). Both pass their format checks.

Prevention: in `refresh-prices.yml`, the commit steps run only when `github.ref` is `refs/heads/main`. Branch runs fetch, run the format checks, and stop with "Branch run, so ... is checked but not committed." Until this version is merged, a new data commit on main could still conflict with the branch's data files; merging main into the branch again fixes it.

## Backup schedule times (4.8.0, 2026-10-09)

Why: GitHub's scheduled runs are best effort. The first scheduled run ever (Refresh prices #13, 2026-10-09) started about 17:00 UTC for a 10:17 UTC slot. A dropped run used to cost a whole day.

What changed: "Refresh prices" is scheduled at 10:17 UTC (6:17 AM Miami time in summer), 14:47 UTC (10:47 AM) and 19:37 UTC (3:37 PM). Its first job, `decide`, runs `tools/decide_run.py` on the newest `main` and compares the UTC date of `saved_at` in `data/prices.json` and `data/counts.json` with today's UTC date. Scheduled runs only:
- Both saved today: "Skipped". The refresh, publish, counts and publish-counts jobs are skipped and the run ends green.
- Prices saved today, counts not: "Counts only". The price job and its publish are skipped; counts and publish-counts run.
- Otherwise: "Full run".
Manual runs ("Run workflow") and branch test runs are always "Full run". The keepalive job runs on every scheduled run, including skipped ones.

How to tell from the Actions tab which scheduled time did the work:
1. Open the repository on GitHub, tap Actions, then tap "Refresh prices" in the list of workflows on the left (on a phone, tap the workflow filter and choose "Refresh prices").
2. Each run row shows "Scheduled" under its title, and its start time. Runs often start several minutes to over an hour after the cron time, so match a run to the nearest earlier slot: 10:17, 14:47 or 19:37 UTC.
3. Tap a run. The summary page shows a notice titled "Refresh decision" with one of three texts:
   - "Full run: prices were not refreshed today yet (...)" This is the run that did the work. The job boxes for refresh, publish, counts and publish-counts are green.
   - "Counts only: prices were already refreshed today, counts were not (...)" This run did only the counts. The refresh and publish boxes are grey with a skipped mark.
   - "Skipped: prices and counts were both already refreshed today (...)" Nothing to do. Only decide and keepalive are green; every other box is grey with a skipped mark.
   The text in brackets lists both saved_at times and today's UTC date, so the run that did the work can be confirmed against the times on the family page.
4. The commits on main confirm it too: the run that did the work commits "Refresh prices DATE" and "Refresh cabin counts DATE (full)" or "(light)". Skipped runs commit nothing.
5. A slot with no run row at all means GitHub dropped that scheduled run.

## Free at Sea blurbs (4.9.0, 2026-10-10)

The "What's included?" comparison table was removed: too wide and too much at once on a phone. In its place each set of Free at Sea switches has a "See NCL's full drink list (PDF)" link, one short line under each switch, and two lines under the switches.

Sources:
- NCL Beverage Packages Flyer 2026, https://www.ncl.com/sites/default/files//NCL%20Beverage%20Packages%20Flyer%202026.pdf (fine print, as summarized by the owner):
  - A guest 3 to 8 under 21 gets no Unlimited Open Bar with Free at Sea or Free at Sea Plus, and no Soda Package as a substitute.
  - Guests 1 and 2 must be 21 or over for Unlimited Open Bar; a guest 1 or 2 under 21 gets the Soda Package. (The page's pricing already works this way.)
  - Free at Sea choices must be made at least 24 hours before sailing and can't be changed onboard. All guests in a stateroom must choose the same offer.
  - Free at Sea Plus adds premium wines and champagne by the glass and 40% off other bottles, Starbucks drinks (one per visit), Red Bull energy drinks and fresh juices, bottled water (Dasani at the bar, Aqua Panna and Pellegrino in restaurants), and top shelf spirits such as Patrón Añejo and The Macallan 12.
  - The flyer lists "Unlimited open bar at Great Stirrup Cay (where applicable)" under Free at Sea Plus. The owner confirmed on the Oct 2, 2026 Getaway sailing that drinks at Great Stirrup Cay were included with regular Free at Sea Open Bar, so the page's Open Bar line says "drinks at Great Stirrup Cay". NCL's promotion terms agree: the Open Bar offer "is applicable at Great Stirrup Cay bars, restaurants, or venues" (not Harvest Caye).
- NCL promotion terms, https://www.ncl.com/cruise-deals/promotion-terms, read 2026-10-10:
  - Wi-Fi package (Free at Sea): every guest in the stateroom, per person, 1 login on 1 device at a time, limited minutes and no streaming; "2 + Nights: 150 Minutes" per person. Not available at Great Stirrup Cay or Harvest Caye.
  - Excursion credit: first guest on the reservation only; $50 per port of call; unused value is forfeited; equipment rentals at Great Stirrup Cay are excluded.
  - Specialty dining by sail length: 2 to 4 nights 1 meal, 5 to 6 nights 2 meals, 7 to 8 nights 3 meals, 9 or more nights 4 meals.
  - Plus Wi-Fi: unlimited streaming, all guests except guests 3 to 8 under 21.

Rules kept:
- Every amount the family pays still comes from NCL's live price summaries and the `rates` read daily (Plus adult rate in the Plus line). No rate from the flyer is used.
- The meal count in the Specialty Dining line comes from that ship's price summary line ("Specialty Dining - 1 Meal", "Specialty Dining - 2 Meals"), falling back to the sail length rule above.
- The Wi-Fi minutes and the $50 credit are written into the page (not read daily). If NCL changes them, update `index.html` and this section.

Phone length: the owner asked for one or two lines per blurb but also gave the exact wording. With that wording at 360 px wide (lines span the card's full width), Open Bar took 5 lines, Specialty Dining 3, Plus 6, "Always included" 3 and the 24 hour line 2.

4.9.1: the owner supplied shorter wording, and the under 21 and under 13 rules moved to their own line below the switches. At 360 px wide every line takes 2 lines except the Plus line (3). Suggested to the owner, not applied: dropping "bottled water" from the Plus line makes it 2 lines.

## Cloudflare refresh trigger (4.10.0, 2026-10-12)

GitHub schedule history for "Refresh prices" in this repo (start times UTC, from the Actions API):
- 2026-10-08 and earlier: no scheduled run ever started (the 10:17 slot was the only one).
- 2026-10-09: #13 at 16:59 (6 hours 42 minutes after 10:17), #15 at 23:25 (after the 4.8.0 merge added 14:47 and 19:37).
- 2026-10-10: #16 at 15:52, #17 at 18:52, #18 at 22:52.
- 2026-10-11: #19 at 16:19, #20 at 19:11, #21 at 23:05.
- 2026-10-12: no scheduled run had started by 17:16, and nothing had been saved that day.
- No scheduled run has ever started before 15:52 UTC, so the 10:17 slot has never fired on time; the others ran 1 to 7 hours after their slot (which slot a late run belongs to can't be told from the API). Prices on the family page were often a day old until mid afternoon Miami time.

What changed:
- "Refresh prices" has a workflow_dispatch input `source`: `manual` (default, "Run workflow" button, always runs fully) or `timer`. Timer runs get the same skip logic as scheduled runs (`tools/decide_run.py --source timer`), are titled "Refresh prices (timer)", and run keepalive.
- `tools/refresh-trigger/worker.js`: Cloudflare Worker `cruise-refresh-trigger`, cron triggers `20 10 * * *` and `5 15 * * *` (UTC). Each sends `POST https://api.github.com/repos/DASatizabal/cruise-cabin-comparison/actions/workflows/refresh-prices.yml/dispatches` with `{"ref":"main","inputs":{"source":"timer"}}` and logs GitHub's status (204 means started; 401 bad or expired token; 403 or 404 missing permission; 422 the `source` input isn't on main). Any visit to its address returns a short plain text message and starts nothing.
- Token: fine-grained personal access token, resource owner DASatizabal, only this repository, only "Actions: Read and write" (Metadata read-only is added by GitHub), expiring 2027-06-30. Stored only as the Worker secret `GITHUB_TOKEN`.
- The three GitHub schedule times stay as backups. All timed runs share the concurrency group, so a second run waits and then skips.
- Setup, test and daily check steps for the owner: `tools/refresh-trigger/README.md`.
- Cloudflare dashboard testing: no confirmed button runs a cron trigger on demand, so the test is a temporary cron trigger 20 minutes ahead (cron changes can take several minutes to apply), removed afterwards.

## Eastern dates (5.0.0, 2026-10-15)

Owner decisions (2026-10-15): port the Joy page's improvements (DASatizabal/joy-cabin-compare 1.4.0) on branch `june-joy-upgrades`, version 5.0.0, merged to `main` only after the owner approves. Every refresh stops from Jun 11, 2027 (Eastern). Commit messages use the Eastern date.

What went wrong: `tools/decide_run.py` compared the UTC date of `saved_at` with today's UTC date. A manual run on Oct 12, 2026 at 9:35 PM Eastern saved `data/prices.json` at `2026-10-13T01:36:25Z` and `data/counts.json` at `2026-10-13T01:36:31Z`. By UTC date both counted as Oct 13, so the Cloudflare timer runs (10:20 and 15:05 UTC) and GitHub's scheduled runs on Oct 13 all skipped, and nothing was refreshed until Oct 14 at 10:22 UTC. The Joy page hit the same bug on Oct 13 to 14 while NCL cut Oceanview fares $30 per guest.

What changed:
- "Today" is the Eastern date (America/New_York), using the time zone, not a fixed UTC-5 or UTC-4 offset, because daylight saving time ends on 2026-11-01 (EDT is UTC-4 before, EST is UTC-5 after). An evening run belongs to that evening's day, so the next morning's timed run refreshes.
- Where: `tools/decide_run.py` (prices, counts, the sail-date stop; for GitHub's schedule, "source: timer" runs from the Cloudflare Worker, and manual runs) and `tools/fetch_counts.py` (full sweep when the last one was 3 or more Eastern calendar days ago). `MIAMI = ZoneInfo("America/New_York")` lives in `tools/fetch_prices.py`. The Cloudflare Worker needed no change: it only starts the workflow, and `decide_run.py` decides.
- Sail-date stop: from Jun 11, 2027 (Eastern), every run skips everything, manual runs too. After that the Getaway leaves NCL's site, Options 1 and 3 are gone, and the price fetch would fail anyway; the page keeps the last prices.
- Commit messages: "Refresh prices DATE" and "Refresh cabin counts DATE (full|light)" use `TZ=America/New_York date`.
- Tests: `tools/test_tools.py` (no NCL calls) runs `decide_run.py --now` on small data files, and is part of the release check workflow. On the real Oct 13 data files, main's old version said "Skipped" for the 10:20 UTC timer run and the new one says "Full run".

NCL calls per day, before and after (no calls, runs or retries added):
- GitHub prices job: 23 per full run (route-events 2, availability 8, price summaries 8, age tests 2, NCL pages 3: the promotion terms page was read twice, corrected in "Missing numbers" below; first written here as 22), at most one timed full run per day before (per UTC day) and after (per Eastern day). The fix only moves the day boundary from 8:00 PM Eastern (7:00 PM after Nov 1) to midnight Eastern. Manual runs still always run fully. Unchanged.
- GitHub counts job: itinerary 2 plus cabin calls (about 140 on a full sweep every 3 days, about 75 on light days). The cadence counts Eastern days now, which can move a full sweep by at most one day. Unchanged in volume.
- Cloudflare timer runs and skipped runs: 0 NCL calls (the decide job reads only the repo). Unchanged.
- From Jun 11, 2027: 0 (before: the runs would have kept trying and failing).
- 5.2.0 (owner's request, 2026-10-29: "every date in the data uses one rule"): every date-only field `tools/fetch_prices.py` writes is the Eastern date too (`eastern_day()`): `rates.*.checked_at`, the gratuities' `checked_at`, `payment.standard_deposit_checked_at`, `deposit_rules.confirmed_on` and each sailing's `saved_at`. Before, these were UTC dates (the live run of 2026-10-28 at 10:14 PM Eastern wrote Oct 29). The 3 day limits on kept deposits and gratuities count Eastern days. Timestamps (`saved_at`, `checked_at` with a time) stay UTC with a Z, as before. No NCL calls.

## Branch test runs fetch prices only (5.0.0, 2026-10-15)

Owner's request: each push to `june-joy-upgrades` that touched the tools or the workflow ran prices (about 23 NCL calls) and a full counts sweep (about 140 calls, 9 minutes on 2026-10-15). With several pushes to come, that was too much load on NCL.

Now `tools/decide_run.py` gives push runs "Prices only": the price job runs (fetch and format check, no commit, no publish) and the counts job is skipped. Counts run on a branch only from a manual run ("Run workflow" on the branch, choosing a count mode). Manual runs on `main` are unchanged (always both). Branch runs still never commit data files or publish.

NCL calls per branch push: before about 163 (23 prices, about 140 counts); after about 23 (first written here as 162 and 22; see "Missing numbers" below). Timed and manual runs on `main`: unchanged.

## Hold guard on every NCL answer (5.0.0, 2026-10-15)

Owner's rules: the hold guard may only get stricter, never looser; no existing check is removed or relaxed. Match real hold signals only, so ordinary words that merely contain the letters ("household", "cardholder", "placeholder", "threshold") never fail a run. Test against saved NCL answers instead of new calls.

Before and after:

| Guard | Before | After |
|---|---|---|
| Address guard: `FORBIDDEN` (`manage-cabin` or `hold` in the address, case-insensitive), checked before any call in `request()`, `page_text()` and the Deck Finder read | every request | unchanged |
| `HOLD_IN_RESPONSE` ("hold" or "heldUntil" anywhere in the answer bytes) | `cabin/availability` answers in `tools/fetch_counts.py` | unchanged, kept exactly as it was |
| `hold_signal()` in `tools/fetch_prices.py`: a key with the word "hold", "holds" or "held" (camel case and underscores count as word breaks: `holdId`, `onHold`, `heldUntil`, `isHeld`, `HOLD_EXPIRY`); a reservation ID key (`reservationId`, `reservation_number`, `reservationCode`, `reservationNo`); a text value with "hold" as a word ("HOLD", "On Hold", "ON_HOLD", "recommendAndHold") or containing "heldUntil" | not checked | every NCL API answer, in `request()`: availability, price summary, age test, route-events, itinerary and cabin availability |
| What a hold signal stops | the counts run (cabin availability only) | the whole run: `HoldSignal` is never retried, and the price fetch's per party size and age test error handlers re-raise it (before, any error there only failed that party size and the run went on) |

One allowed exception, the owner's decision (2026-10-15, the same fix the owner approved in the private cruise-price-watch repo for the same NCL payment option): every saved Getaway Jun 11 price summary lists the ways to pay, `staterooms[].paymentOptions[]`, and one of them is `{"isDeposit": true, "paymentType": "HOLD", "amount": 150, "dueHours": 84, ...}` next to DEPOSIT, FULL and MONTHLY. That is a payment option NCL offers for sailings far out, not a hold on a cabin (no `heldUntil`, no cabin). In price-summary answers only, the value exactly `"HOLD"` at exactly `staterooms[].paymentOptions[].paymentType` is not a signal, and the run logs "NCL lists a HOLD payment option (not a hold)". Everything else still stops the run, including a `heldUntil` or hold key anywhere in that same answer, any other "HOLD" value (`"ON_HOLD"`, `"Hold"`, HOLD at another place), a reservation ID key, and the address guard. Without this exception every June price run would have stopped at its first price summary. The Joy page didn't see it because its Nov 2026 answers listed no HOLD option on 2026-10-13.

Not checked, as before: web pages (the promotion terms and service charge FAQ pages, later the cruise pages), whose ordinary text can contain such words; nothing is ever sent to them.

Tests (`tools/test_tools.py`, no NCL calls, run by the release check on every push):
- Real hold signals found: 18 shapes, from a `heldUntil` key to "recommendAndHold" and a reservation ID key.
- Never a signal: household, cardholder, `cardHolder`, placeholder, threshold, stakeholder, "holds up to 4 guests", Holder, Holiday, upholstery, the age test's `reservationOwner`.
- The exception: allowed only as exactly "HOLD" at exactly that place in a price summary; 8 variations around it still stop.
- Saved NCL answers in `tools/test_data/` (response bodies only, copied from the owner's local `probe/output` of 2026-10-06 and 07, which stays uncommitted; checked to hold no names, birth dates or emails): the 7 Getaway price summaries pass as price summaries, each lists the HOLD option, and each would stop if it came from any other call. The answer of NCL's `manage-cabin` call (a real hold, made by the browser probe on 2026-10-06) is found by its `results.cabin.heldUntil` key, and stops the run through `request()`.
- `request()` with a stand-in for the network: the saved price summary passes and logs the note, a hold signal stops after exactly 1 call (never retried), an answer with "household" passes, and addresses with `manage-cabin` or `hold` are refused with 0 calls.
- Scan of all 49 saved answers in `probe/output` (2026-10-15): the old broad check matched 17 of them; the new check flags the `manage-cabin` hold, the 7 price summaries' HOLD option when not read as a price summary, and two NCL text-label answers the tools never call (`i18n/vacation-builder`: "staterooms that hold {{n}} guests"; `i18n/module-login-register`: a `reservationNumber` label). "Placeholder" and "Threshold" labels no longer match.

NCL calls added by this item: 0 (it only checks answers the tools already get).

Privacy audit of `tools/test_data/` (owner's request, 2026-10-15; public repo): every saved answer was checked for hold IDs, cart or session IDs, tokens, cookies, auth headers, account, Latitudes or reservation numbers, IP addresses, and cabin numbers or times tied to a hold. Only response bodies were ever copied (no request headers, cookies or bodies). Found and replaced with "REMOVED", keys kept: in the `manage-cabin` answer, `cabinNumber`, `heldUntil` (the key stays, so the tests still catch it) and `deckNumber`; in each of the 7 price summaries, the HOLD payment option's `dueDate`. The real hold time was also removed from two test cases in `tools/test_tools.py`. Kept on purpose: three 40-character image names in the `manage-cabin` answer (NCL's public stateroom photos, the same in the plain availability answers), `guestRefNum` 1 to 4 (guest positions), `stateroomId` "0", `packageId` 24223992 (public), and the deposit and final payment dates. The first push of these files (commit b1a1b2d, branch `june-joy-upgrades` only, never on `main`) still holds the original values in its history.

Refresh stop date (owner's confirmation, 2026-10-15): every refresh stops from Jun 11, 2027 (Eastern) for both sailings, Getaway and Aura. There is no separate stop date per sailing; the Aura's prices are not refreshed between Jun 11 and its Jun 14 sail date.

## NCL ids looked up on every run (5.0.0, 2026-10-15)

Same approach as the Joy page (DASatizabal/joy-cabin-compare), once per ship. `tools/fetch_prices.py` knows only, per sailing: the ship and its NCL ship code (GETAWAY, AURA), the sail date (2027-06-11, 2027-06-14), the length (3, 5 nights) and that it is a Miami round trip (itinerary code starting `GETAWAY3MIA` or `AURA5MIA`). Each run, per ship:

1. Reads the ship's cruise page, `https://www.ncl.com/cruises/GETAWAY3MIANPINASMIA` or `https://www.ncl.com/cruises/AURA5MIAPOPNPIMIA` (GET, header `Accept: */*`), and its `data-pricing-sailings` list. The sailing departing on our date with a matching itinerary prefix gives the itinerary code and packageId. Only one cruise page per ship, tried once and never retried, to keep the calls down.
2. Calls `https://www.ncl.com/api/vacation-builder/itinerary/<itineraryCode>?packageId=<packageId>` (GET). The sailing fails if the packageId, the date, the ship code or the length disagree, or there is no sailingId.
3. If the cruise page can't be read, has no sailing list, or doesn't list our sailing, the previous run's itinerary code and packageId are tried instead, with a warning in the data file (`warnings`) and on the GitHub run's summary page; step 2 still has to confirm them. For the first run after the merge, the previous file is schema 2, so its `itinerary_code` and `package_id` are used.
4. The ids are stored in `sailings[].ncl_ids` with `found_on` (the cruise page address, or "previous run") and `checked_at`. `tools/fetch_counts.py` takes the itinerary code and packageId from today's price file and confirms them again with its own itinerary call (it always made that call), now also checking the ship code.
5. The run prints the ids it used as notices on the GitHub run's summary page ("NCL ids Getaway: itinerary ..., packageId ..., sailingId ..., from the cruise page").

`data/prices.json` is now schema 3 (`warnings`, `sailings[].ncl_ids`). The committed file on `main` stays schema 2 until the first refresh after the merge, so `tools/check_release.py` (which also runs before every publish) accepts a schema 2 file as before; the refresh workflow's check of each new file accepts only schema 3. That allowance can be removed in a later release once `main` has a schema 3 file.

Hold guards: unchanged. Every address goes through the address guard, the itinerary answer goes through `hold_signal()` like every NCL API answer, and the cruise page is a web page, which is not checked for hold signals (as before for NCL's terms pages).

Known on 2026-10-15 (from earlier probes, before this change): Getaway itinerary `GETAWAY3MIANPINASMIA`, packageId 24223992, sailingId 60533; Aura itinerary `AURA5MIAPOPNPIMIA`, packageId 25729291, sailingId 62344.

NCL calls per day, before and after:
- GitHub prices job (one full run a day, plus manual runs): before 23 (route-events 2, availability 8, price summaries 8, age tests 2, NCL pages 3, the promotion terms page read twice). After 27: plus 2 cruise pages and 2 itinerary calls (first written here as 22 and 26; corrected in "Missing numbers" below, which also brings it to 26). No retries added: a cruise page is tried once, and if it fails the previous ids are used.
- GitHub counts job: unchanged (it already made 1 itinerary call per ship; about 140 cabin calls on a full sweep, about 75 on light days).
- Branch test runs: about 27 per push (prices only); 26 from "Missing numbers" on.
- Cloudflare timer runs and skipped runs: 0, unchanged.

## Merge plan for 5.0.0 (owner's decision, 2026-10-15)

Branch history is not rewritten. Commit b1a1b2d on `june-joy-upgrades` still holds the original hold-linked values in `tools/test_data/` (removed again in 39e92be). When the owner approves the final merge, `june-joy-upgrades` is squash merged into `main` as one commit, so b1a1b2d never lands on `main`, and then the `june-joy-upgrades` branch is deleted on GitHub.

## Missing numbers: "Not found on NCL today" (5.0.0, 2026-10-15)

Same rules as the Joy page (DASatizabal/joy-cabin-compare NOTES.md, "Taxes, fees and Free at Sea per guest"). A number NCL doesn't show is never guessed. Order, per item:

| Item | 1. Today | 2. Else the previous run's value | 3. Else |
|---|---|---|---|
| Taxes per guest (per ship) | the tax line of today's first good price summary | not kept (as on the Joy page) | null, warning "<Ship>: no tax line in NCL's price summary today; taxes per guest left empty" |
| Free at Sea gratuities (per ship: Open Bar, soda, Specialty Dining) | the daily age test | kept if at most 3 days old and the previous age check passed | null, warning "<Ship>: Free at Sea gratuities not found on NCL today (...); left empty", age check `ok` null with the reason |
| Rates (Free at Sea Plus, Open Bar per day, service charges) | NCL's promotion terms and service charge pages | kept at any age, marked `stale_since`, warning in `rate_warnings` | null, warning "<rate>: could not read ...; left empty" |

Before 5.0.0 a missing tax line, missing gratuities with nothing recent to keep, or a missing rate with nothing to keep failed the whole run, and yesterday's complete file stayed published. Now the run publishes today's prices with that item empty.

Format check (`tools/check_prices.py`): `taxes_per_guest`, `gratuities` and each entry of `rates` may be null only with a matching warning (taxes and gratuities: a warning starting with that ship's name and naming the item; rates: a `rate_warnings` entry starting with the rate's key). Null gratuities must come with an age check whose `ok` is null and has a reason; a $0 tax is still rejected; a rate key that disappears is still rejected.

Page (`index.html`): the line says "Not found on NCL today" and the amount is left out of the total; the card says "Not included in the total because NCL didn't show the amount today: ..." (on the 8 night card each item is named with its ship, for example "Aura service charges"). Without the tax line the fare and taxes can't be split, so the card shows NCL's cabin price as "Cruise fare with taxes, fees and port expenses". Taxes are still in the total, because NCL's cabin price (`cabin_total`) includes them; the page never removes them. So taxes are never listed as "Not included": the tax line reads "Taxes, fees and port expenses (per-guest split not shown by NCL today)" with "Included above" in grey, and the card says "The Getaway cabin price includes taxes, fees and port expenses, and they are in the total. NCL didn't show the per-guest tax split today." (the 8 night card names only the ship without the tax line; "The Getaway and Aura cabin prices include ..." when both are missing). Corrected on 2026-10-15: the first version showed the tax line in amber as "Not found on NCL today", which looked like taxes were left out. A missing Plus rate shows "Price not found on NCL today, so it can't be added here." instead of the switch. The footer says the page never guesses.

Tests:
- `tools/test_tools.py` (no NCL calls): a copy of `data/prices.json` with the Getaway's taxes and gratuities and all three rates null, each with its warning, passes the format check; removing any one warning, or using the other ship's warning, fails it. The rate fallbacks (previous rate kept at any age with `stale_since`, else null) and the gratuity fallback (kept at 3 days, not at 4, not without a passing previous age check) are tested on the real functions.
- Chromium at 360 px (Playwright, 2026-10-15), with today's data and with the null copy: no sideways scrolling (page width 360), no script errors. Null copy, 2 adults, Balcony: Getaway total $838 = NCL's cabin price only; Aura $3,678 = fare + taxes + Open Bar + Specialty Dining; 8 nights $4,516 = both; 10 "Not found on NCL today" lines (8 after the tax line correction above; the 2 tax lines now say "Included above"). The Getaway's $838 is the same as today's Balcony fare $538 + taxes $300 for 2 guests, so the taxes are inside it (`tools/page_test.py` checks this). Today's data: totals identical to `main`'s page in 12 combinations (Inside, Suite, The Haven; 2 adults, and 2 adults with kids 15 and 7).

NCL calls: this item adds none. It also removes a duplicate: `fetch_rates` read NCL's promotion terms page twice (once for the Plus rates, once for the Open Bar rates). Like the Joy code, each page is now read once per run. So the price job made 23 calls before 5.0.0 (not 22 as first written in the sections above), 27 after the NCL id lookup, and 26 from this item on: cruise pages 2, itinerary 2, route-events 2, availability 8, price summaries 8, age tests 2, NCL pages 2. Branch test runs: about 26 per push. Counts and timer runs: unchanged.

## "Prices as of" in Eastern time (5.0.0, 2026-10-15)

The top of the page shows when the prices were saved as the Eastern date and time of day, for example "Oct 15, 6:17 AM ET", the same as the Joy page (`fmtEastern` in `index.html`: `toLocaleString` with `timeZone: "America/New_York"`, so daylight saving time is handled). Before, it showed only the date, which hid a late evening manual run or a timer run that came hours late. "Cabins left as of" and the "Not updated today" note keep the date only, as on the Joy page.

Tests (`tools/page_test.py`, Chromium at 360 px, no NCL calls): the header matches "Mon D, H:MM AM ET" with today's data ("Oct 14, 6:22 AM ET" for `saved_at` 2026-10-14T10:22:34Z) and with the null copy; fixed times give 2026-10-15T10:17Z "Oct 15, 6:17 AM ET", 2026-10-13T01:36Z "Oct 12, 9:36 PM ET", 2026-11-02T01:36Z "Nov 1, 8:36 PM ET" (after daylight saving time ends), 2027-03-15T16:05Z "Mar 15, 12:05 PM ET". No sideways scrolling.

NCL calls: none added (page only). The price job stays at 26 per run; counts and timer runs are unchanged. Hold guards unchanged.

## Prepay gratuities off by default (5.0.0, 2026-10-15)

Owner's request, matching the Joy page (DASatizabal/joy-cabin-compare NOTES.md, the prepay switch default of 2026-10-14). Page only: no NCL calls, no change to how any amount is worked out.

- Default: off (service charges paid onboard). With it off, every total on the cards is what's paid now, without the service charges: the card says "Total to pay now for N guests", then "+ $X service charges paid onboard (can be removed at Guest Services)" under the per person line and again after the Total line; the service charge line in the breakdown is grey, "(paid onboard, not in the total)", with "$X onboard"; the subtotal reads "Gratuities paid now (service charges are paid onboard)"; cost per night says "(paid now)". The 8 night card's onboard amount is both ships' service charges added; each ship's line reads "<Ship> total to pay now".
- On: totals include the service charges, the same as before 5.0.0.
- The "Due before you sail" and "Charged onboard" lines are gone.
- Switch text. Off: "Prepay gratuities (No)" / "Pay onboard on the last day. Service charges are not in the totals. They're charged to your onboard account and can be removed at Guest Services." On (unchanged): "Prepay gratuities" / "Service charges are paid with the cruise, before you sail. The amount is the same either way." "Daily gratuities can be adjusted or removed onboard at Guest Services." stays under the switch. The text and totals change as soon as the switch is flipped and follow a saved choice on page load.
- Saved choices: the key moved from `cruise-decision-guide-v4` to `cruise-decision-guide-v5`, as the Joy page did, so earlier visitors get the new default. Unlike the Joy page, choices under the old key are read once and kept (guests, kid ages, cabins, Free at Sea switches), all but the prepay switch (the plan approved on 2026-10-15: reset only the prepay switch, keep saved guests and kid ages).
- Service charges NCL didn't show today ("Not found on NCL today") are out of the total either way, so there is no onboard line for them.
- Changed in 5.2.0: the "+ $X service charges paid onboard" line under the total is gone, and the service charge line moved directly below the Total line (see "Option tiles and list prices").

Before and after, today's data (`data/prices.json` of 2026-10-14), 2 adults, Balcony (Getaway BF, Aura's cheapest Balcony), Open Bar and Specialty Dining on:

| Card | Before (4.10.0 to 8b33eda), either switch position | After, switch off (default) | After, switch on |
|---|---|---|---|
| Getaway | $1,190 (off: $1,070 due before you sail + $120 charged onboard) | $1,070 + $120 service charges paid onboard | $1,190 |
| Aura | $3,878 (off: $3,678 + $200) | $3,678 + $200 service charges paid onboard | $3,878 |
| 8 nights | $5,068 (off: $4,748 + $320) | $4,748 + $320 service charges paid onboard | $5,068 |

Service charges: 2 guests x $20 x 3 nights = $120 (Getaway), 2 x $20 x 5 = $200 (Aura), $320 for 8 nights.

Tests (`tools/page_test.py`, Chromium at 360 px): first visit is off with the off text; flipping on and back off swaps the title, subtitle and totals at once (on = off + $120, $200, $320); a saved "on" and a saved "off" load as saved; choices saved under the old key keep the kids and their ages and reset the switch to off, and a new "on" after that is kept; no "Due before you sail" or "Charged onboard"; no sideways scrolling either way; no script errors.

## "Added cost" line removed (5.0.0, 2026-10-15)

The line "Added cost in [cabin] (fare and taxes): guest 3 +$X, guest 4 +$X" under each card's total (one per ship on the 8 night card) is gone, as on the Joy page (DASatizabal/joy-cabin-compare CHANGELOG, owner's request). It showed only for 3 or more guests. Page only: the function, its two calls and its style were removed; no total, line or switch changed. `added_vs_2` stays in `data/prices.json` (written by `tools/fetch_prices.py`, required by `tools/check_prices.py`), so the data file and its checks are unchanged; the page no longer shows it.

Tests (`tools/page_test.py`, Chromium at 360 px, today's data): 2 adults with kids 15 and 7, Balcony, in "Same cabin" and "Different cabin" modes, with the prepay switch off and on: no "Added cost" text anywhere; card totals the same as the page before this change (`bddfb24`); no sideways scrolling; no script errors.

NCL calls: none added (page only). The price job stays at 26 per run. Hold guards unchanged.

## Kids Sail Free (5.0.0, 2026-10-15)

Ported from the Joy page (DASatizabal/joy-cabin-compare `kids_sail_free()`; on the Joy sailing NCL listed it on 2026-10-13 as promotion 34CHO, "3rd and 4th guests sailing in the same stateroom sail for taxes, fees, and port expenses only", Inside, Oceanview, Balcony and Club Balcony Suite).

- Reading: `tools/fetch_prices.py` reads the offer (code `Kids-Sail-Free-Offer`, or the title "Kids Sail Free") from the `offerGroups` of the availability answers it already fetches (the first party size that lists it), and stores it per sailing as `kids_sail_free` (NCL's title, short text, description, promotion codes and cabin types, `checked_at`), or null. 0 extra NCL calls. Each run prints "Kids Sail Free <ship>: listed by NCL today ..." or "not listed by NCL today" as a notice on the GitHub run's summary page. `tools/check_prices.py`: the key must be present in a schema 3 file, null or with a title and a list of types.
- The June check Joy didn't need: on Joy, NCL's prices for guests 3 and 4 are taxes only. On June (2026-10-14 data), every category charges guests 3 and 4 a fare beyond the taxes: Getaway Inside $149, Oceanview $159, Balcony $169, Club Balcony Suite $179, Haven $249 per guest; Aura $579 per guest in every type. So the page never says "sail free" on NCL's word alone.
- Page: informational only, never changes a total (the prices are NCL's own). When the ship's offer lists the chosen cabin's NCL type, one line under the total (single cards; on the 8 night card one line per ship, with the ship's name):
  - Prices agree (each of guests 3 and 4 that the cabin takes adds no more than that ship's taxes per guest, $2 allowed for rounding): "Kids Sail Free: 3rd and 4th guests sail free. They pay only taxes, fees and port expenses, already in the price above."
  - Prices charge a fare: "NCL lists Kids Sail Free on this sailing, but today's prices charge the 3rd and 4th guests a fare. The total uses NCL's prices."
  - A cabin that takes 3 guests but not 4: "Kids Sail Free: 3rd guest sails free. This guest pays only taxes, fees and port expenses, already in the price above." or "NCL lists Kids Sail Free on this sailing, but today's prices charge the 3rd guest a fare. The total uses NCL's prices." (wording approved by the owner 2026-10-15).
  - On the 8 night card each line names its ship: "Kids Sail Free on the Getaway: 3rd and 4th guests sail free. ..." and "Kids Sail Free on the Aura: listed by NCL, but today's prices charge the 3rd and 4th guests a fare. The total uses NCL's prices." (the 3rd guest for a cabin for 3) (the same for a cabin for 3; owner's wording 2026-10-15, so the line never has two colons or names the offer twice). No line when NCL doesn't list the offer, the cabin type isn't listed, the cabin takes fewer than 3 guests, or NCL's tax line is missing (then the two cases can't be told apart).
- Tests: `tools/test_tools.py` (reading the offer from a saved-shape answer, not listed, title only, the Free at Sea code reading unchanged, format check). `tools/page_test.py` (Chromium at 360 px) with a copy of the data file where NCL lists the offer on both ships and the Getaway BF prices for 3 and 4 guests are taxes only: Getaway BF shows the "applies" line, Aura BF (holds 2) shows none, Aura B4 shows the "charge a fare" line, the 8 night card shows both with ship names, an Aura Suite (type not listed) shows none, totals identical to today's data, no sideways scrolling, no script errors; with today's data (offer not stored yet) no line.

NCL calls: 0 added per run. Testing used one prices-only branch run (26 calls). Hold guards unchanged.

## Florida resident rates (item 9, built in 5.1.0)

The Joy page shows Florida resident fares read on the owner's AI PC from a browser profile signed in to a Florida resident NCL account (DASatizabal/joy-cabin-compare, `tools/fetch_florida.py`). Before building the same for June, a one-time proof checked whether June's fares differ at all when signed in.

Proof, 2026-10-15 at 5:33 PM ET (between Joy's 3:00 PM and 7:00 PM runs; the profile was not in use), `tools/florida_proof.py`, 2 guests, fare per guest = (subtotal minus the Open Bar and Specialty Dining lines) / 2, checked against NCL's grand total:

| Ship | Type | Cabin | Website | Signed in | Difference |
|---|---|---|---|---|---|
| Getaway | Inside | IF | $199.00 | $199.00 | $0.00 |
| Getaway | Balcony | BF | $269.00 | $269.00 | $0.00 |
| Getaway | Club Balcony Suite | MB | $319.00 | $319.00 | $0.00 |
| Aura | Inside | IF | $1,019.00 | $1,019.00 | $0.00 |
| Aura | Balcony | BF | $1,479.00 | $1,479.00 | $0.00 |
| Aura | Club Balcony Suite | MB | $1,819.00 | $1,819.00 | $0.00 |

All 6 differences were $0. 14 NCL API calls (2 anonymous availability, 6 anonymous price summaries, 6 signed-in price summaries), no retries, plus one ncl.com home page load in the signed-in browser. Every address passed June's address check and every answer `hold_signal()` (only the allowed HOLD payment option, once per price summary). The login was valid (expires 2026-12-13) and was working: Joy's 7:00 AM run the same day, same profile, got Florida fares on 17 of its 34 cabins ($60 to $80 off per guest). So NCL offered no Florida resident rate on either June sailing that day.

Owner's decision (2026-10-15): item 9 on hold, not dropped; the proof could be re-run by hand.

Second proof, 2026-10-27 at 4:40 PM ET (Joy's 3:00 PM run had finished with result 0, its next run was 7:00 PM, no Chrome had the profile open), same script, 14 NCL calls (6 signed in), no retries, only the allowed HOLD payment option:

| Ship | Type | Cabin | Website | Signed in | Difference |
|---|---|---|---|---|---|
| Getaway | Inside | IF | $199.00 | $199.00 | $0.00 |
| Getaway | Balcony | BF | $289.00 | $289.00 | $0.00 |
| Getaway | Club Balcony Suite | MB | $339.00 | $339.00 | $0.00 |
| Aura | Inside | IF | $1,019.00 | $1,019.00 | $0.00 |
| Aura | Balcony | BF | $1,479.00 | $1,479.00 | $0.00 |
| Aura | Club Balcony Suite | MB | $1,819.00 | $1,819.00 | $0.00 |

No Florida resident discount on either sailing. The login worked (expires 2026-12-13): Joy's run the same day got Florida fares on Joy's Club Balcony Suites ($20 to $110 off per guest), and a $0.50 difference on Joy's IX, which is rounding. The Getaway BF and MB website fares rose $20 since Oct 15 (website change, the same signed in).

### Built in 5.1.0 (owner's approval 2026-10-27)

The owner approved a switch on the page plus a light weekly check instead of a daily full run, to use few signed-in NCL calls. The proof script stays as it was, manual only.

- Runner: `tools/fetch_florida.py --push` on the AI PC, from a separate clone `D:\Repos\cruise-cabin-comparison` (setup: `tools/florida-runner/README.md`). Scheduled task "June Florida rates", daily at 9:00 AM, 1:00 PM and 5:00 PM (2 hours from any of Joy's runs at 7:00 AM, 11:00 AM, 3:00 PM and 7:00 PM). Runs that aren't due make no NCL calls, so the later runs are only retries (for example when the PC was off).
- Light check, due when the last check is 7 or more Eastern days old and found no discount: per ship 1 anonymous availability call (2 guests), then for the cheapest available non-Guarantee Inside, Oceanview, Balcony, Club Balcony Suite and Haven category 1 anonymous and 1 signed-in price summary. 2 + 10 + 10 = **22 NCL calls, 10 signed in** (the proof's 6 cabins plus Oceanview and Haven, added by the owner: a discount only on those types would otherwise go unseen; Joy's discounts moved between types, 17 of 34 cabins on Oct 15, mostly Club Balcony Suites on Oct 27). A type with nothing available is skipped. If a light cabin fails and none of the others shows a discount, the file is not changed and the next run repeats the light check.
- Full check, only when a light check finds a real discount ($1 or more off per guest on any cabin): the same run checks every available cabin at 2 guests on both ships (Studio and solo cabins left out, Guarantee cabins in), without asking the light cabins again. 60 cabins today (Getaway 32, Aura 28): 2 + 60 + 60 = **122 NCL calls, 60 signed in**, the discovery day included. While a discount is active the full check repeats every 7 days; when a full check finds no discount anywhere, the next check (7 days later) is a light one. Cabins that fail in a full check are listed in `missing` and retried on that day and the next (1 availability call per ship with missing cabins, 2 per cabin); after that they wait for the next weekly check and the page says "not checked for this cabin".
- Amounts are NCL's own: each cabin's website fare and Florida fare per guest, read the same way signed in and out ((subtotal minus the Open Bar and Specialty Dining lines) / 2, checked against NCL's grand total), and their difference. Never a percentage or an estimate (the Joy discounts were fixed dollar amounts per category).
- `data/florida.json` (schema 1, public repo, numbers, codes and dates only; `tools/check_florida.py` rejects any other key): `saved_at` (UTC), `guests` 2, `source`, `check` (light or full), `checked_on` (Eastern date the latest check started), `sailings[<sailing id>]`: `package_id`, `missing` (codes, full check only), `categories[<code>]`: `type`, `website_fare_pp`, `florida_fare_pp`, `off_pp` (website minus Florida), `checked_at`, `source` ("logged-in NCL account"). Each check replaces the categories; a retry adds to them. The format check runs before the file is written and in the release check.
- Guards: before any NCL call the profile must be free (Chrome's lockfile, the "Joy Florida rates" task not running and not due within 20 minutes; it waits 2 minutes up to 3 times, then exits with no calls), and with `--push` the clone must be on main with Git email exactly `174554998+DASatizabal@users.noreply.github.com`. June's address check (`fetch_prices.FORBIDDEN`) on every address and `hold_signal()` on every answer, anonymous (`fetch_prices.request`) and signed in (in the runner); the only exception is the HOLD payment option in price summaries. A hold signal stops the run. Commits "Refresh Florida rates DATE (light|full)", DATE Eastern; pull with rebase and push `HEAD:main`, tried 4 times. Days are Eastern dates (America/New_York); nothing runs from Jun 11, 2027 (Eastern). It reads only the login token's expiry and warns in the log 14 days before it.
- The browser profile `D:\AI-VAULT\ncl-profile` is shared with Joy's runner. Joy's README says to delete it after Joy's cruise (Nov 20, 2026); for June it must be kept until Jun 11, 2027 (June's README says so; Joy's repo unchanged, owner's decision).
- Page: the "Florida resident rate" switch, on by default, first in the card "Florida resident rate and gratuities". From the file it works out whether there is a discount (any cabin of that ship with `off_pp` of $1 or more in a file at most 15 days old):
  - No discount on either ship: "Selected. NCL isn't offering a Florida resident discount on these sailings right now (checked Oct 27, 2026)." Website prices, no Florida line in the cards.
  - A discount: the cabin's own amount x 2 (guests 1 and 2 only, never more than the fare) comes off the total, with the line "Florida resident rate (checked Oct 27): 2 guests x $60 off the fare". On that ship, a cabin with $0 (or a Florida fare above the website) says "no discount for this cabin", one not in the check "not checked for this cabin". The 8 night total uses each ship's own amount. Text under the switch: "NCL's Florida resident prices, checked [date]. The discount comes off the fare for guests 1 and 2 and varies by cabin. Cabins not checked show the website price. Confirm with NCL." (with "on the Getaway" and "The Aura has no Florida resident discount right now." when only one ship has one). The full tables keep website prices and say so.
  - Switch off: website prices and nothing under the switch.
  - "Florida rates as of [date]" at the top; amber after 9 days (a weekly check 2 days late); after 15 days (two missed weeks) the file is not used: no date at the top, and "Florida resident prices haven't been checked since [date], so NCL's website prices are shown." No file: "Florida resident prices aren't available right now, so NCL's website prices are shown." The age limits replace the 2026-10-15 plan's 8 and 15 days, and its light check every 3 days.
- Tests: `tools/test_tools.py` (cadence including the Nov 1 time change, light to full to light, retries, call counts and cabins against a stand-in for NCL, hold signals on signed-in answers, the commit guard, the format check) and `tools/page_test.py` (Chromium at 360 px with test copies of the file).

NCL calls per week, before and after (prices 26 per day; counts from the last week, Oct 21 to 27: full sweeps of 141 on Oct 21, 24 and 27, light days of 76 or 77):

| | Prices | Counts | Florida (signed in) | Total |
|---|---|---|---|---|
| Before 5.1.0 | 182 | 729 | 0 (0) | 911 |
| After, no discount | 182 | 729 | 22 (10) | 933 |
| After, while a discount is active | 182 | 729 | 122 (60) | 1,033 |

Retries add 2 calls per failed cabin plus 1 availability call per ship. The proof script (14 calls) is not part of the schedule.

## "Prices moved" warning (item 10): not built

The Joy page's amber "NCL prices have moved since the last refresh" line compares the website fares its Florida runner reads (in `data/florida.json`, last 24 hours) with `data/prices.json`. June's `data/florida.json` is weekly (5.1.0), so it is not a same-day comparison. Not built (owner's decision 2026-10-15).

## Research for 5.2.0 (2026-10-28)

Owner's plan for 5.2.0: a DoubleUp watch (alerts to the owner), a family price watch (emails through a new Cloudflare Worker and the owner's Gmail), and a "Make Selection" booking request. Research run by Claude Code on the owner's PC, nothing held, nothing committed: one read-only run through `fetch_prices.request()` (2 cruise pages, 2 itinerary calls, 8 availability calls, 41 price summaries: 53 NCL calls, 2 seconds apart, only the allowed HOLD payment option note), plus public page loads (CruiseNext page, terms, promotion terms, payment schedule, the sign-up address, the Florida resident pages). From then on the owner's rule: say the number of NCL calls before any research or test run that makes them, and wait for the owner's OK above 10.

Final payment: NCL's terms ("Payment / Deposit Timetable for Sailings Departing August 15, 2022 and beyond", at https://www.ncl.com/terms#payment-deposit-schedule): 1 to 6 day sailings, deposit $100 per person (3rd to 8th guests too), final payment 120 days before sailing; The Haven and Suites, 1 to 6 days: deposit 10% of the voyage fare, final payment 120 days. Every one of the 41 price summaries agrees: the `FULL` payment option's `dueDate` was 2027-02-11 for the Getaway and 2027-02-14 for the Aura, every cabin type and party size.

Deposits in the price summary (`staterooms[0].paymentOptions`: `DEPOSIT` with `amount`, `dueHours` and `dueDate`; `FULL`; `MONTHLY`; the allowed `HOLD` option with `isDeposit` true and the deposit amount):

| Cabin type | Deposit NCL showed, both ships, 2 to 5 guests |
|---|---|
| Inside, Oceanview, Balcony, Club Balcony Suite | $50 per guest ($100, $150, $200, $250) on all 13 categories tested (IX, OX, BX, MX, M1, M2, M4, MB, O4, O5, OA, BB, BF, B4). NCL's $100 with its "2-For-1 Deposits" offer ("Lock-in this vacation today with half off deposits for every two guests on your reservation.", listed in the availability answers' `offerGroups`). Due within 74 to 76 hours. |
| Suite and Haven | Exactly 10% of the cruise fare (fare without taxes) on all 9 categories tested: Getaway HI $329.80 (fare $3,298), H2 $753.80, HG $394.70 (3 guests), HA $453.60 (4), H6 $528.50 (5); Aura SL $419.80, SJ $569.80, HE $659.80, H2 $2,289.80, H5 $1,007.60 (4), H6 $1,343.50 (5). No 2-For-1 halving. Due within 23 hours. |

Owner's decision (2026-10-28): standard cabins use NCL's daily per guest deposit from the price summaries the job already makes; Suite and Haven cabins use 10% of that cabin's cruise fare, labelled as NCL's rule (reading each category directly would add dozens of price summaries a day).

CruiseNext (https://www.ncl.com/cruise-deals/promotion-terms#cruisenext-credit, the terms page the price job already reads): a $250 credit is the full deposit for a stateroom up to a Club Balcony Suite, a partial deposit above that; sailings of 3 days or longer; one credit per stateroom, two when the booking qualifies for DoubleUp ("DoubleUp! promotion eligibility is based on redemption date and not on Credit purchase date"); 21 or older to buy and to use; transferable to another guest at no charge; new reservations only; not usable in partial values; added to the buyer's Latitudes account within 3 days after the sailing ends. NCL account sign-up: https://www.ncl.com/account-access/register (ncl.com/register redirects there).

Guest details: NCL's terms ask for the "full name as it appears on your passport as well as your date of birth", and a reservation can't be held without names. NCL's own guest form comes after `cabin/manage-cabin` (which holds a cabin), so it was not opened. List approved by the owner: every guest's first, middle (optional) and last name as on the passport or ID, date of birth, gender as on the ID, citizenship, Latitudes number if any; guest 1's email and mobile phone, and the Latitudes number when CruiseNext is chosen; the sender's name and email. Never card or passport numbers.

Florida resident rule (who must live in Florida): NCL doesn't publish it. Its US resident rate page (https://www.ncl.com/cruise-deals/residential-rates-florida) now redirects to the home page, and neither the terms nor the promotion terms mention resident rates. NCL's resident rate FAQ (seen on https://www.ncl.com/in/en/residents-florida, dated by its "opens on 1/7/2025") says: "The residency of the guests prompts the promotion. Proof of residency is required." and "If the spouse lives in a different state, the Resident Discount will not be applicable." It also says to "Verify your address on MyNCL". What this project has seen: the Florida price follows the address on the NCL account that is signed in (the owner's runner), and the discount comes off the fare of guests 1 and 2 (5.1.0). So the windows ask about the guests the discount applies to and leave the final word to NCL (see the 5.2.0 Make Selection notes).

## DoubleUp watch (5.2.0, 2026-10-28; replaced by the CruiseNext offer watch in 5.3.0)

Its GitHub issues were turned off in 6.0.0; the daily read of NCL's CruiseNext page stays for Make Selection.

- `tools/fetch_offers.py`, in the "refresh" job before the prices: 1 page load (GET https://www.ncl.com/cruise-deals/cruisenext through `fetch_prices.request(page=True)`: the address guard, tried once, no cookies). It finds the heading with "DoubleUp" and the offer paragraph right after it (NCL's text component next to its title component; never a footnote, never a paragraph more than 4,000 characters on or after the next heading). The page only counts as read if it carries NCL's CruiseNext credit terms ("per stateroom").
- Read on 2026-10-28: "Limited-Time Offer: DoubleUp!", "Book a Balcony and above stateroom on any sailing at least 90 days prior to sailing and apply TWO CruiseNext, CruiseNext Haven, CruiseNext Lite credits.*" (NCL changed the component on 2026-10-22). Types: Balcony, Club Balcony Suite, Suite, Haven. 90 days before sailing: Mar 13, 2027 (Getaway), Mar 16, 2027 (Aura). Older wordings it also reads: "ANY stateroom" and "at least 6 months in advance" (`min_months`). Wording it can't read: null with a warning, and the page offers one credit.
- `data/offers.json` (schema 1, `tools/check_offers.py`): `saved_at`, `checked_on` (Eastern), `source`, `read_ok`, `warnings`, `doubleup` (`listed`, `title`, `text`, `types`, `min_days`, `min_months`, `read_on`, `since`), `last_change` (`kind` started, appeared, ended or changed, `on`, old and new state, `marker`, `reported`). A page that can't be read keeps the previous `doubleup` with `read_ok` false and a warning; it never decides a change.
- Issues (main only, `issues: write` on the refresh job): when the state (listed and exact text) differs from the committed file's, or on the first run ("DoubleUp watch started", owner's choice, to test the alert on the owner's email and phone). The marker is a hash of the old state, the new state and the date the old state began: the same on every retry of one change, different for every change. The workflow searches all issues (open and closed) for the marker, opens one if none has it, then marks the change reported. If the search or the issue fails, the step only warns and the next run tries again. The issue starts with @DASatizabal so GitHub notifies the owner. Issue text: public NCL text and dates only.
- The issue opens before the files are committed. If the price fetch then fails, the offers file isn't committed; the next run sees the same change, finds the issue by its marker and only marks it reported.
- Branch runs fetch and check the file but never commit it or open issues. Timed runs that skip the price job skip this too, so it runs once a day.
- Tested 2026-10-28 with 1 live NCL page load (output to the scratchpad, nothing committed): read as above, Eastern date Oct 28 at 8:02 PM (UTC already Oct 29).

NCL calls per day, before and after 5.2.0 (counts from Oct 21 to 27: full sweeps of 141, light days of 76 or 77; Florida weekly):

| | Prices job | Counts | Florida (weekly) | Price watch and Make Selection |
|---|---|---|---|---|
| Before 5.2.0 | 26 | 141 or 76 to 77 | 22 on its day (122 while a discount lasts) | none |
| After 5.2.0 | 27 (26 + 1 CruiseNext page load) | unchanged | unchanged | 0 (they read the published data files) |

Per week: about 918 instead of 911, or 940 instead of 933 with the Florida light check.

## CruiseNext offer watch (5.3.0, 2026-11-07)

What went wrong: on 2026-11-06 NCL replaced "Limited-Time Offer: DoubleUp!" with "Limited-Time Offer: TripleUp!" ("Book a Balcony and above stateroom on any sailing at least 90 days prior to sailing and apply THREE CruiseNext, CruiseNext Haven, CruiseNext Lite credits.*"). The 5.2.0 watch only matched headings with "double up", so it saved "ended", opened "DoubleUp offer ended (Nov 6, 2026)" and Make Selection fell back to one credit. Owner's request 2026-11-07: watch any multi-credit offer, no new NCL calls (still the 1 daily page load).

- Headings: DoubleUp, TripleUp, QuadUp, QuadrupleUp, with or without "!", spaces or hyphens (`fetch_offers.MULTI`). The heading gives a number (2, 3, 4). The text gives one too: "apply TWO/THREE/FOUR ... CruiseNext ... credits", or digits. `credits` is saved only when both agree and it is 2 to 4; otherwise null with a warning (it contains "how many credits") and the page offers one credit, as with any wording it can't read.
- Safety net: a page with no known heading but an "apply TWO (or more) ... CruiseNext" sentence is unreadable (the state is kept with a warning, no issue), so a new offer name is never read as the offer ending again. An unknown heading with "apply ONE" is not a multi-credit offer.
- `data/offers.json` schema 2: `doubleup` renamed `multi_credit`, plus `name` (the heading's words, like "TripleUp!") and `credits`; `last_change` gets `old_name`, `old_credits`, `new_name`, `new_credits`. A change of name, credits or exact text is a change. New markers start `offer-`; a `doubleup-` marker carried from a schema 1 file stays valid. Schema 1 files are still read as the previous file (a listed schema 1 banner is DoubleUp, credits read again from its text). `tools/check_offers.py` requires schema 2 on the command line (the workflow checks each new file) and accepts schema 1 in the release check (`check(data)`, or `--any-schema`) until main has a schema 2 file.
- Issue titles: "CruiseNext offer watch started (date)", "CruiseNext offer appeared: TripleUp (date)", "CruiseNext offer ended: TripleUp (date)", "CruiseNext offer changed: DoubleUp to TripleUp (date)", "CruiseNext offer changed: TripleUp, 3 to 4 credits (date)", "CruiseNext offer text changed: TripleUp (date)". The body shows the old and new name, text and credits, any warning, and what the page will offer.
- One-time fix (owner's rule 2026-11-07, `ONE_TIME_FIX` in `tools/fetch_offers.py`): main's committed file is schema 1 and says DoubleUp ended on 2026-11-06. Only when the previous file is schema 1, its `doubleup.listed` is false and its `last_change` is exactly kind "ended" on 2026-11-06 with the old DoubleUp text, and today's page shows a multi-credit offer other than that same DoubleUp, the old state is taken as DoubleUp (2 credits) and the change is "changed": "CruiseNext offer changed: DoubleUp to TripleUp (date of that run)". Any other schema 1 "ended" is handled normally (the same DoubleUp back is "appeared"). **Remove `ONE_TIME_FIX`, `one_time_fix()` and their tests once main has a schema 2 `data/offers.json`** (after the first refresh on main after the merge).
- The wrong issue "DoubleUp offer ended (Nov 6, 2026)" was commented on (it was TripleUp replacing DoubleUp) and closed on 2026-11-07.
- Make Selection: one up to N credits, N the offer's `credits`, with the same rules as before (listed, read at most 3 days ago, the cabin's type, early enough before sailing; anything unread allows one). The choices are "One of David's CruiseNext credits", "Two of ... (NCL's TripleUp offer)", "Three of ...". David's explainer keeps his words, with the offer's sentence built from the file: "On a Balcony or higher cabin, while NCL's TripleUp offer is running, you can use up to three: $750 toward your cruise for $375." (for two: "you can use two: $500 ..."); the sentence is left out when no offer is listed. The note: "If NCL ends its TripleUp offer before the booking is made, only one credit can be used." A schema 1 file still gives DoubleUp's two.
- NCL's fine print (owner's request 2026-11-07): the CruiseNext terms footnote on the same page still said "Two Credits (regardless of type) can be applied per stateroom when reservation qualifies for DoubleUp!" while the banner said THREE. So the 3 credit choice carries one line under it: "NCL's fine print still mentions two credits. David will confirm the third with NCL before booking." (the 4 credit choice: "the third and fourth"). Not on the 1 or 2 credit choices. The watch doesn't read the footnote, so the line shows whenever the offer allows more than 2; remove it once NCL's footnote matches the banner.
- The booking request carries `deposit_choice` "credit1" to "credit4", `credits` and `credit_offer` (the offer's name, null for one credit). The Worker (`tools/family-alerts/worker.js`) accepts up to 4, refuses `credits` that don't match the choice, and writes "Three of David's CruiseNext credits, NCL's TripleUp offer ($750 toward the cruise, pay David $375)". A request without `credit_offer` (a 5.2.0 page) is DoubleUp. The Worker has to be redeployed before the page is merged.
- Tests: `tools/test_tools.py` (NCL's real TripleUp markup saved 2026-11-07, every heading form, a heading and text that disagree, no number, unknown headings, schema 1 files, the one-time fix and every case where it must not apply, the format check), `tools/page_test.py` (one, two and three credits at 360 px, a schema 1 file, TripleUp on an Inside cabin, credits not read, the request to a stand-in Worker), the Worker tests (three credits, credits that don't match the choice).

## Payment data (5.2.0, prices schema 4, 2026-10-28)

For Make Selection: the deposit, what's left and when it's due. Read from the price summaries and availability answers the price job already makes, so no extra NCL calls (still 26 in `fetch_prices.py`).

- Each price summary's `staterooms[0].paymentOptions`: `DEPOSIT` (`amount`, `dueHours`) and `FULL` (`dueDate`, the final payment date). The `HOLD` payment option (the allowed exception in the hold guard) is never used, not even its amount. Stored on each entry of `price_summaries` as `deposit`, `deposit_due_hours`, `final_payment_due`, so a party size that fails keeps yesterday's deposit with yesterday's prices.
- Per ship, `payment`: `source`, `final_payment_due` (the earliest date if today's summaries disagree, with a warning; the previous run's with a warning if none has one; else null with a warning), `standard_deposit_per_guest` and `standard_deposit_checked_at` (Inside to Club Balcony Suite, the deposit divided by the guests, the same in every such summary of that ship today; the previous run's within 3 days if no such summary today; null with a warning if they differ or none is found), `by_guests["2".."5"]` (`deposit`, `deposit_type`, `deposit_category`, `due_hours`, `as_of`, `why`; deposit null only with a `why` and a warning), `deposit_offer` (NCL's offer from the availability answers, any offer whose code or title mentions a deposit, exactly as NCL words it, with `checked_at`; null when not listed; informational only).
- Top level, `deposit_rules`: `percent_of_fare` 10 for `suite_haven_types` SUITE and HAVEN (owner's decision 2026-10-28: NCL's rule, labelled as such on the page), `confirmed_on`, `confirmed_by`, `source` (NCL's payment and deposit timetable). Confirmed on every run that has a Suite or Haven price summary (the Aura at 5 guests is a Haven today; a summary's cruise fare x 10% must equal its deposit within 1 cent). A mismatch leaves the rule null with a "Deposits:" warning until a later check matches; with no such summary the previous rule is kept; the first schema 4 run without one uses the 2026-10-28 research.
- `checks.deposits`: one entry per deposit read today (`rule` "same deposit per guest" or "10% of the cruise fare", `deposit`, `expected`, `ok`). A failed check is logged and never stops the run; `tools/check_prices.py` makes sure the number it checks is then null.
- The run page shows a notice per ship: "Deposits Getaway: $50 per guest up to Club Balcony Suite, Suite and Haven 10% of the fare, final payment 2027-02-11, offer: 2-For-1 Deposits".
- What Make Selection will use: standard cabins, `standard_deposit_per_guest` x guests; Suite and Haven, `percent_of_fare` x that cabin's cruise fare (`cabin_total` minus taxes); the balance due by `final_payment_due`. Empty numbers are shown as not found, never guessed.
- Release check: the committed file stays schema 3 until the first refresh on main after the merge, so `check_release.py` accepts schema 3 (checked as before, without the payment data); every new file must be schema 4.
- Tests: whole runs of `fetch_prices.py` against a stand-in for NCL in `tools/test_tools.py` (24 calls through `request()` plus 2 terms pages, as before; a failed party size; kept schema 3 prices; a Haven deposit that isn't 10%; per guest deposits that differ; no DEPOSIT option; final payment dates that differ; no deposit offer), and NCL's saved Getaway B4 answer for 4 guests (deposit $200 in 74 hours, final payment Feb 11, 2027). Not run live yet: a live check of the new code is 26 NCL calls and waits for the owner's OK.

## Make Selection (5.2.0, 2026-10-28)

To do item 2, built on the plan the owner approved on 2026-10-28. A "Make Selection" button under each card's total once a cabin is chosen and every kid's age is set (hidden from that card's sail date, Eastern). It opens a window (an HTML dialog that scrolls inside itself; at 360 px on a phone there is no sideways scrolling):

1. **Your selection:** the option, each ship with its dates, cabin type, the description shown on the page (and NCL's code, Guarantee text), the Free at Sea choices per ship, the party with kids' ages on Jun 11, 2027, the prepay switch and the page's Florida switch.
2. **Florida resident rate:** "Are guest 1 and guest 2 Florida residents?" (owner-approved wording, see "Research for 5.2.0"), Yes and No, nothing selected, required. The answer sets the Florida discount in the window (the same `cost()` with the answer instead of the page switch). The window says so when the answer differs from the page switch, and says the price is the same either way when NCL offers no Florida discount on the selection. Yes asks for "Guest 1's Florida home address" (street, city, state prefilled FL, 5 digit ZIP), sent only in the email to David. A note says NCL asks for proof of residency and David confirms with NCL.
3. **Price, deposit and balance** (shown once the Florida question is answered):
   - The same lines and Total as the card (owner's change 2026-10-29, after testing; it replaces "Price without gratuities" and the "Not in this price" list): cruise fare, taxes, fees and port expenses, the Florida resident rate line, Free at Sea Plus when on, service charges when prepaid, Unlimited Open Bar, Specialty Dining, the gratuities subtotal, the Total (`cost().now` with the window's Florida answer), and with Prepay gratuities off the onboard service charge line below the Total with "Can be removed at Guest Services." under it. Missing amounts are listed as on the card.
   - The deposit, one choice per booking, nothing preselected: NCL's deposit, one of David's CruiseNext credits, or two (only when DoubleUp allows it). The owner's explainer is shown once, word for word, under the first booking's "How to pay the deposit" heading, above the choices (owner's change 2026-10-29).
     - NCL's deposit, Inside to Club Balcony Suite: `payment.standard_deposit_per_guest` x guests, with the hours to pay it from today's summary for that party size when it is the same kind of cabin, and NCL's deposit offer in NCL's words ("Includes NCL's 2-For-1 Deposits offer: ...").
     - Suite and Haven: `deposit_rules.percent_of_fare` (10, NCL's rule, labelled as such) x the cruise fare after any Florida discount, rounded to cents.
     - Missing (a schema 3 file, a null number, no tax split for a Suite or Haven): "NCL's deposit (not found on NCL today; David will confirm it)", and the amounts that depend on it say "David will confirm". Never guessed.
   - Credits: $250 each toward the cruise, $125 each to David. Up to a Club Balcony Suite the credit is the whole deposit ($0 due at booking). Suite and Haven: "Rest of NCL's deposit, due at booking" = deposit minus the credits (never below $0).
   - (5.3.0: up to the offer's number of credits, see "CruiseNext offer watch".) Two credits only when `data/offers.json` lists DoubleUp, was read (`read_on`) at most 3 days ago (Eastern dates), its `types` include the cabin's NCL type, and today (Eastern) is on or before the sail date minus `min_days` (or `min_months`). Anything unread or missing allows one credit. A note says only one credit can be used if NCL ends DoubleUp before the booking.
   - Balance = the Total minus credits minus what is paid at booking (so it includes the Free at Sea gratuities and Plus, which NCL adds to the booking, and service charges only when prepaid), "due by" `payment.final_payment_due` (Feb 11, 2027 Getaway, Feb 14, 2027 Aura). After that date the whole price is due at booking.
   - 8 nights: two bookings, each with its own price, deposit choice, credits and balance with its own date, then "Both bookings together".
   - "Prices can change until NCL confirms the booking." at the top, under the math and above Send.
4. **CruiseNext steps** (when a credit is chosen): guest 1 (21 or older) creates a free NCL account at https://www.ncl.com/account-access/register for a Latitudes number; enter it and send; David moves the credit through cruisenext@ncl.com; then the booking is made (new bookings only, so it waits for the credit). Until Nov 26, 2026 (Eastern): "David's credits reach his NCL account within 3 days after his cruise ends on Nov 23, 2026, so a CruiseNext request can't be completed before about Nov 26, 2026." Guest 1's Latitudes number becomes required, and guest 1 must be 21 today.
5. **Guest details** in NCL's order: first, middle (optional) and last name as on the passport or ID, date of birth (an adult must be 21 or older on Jun 11, 2027; a kid's must give the age chosen on the page), gender as on the ID, citizenship, Latitudes number (optional, digits); guest 1 also email and mobile phone. Never passport or card numbers.
6. **Who is sending:** "I'm guest 1", or name and email.
7. **Send:** Turnstile, then POST `FAMILY_API + "/booking"` with the selection, the window's amounts, the guests, guest 1's contact, the Florida answer and address, and the sender (5.2.0 part B builds the Worker and the emails: David gets everything, the sender a copy without the other guests' dates of birth or Latitudes numbers). Until part B sets `FAMILY_API` and `TURNSTILE_SITE_KEY`, Send checks every field and says nothing was sent.

Nothing typed in the window is saved: it isn't part of the saved choices (`cruise-decision-guide-v5`), the form has autocomplete off, and closing the window empties it. The page reads `data/offers.json` when present (a 404 is fine: one credit). No NCL calls.

Tests (`tools/page_test.py`, Chromium at 360 px): every card's button, the window's text, NCL's deposit and the 2-For-1 line, one and two credits, DoubleUp read 4 days ago, ended, an Inside cabin and no file, a Haven deposit (10% of the fare, the rest of the deposit after a credit), the Florida answer overriding the switch both ways and with no discount, 8 nights with 4 guests and the totals, a kid's date of birth that doesn't match, sending to a stand-in Worker with a stand-in Turnstile (the request, nothing saved in the browser), no Worker yet, a schema 3 price file, and no button until every kid's age is set. Cloudflare's Turnstile script is never loaded in the test.

## Option tiles and list prices (5.2.0, 2026-10-29)

Owner's request (2026-10-29), before part B, so the price watch buttons land in the new layout. Page only, no NCL calls, no data file change.

- **Option tiles:** after "Who is in the cabin" and "Florida resident rate and gratuities", the three options are compact tiles: the option label, the ship(s), dates and nights, the port chips, and for the Aura (Options 2 and 3) the maiden voyage badge, the christening note and the video link. One row from 760 px wide, stacked on a phone.
- Each tile is an on/off button (a `button` with `aria-pressed` inside the tile; a tap anywhere on the tile but the video link toggles it; the keyboard focus stays on the tile). Selected: teal border and background, a check box with a tick and "Selected"; not selected: an empty box and "Tap to compare". Any one, two or all three can be selected.
- First visit: nothing selected, and "Pick one or more options to compare." under the tiles. Choices saved before 5.2.0 have no tiles, so those visitors see the same.
- Remembered: the selection is saved as `compare` (the option keys G, A, 8 in tile order) with the other saved choices (`cruise-decision-guide-v5`, browser storage on the visitor's device), so a return visit shows what was picked last, including nothing.
- **Selected options:** below the tiles, the full card of each selected option, always in tile order (selecting 8 nights first still shows Option 1 before it): the Free at Sea switches and blurbs, the cabin list, the total breakdown, Make Selection and Day by day. The 8 night card keeps its same or different cabins toggle and both ship pickers, and now has a Day by day for each ship. The card heads keep the option label, ship and dates. Inside each card the Free at Sea switches come first, then the cabin type buttons, then the cabin list (owner's order, 2026-10-29), with a line above the cabin type buttons and a larger list title (0.9rem); on the 8 night card both ships' Free at Sea sets come first, then the same or different toggle, the cabin type buttons (same cabin mode only), the note and the two lists (a line above the Aura list). The "Cabin type" panel at the top is gone: the buttons are in every card, so the type can be changed next to the list, and one choice still applies to every card. A card that can't show the type (not offered or not available) still shows the buttons. On a phone, when a tapped cabin type, cabin or toggle changes the height of a card above it, the page scrolls by the difference so the tapped button stays where it was on screen. The teal border marks the Option 2 card (the Aura, the option most of the family is choosing; owner's request 2026-10-29, no text on the page), no longer the 8 night card. Side by side from 760 px (two columns; three from 1000 px), one card at most 40rem wide and centered; stacked on a phone. The 8 night explainer and the full tables follow, as before.
- **Cabin list prices:** this replaces the owner's earlier "not to port" note about the Joy page's full total list prices. Every cabin price in the lists (each card's list, both 8 night pickers, the different cabins dropdowns and the full tables) is the cabin's total for the whole cabin with the current choices: the party, the Free at Sea switches, Free at Sea Plus, the Florida discount, and service charges only when Prepay gratuities is on. It is worked out by the same `cost()` as the card, so it always equals the card's Total for that cabin (`listPrice()` in `index.html`). The 8 night pickers show the 8 night total: that cabin plus the cabin chosen on the other ship, so the price tapped is the Total the card then shows. Lists are cheapest first by that price, and the default cabin is the cheapest by it (it differs from NCL's order only when a Florida discount differs by cabin). Labels, under each list title: "Each price is the cabin total for 2 guests with your choices, the same as the Total below.", "Each price is the 8 night total with your choices: this cabin plus the cabin chosen on the other ship, the same as the Total below.", and on the full tables "... the same as the Total on the Option 1 card." (Option 2 for the Aura). The full tables also show the per person amount of that total. Until every kid's age is set the cards show no total, so the lists show NCL's fare with taxes and say so ("Each price is NCL's fare with taxes for 3 guests. Choose every kid's age above to see each cabin's total with your choices.").
- **Service charge line:** the "+ $X service charges paid onboard (can be removed at Guest Services)" line under the big total is gone. With Prepay gratuities off, the breakdown has the service charge line directly below the Total line: "Service charges (crew gratuities) (paid onboard, not in the total): 2 guests x $20 x 3 nights" with "$120 onboard" on the right, and "Can be removed at Guest Services." under it in smaller text. The 8 night card has one line per ship ("Getaway service charges (crew gratuities) (paid onboard, not in the total): 2 guests x $20 x 3 nights", then the Aura's) and the note once under them. With Prepay gratuities on, the line stays in the breakdown, inside the total, as before. Notes such as "(under 3: no charge)" stay on the line.

Tests (`tools/page_test.py`, Chromium): the tiles at 360 px and 1280 px (nothing selected and the prompt on the first visit, each tile's content, one row or stacked, the page order, two and three selected in tile order, side by side or stacked, the video link not toggling, the keyboard, remembered on reload, none selected remembered, no sideways scrolling); list prices equal to the card's Total for 13,032 prices in 144 combinations (2 adults; 2 adults and kids 15 and 7; 1 adult and kids 10 and 2; five Free at Sea sets and one mixed; prepay on and off; the Florida switch on and off with a discount on some cabins; same and different cabins), every list cheapest first, the Florida discount in the list price, the labels, and the lists before a kid's age is set; the service charge line in both prepay states (its text and numbers, directly below the Total, the small note, nothing above the Total when off, inside the total when on). Every other check starts with all three tiles selected.

## Family price watch and booking emails (5.2.0, 2026-10-29)

The price watch was turned off in 6.0.0 ("Alerts off and NCL's new fares (6.0.0)"); the booking emails stay. What follows is how it worked.

To do item 1 and the sending part of Make Selection, built on the plan the owner approved on 2026-10-28. No NCL calls: the Worker reads only the published data files.

**Pieces** (setup steps: `tools/family-alerts/README.md`):
- Cloudflare Worker `cruise-family-alerts` (`tools/family-alerts/worker.js`), a new Worker, not the Deck Finder Worker and not `cruise-refresh-trigger`. It answers only requests whose Origin is `https://dasatizabal.github.io` (403 otherwise), plus `https://raw.githack.com` while `TEST_ORIGIN` is set for testing from a preview. `GET /` returns a short message.
- D1 database `cruise-family-alerts` (binding `DB`). The Worker creates its tables (`watches`, `tokens`) on first use, so setup only creates the database.
- Cloudflare Turnstile widget `cruise family` (hostnames `dasatizabal.github.io`, and `raw.githack.com` until the merge). `/watch` and `/booking` verify the token with Cloudflare and check the hostname it was solved on.
- Apps Script `Cruise family mail` (`tools/family-alerts/apps-script/Code.gs`), a web app run as the owner. It refuses any request without the shared secret, sends "owner" mail to the account it runs as (so the owner's address is in no file and no setting), checks `MailApp.getRemainingDailyQuota()` (100 a day on a free Gmail account) and keeps 20 sends a day for booking requests, sends a booking request whole or not at all, and logs nothing.
- Secrets live only in the Worker (`TURNSTILE_SECRET`, `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`) and the Apps Script's Script Properties (`SHARED_SECRET`). The page has only the Worker's address (`FAMILY_API`) and the public Turnstile site key.

**Price watch** (under each card's total once every kid's age is set, next to Make Selection). A watch is one cabin on one ship at the party size on the page, as in the plan the owner approved on 2026-10-29: "Watch this price" on the 3 and 5 night cards, and "Watch the Getaway cabin price" and "Watch the Aura cabin price" on the 8 night card. (The first test version watched both 8 night cabins added together and had no choices; the owner's test found the missing choices. Its tables are replaced when the new Worker first runs, so test watches from it are gone.)
- The window shows the cabin and the party size, asks "Are you a Florida resident?" (Yes or No, nothing selected, required; owner's wording; it only decides which price is watched) and shows the price watched today, for the cabin and per guest. The person's choices: "Email me when the price drops by at least this much per guest (dollars)" (a whole number from $1 to $1,000, $20 when the window opens, with the amount for the cabin under it), "Tell me when only a few cabins are left (fewer than 10 for N guests)" (ticked; unticked and greyed out for a Guarantee cabin, since NCL doesn't show how many are left), "Tell me if it sells out for N guests" (ticked), and "How often": "As soon as it happens (prices are checked twice a day)" (chosen) or "At most once a day, in the morning" (owner's choice C, 2026-10-29). Then the email address, Turnstile, and POST `/watch` with the option, ship, cabin code, party size, Florida answer, the choices, the email and the page address (the links in the emails go back to it).
- The price watched is NCL's cabin price for the party (`cabin_total`: fare with taxes, fees and port expenses) minus that cabin's own Florida discount on guests 1 and 2 when the answer is Yes (the page's rules: the check at most 15 days old, $1 or more per guest, never more than the fare), before gratuities and Free at Sea extras. The Worker works it out from the published files itself; `tools/page_test.py` checks that the page's window shows the same number as the Worker's code.
- The Worker refuses a cabin that isn't on NCL's list or isn't available for the party, stores the watch unconfirmed and emails "Confirm your cruise price watch" with a link (`#confirm=`) and a "see or stop your price watches" link (`#manage=`). Limits per email address: 10 watches (started, or waiting for their link), 3 waiting for their link in 24 hours. A watch whose link isn't opened within 48 hours is deleted. Confirming a second watch on the same cabin (same ship, cabin, party size and Florida answer) keeps the first watch and its price, with the new choices. If the email can't be sent, nothing is kept.
- Checks: cron `30 12 * * *` and `30 17 * * *` UTC (after the price refresh at 10:20 and 15:05 and the counts). Each watch is checked once per new `prices.json` or `counts.json` (by their `saved_at`), and never on a party size NCL didn't update that day (`party_sizes[g].updated` false). "At most once a day" watches are checked only on the first check of each Eastern day (the morning one); one whose email couldn't be sent is tried again on the next check. Emails, one per address per check with every watch that has news:
  - Price drop: the price watched minus today's price is at least the chosen amount per guest times the party size. The new price becomes the price watched (a rise and a fall back to it is not news).
  - Few left (when ticked): fewer than 10 cabins of that category for the party (`counts.json` at most 7 days old, reliable counts, never Guarantee cabins), once per watch.
  - No longer available for the party (when ticked; NCL's reason), once per watch; the watch stays on.
  - An email that can't be sent (Gmail's limit, the Apps Script down) is not marked as sent, its links are removed, and the next check tries again.
- Every alert email has a link to stop that watch (`#unsubscribe=`) and one to see or stop all of them (`#manage=`). New links are made for each email; every link keeps working until its watch is stopped.
- Links: random 32 byte tokens (43 characters); only their SHA-256 is stored. The page opens a window for a link, removes the token from the address bar (`history.replaceState`), and posts it to the Worker, so the token never reaches GitHub Pages' or githack's logs and an email scanner opening the link changes nothing.
- From Jun 11, 2027 (Eastern) every check deletes every watch and token, and new watches are refused. A stopped watch is deleted at once; an address with no watches left loses its manage links.
- Stored per watch: the email address (lowercase), option, ship, cabin code, party size, Florida answer, the choices (drop per guest, few left, sold out, how often), a description (option, ship, dates, cabin), the page address, the first, watched and latest prices, dates, and whether the few left and sold out emails were sent. No names.

**Booking requests** (Make Selection's Send): the page sends each booking's price lines exactly as the window shows them (label and amount as text), its Total, and the onboard service charge line; the Worker puts them in both emails in that order with "Can be removed at Guest Services." under the onboard line. The Worker checks every field (types, lengths, the option's number of bookings, guests in NCL's order, dates, emails, Latitudes numbers as digits), verifies Turnstile, and sends two emails through the Apps Script: to David everything (reply-to the sender), to the sender a copy without any date of birth or Latitudes number (guest 1's Florida address, email and phone only when the sender is guest 1). Both say "Prices can change until NCL confirms the booking." The request is never stored (no table for it) and never logged; an error never logs its text, which could quote what was sent. If David's email can't be sent, the page says nothing was sent.

**Logs:** counts and fixed words only ("checks: 3 watches to check, 0 skipped ..., 1 emails sent, 0 alerts waiting for the next run"). The tests check that no email address, name, token or booking text reaches them.

**Testing from the preview:** `TEST_ORIGIN = "https://raw.githack.com"` in `worker.js` lets a raw.githack.com preview pinned to a commit (`https://raw.githack.com/DASatizabal/cruise-cabin-comparison/<commit>/index.html`) call the Worker, and the Turnstile widget lists raw.githack.com. `tools/check_release.py` fails while `TEST_ORIGIN` is not empty, so the branch's Release check is red on purpose until it is set to `""` (and pasted into the Worker again) before merging; raw.githack.com then comes off the Turnstile widget. Done on 2026-10-29 after the owner's tests passed (a watch, an 8 night watch on one ship, and a Make Selection request, every email received); the test watches were deleted from D1 before the new code went in, and the preview tags were deleted.

**Tests:** `node --test "tools/family-alerts/test/*.test.mjs"` (28 tests, with the drop amount, the ticks, once a day, one ship of 8 nights, a Guarantee cabin and the old tables replaced: a stand-in for D1 with node:sqlite, for the data files, Turnstile and the Apps Script; the test fails on any other address) and `tools/page_test.py` (the window and the links at 360 px with a stand-in Worker; the page's price watched against the Worker's code run with node). The release check workflow runs the Node tests on Node 24.

NCL calls per day: unchanged by this part (27 in the price job, counts as before). The Worker and the page read the published data files.

## Solo travelers (5.4.0, 2026-11-15)

Owner's request: add party size 1 (1 adult in a cabin) to the page, on branch `solo-traveler-5.4.0`, built one item at a time with the owner's OK, merged only after the owner approves. This replaces, for 1 guest only, "Guests" (2 to 5) in "Decisions (owner answers)", decision 9 of "Decisions (2026-10-07)" and decision 5 of the second set ("Hide Solo and Studio"). For 2 to 5 guests they stay as they were.

What the owner already knew about NCL solo travel (not researched again): a regular cabin for 1 guest has NCL's single supplement built into the fare; solo categories T1 (Solo Studio), IT (Solo Inside), OT (Solo Oceanview) and BT (Solo Balcony) are priced for one with no supplement, and aren't always cheaper; the Studio Lounge is for Solo Studio guests only (NCL's fine print); anyone under 21 must share the stateroom (or a connecting or adjoining one) with a guest 21 or older, except US or Canadian military aged 18 to 20 with a verified ID.me account, so a solo party here is 1 adult (a kid's own connecting cabin is a phone booking with NCL, out of scope); Latitudes Rewards gives 1 point per night per person, even at a double fare; deposits for a single guest may differ from the per guest rule, so only NCL's own 1 guest answer counts.

### Probe (2026-11-15, cloud session, 8 NCL calls approved by the owner)

Calls through `fetch_prices.request()` (address guard, `hold_signal()` on every answer, `HOLD_IN_RESPONSE` on the two cabin calls), 2 seconds apart, retries off, NCL's ids from that morning's `data/prices.json`, output to the scratch folder, nothing committed: 2 availability calls at 1 guest, 4 price summaries at 1 guest (Getaway IT and IF, Aura T1 and IF, default Free at Sea codes), cabin/availability at 1 guest for Aura I4 and Getaway IT. 8 calls sent, no hold signal (only the allowed HOLD payment option note, once per price summary). Trimmed answers are in `tools/test_data/*_1_2026-11-15.json` (the HOLD option's due date and every cabin number replaced with "REMOVED"; the em dashes in NCL's own descriptions, 16 in each availability answer, replaced with a plain hyphen, because no tracked file may hold an em dash and `test_no_em_dashes` checks every tracked file; no test reads that text; searched for "@", "reservation", "latitudes", "cookie", "session" and "token": only NCL's public wording "guests on the reservation" and "on your reservation" in the availability answers).

- Solo cabins for 1 guest (cabin total with taxes): Getaway T1 $539, IT $509, OT $569, BT $639; Aura T1 $2,089, BT $3,109, IT and OT sold out. Compared with the cheapest regular non-Guarantee cabin of the type for 1 guest: Getaway IT $39 less than IF, OT $39 less than OB, BT $89 less than BF; Aura BT $9 less than BF; T1 $9 less than the cheapest regular Inside on both ships. The Getaway's Guarantee Inside IX for 1 guest was $508, $1 less than Solo Inside.
- Single supplement: on every regular category of both ships (32 each), the fare for 1 guest was exactly twice the per guest fare for 2 guests; taxes are for one guest only. NCL's price summary titles the fare line "Free 2nd Guest" (its DISC50 offer, listed under More Offers). Against half the 2 guest cabin price (with taxes) that is 54% to 96% more on the Getaway and 85% to 99% on the Aura; cheapest regular cabins: Getaway IF $548 (+$199, 57%), OB $608 (+$229), BF $728 (+$289), MB $828 (+$339), HI $3,448 (+$1,649, 92%); Aura IF $2,098 (+$969, 86%), OB $2,258, BF $3,118, MB $3,698, SL $4,218, HE $6,758 (+$3,299, 95%). So the page never states a fixed percentage.
- Taxes per guest at 1 guest: $150 Getaway, $160 Aura, the same as at 2 to 5 guests. Free at Sea lines: Open Bar $96 and Specialty Dining - 1 Meal $20 (Getaway), $160 and Specialty Dining - 2 Meals $40 (Aura), the same per guest amounts as the age test. Formula check held on all four (Getaway IT 509 + 96 + 20 = 625, IF 548 + 116 = 664; Aura T1 2,089 + 200 = 2,289, IF 2,098 + 200 = 2,298). So the page's Free at Sea logic needs no change at 1 guest.
- Deposits: $50, due within 84 hours, on all four (solo and regular Inside, Solo Studio, both ships); final payment Feb 11, 2027 (Getaway) and Feb 14, 2027 (Aura). Offers listed at 1 guest: Free at Sea ALL4CHO (default, Studio, Inside, Oceanview, Balcony, Club Balcony Suite), CHOALL4M (default, Suite and Haven), BVSXIN, DISXIN, INTSHO, HSBVSXIN, HSDISXIN, HSINTSHO; More Offers 2-For-1 Deposits ("Lock-in this vacation today with half off deposits for every two guests on your reservation."), Risk-Free Cancellation, Free 2nd Guest (DISC50). No Kids Sail Free.
- Cabin counts: Aura I4 at 1 guest returned only I4 cabins, 64 (Mid 60, Forward 4), no deck list cut off at 15; its 2 guest count was 65, checked the day before (Nov 14). Not an exact match, but a 1 cabin difference in a day is ordinary selling, and the answer held only I4, so the owner chose to reuse the 2 guest counts for regular cabins at 1 guest. Getaway IT at 1 guest: the location totals (382) include every pricier Inside cabin, so they can't be used for a solo count; IT's own cabins are listed first on each deck (cheapest first): Mid deck 5: 1, Forward deck 9: 2, Forward deck 5: 7, 10 in all. Two of those decks list the full 15 cabins, but with pricier codes after the IT cabins, so every IT cabin there is listed.

### Owner's decisions (2026-11-15)

1. Regular cabins at 1 guest reuse their 2 guest count (above).
2. Solo counts: one cabin/availability call per solo category at 1 guest, counted from its own cabin list. A deck is unreliable when its list is full (15) and ends with the solo code (more could be hidden), or when any non-solo code comes before the solo code in that deck's list. Solo Studio (T1) is the only category in its type, so it is counted from its call's location totals as usual, with no list limit. At most 8 calls on full sweep days.
3. Deposits at 1 guest: the $50 per guest rule for Inside to Club Balcony Suite (and the solo cabins), as at 2 to 5 guests, while NCL's 1 guest summaries show it; Suite and Haven at 1 guest: "David will confirm" until a 1 guest Suite or Haven summary confirms the 10% rule (`deposit_rules.one_guest_confirmed_on`).
4. The comparison line on each card at 1 guest adds "A Guarantee [type] is $X less, but NCL picks the cabin location." when a Guarantee cabin of the type is cheaper than the solo one.
5. The "Sailing solo" note gives no fixed percentage: a regular cabin for 1 guest includes NCL's single supplement ("today NCL charges the fare for two guests, which NCL calls "Free 2nd Guest"", shown only while `single_supplement` says every regular category matches), with taxes for one guest only.
6. Party size 1 never fails the run and never stops the 2 to 5 guest prices (item 1, below).
7. No branch runs and no manual workflow run: after the offline tests, one local live run of the new `fetch_prices.py` (33 calls) and `fetch_counts.py` for the 1 guest solo categories only, output to the scratch folder, nothing committed. The first daily refresh on main after the merge does the real update.
8. The page holds the adult counter at 2 ("Prices for 1 guest show after the next daily refresh.") whenever `party_sizes["1"]` has no usable prices (missing, or not checked), and the Worker has the same guard.

### Item 1: prices data (schema 5)

- `tools/fetch_prices.py`: `GUEST_COUNTS` [1, 2, 3, 4, 5], `MAIN_COUNTS` [2, 3, 4, 5]. At 1 guest: 1 availability call per ship, a price summary for the cheapest regular category (solo left out, Guarantee in, the 2 to 5 guest rule) and one for the cheapest available solo category (skipped, not a failure, when none is available), each with its formula check, `kind` "regular" or "solo" on the summary and the formula entry. Then `one_guest_checks()`: each 1 guest summary's tax line equals the ship's taxes per guest (still read from the 2 to 5 guest summaries) and its Open Bar and Specialty Dining per guest equal the age test's (`checks.one_guest`); a mismatch fails party size 1 only, because the page works out 1 guest's total from those amounts. A null amount (not found today) is not compared.
- Party size 1 never fails the run: a failure keeps the previous 1 guest prices (both kept summaries by kind, their formula checks, deposits) when they are at most 3 days old, else every cabin's 1 guest entry is unavailable with the reason "Not checked today", `party_sizes["1"]` is `{"updated": false, "checked": false, "as_of": null, "why": ...}` and a warning "<Ship>: prices for 1 guest not checked today (...); 1 guest left out". Every `party_sizes` entry has `checked`. The first run after the merge has no 1 guest prices to keep (schema 4 previous file), so a 1 guest failure that day is "not checked".
- Reading `price_summaries` by party size: only `fetch_prices.py`'s kept prices fallback does (the page and the Worker never read it). Party size 1 keeps every kept 1 guest summary by its kind; 2 to 5 guests keep their own party size's regular summary. Tested.
- Payment: `payment_info()` checks the 2 to 5 guest deposits exactly as before (the 1 guest ones are never in the "same deposit per guest" check, so a different deposit for one guest can't empty the $50 per guest). 1 guest: `by_guests["1"]` (regular), `solo_1_guest`, `standard_deposit_1_guest_ok` (checks rule "same deposit per guest at 1 guest"), `deposit_offer_1_guest`; a 1 guest Suite or Haven summary is checked as "10% of the cruise fare at 1 guest" and sets or empties `deposit_rules.one_guest_confirmed_on`, never the 2 to 5 guest rule. The final payment date comes from the 2 to 5 guest summaries.
- `single_supplement()` per sailing (`rule`, `categories`, `matching`, `all_match`, `ncl_fare_line`, `as_of`), null without 1 guest prices or NCL's tax line. Fares are `price_pp` minus taxes, matched within $1.
- Reasons say "1 guest" in the singular ("Not available for 1 guest").
- `tools/check_prices.py` checks schema 5 (the 1 guest rules above); the release check accepts the committed schema 4 file (party sizes 2 to 5, checked as before) until the first refresh on main after the merge. The schema 3 allowance is gone.

NCL calls per day, prices job: before 27 (`fetch_prices.py` 26, CruiseNext page 1), after 33 (32 + 1; 32 or 31 when a ship has no solo cabin available). Per week: 189 before, 231 after. Counts and Florida: see item 2 and item 3.

Page test note (2026-11-15): `tools/page_test.py` fails 4 checks on an untouched main as well (the deposit is now "due within 90 hours" in today's data where the test expects a fixed number, its "schema 3 file" copy is a schema 4 file now, and a 404 on one test site). They are test data that aged, not page bugs; fixed with the page work (item 4).

Release check lesson (2026-11-15): commit 62da33d failed on GitHub because the saved availability answers held NCL's em dashes. `test_tools.py` passed locally only because `test_no_em_dashes` reads tracked files (`git ls-files`) and the new files weren't staged yet. From then on the full tests run after staging new files and before every commit.

### Item 2: cabin counts at 1 guest

- `tools/fetch_counts.py`: solo categories (T1, IT, OT, BT) open for 1 guest in today's prices get one cabin/availability call each at 1 guest, on full sweep days and, by the light rule (owner's answer), on light days when their last reliable count was under 15. Solo Studio (T1, alone in its type) is its call's location totals. IT, OT and BT are their own cabins in the call's deck lists (cheapest first), with the owner's deck rules: unreliable when a deck's list is full (15) and ends with the solo code, or when any other code comes before a solo cabin; also when the call shows another broad type's code, or no cabin of the code is listed. Their `open_decks` and `open_locations` come from that call (solo cabins have no 2 guest call).
- Regular categories at 1 guest: `by_guests["1"]` is a copy of `by_guests["2"]` with `"same_as": "2"` (decision 1 above), no call. Copies are not listed again in `unreliable`.
- No 1 guest counts on a ship whose prices have no usable 1 guest prices (schema 4, or `party_sizes["1"].checked` false).
- `--guests 1` (a test run by hand only, the owner's guard): counts only party size 1 and keeps every other entry and `last_full_sweep` from `--previous`, marks the file `"only_guests": [1]`, and refuses to write anywhere in the repository's `data` folder before any NCL call, so its `saved_at` and `mode` can never make `tools/decide_run.py` think today's counts are done. `tools/check_counts.py` refuses a file with `only_guests` (the workflow's check of `data/counts.new.json`) unless asked to check a test file. The workflow never uses `--guests` (tested).
- `tools/check_counts.py`: keys 1 to 5; a solo cabin has only "1"; a regular cabin's "1" must be a `same_as` copy equal to its "2".
- The page and the Worker read `by_guests[guests]`, so at 1 guest they read the solo counts and the copies with no special case (items 4 and 6).

NCL calls, counts job: from the last week on main (Nov 9 to 15: light 77, 77, full 142, light 58, 61, full 142, light 67) 624 a week. 1 guest adds the open solo categories, 6 today (Getaway 4, Aura 2; 8 at most), on full sweep days and on light days when a solo count is under 15: up to 6 a day today (8 at most), about 40 to 56 a week. Counts after: about 664 to 680 a week.

NCL calls per week, before and after 5.4.0 (Florida light check weekly; 122 instead of 22 while a discount lasts):

| | Prices | Counts | Florida (signed in) | Total |
|---|---|---|---|---|
| Before 5.4.0 | 189 (27 a day) | 624 | 22 (10) | 835 |
| After 5.4.0 | 231 (33 a day) | about 664 to 680 | 22 (10) | about 917 to 933 |

### Item 3: Florida resident rate at 1 guest (page only)

No NCL calls and no runner change: `data/florida.json` stays at 2 guests. In `index.html` (`cost()`), at 1 guest nothing comes off any total (the cards, the list prices, the full tables). Owner's answers (2026-11-15):
- The grey line "Florida resident rate: not checked for 1 guest" ("no discount") shows only on a ship where `data/florida.json` has a 2 guest discount (the switch on, the file at most 15 days old). Elsewhere there is no Florida line, as at 2 guests, so the page never hints at a discount that isn't there.
- Under the switch at 1 guest, after the usual text: "Florida resident prices are checked for 2 guests, so they aren't used for 1 guest."
- Price watch at 1 guest: no "Are you a Florida resident?" question; the window says "Florida resident prices aren't checked for 1 guest, so the website price is watched." and sends `florida` false. The Worker refuses `florida` true at 1 guest (item 6).
- Make Selection at 1 guest still asks "Is guest 1 a Florida resident?" (it goes in the booking email), with a line that it doesn't change the price at 1 guest (item 5).
- Tested in Chromium at 360 px with the page set to 1 adult (the counter allows 1 from item 4) and a test Florida file with a discount on the Getaway only: the Getaway line, no Aura line, the switch text, Balcony BF $844 for 1 guest with nothing off, the watch window without the question; no sideways scrolling, no script errors.

### Item 4: the page at 1 guest

Owner's answers (2026-11-15) to the open choices, all as proposed:
1. The adult counter goes down to 1 (1 adult and 0 kids allowed; kids still need an adult; "Every cabin needs at least 1 adult (21 or older)." stays; the two "Prices are for at least 2 guests" messages are gone). While either ship has no usable 1 guest prices (`party_sizes["1"]` missing, or `checked` false), the counter stops at 2 with "Prices for 1 guest show after the next daily refresh.", and a choice saved as 1 adult opens as 2 adults with that message.
2. At 1 guest, under each cabin (lists, the 8 night ship lines, the full tables): solo cabins "Priced for one (no single supplement)", regular cabins "Single occupancy price (includes NCL's single supplement)" (a Guarantee cabin keeps its own line too). Solo cabins and Studio show at 1 guest only (`types()` and `catsOf()`); at 2 to 5 guests they stay hidden as before.
3. Studio is the first cabin type button, at 1 guest only; back at 2 guests a Studio choice becomes Balcony. The default cabin is the cheapest by the list price, solo cabins included.
4. The comparison line (`soloLine()`, under the Total, above Make Selection; one per ship on the 8 night card, "On the Getaway: ..."): the cheapest solo cabin of the card's type against the cheapest regular non-Guarantee cabin of that type, by the list price (the card's Total): "Today a Solo Inside costs $39 less than a regular Inside for one guest." ("more than", "the same as"); "Solo cabins of this type are sold out for 1 guest on the Aura." (or "aren't available"); plus "A Guarantee Inside is $1 less, but NCL picks the cabin location." when a Guarantee cabin of the type is cheaper than the solo one. Solo Studio is compared with the cheapest regular Inside: "Today a Solo Studio costs $9 less than a regular Inside (the cheapest regular cabin) for one guest." (with the Guarantee Inside sentence the same way). No line for types without solo cabins.
5. No per person line at 1 guest, and no per person amount in the cost per night.
6. The "Sailing solo" note, at 1 guest only, in the "Who is in the cabin" panel. Owner's condition: every point has an NCL source, and a point without one is dropped.
7. The preview: a `preview/` folder (a copy of `index.html`, test data, a README), pinned at a commit on raw.githack.com; "Deploy site" never publishes it (it copies named files only), and `tools/check_release.py` fails while it exists (`preview_check`), so the branch's release check is red on purpose until it is removed before the merge. Until the local live run its prices are the `schema5` test copy (today's prices with probe shaped 1 guest prices).
8. The page tests that had aged (they failed on main too): the deposit hours now come from the data, the "schema 3 file" test uses a real schema 3 copy (`test_tools.schema3`), and the page has `<link rel="icon" href="data:,">`, so browsers no longer ask for a `favicon.ico` that isn't there (the 404 counted as a script error).

Also: Kids Sail Free never shows at 1 guest, and every "N guests" text on the page says "1 guest" in the singular.

"Sailing solo" note, each point and its NCL source (read 2026-11-15: 3 public NCL pages, the terms page read in 3 parts, so 3 to 5 page loads; plus the saved probe answers, 0 calls):

| Point on the page | NCL source |
|---|---|
| A regular cabin for 1 guest includes NCL's single supplement (today NCL charges the fare for two guests, which NCL calls "Free 2nd Guest"). Taxes, fees, port expenses and service charges are for 1 guest only. | NCL's own 1 guest price summaries (probe 2026-11-15, `tools/test_data/price_summary_*_1_2026-11-15.json`): fare line titled "Free 2nd Guest", tax line for 1 guest; daily, `single_supplement` from the price job. Service charges per person per day: NCL's FAQ https://www.ncl.com/faq/what-is-ncl-onboard-service-charge ("per person per day"). |
| Solo cabins are priced for one, with no single supplement; they aren't always cheaper. | NCL's 1 guest availability answers (probe): solo categories priced for 1 guest, `guestCapacity` 1; the Getaway's Guarantee Inside was $1 less than Solo Inside. |
| Solo Studio guests have access to NCL's private Studio Lounge. On the Getaway, NCL's descriptions also list it for Solo Inside, Solo Oceanview and Solo Balcony, but NCL's solo cabins page limits it to Solo Studio, so David will confirm before booking. | NCL's Solo Studio stateroom description in the 1 guest availability answers, both ships: "enjoy access to the private Studio Complex and Lounge" (Getaway), "enjoy access to the private Studio Lounge" (Aura); the Getaway's Solo Inside, Oceanview and Balcony descriptions; https://www.ncl.com/staterooms/single and its footnote (below). |
| Anyone under 21 must stay in the same stateroom as a guest 21 or older, or in a connecting or adjoining one; except US or Canadian military aged 18 to 20 with a verified ID.me account. | https://www.ncl.com/faq/age-requirements: "a minor or young adult under the age of 21 must be accompanied in the same stateroom (or a connecting/adjoining stateroom) by a guest 21 years of age or older"; "Members of the United States or Canadian military who are under the age of 21 but at least 18 years of age, with a verified ID.me account, can book a reservation and sail without an accompanying guest 21 years of age or older in the same stateroom." |
| Latitudes Rewards: 1 point per cruise night. | https://www.ncl.com/faq/how-do-i-earn-rewards-points: "One (1) point for every cruise night". |
| A solo cabin is for one guest, so a second guest can't be added later. | NCL's 1 guest availability answers: every solo category has `guestCapacity` 1 on both ships; the Getaway's Solo Oceanview and Solo Balcony descriptions: "Exclusively for one guest". |

Dropped, no NCL source found (owner's rule): "even though the fare is for two" after the Latitudes point (NCL's FAQ gives points per cruise night only and says nothing about single occupancy), and "If a guest is removed from a regular cabin later, the guest left pays the single occupancy price" (https://www.ncl.com/terms, read in full, mentions single occupancy only for the Upgrade Advantage bids and the onboard packages, not for removing a guest).

Studio Lounge (owner's decision 2026-11-15, option (b) with a hedge, because NCL contradicts itself): NCL's solo cabins page https://www.ncl.com/staterooms/single says "all Solo Staterooms include access to our Studio Lounge*" with the footnote "*Studio Lounge is only available for Solo Studio accommodations." (quoted by the owner, 2026-11-15). NCL's Getaway stateroom descriptions in the 1 guest availability answers (probe, `tools/test_data/availability_getaway_1_2026-11-15.json`) give it to Solo Inside ("Exclusively for guests traveling solo, enjoy a great value and access to the Studio Lounge."), Solo Oceanview and Solo Balcony ("... and access to the Studio Lounge."); the Aura's descriptions mention it only for Solo Studio. The note says: "Solo Studio guests have access to NCL's private Studio Lounge. On the Getaway, NCL's descriptions also list it for Solo Inside, Solo Oceanview and Solo Balcony, but NCL's solo cabins page limits it to Solo Studio, so David will confirm before booking."

Tests (`tools/page_test.py`, Chromium at 360 px, 443 checks pass): the counter held at 2 with the committed schema 4 file and with the Getaway not checked (also for a saved 1 adult); 1 adult and 0 kids; the note (6 points, the "today" part, no names); Studio first; the labels; the default (Solo Inside); the comparison lines (Getaway Inside with the cheaper Guarantee, the Aura's sold out Solo Inside, Solo Studio against the regular Inside, none for The Haven, one per ship on 8 nights); the total (solo cabin plus Open Bar and Specialty Dining for 1 guest); "Total to pay now for 1 guest" and no per person line; taxes and Open Bar for 1 guest; no Kids Sail Free; every list price equal to the card's Total; 8 nights with a solo cabin on one ship and a regular one on the other; the full tables; a kid added and removed; a saved 1 adult; kept 1 guest prices ("Not updated today" for 1 guest); the Florida items of item 3; no sideways scrolling; no script errors. Test copies: `test_tools.schema5`, `not_checked_1`, `schema3`, `one_guest_counts`.

### Local live run (2026-11-15, owner-approved, 40 NCL calls at most)

Run by hand in the cloud session at about 2:35 PM ET, output to the scratch folder only, nothing committed but the preview copy (below). Every guard on (address guard, `hold_signal()` on every answer, `HOLD_IN_RESPONSE` on the cabin calls).
1. `tools/fetch_prices.py --out <scratch>/prices.json --previous data/prices.json`: **32 NCL calls** (2 cruise pages, 2 itinerary, 2 route-events, 10 availability, 12 price summaries, 2 age tests, 2 terms pages; counted from the run's log: 14 price summaries each logged the HOLD payment option note, no retry, no warning). `check_prices.py`: OK, schema 5. 1 guest: Getaway regular IX $660 cabin ($776 with Free at Sea), solo IT $509 ($625); Aura regular IX, solo T1 $2,089 ($2,289); solo cabins as in the probe (Getaway T1 $539, IT $509, OT $569, BT $639; Aura T1 $2,089, BT $3,109, IT and OT sold out). Every 1 guest summary passed its tax and gratuity check; $50 deposits for 1 guest confirmed against $50 per guest on both ships; the 2-For-1 Deposits offer listed at 1 guest; single supplement 32 of 32 regular categories on each ship, fare line "Free 2nd Guest". No Suite or Haven summary at 1 guest, so `one_guest_confirmed_on` stays null.
2. `tools/fetch_counts.py --guests 1 --mode full --prices <scratch>/prices.json --previous data/counts.json --out <scratch>/counts.json`: 6 solo categories open (not more than 6, so the owner's stop point wasn't reached), **8 NCL calls** (2 itinerary, 6 cabin calls). `check_counts.py`: OK as a test file, refused as `data/counts.json` (`only_guests`); `last_full_sweep` unchanged. Solo counts at 1 guest: Getaway T1 47 (decks 10 and 11), IT 10 (decks 5 and 9, as in the probe), BT 16 (decks 9 and 12); Aura T1 24 (decks 12 and 13), BT 3 (deck 12). Getaway OT unreliable: NCL's Solo Oceanview call also listed an Inside code (IA), which the existing "other cabin types" rule rejects (kept as strict as before), so it shows no "cabins left" label.

40 NCL calls in all. The two files went into `preview/data/` (the preview of the branch), so the preview shows NCL's real 1 guest prices of that day.

### Item 5: Make Selection at 1 guest

Owner's answers (2026-11-15):
1. The window asks "Is guest 1 a Florida resident?" with "Florida resident prices aren't checked for 1 guest yet, so your answer doesn't change the price." under it; Yes still asks for guest 1's Florida home address (for David). The notes about the page switch are not shown at 1 guest (the answer changes nothing).
2. The deposit: "NCL's deposit: $50 for 1 guest, due within 84 hours of booking" (`depositOne()`): `payment.standard_deposit_per_guest` for a solo cabin or a regular one up to a Club Balcony Suite, only while `standard_deposit_1_guest_ok` is true (NCL's own 1 guest deposits matched it that day); the hours from NCL's 1 guest summary of that kind of cabin (`solo_1_guest` or `by_guests["1"]`). Suite and The Haven at 1 guest only once `deposit_rules.one_guest_confirmed_on` is set; otherwise, and whenever the 1 guest deposit isn't confirmed, "NCL's deposit for 1 guest (David will confirm it)". Never guessed.
3. NCL's 2-For-1 Deposits text at 1 guest. My first reading was backwards (the owner's correction): NCL's standard deposit for 1 to 6 day sailings is $100 per person ("Research for 5.2.0": NCL's payment and deposit timetable), and 2-For-1 is what halves it; the live run charged 1 guest $50, so the half off applies to a single guest too. The text shows only while NCL's 1 guest answer lists the offer (`payment.deposit_offer_1_guest`) and the 1 guest deposit is half of $100 (`NCL_STANDARD_DEPOSIT_PP` in `index.html`, from those terms); otherwise it is left out.
4. "A solo cabin can't add a second guest later." under the cabin in "Your selection", for a solo cabin only (on 8 nights, under each booking that is solo).
5. CruiseNext: unchanged. A $250 credit covers the $50 deposit; the multi-credit offer follows the cabin's NCL type (Solo Balcony is BALCONY, so DoubleUp and TripleUp cover it; Solo Studio and Solo Inside get one credit while the offer is Balcony and above).

The request carries `ncl_deposit.rule` "for 1 guest"; the Worker writes "NCL's deposit: $50 for 1 guest, due within 84 hours of booking, with NCL's 2-For-1 Deposits offer".

### Item 6: price watch and Worker at 1 guest

- Page: at 1 guest no Florida question (item 3), `florida` false, guests 1, "With 1 guest, that's a drop of $20 or more for the cabin." (the drop per guest is the whole cabin).
- Worker (`tools/family-alerts/worker.js`): `/watch` accepts guests 1 to 5 and refuses `florida` true at 1 guest ("Florida resident prices aren't checked for 1 guest, so only the website price can be watched."); the watched price never takes a Florida discount at 1 guest. A party size the prices file doesn't have (a file from before 5.4.0) or didn't check today (`party_sizes["1"].checked` false) is refused for a new watch ("Prices for 1 guest show after the next daily refresh.") and skipped by the checks like a party size NCL didn't update, so it is never read as sold out (the owner's rule). Few left at 1 guest reads `counts.json`'s "1" (solo counts, and regular cabins' copies of "2"). `/booking` accepts 1 guest: "Is guest 1 a Florida resident? Yes (Florida resident prices aren't checked for 1 guest, so the answer doesn't change the price.)", the solo cabin line after the cabin (codes T1, IT, OT, BT at 1 guest), NCL's deposit "for 1 guest". "1 guest" in the singular in every email. No NCL calls: it still reads only the published data files.
- Tests: 4 new Worker tests (33 in all): a solo cabin watch at 1 guest with the singular wording, $20 per guest is $20 for the cabin, `florida` true refused, no Florida discount at 1 guest; no usable 1 guest prices (the committed schema 4 file, and not checked) refused for a new watch and never a sold out email; a real drop, few left from the 1 guest counts and a real sell out at 1 guest; a booking at 1 guest (the singular Florida question, the deposit wording, the solo line only on a solo cabin, a party that doesn't match its guests refused). The test copy of the prices with 1 guest prices is `withOneGuest()` in `worker.test.mjs`, shaped like `test_tools.schema5`.
- Preview address (found by the owner before the redeploy, 2026-11-15): the Worker's `TEST_PAGE` only matched `https://raw.githack.com/DASatizabal/cruise-cabin-comparison/<commit>/index.html`, and `/watch` checks the page address the page sends (the links in the emails go back to it), so every watch from the `preview/` copy would have been refused ("The request didn't look right"); booking requests don't check it. `TEST_PAGE` now also matches `/<commit>/preview/index.html` and nothing else (tested: the preview copy accepted with its links, other files, a doubled folder, a query and another repository refused; the committed Worker refuses it). It only matters while `TEST_ORIGIN` is set.
- Redeploy: the Worker must be pasted into Cloudflare again before the merge (steps given to the owner one at a time). For testing from the preview, the owner changes `TEST_ORIGIN` in Cloudflare's editor only; the committed file keeps `TEST_ORIGIN = ""` (the release check and a Worker test require it), and the repo file is pasted again before the merge.

### Item 7: 8 nights at 1 guest

Built with the page (item 4): solo cabins on both ships, same cabin mode by broad type (a Solo Studio on each ship, or a Solo Inside on the Getaway with the Aura's cheapest Inside while its Solo Inside is sold out), and in Different cabins mode a solo cabin on one ship with a regular cabin on the other. Make Selection: two bookings, NCL's deposit for 1 guest on each, the solo line only under the solo booking; a watch button per ship. Tested in `tools/page_test.py` (465 checks).

### Owner's test from the preview and the Worker redeploy (2026-11-15)

Steps given one at a time; every result matched:
1. Turnstile widget `cruise family`: `raw.githack.com` added for the test.
2. Worker `cruise-family-alerts`: the branch's `worker.js` pasted at commit 5cc4daf (with the `TEST_PAGE` fix for the `preview/` copy), `TEST_ORIGIN` set to `"https://raw.githack.com"` in Cloudflare's editor only; the address showed "Cruise family alerts. Nothing to see here."
3. From the preview pinned at 5cc4daf: a 2 guest watch started and confirmed; a 1 guest watch refused with "Prices for 1 guest show after the next daily refresh." (the Worker reads the live page's prices, which have no 1 guest prices until the merge); a 1 guest booking request on a Solo Inside and a 1 guest 8 night booking request (Solo Inside on the Getaway, Balcony BF on the Aura) sent, with the singular Florida question, "$50 for 1 guest" with NCL's 2-For-1 Deposits offer, and the solo line only under the solo booking; the test watch stopped; no email address, name or link in the Worker's logs. (The first try of the 2 guest watch was refused as 1 guest because the preview remembered 1 adult from an earlier visit; with 2 adults it worked.)
4. The repository's `worker.js` (5cc4daf, `TEST_ORIGIN = ""`) pasted again, and `raw.githack.com` removed from the Turnstile widget (only `dasatizabal.github.io` left).

Then the `preview/` folder was removed from the branch, so the release check is green again. `tools/check_release.py` keeps failing whenever a `preview/` folder exists.

Until the first daily refresh on main after the merge, `data/prices.json` stays schema 4: the page holds the adult counter at 2 ("Prices for 1 guest show after the next daily refresh.") and the Worker refuses 1 guest watches with the same words. The first refresh writes schema 5 (33 NCL calls) and the first counts run after it adds the 1 guest counts.

## Latitudes Rewards choice (5.4.1, 2026-11-17)

Owner's request: in Make Selection, when a CruiseNext credit is chosen, guest 1 says whether they have a Latitudes Rewards number or need one; with "I need one" David creates guest 1's free NCL account. Branch `latitudes-choice-5.4.1`, merged only after the owner approves.

NCL's sign-up form (read 2026-11-17, 2 NCL page loads: https://www.ncl.com/account-access/register, whose HTML holds no form, and the script that builds it, `https://cdn.ncl.com/packages/wcl/2.2.54/ncl-login-register-app/iife.js`, with NCL's own labels): First Name, Last Name, Date of Birth ("Must be 14 years or older"), Phone Number ("Must be 20 characters or fewer with no special characters"), Email Address (the username; "Email Already Registered" when an account uses it), Password (5 to 12 characters, no spaces), all required; Latitudes Rewards Number (Optional) and "Email me NCL Specials and Promotions" optional. The window already asks guest 1 for every required field but the password, which is never asked for (David sets it; guest 1 resets it).

Owner's answers (2026-11-17):
1. Guest 1's email (already required) is the account's email. With "I need one" a hint under it: "Use an email that doesn't already have an NCL account. If guest 1 has sailed with NCL before, they already have a Latitudes number: it's on their past booking confirmations."
2. NCL's specials tick box is left out (David leaves it unticked).
3. With "I need one", guest 1's phone must fit NCL's form: digits, spaces, dashes and brackets, at most 20 characters (the page and the Worker check it).
4. The question "Does guest 1 have a Latitudes Rewards number?" with exactly "I have a Latitudes Rewards number" and "I need a Latitudes Rewards number", nothing selected, required with a credit. "I have one": as before (guest 1's number required, digits only). "I need one": guest 1's Latitudes box and the "creates a free NCL account" step hidden (the box emptied, so no number is sent), and the steps: "David will create guest 1's free NCL account and Latitudes Rewards number and email it to you before booking.", "David moves the credit to guest 1's NCL account by emailing cruisenext@ncl.com.", then the booking step. 8 nights: one answer. Without a credit: no question, nothing changes.
5. The sender's copy with "I need one" also says: "When David sends guest 1's Latitudes number, guest 1 should set their own password with NCL's "Forgot password" link."

Request and Worker: `latitudes_choice` "have" or "need" (null without a credit). David's email: near the top "Guest 1 needs a Latitudes Rewards number. David creates the NCL account." and "For guest 1's NCL account (NCL's sign-up form; no password was asked for):" with first and last name, date of birth, email and phone; under each booking "Guest 1's Latitudes Rewards number: needed, David creates the NCL account" (or "guest 1 has one (in the guest details)"), on both bookings for 8 nights. The sender's copy: "David will create guest 1's free NCL account ... before booking." and the password line, no date of birth. The Worker refuses a choice without any credit, "have" without guest 1's number, "need" with a number or a phone NCL won't take, and any other value. A request without the field (the live page before 5.4.1) is read exactly as before, so the Worker goes first: deploy it, then merge. Nothing is stored or logged, as before.

Testing: no preview test of the Worker this time (no Turnstile or `TEST_ORIGIN` change, owner's decision); the Worker tests cover both choices, 1 booking and 8 nights and the old request shape. After the merge the owner sends one real request from the live page with "I need one" and checks both emails.

Test copies: main's `data/prices.json` has been schema 5 since the refresh of 2026-11-16, so `test_tools.schema4` (and everything built on it: `schema5`, `null_copy`, `not_checked_1`) now starts from `without_one_guest()`, and the tests that need a file from before 5.4.0 build one (`pre54` in `tools/page_test.py`, `withoutOneGuest()` in the Worker tests).

## Who's coming (5.5.0, 2026-11-17)

Owner's request: the family tree from his picture at the top of the page, above the hero, as live Mermaid (not a picture) so a status changes by editing one line. Branch `family-tree-5.5.0`, merged only after the owner approves.

- The tree is the `<pre class="mermaid" id="familyTree">` block near the top of `index.html`. The three `class` lines at its bottom are the only place statuses are set: `going` (green), `pending` (amber), `declined` (red). Boxes on none of the three lines (Emilio & Rosa, Jaime) stay white. To change a status, move the box's short name (ALEX, HEATHER, KH for Kathy + Humberto, HP for Humberto's parents, THOMAS, and so on) to another line, commas between names, no spaces.
- Two labels were cut off in the owner's picture; they are "Humberto's parents" and "Kathy + Humberto". Thomas + family is joined to Anthony + Zin by a dotted "Zin's cousin" line, as in the picture.
- Mermaid 12.3.0 (published 2026-11-03), loaded as an ES module from jsDelivr with a pinned version, `startOnLoad` off and `mermaid.run` on the one block, `securityLevel` strict, the "base" theme in the page's colors. The source stays hidden until Mermaid has drawn it; if the import or the drawing fails, a one line message shows instead. Nothing else on the page waits for it.
- Width: Mermaid's own `useMaxWidth` scales the tree down to fit a wide screen; under 760 px the drawing keeps 760 px and scrolls sideways inside `.family-tree-scroll` (the page width stays at the screen width).
- No service worker or cache version: the Deploy site workflow publishes `index.html` as usual.

## Alerts off and NCL's new fares (6.0.0, 2026-12-12)

Owner's request (2026-12-12): everyone who was going has booked, so every alert is off; the page stays for family who change their mind or are newly invited, with NCL's new fares. Branch `claude/keen-fermi-0yy5us`, merged only after the owner approves. No new NCL calls: the daily jobs make the same calls as before (33 in the price job, counts as before) and this work made none.

**Alerts off.**
- CruiseNext offer issues: the refresh job's issue step and its `issues: write` are gone (`tools/test_tools.py` checks the workflow). `tools/fetch_offers.py` still reads NCL's CruiseNext page daily (1 page load) and writes `data/offers.json`, because Make Selection offers DoubleUp, TripleUp or QuadUp credits from it; its `--issue-dir` option and `issue()` stay, unused by the workflow. No alert issue was open on 2026-12-12 (the last two, #20 and #21, were closed already), so none needed "Alerts turned off Dec 11, 2026."
- Family price watch (price drop, few left, sold out emails): the page has no watch buttons or window; a link from an old watch email shows "Price alerts were turned off on Dec 11, 2026. ..." and posts nothing (the token leaves the address bar). The Worker answers `/watch`, `/confirm`, `/unsubscribe` and `/manage` with HTTP 410 and that sentence, its cron handler only logs "checks: alerts are off, nothing to do", and it no longer touches D1 or the published data files. In Cloudflare (owner, before the merge; `tools/family-alerts/README.md`, "Turning the alerts off in Cloudflare"): the new `worker.js` pasted, both cron triggers removed, and every stored watch and token deleted from D1 (owner's choice 2026-12-12: delete them all, no email to the watchers; without the cron the Jun 11, 2027 clean-up would never run). The Worker, its secrets, the `DB` binding, the D1 database, Turnstile and the Apps Script stay: Make Selection still sends through them. The Apps Script still accepts its old "watch" and "alert" kinds; nothing sends them.
- Nothing else in the repo alerts: the counts job, the Florida runner and the refresh trigger send nothing.

**NCL's fares for bookings made on or after Dec 10, 2026** (NCL's terms as of Dec 11, 2026, https://www.ncl.com/terms, as given by the owner; not read from NCL by this work):
- Flexible: refundable deposit, no change fees before final payment, NCL's highest price. Early Advantage: non-refundable deposit, $100 per guest to change the ship or date, Best Price Guarantee until 72 hours before sailing. Essential: Guarantee cabins only (IX, OX, BX, MX), non-refundable, no changes. Select: only inside the final payment window, paid in full, non-refundable.
- Deposits per guest: $100 on the 3 night Getaway, $150 on the 5 night Aura (Studio through Club Balcony Suite); Suites and The Haven 10% of the fare. No more 2-For-1 Deposits.
- Final payment: 75 days before sailing for the Getaway, 90 for the Aura. By calculation: Jun 11, 2027 minus 75 days is Mar 28, 2027; Jun 14, 2027 minus 90 days is Mar 16, 2027.
- Cancelling a new booking: 50% from the day after final payment (Getaway Mar 29, 2027; Aura Mar 17, 2027), 75% from 60 days before sailing (Apr 12; Apr 15), 100% from 30 days before sailing (May 12; May 15).
- CruiseNext: unchanged, except a credit on an Early Advantage booking is forfeited if the booking is cancelled before final payment.

**What NCL's own saved answers show** (no NCL call; the committed `data/prices.json` from 2026-12-03 to 2026-12-11 and the refresh run logs): on 2026-12-10 the price summaries changed from $50 per guest with "2-For-1 Deposits" listed and final payment Feb 11 and Feb 14, 2027 (120 days) to $100 per guest on the Getaway and $150 on the Aura, no deposit offer, and final payment Mar 28 and Mar 16, 2027, at every party size (the Suite and Haven deposit stays 10% of the fare). That matches the terms above. The answers name no fare type (no field in what the price job saves; the request asks for NCL's default Free at Sea promotion, `ALL4CHO` or `CHOALL4M`, and never picks a fare). Most 2 guest cabin prices did not change on Dec 10 (Getaway Inside categories +$20, Suites and Haven lower on both ships, Aura Club Balcony Suites lower on Dec 11). Since Flexible is NCL's highest price and the prices didn't rise, the page reads them as Early Advantage: an inference, approved by the owner on 2026-12-12 ("Early Advantage"). If a later NCL answer names the fare, check this.

**Page** (`index.html`, `PRICE_FARE`, `FARES`, `CANCEL_STEPS`, `EA_CREDIT`):
- "Early Advantage fare" under each card's Total, and at the top: "Prices are NCL's Early Advantage fare, for bookings made from Dec 10, 2026. NCL's Flexible fare costs more, but its deposit is refundable and it has no change fees before final payment."
- Make Selection, a "Fare" section after "Your selection": "Which fare do you want?" per booking (8 nights: "for the Getaway booking", "for the Aura booking"), nothing selected, required. Flexible and Early Advantage; Essential added on a Guarantee cabin; only Select once that ship's final payment date has passed (Eastern; the window already makes the whole price due at booking then). Flexible or Essential shows "The amounts below are NCL's Early Advantage fare. David will confirm the Flexible price with NCL before booking." (never a guessed price). Then NCL's rules for the ship: the deposit (`standard_deposit_per_guest` and `deposit_rules.percent_of_fare` from the daily data, "not found on NCL today" when missing), the final payment date with its days before sailing (from the data), the cancellation charges with the ship's dates (from the final payment date and the sail date), and the change rules.
- Deposits: no deposit offer text anywhere (the 2-For-1 line and the 1 guest "half of $100" rule are gone); the request sends `ncl_deposit.offer` null.
- David's CruiseNext explainer ends with the Early Advantage line.
- The request carries each booking's `fare`. Worker: Essential only on a Guarantee cabin, Select exactly when the balance is due when booking; both emails show "Fare: ..."; the Early Advantage CruiseNext line under a booking with a credit; a request without `fare` (the page before 6.0.0) says "Fare: not asked (the page was from before 6.0.0)". Deploy the Worker before merging.

**Tests:** `tools/page_test.py` (Chromium at 360 px), the Worker tests (21 with the Apps Script tests), `tools/test_tools.py`. The page test's Make Selection checks had aged with NCL's change on Dec 10 (they expected $50 and Feb 11); they now read the deposit and dates from the data.

**To do, plan only (owner's request 2026-12-12, waiting for the owner):** a separate page for those who booked, to track the trip together. Personal details stay out of this public repo.


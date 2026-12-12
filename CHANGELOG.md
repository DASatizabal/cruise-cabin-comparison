# Changelog

All notable changes to this project are listed here. Versions follow Semantic Versioning (MAJOR.MINOR.PATCH). The version in `index.html` (`APP_VERSION`) must match the newest entry below; `tools/check_release.py` enforces this.

## [6.0.0] - 2026-12-12

Alerts off, and NCL's new fares for bookings made on or after Dec 10, 2026. Everyone who was going has booked, so every alert this repo sends is turned off; the page stays for family who change their mind or are newly invited. Built on branch `claude/keen-fermi-0yy5us`; no new NCL calls (the daily jobs make the same calls as before). NOTES.md, "Alerts off and NCL's new fares (6.0.0)".

### Removed
- The family price watch: no "Watch this price" buttons, no watch window. A link from an old price watch email (`#confirm=`, `#unsubscribe=`, `#manage=`) only shows "Price alerts were turned off on Dec 11, 2026. ..." (the token leaves the address bar and is sent nowhere).
- Family alerts Worker: `/watch`, `/confirm`, `/unsubscribe` and `/manage` answer that alerts are off (HTTP 410) and store nothing; the cron handler does nothing; the Worker no longer reads or writes D1 or the published data files. Cloudflare steps (remove both cron triggers, delete every stored watch): `tools/family-alerts/README.md`, "Turning the alerts off in Cloudflare". Few left, sold out and price drop emails all ended with it.
- The CruiseNext offer issues: the refresh workflow no longer opens an issue (no `issues: write`). The daily CruiseNext page read stays (1 page load), because Make Selection still offers DoubleUp, TripleUp or QuadUp credits from `data/offers.json`.
- Every "2-For-1 Deposits" text: NCL's deposit offers ended with its new fares on Dec 10, 2026 (NCL's answers since then list none). The page shows no deposit offer even if one is in the file, and the Worker no longer writes one in the emails.

### Changed
- "Early Advantage fare" under each card's Total, and a line at the top: "Prices are NCL's Early Advantage fare, for bookings made from Dec 10, 2026. NCL's Flexible fare costs more, but its deposit is refundable and it has no change fees before final payment." (NCL's answers name no fare; see NOTES.md for why the prices are read as Early Advantage.)
- Make Selection: a "Fare" section asks "Which fare do you want?" for each booking (nothing selected, required): Flexible and Early Advantage, plus Essential on a Guarantee cabin (IX, OX, BX, MX); only Select once that ship's final payment date has passed. Flexible or Essential adds "The amounts below are NCL's Early Advantage fare. David will confirm the ... price with NCL before booking." Under the question, NCL's rules for that ship: the deposit per guest (from the daily data: $100 on the Getaway, $150 on the Aura; Suites and The Haven 10% of the fare), the final payment date and its days before sailing (Mar 28, 2027, 75 days; Mar 16, 2027, 90 days), the cancellation charges (50% from the day after final payment, 75% from 60 days and 100% from 30 days before sailing, with each ship's dates) and the change rules.
- Make Selection: David's CruiseNext explainer ends with "A CruiseNext credit on an Early Advantage booking is forfeited if the booking is cancelled before final payment."
- The booking request carries each booking's `fare`; the Worker checks it (Essential only on a Guarantee cabin, Select only after the final payment date) and both emails show it, with the CruiseNext line on an Early Advantage booking with a credit.

### Tests
- `tools/page_test.py`: deposits and final payment dates read from the data (they had aged with NCL's change on Dec 10), no 2-For-1 text, the fare question (Guarantee with Essential, Select after the final payment date, 8 nights one per booking), the rules with each ship's dates, the fare in the request, the labels, no watch buttons, the old email links. The price watch checks are gone, with `tools/family-alerts/test/watched_price.mjs`.
- Worker tests: the alerts off answers and the cron handler, the fare in both emails and its refusals, no deposit offer in the emails; the price watch tests are gone.
- `tools/test_tools.py`: `schema5` uses the file's own per guest deposit for 1 guest; the refresh workflow has no issue step and no `issues: write`.

## [5.5.0] - 2026-11-17

Who's coming: the family tree at the top of the page, above the hero, colored by who is going. Built on branch `family-tree-5.5.0`; no NCL calls. NOTES.md, "Who's coming".

### Added
- A "Who's coming" section above the hero with the family tree, drawn in the browser by Mermaid 12.3.0 from jsDelivr (pinned). Green is going, amber is pending, red is declined, with a legend. Each person's color is set by the three `class ... going`, `class ... pending` and `class ... declined` lines at the bottom of the tree in `index.html`: moving a short name (like `ALEX`) from one line to another changes the color.
- On a phone the tree keeps a readable size and scrolls sideways inside its box ("Swipe sideways to see the whole tree."); the page itself doesn't scroll sideways. On a wide screen it fits with no scrolling.
- If Mermaid can't load, the section says "The family tree didn't load. Reload the page to try again." and the rest of the page works as before.

### Tests
- `tools/page_test.py`: the tree at 360 px and 1280 px (every box, each color as the three lines in the page say, above the hero, scrolling only inside its box at 360 px, no script errors), moving a name to another line, and Mermaid blocked (the message, no script errors). The expected colors are read from the page, so changing a status needs no test change.

## [5.4.1] - 2026-11-17

Make Selection: a choice for guest 1's Latitudes Rewards number when a CruiseNext credit is chosen. Built on branch `latitudes-choice-5.4.1`; no NCL calls in the daily jobs (2 public NCL page loads to read NCL's sign-up form while planning). NOTES.md, "Latitudes Rewards choice (5.4.1)".

### Added
- With one or more of David's CruiseNext credits, the window asks "Does guest 1 have a Latitudes Rewards number?" (nothing selected, required): "I have a Latitudes Rewards number" (guest 1's number required, digits only, as before) or "I need a Latitudes Rewards number". With "I need one", guest 1's Latitudes box and the "creates a free NCL account" step are hidden (the box emptied), the first step reads "David will create guest 1's free NCL account and Latitudes Rewards number and email it to you before booking.", the hint under guest 1's email says to use an email without an NCL account (and where an earlier Latitudes number can be found), and guest 1's phone must fit NCL's sign-up form (digits, spaces, dashes and brackets, at most 20 characters). Guest 1's email, name, date of birth and phone are what NCL's form asks for; no password is ever asked for. 8 nights: one answer for guest 1. Without a credit nothing changes.
- The booking request carries `latitudes_choice` ("have" or "need", only with a credit).
- Family alerts Worker: David's email starts with "Guest 1 needs a Latitudes Rewards number. David creates the NCL account." and the details for guest 1's NCL account; each booking says whether guest 1 has a number or needs one; the sender's copy says David will create it and that guest 1 should then set their own password with NCL's "Forgot password" link. The Worker checks the choice (need: no number, a phone NCL takes; have: a number; never without a credit) and still accepts requests without it, so the live page works whichever is updated first. Redeploy the Worker before merging.

### Tests
- Worker tests (36): I need one (David's email, the copy, no password), I have one, 8 nights with the credit on one booking (the answer on both), requests without the field (with and without a credit, 8 nights), and malformed choices. `tools/page_test.py` (Chromium at 360 px): the question only with a credit, required, both answers, the hidden and emptied box, the steps, the hint, NCL's phone rule, the request, no password field, no credit, 8 nights.
- Test copies: main's `data/prices.json` has been schema 5 since 2026-11-16, so `test_tools.schema4` now starts from it without party size 1 (`without_one_guest`), keeping every test copy the same each day; the Worker and page tests that need a file from before 5.4.0 build one.

## [5.4.0] - 2026-11-15

Solo travelers: party size 1 (1 adult in a cabin). Built on branch `solo-traveler-5.4.0` in the order the owner set, one item at a time; not merged until the owner approves. NOTES.md, "Solo travelers (5.4.0)".

### Added
- Prices for 1 guest in `data/prices.json` (schema 5): `guest_counts` [1, 2, 3, 4, 5], and `by_guests` and `party_sizes` have "1". At 1 guest the price job makes one availability call per ship and two price summaries: the cheapest regular cabin (the same rule as 2 to 5 guests) and the cheapest available solo cabin (Solo Studio, Solo Inside, Solo Oceanview, Solo Balcony), each with its own formula check and labelled `kind` regular or solo in `price_summaries`. Capacity still comes from the 2 guest call.
- Each 1 guest price summary is checked against the amounts the page uses for every party size: NCL's tax line per guest and the Free at Sea gratuities per guest from the age test (`checks.one_guest`). A summary that disagrees fails party size 1 only.
- Party size 1 never fails the run and never stops the prices for 2 to 5 guests (owner's rule). When it fails, the previous 1 guest prices are kept for up to 3 days ("Not updated today"); otherwise every cabin is "Not checked today" for 1 guest, `party_sizes["1"].checked` is false, with a warning. "Every party size failed" and "kept prices too old" count 2 to 5 guests only.
- 1 guest deposits, checked on their own so they never change the deposit for 2 to 5 guests: `payment.by_guests["1"]` (the regular cabin), `payment.solo_1_guest`, `payment.standard_deposit_1_guest_ok` (each 1 guest deposit up to Club Balcony Suite equals the $50 per guest deposit; false with a warning, and null when there is nothing to compare), `payment.deposit_offer_1_guest` (NCL's deposit offer as the 1 guest answer lists it) and `deposit_rules.one_guest_confirmed_on` (the 10% Suite and Haven rule confirmed on a 1 guest Suite or Haven summary; null until one is).
- `single_supplement` per sailing: how many regular categories charge twice the 2 guest per guest fare for 1 guest, and the title of NCL's fare line ("Free 2nd Guest"), for the page's "Sailing solo" note.
- A run page notice per ship: "1 guest Getaway: updated today, cheapest solo IT $625 with Free at Sea, single supplement: 32 of 32 regular categories ...".

### Changed
- `tools/check_prices.py` checks schema 5. The release check accepts the committed schema 4 file until the first refresh on main after the merge (the schema 3 allowance is gone: main has had schema 4 since 5.2.0).
- The extra guest check and `added_vs_2` skip 1 guest.

- Cabin counts at 1 guest in `data/counts.json`: each solo category open for 1 guest gets one call (Solo Studio from its location totals; Solo Inside, Oceanview and Balcony from their own cabins in the call's deck lists, unreliable when a deck's list is full and ends with the solo code or another code comes before a solo cabin), on full sweep days and on light days when under 15. Regular cabins at 1 guest copy their 2 guest count (`"same_as": "2"`). `tools/check_counts.py` checks both.
- `fetch_counts.py --guests 1`: a test run by hand that counts only party size 1, keeps everything else, marks the file `only_guests`, and refuses to write in the `data` folder (so it can never look like today's counts to `decide_run.py`). The workflow never uses it.

- Florida resident rate at 1 guest (page): `data/florida.json` is checked for 2 guests, so nothing comes off at 1 guest. On a ship with a 2 guest Florida discount the card says "Florida resident rate: not checked for 1 guest"; under the switch: "Florida resident prices are checked for 2 guests, so they aren't used for 1 guest." The price watch window at 1 guest doesn't ask about Florida and watches the website price.

- The page at 1 guest: the adult counter goes down to 1 (it stops at 2 with "Prices for 1 guest show after the next daily refresh." while either ship has no usable 1 guest prices). Solo cabins and Studio show at 1 guest only, Studio first, labelled "Priced for one (no single supplement)"; regular cabins "Single occupancy price (includes NCL's single supplement)". The default cabin includes solo cabins. Each card has a comparison line ("Today a Solo Inside costs $39 less than a regular Inside for one guest.", a cheaper Guarantee cabin, sold out; Solo Studio against the cheapest regular Inside), one per ship on 8 nights, where a solo cabin can pair with a regular one in Different cabins mode. A "Sailing solo" note with NCL's rules (each point sourced in NOTES.md; the Studio Lounge point says where NCL contradicts itself and that David will confirm). No per person line at 1 guest, no Kids Sail Free, "1 guest" in the singular everywhere.
- Make Selection at 1 guest: "Is guest 1 a Florida resident?" (it doesn't change the price at 1 guest; Yes still asks for the address), NCL's deposit "$50 for 1 guest" while NCL's 1 guest deposits match the per guest one (Suite and Haven, or a deposit not confirmed: David will confirm), NCL's 2-For-1 Deposits text while NCL's 1 guest answer lists it and the deposit is half of NCL's $100, "A solo cabin can't add a second guest later." under a solo cabin, one guest's details. 8 nights: two bookings, solo or regular on each ship.
- Price watch and family alerts Worker at 1 guest: watches for 1 guest (website price only; `florida` true refused), never on a party size the file doesn't have or didn't check (no false sold out email), few left from the 1 guest counts; booking emails for 1 guest with the singular Florida question, the deposit for 1 guest and the solo line. Redeploy the Worker before merging.
- The Worker's preview address (`TEST_PAGE`, used only while `TEST_ORIGIN` is set) also accepts the `preview/` copy pinned to a commit, so watches can be tested from it.
- `tools/check_release.py` fails while a `preview/` folder exists (a copy of the page with test data, used for the raw.githack.com preview of this branch and removed before the merge; "Deploy site" never publishes it).

### Fixed
- `tools/page_test.py` checks that had aged with the data (they failed on main too): the deposit hours come from the data, the schema 3 test uses a real schema 3 copy, and the page has an empty icon link, so browsers no longer request a missing `favicon.ico`.

NCL calls: the price job goes from 27 to 33 a day (2 availability calls and 4 price summaries for 1 guest; 32 or 31 if a ship has no solo cabin available). Counts add up to 6 a day today (8 at most), about 40 to 56 a week. Per week about 917 to 933 instead of 835 (NOTES.md has the table).

### Tests
- `tools/test_tools.py`: whole runs against a stand-in for NCL with solo cabins (32 calls; the two 1 guest summaries; kept 1 guest prices; not checked with no previous file, a schema 4 previous file and kept prices over 3 days old; 2 to 5 guests all failing still fails the run; tax and Open Bar lines that differ; no solo cabin; a 1 guest deposit that differs; a 1 guest Haven deposit at 10% and not; a single supplement that differs), each party size picking its own price summary when prices are kept, the format check, and NCL's real 1 guest answers of 2026-11-15 in `tools/test_data/` (hold guard, solo prices, Free at Sea codes, the deposit offer, formula, tax and gratuity checks, $50 in 84 hours, "Free 2nd Guest"). Worker tests: 4 new (33 in all) for watches and bookings at 1 guest. `tools/page_test.py` (Chromium at 360 px, 465 checks): Make Selection and the price watch at 1 guest (with a stand-in Worker), 8 nights at 1 guest, the page at 1 guest, the counter held without 1 guest prices, the labels, the comparison lines, the note, 8 nights, the full tables and the Florida rules. Cabin counts against a stand-in for NCL's cabin call: 6 calls more on a full sweep, the solo counts and their deck rules (and NCL's real Getaway IT answer), the copies, light days, no 1 guest prices, `--guests 1` (8 calls, everything else unchanged, refused in the `data` folder before any call), the workflow never using it, and the counts format check.

## [5.3.0] - 2026-11-07

The DoubleUp watch misread a real change: on 2026-11-06 NCL replaced DoubleUp with TripleUp (three credits), the watch only knew DoubleUp headings, so it recorded "ended" and Make Selection offered one credit. Still 1 NCL page load a day; no new NCL calls.

### Changed
- The DoubleUp watch is now the CruiseNext offer watch: it reads any multi-credit offer heading (DoubleUp, TripleUp, QuadUp, with or without "!", spaces or hyphens) and the number of credits from the offer text ("apply THREE ... credits", or digits). When the heading and the text disagree, or the number can't be read, it warns and the page offers one credit. An "apply TWO (or more) ... CruiseNext" sentence under a heading it doesn't know keeps the previous state with a warning, so a new offer name is never read as the offer ending.
- `data/offers.json` schema 2: `doubleup` is now `multi_credit`, with `name` (like "TripleUp!") and `credits` (2 to 4); the last change records the old and new name and credits. Schema 1 files are still read. `tools/check_offers.py` checks schema 2 (and schema 1 in the release check until the first refresh on main).
- Issues: a change of name or credits is a "changed" issue, like "CruiseNext offer changed: DoubleUp to TripleUp (Nov 7, 2026)", with the old and new text and credits. Other titles: "CruiseNext offer appeared: ...", "... ended: ...", "CruiseNext offer text changed: ...".
- One-time fix (owner's rule): the first run after the merge that reads a multi-credit offer, with main's schema 1 file saying DoubleUp ended on 2026-11-06, reports it as "CruiseNext offer changed: DoubleUp to TripleUp". No other schema 1 state is changed. To be removed once main has a schema 2 file.
- Make Selection: one up to N CruiseNext credits on qualifying cabins, N from `data/offers.json` (same cabin type, time before sailing and 3 day rules). David's explainer, the choices and the note use the offer's name and number ("you can use up to three: $750 toward your cruise for $375"); the offer sentence is left out when there is no offer. NCL's credit terms footnote still says two credits ("Two Credits ... DoubleUp!"), so the 3 and 4 credit choices carry one line: "NCL's fine print still mentions two credits. David will confirm the third with NCL before booking." ("the third and fourth" on the 4 credit choice; owner's wording).
- Family alerts Worker: booking requests with up to 4 credits, the offer's name in David's email ("Three of David's CruiseNext credits, NCL's TripleUp offer ($750 toward the cruise, pay David $375)"), and credits must match the choice. Redeploy it before merging.
- The wrong "DoubleUp offer ended (Nov 6, 2026)" issue was commented on and closed.

### Tests
- `tools/test_tools.py`: NCL's real TripleUp markup (saved 2026-11-07), every heading form, a heading and text that disagree, no number, unknown headings, schema 1 files, the one-time fix and the cases where it must not apply, and the schema 2 format check.
- `tools/page_test.py` (360 px): one, two, three and four credits (the fine print line only under the 3 and 4 credit choices), a schema 1 file, TripleUp on an Inside cabin, credits not read, and the request to a stand-in Worker with three credits.
- Worker tests: three credits with TripleUp, and credits that don't match the choice.

## [5.2.0] - 2026-10-29

Built on branch `family-tools-5.2.0` in the order the owner set: the DoubleUp watch, the payment data, Make Selection, the layout changes, then the price watch. Tested by the owner from raw.githack.com previews before the merge; the preview address (`TEST_ORIGIN`) is switched off in the merged Worker.

### Added
- DoubleUp watch (alerts to the owner only). The daily price job reads NCL's CruiseNext page (https://www.ncl.com/cruise-deals/cruisenext) once, before the prices, with `tools/fetch_offers.py`: whether the "Limited-Time Offer: DoubleUp!" banner is there, its exact text, and the cabin types and time before sailing read from that text (today: Balcony and above, at least 90 days). Wording it can't read is saved as null with a warning and never guessed. A page that can't be read keeps the previous state with a warning, never fails the price run and never opens an issue.
- `data/offers.json` (schema 1, public NCL text, dates and codes only), committed with the prices, checked by the new `tools/check_offers.py` before it replaces the old file and in the release check, and published by "Deploy site".
- One GitHub issue per change (main only): "DoubleUp watch started" on the first run (to test that the alert reaches the owner's email and phone), then "appeared", "ended" or "text changed", with the old and new text, the Eastern date and the link. Each change has its own marker, so a retry never opens a second issue, and a change whose issue couldn't be opened is tried again on the next run. The issue mentions the owner, so GitHub notifies by email and on the phone.
- Release check workflow: actionlint (pinned Docker image `rhysd/actionlint:1.7.7`, with shellcheck) on every push and pull request.
- Tests: `tools/test_tools.py` (NCL's real banner markup saved 2026-10-28, every kind of change, one issue per change, retries, unreadable pages and wording, Eastern dates, the format check, and no em dash in any tracked file).

- Payment data in `data/prices.json` (schema 4), read from the price summaries and availability answers the job already makes (no extra NCL calls), for Make Selection:
  - per ship, `payment`: the final payment date (NCL's "pay in full" date: Feb 11, 2027 for the Getaway, Feb 14, 2027 for the Aura), the deposit NCL lists at each party size with its cabin type and hours to pay, the Inside to Club Balcony Suite deposit per guest ($50 today), and NCL's deposit offer as NCL words it ("2-For-1 Deposits" today);
  - `deposit_rules`: Suite and Haven deposits are 10% of the cruise fare (NCL's rule), confirmed daily on any Suite or Haven price summary the job makes (the Aura at 5 guests is a Haven today);
  - `checks.deposits`: every deposit read today against its rule. A check that fails never stops the run; the number it checks is left empty (null) with a warning, as with other missing numbers.
  - A notice per ship on the GitHub run page ("Deposits Getaway: $50 per guest up to Club Balcony Suite, ...").
- Tests: whole runs of `tools/fetch_prices.py` against a stand-in for NCL (same 26 calls as before, failed party sizes, kept prices from before 5.2.0, deposit checks that fail, dates that disagree, no deposit offer) and a saved NCL answer.

- Make Selection: a button under each option card's total (once a cabin is chosen and every kid's age is set) opens a booking request window:
  - the selection (option, ship and dates, cabin and its description, party, Free at Sea choices, prepay and Florida switches);
  - "Are guest 1 and guest 2 Florida residents?" (Yes or No, nothing selected, required). The answer sets the Florida discount in the window even if the page switch differs, and the window says so; Yes asks for guest 1's Florida home address, which goes only to David;
  - the same price lines and Total as the card, with the window's Florida answer: cruise fare, taxes, the Florida resident rate, Free at Sea Plus, Unlimited Open Bar, Specialty Dining, the Total, and with prepay off the service charges paid onboard below the Total with "Can be removed at Guest Services.";
  - the deposit for each booking: NCL's deposit (read daily from NCL: $50 per guest up to Club Balcony Suite today, with NCL's 2-For-1 Deposits text; 10% of the cruise fare for Suites and The Haven, NCL's rule), or one of David's CruiseNext credits, or two while NCL's DoubleUp offer covers the cabin, with David's explainer under "How to pay the deposit";
  - the math: what's due at booking, the balance (the Total minus credits and what's paid at booking) and NCL's final payment date (Feb 11, 2027 Getaway, Feb 14, 2027 Aura), and what to pay David; 8 nights as two bookings plus both together;
  - the CruiseNext steps (NCL's sign-up page, cruisenext@ncl.com, Latitudes number required, guest 1 21 or older, not before about Nov 26, 2026);
  - each guest's details (names as on the passport or ID, date of birth checked against the ages on the page, gender, citizenship, Latitudes number; guest 1's email and phone) and the sender;
  - "Prices can change until NCL confirms the booking." Nothing typed is saved anywhere. Sending goes through the family alerts Worker (part B); until then the window checks every field and says nothing was sent.
- Tests: `tools/page_test.py` covers the window on every card at 360 px (deposits, credits, DoubleUp cases, a Haven, the Florida answer, 8 nights, field checks, a schema 3 file, sending to a stand-in Worker).

- Option tiles: the three options at the top are compact tiles in one row (stacked on a phone) with the label, ship(s), dates and nights, port chips, and the Aura's maiden voyage badge, christening note and video link. Each tile is an on/off button; pick one, two or all three to compare. Nothing is selected on the first visit ("Pick one or more options to compare."), and the choice is remembered on the device with the other saved choices.
- The full card of each selected option shows below the tiles in tile order, side by side on wide screens and stacked on a phone. The 8 night card has a Day by day for each ship.
- Tests: tiles at 360 px and 1280 px, remembered choices, list prices against card totals in 144 switch combinations, and the service charge line in both prepay states.

- Family price watch: "Watch this price" next to Make Selection on each card, one per cabin ("Watch the Getaway cabin price" and "Watch the Aura cabin price" on the 8 night card). The window shows the cabin and party size, asks "Are you a Florida resident?" (it only decides which price is watched: the Florida resident price or the website price), shows the price watched today for the cabin and per guest, and asks what to email about: a drop of at least an amount per guest (default $20), "only a few cabins left" and "sells out" (both ticked to start; no "few left" for Guarantee cabins), and how often (as soon as it happens, or at most once a day in the morning). A confirmation email has to be opened within 48 hours to start the watch. After a drop email the new price is watched; the few left and sold out emails come once. Checked twice a day after the refreshes; every email has a link to stop that watch and one to see or stop all of them; everything ends on Jun 11, 2027.
- The links in those emails open the page, which sends the token to the Worker and removes it from the address bar.
- New Cloudflare Worker `cruise-family-alerts` (`tools/family-alerts/worker.js`, separate from the other Workers) with a D1 database for the watches, Cloudflare Turnstile, and an Apps Script (`tools/family-alerts/apps-script/Code.gs`) that sends from the owner's Gmail within its daily limit, keeping 20 sends a day for booking requests. Only the page's address may call it. Tokens are stored only as SHA-256; logs hold no personal data. Setup steps: `tools/family-alerts/README.md`.
- Make Selection now sends: David gets the full request, the sender a copy without dates of birth or Latitudes numbers. Nothing from a booking request is stored or logged.
- Release check: fails while the Worker still accepts the raw.githack.com preview (`TEST_ORIGIN`, for testing only), or when the page has only one of the Worker's address and the Turnstile key. The release check workflow runs the Worker and Apps Script tests (`node --test`, Node 24).
- Tests: 28 Node tests (watches and their choices, one ship of 8 nights, limits, links, checks with drops, few left, sold out, once a day, skipped party sizes, waiting alerts, the Florida price, cleanup, the end date, booking emails and what the copy leaves out, nothing stored, nothing personal in the logs, no other addresses called; the Apps Script's secret, limits and reserve); `tools/page_test.py` covers the watch window and the links at 360 px, and checks the page's price watched against the Worker's own rule.

### Changed
- Every cabin price in the lists (each card's list, both 8 night pickers, the full tables) is now the cabin total with your choices (party, Free at Sea, Free at Sea Plus, the Florida discount, and service charges when prepaid), always equal to the card's Total for that cabin, and labelled as such. The 8 night pickers show the 8 night total with the other ship's chosen cabin. Lists are cheapest first by that price.
- Service charges paid onboard: the "+ $X service charges paid onboard" line under the total is gone; the service charge line now sits directly below the Total line ("Service charges (crew gratuities) (paid onboard, not in the total): 2 guests x $20 x 3 nights", "$120 onboard", "Can be removed at Guest Services."), one per ship for 8 nights. Prepaid, it stays inside the total.
- Every date-only field in `data/prices.json` is the Eastern date (checked dates of rates, gratuities and deposits, the Suite and Haven rule's date, each sailing's date), like every other "done that day" date. They were UTC dates.
- `data/prices.json` is schema 4. `tools/check_prices.py` checks the payment data; the release check still accepts the committed schema 3 file until the first refresh on main after the merge.

NCL calls: the price job goes from 26 to 27 a day (1 page load for the DoubleUp watch; the payment data, Make Selection and the price watch add none: the Worker reads the published data files). Per week about 918 instead of 911 (940 instead of 933 in a week with the Florida light check). NOTES.md, "DoubleUp watch" and "Payment data".

## [5.1.0] - 2026-10-27

### Added
- Florida resident rate switch, first in the card now called "Florida resident rate and gratuities" (before the prepay switch), on by default and saved with the other choices, as on the Joy page. The page reads `data/florida.json` and works out from it whether NCL offers a discount, so nothing in the page changes when NCL's offer does:
  - No discount in the latest check: "Selected. NCL isn't offering a Florida resident discount on these sailings right now (checked Oct 27, 2026)." Totals are website prices.
  - A discount: each cabin's own dollar amount comes off the fare of guests 1 and 2, with a line in the total ("Florida resident rate (checked Oct 27): 2 guests x $60 off the fare"). Cabins the check didn't cover say "not checked for this cabin" and use the website price. The 8 night total uses each ship's own amount. A discount on one ship only is named under the switch.
  - A Florida fare above the website fare counts as no discount and is never added. Less than $1 per guest is rounding, not a discount.
  - Switch off: website prices, nothing extra.
  - "Florida rates as of [date]" at the top; amber after 9 days; after 15 days the file is not used and the switch says when prices were last checked. Without the file, the switch says Florida prices aren't available and website prices are shown.
- `tools/fetch_florida.py`: the weekly check on the owner's AI PC, from a separate clone that only pushes main (`tools/florida-runner/README.md`). A light check of 5 cabins per ship (cheapest Inside, Oceanview, Balcony, Club Balcony Suite and Haven; 22 NCL calls, 10 signed in) once a week; only if it finds a discount, every available cabin on both ships the same day (122 calls today, 60 signed in), repeated weekly while the discount lasts, then back to light checks. Runs that aren't due make no NCL calls. Eastern dates; nothing from Jun 11, 2027. Hold guard on every NCL answer, address check on every address, refuses to commit unless the Git email is the owner's noreply address, waits while Joy's task has the browser profile, never starts within 20 minutes of Joy's next run. Scheduled task "June Florida rates" at 9:00 AM, 1:00 PM and 5:00 PM.
- `tools/check_florida.py`: format check for `data/florida.json` (numbers, codes and dates only), run by the release check when the file is present. "Deploy site" publishes the file when present.
- Tests: `tools/test_tools.py` (cadence, runs against a stand-in for NCL with call counts, the hold guard on signed-in answers, the commit guard, the format check); `tools/page_test.py` (no discount, a Florida fare above the website, amber, unused, a discount on both ships and on one, 4 guests, switch off, 360 px).

NCL calls per week: about 911 before, 933 after with no discount, 1,033 while a discount is active (NOTES.md, "Florida resident rates").

## [5.0.1] - 2026-10-21

### Fixed
- A redirect from NCL crashed the run (UnboundLocalError in `request()`) instead of being retried. Since the hold guard was added in 5.0.0, the redirect branch fell through to the hold check with no answer. Redirects, 5xx and network errors are retried after 30, 60 and 120 seconds again, then the run fails with a clear message. Seen on the Oct 21 counts run: NCL answered cabin/availability with a 302 to ncl.com.mx. New offline test for it. 0 extra NCL calls.

## [5.0.0] - 2026-10-15

Improvements carried over from the Norwegian Joy page (DASatizabal/joy-cabin-compare 1.4.0), built on branch `june-joy-upgrades`. This entry grows as each part is added.

### Fixed
- Stale prices: "done that day" now means the Eastern date (America/New_York, the time zone, so daylight saving time is handled), not the UTC date, in `tools/decide_run.py` (timed runs: GitHub's schedule and the Cloudflare timer) and in `tools/fetch_counts.py` (3 day full-sweep cadence). A manual run on Oct 12 at 9:35 PM Eastern saved prices at 2026-10-13T01:36Z, which counted as Oct 13 by UTC date, so every timed run on Oct 13 skipped and the page had no refresh that day.
- A hold signal in the price fetch now stops the whole run. Before, the per party size and age test error handlers would have caught it and gone on with the other party sizes.

### Added
- Every refresh (prices and counts, timed and manual) stops from the first sail date, Jun 11, 2027 (Eastern).
- `tools/decide_run.py --now` sets the clock for tests (replaces `--today`).
- `tools/test_tools.py`: offline tests (no NCL calls), run by the release check workflow on every push: the Oct 12 evening case, same-day skips, the counts-only case, manual and branch runs, the days after daylight saving time ends on Nov 1, the sail-date stop, and the counts full-sweep cadence.
- Hold guard on every NCL API answer (availability, price summary, age test, route-events, itinerary, cabin availability), on top of the address guard and the counts job's older check, both kept as they were. It stops the whole run on a real hold signal: a key with "hold", "holds" or "held" as a word (`heldUntil`, `holdId`, `onHold`), a reservation ID key, or "hold" as a word (or "heldUntil") in a text value. Words like household, cardholder, placeholder and threshold never match. The one exception is NCL's "HOLD" payment option in price summaries (`staterooms[].paymentOptions[].paymentType`), which is logged and allowed; any other hold signal in the same answer still stops the run. 0 extra NCL calls.
- NCL's ids are looked up on every run, never typed in: for each ship, the cruise page gives the itinerary code and packageId of the sailing on our date, and NCL's itinerary call confirms the packageId, date, ship and length and gives the sailingId. If the cruise page can't be used, the previous run's ids are tried with a warning in the data file, and the itinerary call still has to confirm them. Only each ship, its date, its length and the Miami home port are fixed. The counts job takes the ids from today's price file and checks the ship code too. +4 NCL calls per price run (2 cruise pages, 2 itinerary calls).
- `data/prices.json` schema 3: `warnings` and `sailings[].ncl_ids`. The release check still accepts the schema 2 file on main until the first refresh after the merge; each new file must be schema 3.
- The price run shows the NCL ids it used, and any warning, as notices on the GitHub run's summary page.
- Tests for the hold guard on real hold signals, ordinary words and saved NCL answers (`tools/test_data/`: seven Getaway price summaries with the HOLD payment option, and the answer of a real `manage-cabin` hold).

- "Prices as of" shows the Eastern date and time of day, for example "Oct 15, 6:17 AM ET" (was the date only). 0 NCL calls.
- `tools/page_test.py`: the Chromium test at 360 px (Playwright, run locally): no sideways scrolling, no script errors, "Prices as of" in Eastern time across daylight saving time, and the "Not found on NCL today" rules on a copy of the data file with missing numbers.
- Missing numbers are never guessed: taxes, gratuities or rates NCL doesn't show today use the previous run's value within the same limits as the Joy page (gratuities up to 3 days old with a passing age check, rates at any age), else become null with a warning in the data file. The format check allows null only with a matching warning. The page shows "Not found on NCL today" on that line, leaves it out of the total, and says which items aren't included (with the ship's name on the 8 night card). Before, such a day failed the whole run. A missing tax line never takes taxes out of the total, because NCL's cabin price includes them: the tax line says "Included above" and the card says NCL didn't show the per-guest tax split today.

- Kids Sail Free: NCL's offer is read from the availability answers the price job already fetches (0 extra NCL calls), stored per sailing as `kids_sail_free` (null when NCL doesn't list it; format checked), and shown as one line under the total for the chosen cabin when NCL lists it for that ship and cabin type. The line says the 3rd and 4th guests pay only taxes, fees and port expenses only where that cabin's own NCL prices show it; otherwise it says NCL's prices charge them a fare. It never changes a total. The price run shows whether NCL lists it, as a notice on the GitHub run's summary page.
- `tools/florida_proof.py`: a manual, one-time check (14 NCL calls, 6 signed in) of whether June's fares differ when signed in to a Florida resident NCL account. Writes and commits nothing; never scheduled. First run 2026-10-15: all 6 cabins $0 different, so June's Florida rates (item 9) are on hold and the "prices moved" warning (item 10) doesn't apply.

### Removed
- The "Added cost in [cabin] (fare and taxes): guest 3 +$X, guest 4 +$X" line under each card's total (Getaway, Aura and both ships on the 8 night card), as on the Joy page. Totals and everything else on the cards are unchanged; `added_vs_2` stays in `data/prices.json`. 0 NCL calls.

### Changed
- The prepay gratuities switch is off by default, like the Joy page. With it off, every total is what's paid now, without service charges ("Total to pay now"), with "+ $X service charges paid onboard (can be removed at Guest Services)" under the total; the service charge line is grey and marked onboard; the 8 night card adds both ships' service charges. With it on, totals include them, as before. The "Due before you sail" and "Charged onboard" lines were removed. Switch off: "Prepay gratuities (No)", "Pay onboard on the last day. Service charges are not in the totals. They're charged to your onboard account and can be removed at Guest Services." Switch on: unchanged. 0 NCL calls.
- Saved choices moved to the key `cruise-decision-guide-v5`. Choices saved under the old key are carried over once (guests, kid ages, cabins, Free at Sea) with the prepay switch reset to the new default.
- NCL's promotion terms page is read once per run instead of twice, like the Joy code: the price job is 26 NCL calls (it was 23 before 5.0.0, not 22 as first written here, and 27 after the id lookup).
- Commit messages "Refresh prices DATE" and "Refresh cabin counts DATE" use the Eastern date.
- The workflow's branch test trigger moved to `june-joy-upgrades`.
- Branch test runs (pushes to the development branch) fetch prices only and skip counts: about 26 NCL calls per push instead of about 165 with a full counts sweep. Counts run on a branch only from a manual run with a chosen count mode. Branch runs still never commit data or publish.

## [4.10.0] - 2026-10-12

An outside timer for the daily refresh, because GitHub's schedule has been unreliable for this repo.

### Added
- `tools/refresh-trigger/worker.js`: a small Cloudflare Worker (separate from the Deck Finder Worker) with cron triggers at 10:20 and 15:05 UTC. Each one asks GitHub to start "Refresh prices" on main with source "timer", using a fine-grained token stored only as the Worker secret `GITHUB_TOKEN`, and logs GitHub's answer. Visiting the Worker's address only returns a short message.
- `tools/refresh-trigger/README.md`: steps to create the token, set up the Worker in the Cloudflare dashboard, test it, and check it the next morning.
- "Refresh prices" workflow_dispatch input `source` (manual or timer). Timer runs use the same skip logic as scheduled runs, are titled "Refresh prices (timer)", and run the keepalive job. Manual runs still always run fully.

### Changed
- The GitHub schedule times (10:17, 14:47, 19:37 UTC) stay as backups.
- NOTES.md: the GitHub schedule history for this repo (the 10:17 slot never fired on time; other runs came 1 to 7 hours late; none by 17:16 UTC on Oct 12).

## [4.9.2] - 2026-10-10

### Changed
- Free at Sea Plus line, in every Free at Sea set: "Adds unlmt. Wi-Fi\\top shelf spirits\\Starbucks\\bottled water\\daily svc. chrg. $[adult rate]/adult/night." with a literal backslash between items and the adult rate from the data file. Checked on the rendered page: the backslashes show as typed. It takes 2 lines at 360 px wide.

## [4.9.1] - 2026-10-10

### Changed
- Shorter Free at Sea lines so they fit on a phone. Under the switches: "Premium spirits, 100+ cocktails, sodas and juices, plus drinks at Great Stirrup Cay."; "[N] specialty restaurant meal(s) per guest, about a $40 to $60 value each." (N from each ship's price summary); "Adds unlimited Wi-Fi, top shelf spirits, Starbucks, bottled water, and all crew gratuities. $[adult rate] per adult per night." (rate from the data file).
- Below the switches, three lines in this order: the under 21 and under 13 rules, "Always included: 150 minutes of Wi-Fi per guest and a $50 excursion credit per port for guest 1.", and "Choose at least 24 hours before sailing. No changes onboard."
- Measured at 360 px wide: every line takes 2 lines except the Free at Sea Plus line, which takes 3.

## [4.9.0] - 2026-10-10

Free at Sea explained in short lines instead of a table.

### Added
- A "See NCL's full drink list (PDF)" link above each set of Free at Sea switches, opening NCL's 2026 Beverage Packages Flyer in a new tab.
- One short line under each Free at Sea switch in every option card: what Unlimited Open Bar includes and the under 21 rules; Specialty Dining meals per guest (1 on the Getaway, 2 on the Aura, each ship's own number in the 8 night card); what Free at Sea Plus adds, with the adult rate per night from the data file.
- Under the switches: "Always included: 150 minutes of Wi-Fi for each guest, and a $50 shore excursion credit per port of call for guest 1." (confirmed on NCL's promotion terms, 2026-10-10) and "Choices must be made at least 24 hours before sailing and can't be changed onboard."

### Removed
- The "What's included?" comparison table, which was too wide and too much at once on a phone.

### Notes
- NOTES.md records the flyer's fine print, including its "Unlimited open bar at Great Stirrup Cay (where applicable)" wording under Free at Sea Plus, and the owner's firsthand finding that Great Stirrup Cay drinks were included with regular Free at Sea Open Bar (Getaway, Oct 2, 2026). All charges still come from NCL's live price summaries.

## [4.8.0] - 2026-10-09

Backup times for the daily refresh, because GitHub's scheduled runs can be late or dropped.

### Added
- "Refresh prices" now also runs at 14:47 and 19:37 UTC (10:47 AM and 3:37 PM Miami time), besides 10:17 UTC.
- A first job, `decide` (`tools/decide_run.py`), for scheduled runs: if `data/prices.json` and `data/counts.json` were both saved today (UTC date of `saved_at`), the run ends right away as a success and skips the price, counts and publish jobs; if prices were saved today but counts were not, only counts run. It shows which case applied as a "Refresh decision" notice on the run's summary page. Manual runs and branch test runs always run fully. The keepalive job still runs on every scheduled run.
- NOTES.md: how to tell from the Actions tab which scheduled time did the work and which ones skipped; a To do item for triggering the refresh from the Cloudflare Worker or the AI PC if GitHub schedules stay unreliable.

### Fixed
- Merged `main` into the branch again. The first scheduled run (Refresh prices #13, on main) had committed new data files, so `data/prices.json` and `data/counts.json` conflicted. Main's newer versions were kept (prices saved 2026-10-09T17:00:33Z, counts saved 2026-10-09T17:00:40Z, light). Main's price file was written by the 4.6.0 code, so the `party_sizes` block the format check needs was added (every party size updated, as of 17:00:33Z). Both pass their format checks.

## [4.7.1] - 2026-10-09

### Fixed
- Branch test runs of "Refresh prices" no longer commit `data/prices.json` or `data/counts.json`. They still fetch and run both format checks, then stop; only runs on `main` commit data files. This stops the branch's data files from conflicting with `main`'s, which made GitHub report that the branch couldn't merge automatically.
- Merged `main` into the branch. `data/prices.json` and `data/counts.json` conflicted (main's 16:10 UTC manual refresh against the branch's 16:16 UTC test run); the newer branch versions were kept and both pass their format checks.

## [4.7.0] - 2026-10-09

### Added
- Per party size fallback in the daily price fetch. If one party size on one ship fails its checks, that ship and party size keep the previous prices, the page marks them "Not updated today" with the date they are from, and everything else refreshes and publishes. The run fails only if every party size on a ship fails, or if kept prices would be more than 3 days old. `data/prices.json` records this per sailing in `party_sizes` (`updated`, `as_of`, `why`); the format check covers it. The age test keeps the previous gratuities the same way.
- Aura badge in Option 2 and Option 3: "🍾 Maiden Voyage from Miami 🎆", a short note about her christening, and a "Watch: Meet Norwegian Aura" link.
- "What's included?" under each set of Free at Sea switches: a Free at Sea versus Free at Sea Plus comparison (Unlimited Open Bar, Specialty Dining, Wi-Fi, service charges), with the Plus daily rates and the service charge rates taken from the data file. The columns stack on a phone.

### Changed
- The formula cross check now uses each price summary's own gratuity lines, so each party size is checked on its own before it is used.
- 8 night explainer: "you get off the Getaway" instead of "you leave the Getaway".

### Notes
- NCL's $0 prices for the Getaway at 4 and 5 guests (2026-10-09 early UTC) were gone by 16:06 UTC. No "3rd and 4th guest free" promotion is listed for this sailing and guests 3 to 5 pay real fares, so no promotion badge was added.
- NCL lowered taxes, fees and port expenses by $50 per guest on 2026-10-09: Getaway $200 to $150, Aura $210 to $160. Cabin prices dropped by the same amount.

## [4.6.0] - 2026-10-09

Free at Sea choices per cabin, crew gratuities, and what is due before sailing versus onboard.

### Added
- Free at Sea switches for each cabin, in the same iOS style as the 2.x page: Unlimited Open Bar (on), Specialty Dining (on) and Free at Sea Plus (off). All guests in a cabin share the choice. For 8 nights the Getaway and the Aura each have their own set, since they are separate bookings. Turning Free at Sea Plus on also turns on Open Bar and Specialty Dining; turning either of those off turns Plus off.
- Free at Sea Plus per guest per night: 21 and over at the adult rate, a guest 1 or 2 aged 3 to 20 at the child rate; 2 and under, and under 21 in position 3 or later, are not charged.
- Service charges (crew gratuities) per guest per night for every guest 3 and older, at NCL's Suite and Haven rate or standard rate, as their own line. Guests covered by Free at Sea Plus don't pay them (Plus includes prepaid service charges).
- A "Gratuities total" line (service charges, Open Bar and Specialty Dining gratuities) in every total.
- A "Gratuities" card with a "Prepay gratuities" / "Pay onboard on the last day" switch and the note "Daily gratuities can be adjusted or removed onboard at Guest Services." Every total is split into "Due before you sail" and "Charged onboard".
- `rates` in `data/prices.json`, read daily from NCL's pages with source and date: Free at Sea Plus adult and child rates and the Open Bar and soda rates (promotion terms page), and the service charge rates and minimum age (NCL's service charge FAQ). If a page can't be read, the previous rate is kept with a warning. The Open Bar and soda amounts from NCL's price summary are cross checked against these rates.
- The price fetch retries an availability answer that shows nothing available at a real price, and a price summary with a $0 total, after 30, 60 and 120 seconds.

### Changed
- Light count days re-check only counts under 15 (was under 50), plus the next pricier category each one needs. About 75 calls instead of about 95 (full sweep about 140).

## [4.5.0] - 2026-10-09

Cabin counts are separated from prices, so prices never depend on them, and count traffic is lighter.

### Added
- `data/counts.json`, a separate cabin counts file with its own `saved_at`, written by the new `tools/fetch_counts.py` and checked by the new `tools/check_counts.py`.
- Count schedule: a full sweep (every category, every party size) when the last full sweep was 3 or more days ago, and on the other days a light re-check of only the counts that were under 50, plus the next pricier category each one needs for the subtraction. 3 seconds between count calls. The mode is recorded in the file (`mode`, `mode_reason`, `last_full_sweep`) and in the commit message ("Refresh cabin counts DATE (full)" or "(light)").
- "Refresh prices" can be run by hand with a cabin counts choice: auto, full or light.
- The page shows "Cabins left as of [date]" from `counts.json`. If the file is missing, unreadable or more than 7 days old, the date and every count label are hidden.

### Changed
- "Refresh prices" now has two parts. The price job (itineraries, availability, price summaries, age test) commits `data/prices.json` and publishes on its own, as before. A separate counts job runs after it (even if the price job failed), commits `data/counts.json` and publishes again. If the counts job fails, the published prices stay and the page keeps the last good counts.
- Descriptions are built on the page from the price file plus, when fresh, where each category's open cabins are from the counts file. `data/prices.json` no longer holds counts or open-cabin details.
- "Deploy site" copies `data/counts.json` when present, takes a label for its artifact name (`prices` or `counts`), and queues publishes in the deploy job's concurrency group.
- The price job's time limit is back to 20 minutes; the counts job has 60.

## [4.4.0] - 2026-10-08

### Added
- Cabins left: each category button, each dropdown option in Different cabins mode and each row of the full tables shows "Plenty left" (50 or more), "Getting low" (10 to 49) or "Only X left" (under 10). Nothing is shown for Guarantee cabins or counts marked unreliable.
- The fetch script reads NCL's cabin/availability call for every available non-Guarantee category at every party size, most expensive first, and counts cabins by subtracting location totals. Counts are marked unreliable (and not shown) when a call returns another cabin type's code, when two categories tie in price, or when the subtraction is not positive. The reasons are logged in the data file under `checks.counts`.
- Descriptions gain where each category's open cabins are: missing decks (the Aura's grouped Inside and Balcony codes) and missing forward, midship, aft locations (the Getaway's grouped codes), taken only from NCL's list of open cabins.
- The run stops if a cabin/availability answer mentions "hold" or "heldUntil".

### Changed
- Every cabin picker defaults to the cheapest available non-Guarantee category. Guarantee categories stay in the lists and can still be picked; when a type has only Guarantee categories available, the cheapest Guarantee one is the default.
- Workflow actions moved to their Node.js 24 versions: actions/checkout v7, actions/configure-pages v6, actions/upload-pages-artifact v5 (uses upload-artifact v7), actions/deploy-pages v5. Every job runs on `ubuntu-24.04` instead of `ubuntu-latest`.
- The refresh job may now take up to 45 minutes (about 160 NCL calls).

### Fixed
- POST requests to NCL no longer follow redirects. A redirect, a 5xx or a network error is logged with its status code and Location header and retried after 30, 60 and 120 seconds before the run fails.
- "Deploy site" uploads in a "build" job and publishes in a separate "deploy" job, names the artifact per run attempt, and retries the publish once after 30 seconds. This addresses deploy-pages reporting 0 artifacts right after a successful upload in the same job.

## [4.3.0] - 2026-10-08

The site is now published by GitHub Actions, so the daily price refresh reaches the family page.

### Added
- `.github/workflows/deploy-pages.yml` ("Deploy site"): publishes `index.html` and `data/prices.json` to GitHub Pages on every push to `main`, on demand, and when called by the refresh. It runs the release check first and only ever publishes `main`.
- The daily refresh now publishes the site in the same run, right after its data commit ("publish" job). Commits made with `GITHUB_TOKEN` don't start a Pages build on their own, which is why this is needed.
- Keep-alive for the daily schedule ("keepalive" job): on every scheduled run on `main`, the refresh marks its own workflow enabled again through GitHub's API. GitHub turns off scheduled workflows in public repos after 60 days without repository activity and doesn't define activity, so this is a safety net on top of the daily data commit. It never fails the run.

### Changed
- GitHub Pages must be switched from "Deploy from a branch" to "GitHub Actions" (Settings, Pages, Source). See NOTES.md, "Publishing (4.3.0)", for the order of steps.

## [4.2.1] - 2026-10-07

### Fixed
- When a cabin list has only one available option, it now shows that option as a button that is already selected, with no tap action and no hover effect. Before, the 3 and 5 night cards showed no list at all in that case. This applies to every cabin picker, including both ship pickers in Different cabins mode (which show the single option as a selected button instead of a one-item dropdown).

## [4.2.0] - 2026-10-07

Kid pricing now follows NCL's confirmed age rules.

### Added
- Guests are listed in NCL's order: adults first, then kids oldest first.
- Unlimited Open Bar per guest: 21 and over pay the full gratuity, a guest under 21 in position 2 (only possible with 1 adult) pays NCL's soda package instead, and guests under 21 in position 3 or later pay nothing. Specialty Dining: 13 and over pay, under 13 eat free, in any position.
- Breakdown wording such as "Unlimited Open Bar: 1 guest x $96, 1 guest x $37.50 (soda package, under 21)" and "Specialty Dining: 2 guests x $20 (under 13 eat free)". Amounts with cents show the cents.
- Kid dropdowns are labeled "Kid 1 age on Jun 11, 2027", with the note "Use each kid's age on Jun 11, 2027." under the Kids counter. The guest summary shows NCL's guest order.
- Daily age test in the fetch script: one price summary per ship for 1 adult, a 15 year old and a 7 year old (birth dates only, no names). The adult Open Bar, soda package and Specialty Dining amounts per guest are read from it, so the Aura's numbers come from NCL ($160, $62.50 and $40).
- Age cross check: the page's formula for that party must match NCL's total within $5 on each ship, or the run fails. The run also fails if NCL's age rules change.

### Fixed
- Cabin totals now use NCL's average per person price with cents (for example $455.66), so a 3 guest total matches NCL to the dollar. Before, rounding the average first could add $1.

## [4.1.0] - 2026-10-07

### Added
- Plain cabin descriptions instead of technical names, for example "Balcony, Decks 12 to 14 (BA)" or "Family Balcony, Decks 13 and 14, midship (B4)". The NCL code stays in small grey text. Sizes are shown where NCL gives them for that one code.
- Description fields in the data file (`description`, `decks`, `location`, `size`, `details_source`, `shares_ncl_description_with`), rebuilt on every daily refresh. The format check covers them.

### Changed
- "Kids (under 21)" sits directly under "Adults (21+)", and the kid age dropdowns appear right under the Kids counter.
- Cabin type has its own card, directly below "Who is in the cabin".
- The cabin selection lists (the tap-to-choose category buttons, and for 8 nights the Same/Different toggle and the two cabin pickers) now sit between each option card's heading and its prices.

## [4.0.0] - 2026-10-07

Prices now come from NCL's booking system, cabin by cabin, with every line of the total shown. The data file format changed (schema 2), so this is a major version.

### Added
- Specific cabin categories (for example Family Balcony B4) under each cabin type, with prices for the current party, cheapest first. Tap one to choose it.
- Guest counters for "Adults (21+)" and "Kids (under 21)", with an age dropdown for each kid. Adults plus kids must total 2 to 5 with at least 1 adult; anything else is blocked with a plain message.
- Each total shows its own lines: cruise fare, NCL's taxes, fees and port expenses, Unlimited Open Bar and Specialty Dining gratuities, then the total, per person price and cost per night.
- Free at Sea gratuities by age: 21 and over pay Open Bar and Specialty Dining, 13 to 20 pay Specialty Dining only, 12 and under pay neither. The page shows who is charged, for example "Unlimited Open Bar: 2 guests x $96".
- Real added cost for guests 3, 4 and 5 in the same category (fare and taxes).
- Full tables of every cabin on each ship for the current party. Unavailable cabins are greyed out with the reason: "Sold out", "Holds only X guests" or "Sold out for this party size".
- Guarantee categories (IX, OX, BX, MX) are labeled "Guarantee: NCL picks your cabin location".
- Daily cross checks in the data file: extra guest price consistency (logged) and fare plus taxes plus gratuities against NCL's price summary (fails the run when off by more than $5).
- The fetch script refuses any address containing "manage-cabin" or "hold".

### Changed
- `tools/fetch_prices.py` reads NCL's vacation-builder API (stateroom-types-availability and price-summary) and the route-events itinerary, with 2 seconds between calls, instead of the public sailing pages.
- Same cabin mode matches by broad type and defaults to the cheapest available category on each ship. Different cabins mode picks any available category on each ship.
- `tools/check_prices.py` checks the new data format.

### Removed
- CruiseFeed: the weekly cross check, the workflow option, the footer message and the repo secret steps.
- The "Includes about $200 per guest in taxes" notes and the "Free at Sea charge: not yet available" placeholder (both are now real lines).
- The "Estimated add-on" label (replaced by the real added cost).
- The 2 to 5 guest buttons (replaced by the adult and kid counters).
- The old Norwegian Joy CSV files (still in git history).

## [3.0.0] - 2026-10-07

The page is now a decision guide for the family's June 2027 cruise. It replaces the Norwegian Joy (Nov 2026) cabin selector, which stays available on `main` until this branch is merged and in git history after that.

### Added
- Three options side by side: 3 nights on the Norwegian Getaway (Jun 11 to Jun 14, 2027), 5 nights on the Norwegian Aura (Jun 14 to Jun 19, 2027), and 8 nights on both back to back.
- Guest selector for 2, 3, 4 or 5 people per cabin, and a cabin type selector (Inside, Oceanview, Balcony, Club Balcony Suite, Suite, The Haven). Studio is hidden because it only fits one guest.
- 8-night toggle: "Same cabin on both ships" (like for like matching, with the mini-suite rule) or "Different cabin on each ship" (a picker for each ship).
- Per person and total prices, cost per night, tax notes ("Includes about $200 / $210 / $410 per guest in taxes"), the "Estimated add-on (NCL's cheapest cabin for that party size)" line for 3 to 5 guests, and a "Free at Sea charge: not yet available" placeholder.
- Plain language box explaining the ship change in Miami on Jun 14, the expected terminal, and the two visits to Great Stirrup Cay.
- Table of every cabin type for the chosen party size.
- "Prices as of" date from the data file, and the CruiseFeed cross check status in the footer.
- `data/prices.json`, written by `tools/fetch_prices.py` from NCL's public sailing pages (8 page loads: both sailings at 2, 3, 4 and 5 guests).
- `tools/check_prices.py`: format check for the data file.
- `tools/check_release.py` and `.github/workflows/check.yml`: release gate on every push and pull request (data format, version matches this changelog).
- `.github/workflows/refresh-prices.yml`: daily refresh on GitHub's runners, a weekly CruiseFeed cross check when the `CRUISEFEED_KEY` repo secret exists, and a format check that keeps the old data file when the new one is bad.

### Removed
- The Norwegian Joy cabin cards, deposit options, package toggles and child age inputs. The old CSV price files are no longer read by the page.

## [2.5.0] and earlier

Norwegian Joy (Nov 20 to Nov 23, 2026) cabin selector. See the git history on `main` for details.

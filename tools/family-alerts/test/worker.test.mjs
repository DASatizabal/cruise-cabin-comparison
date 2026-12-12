// Tests of tools/family-alerts/worker.js: node --test "tools/family-alerts/test/*.test.mjs"
// No network and no NCL calls: Turnstile and the Apps Script are stand-ins.
// 6.0.0: alerts are off. The price watch routes only answer that alerts were turned off, the cron
// handler does nothing, and nothing is stored (NOTES.md, "Alerts off and NCL's new fares (6.0.0)").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadWorker, FakeD1, fakeNet, env as makeEnv, post, logs, REPO, ORIGIN } from "./helpers.mjs";

const worker = await loadWorker();
const net = fakeNet();
const EM_DASH = String.fromCharCode(0x2014);

const fresh = () => { const db = new FakeD1(); return { db, env: makeEnv(db) }; };
const files = () => { net.files = {}; };
const lastMail = () => net.mails[net.mails.length - 1];
const ALERTS_OFF = "Price alerts were turned off on Dec 11, 2026. Nothing was saved and no more alert emails will be sent.";

test("GET / answers with a short message; other origins are refused; the preflight", async () => {
  const { env } = fresh();
  const r = await worker.default.fetch(new Request("https://family.test/"), env);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Nothing to see here/);
  const bad = await post(worker, env, "/booking", {}, "https://evil.example");
  assert.equal(bad.status, 403);
  const pre = await worker.default.fetch(new Request("https://family.test/booking", { method: "OPTIONS", headers: { Origin: ORIGIN } }), env);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal((await post(worker, env, "/nothing", {})).status, 404);
  assert.equal((await post(worker, env, "/booking", "{not json")).status, 400);
  assert.equal((await post(worker, env, "/booking", "x".repeat(40000))).status, 400);
});

test("6.0.0 alerts off: the price watch routes store and send nothing; the cron handler does nothing", async () => {
  const { db, env } = fresh();
  const sends = net.mails.length, calls = net.calls.length;
  const watch = { option: "G", ship: "G", cabin: "B4", guests: 2, florida: false, drop_pp: 20, few: true, sold_out: true,
                  frequency: "now", email: "family.one@example.com", page: "https://dasatizabal.github.io/cruise-cabin-comparison/", turnstile: "good-token" };
  for (const [path, body] of [["/watch", watch], ["/confirm", { token: "a".repeat(43) }], ["/unsubscribe", { token: "a".repeat(43) }],
                              ["/manage", { token: "a".repeat(43) }], ["/watch", "{not json"]]) {
    const r = await post(worker, env, path, body);
    assert.deepEqual([r.status, r.body], [410, { ok: false, error: "alerts_off", message: ALERTS_OFF }], path);
    assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGIN, "the page can read the answer");
  }
  assert.equal((await post(worker, env, "/watch", watch, "https://evil.example")).status, 403);
  await worker.default.scheduled({ cron: "30 12 * * *" }, env, { waitUntil() { throw new Error("nothing to wait for"); } });
  assert.equal(logs[logs.length - 1], "checks: alerts are off, nothing to do");
  assert.deepEqual([net.mails.length, net.calls.length, db.tables()], [sends, calls, []], "no email, no call, no table");
  const src = readFileSync(new URL("tools/family-alerts/worker.js", REPO), "utf-8");
  for (const x of ["env.DB", "runChecks", "startWatch", "CREATE TABLE"]) assert.ok(!src.includes(x), x);
});

// ---------- /booking ----------
const LINES = [{ item: "Cruise fare", value: "$1,500" }, { item: "Taxes, fees and port expenses: 3 x $150", value: "$450" },
               { item: "Florida resident rate (checked Oct 27): 2 guests x $60 off the fare", value: "−$120" },
               { item: "Unlimited Open Bar: 2 guests x $81, 1 guest x $37.50 (soda package, under 21)", value: "$199.50" },
               { item: "Specialty Dining - 1 Meal: 3 guests x $20", value: "$60" },
               { item: "Gratuities paid now (service charges are paid onboard)", value: "$259.50" }];
const ONBOARD = [{ item: "Service charges (crew gratuities) (paid onboard, not in the total): 3 guests x $20 x 3 nights", value: "$180 onboard" }];
function bookingBody(over = {}) {
  const b = {
    kind: "booking", page_version: "5.2.0", prices_saved_at: "2026-10-28T10:21:44Z", note: "Prices can change until NCL confirms the booking.",
    option: "Option 1: 3 nights", party: { adults: 2, kid_ages: [15] }, page_switches: { prepay_gratuities: false, florida_resident_rate: true },
    florida: { residents: true, address: { street: "1 Test Street", city: "Miami", state: "FL", zip: "33101" } },
    bookings: [{ ship: "Norwegian Getaway", depart: "2027-06-11", return: "2027-06-14", nights: 3, cabin_type: "Balcony",
                 category: "B4", description: "Balcony, Decks 9 to 12", guarantee: false, free_at_sea: { bar: true, dining: true, plus: false },
                 lines: LINES, total: 2089.5, onboard: ONBOARD,
                 deposit_choice: "credit1", ncl_deposit: { amount: 150, rule: "$50 per guest", due_hours: 74, offer: "2-For-1 Deposits" },
                 credits: 1, credit_value: 250, due_at_booking: 0, balance: 1839.5, balance_due: "2027-02-11", pay_david: 125 }],
    guests: [{ position: 1, adult: true, age_on_sail_date: null, first: "Ann", middle: "", last: "Tester", date_of_birth: "1980-02-03", gender: "Female", citizenship: "USA", latitudes: "123456789" },
             { position: 2, adult: true, age_on_sail_date: null, first: "Bob", middle: "Q", last: "Tester", date_of_birth: "1979-04-05", gender: "Male", citizenship: "USA", latitudes: "987654321" },
             { position: 3, adult: false, age_on_sail_date: 15, first: "Cy", middle: "", last: "Tester", date_of_birth: "2011-08-09", gender: "Male", citizenship: "USA", latitudes: null }],
    guest1: { email: "ann@example.com", phone: "305 555 0100" },
    sender: { is_guest1: false, name: "Sam Sender", email: "sam@example.com" },
    turnstile: "good-token",
  };
  return { ...b, ...over };
}

test("booking: David gets everything, the sender a copy without dates of birth or Latitudes numbers; the window's lines; nothing stored", async () => {
  const { db, env } = fresh();
  files();
  const before = db.dump();
  const sends = net.mails.length;
  const r = await post(worker, env, "/booking", bookingBody());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { ok: true, copy: true });
  const [toDavid, copy] = net.mails.slice(sends);
  assert.deepEqual([toDavid.to, toDavid.kind, toDavid.replyTo, toDavid.subject], ["owner", "booking", "sam@example.com", "Booking request: Option 1: 3 nights (Sam Sender)"]);
  assert.deepEqual([copy.to, copy.subject, copy.replyTo], ["sam@example.com", "Your cruise selection was sent to David", undefined]);
  const breakdown = [...LINES.map(x => `${x.item}: ${x.value}`), "Total: $2,089.50", `${ONBOARD[0].item}: ${ONBOARD[0].value}`, "  Can be removed at Guest Services."].join("\n");
  for (const body of [toDavid.body, copy.body]) assert.ok(body.includes(breakdown), body);
  for (const x of ["born Feb 3, 1980", "born Apr 5, 1979", "born Aug 9, 2011", "Latitudes number 123456789", "Latitudes number 987654321",
                   "1 Test Street, Miami, FL 33101", "Guest 1's email: ann@example.com", "Guest 1's mobile phone: 305 555 0100",
                   "Sent by: Sam Sender <sam@example.com>", "Prices can change until NCL confirms the booking.", "Cabin: Balcony: Balcony, Decks 9 to 12 (B4)",
                   "Party: 2 adults and 1 kid (age 15 on Jun 11, 2027)", "Deposit: One of David's CruiseNext credits ($250 toward the cruise, pay David $125)",
                   "Balance, due by Feb 11, 2027: $1,839.50", "Guest 3: Cy Tester, age 15 on Jun 11, 2027"]) {
    assert.ok(toDavid.body.includes(x), x);
  }
  for (const x of ["1980", "1979", "2011-08-09", "Aug 9, 2011", "123456789", "987654321", "Test Street", "ann@example.com", "555 0100"]) {
    assert.ok(!copy.body.includes(x), "the copy has " + x);
  }
  for (const x of ["Hi Sam Sender,", "Guest 1: Ann Tester, adult, Female, citizenship USA"]) assert.ok(copy.body.includes(x), x);
  const me = await post(worker, env, "/booking", bookingBody({ sender: { is_guest1: true, name: "Ann Tester", email: "ann@example.com" } }));
  assert.equal(me.status, 200);
  const mine = lastMail();
  assert.ok(mine.body.includes("1 Test Street") && mine.body.includes("ann@example.com") && !mine.body.includes("1980") && !mine.body.includes("123456789"));
  assert.deepEqual([before, db.tables()], ["[]", []], "nothing stored");
  for (const m of net.mails.slice(sends)) assert.ok(!(m.body + m.subject).includes(EM_DASH));
  // Prepaid: no onboard line.
  const pre = bookingBody();
  pre.bookings[0].onboard = [];
  await post(worker, env, "/booking", pre);
  assert.ok(!net.mails[net.mails.length - 2].body.includes("Can be removed at Guest Services."));
});

test("booking: 8 nights, two bookings and the totals; NCL's deposit wording (no deposit offer since 6.0.0)", async () => {
  const { env } = fresh();
  files();
  const two = bookingBody();
  const g = two.bookings[0];
  two.option = "Option 3: 8 nights";
  two.bookings = [{ ...g, total: 2000, deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 150, balance: 1850, pay_david: 0 },
                  { ...g, ship: "Norwegian Aura", depart: "2027-06-14", return: "2027-06-19", nights: 5, total: 3000, deposit_choice: "credit2", credits: 2, credit_value: 500, due_at_booking: 0, balance: 2500, pay_david: 250, balance_due: "2027-02-14" }];
  const r = await post(worker, env, "/booking", two);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const body = net.mails[net.mails.length - 2].body;
  for (const x of ["Booking 1: Norwegian Getaway, Jun 11 to Jun 14, 2027 (3 nights)", "Booking 2: Norwegian Aura, Jun 14 to Jun 19, 2027 (5 nights)",
                   "Deposit: NCL's deposit: $150 ($50 per guest), due within 74 hours of booking\n",
                   "Deposit: Two of David's CruiseNext credits, NCL's DoubleUp offer ($500 toward the cruise, pay David $250)",
                   "Both bookings together\nTotal: $5,000\nPaid to NCL at booking: $150\nBalances: $4,350\nPay David for the credits: $250"]) {
    assert.ok(body.includes(x), x);
  }
  assert.ok(!body.includes("2-For-1"), "an offer sent by an older page is not repeated");
  assert.equal((await post(worker, env, "/booking", { ...two, bookings: [two.bookings[0]] })).status, 400);
});

test("booking: malformed requests, a failed check and a busy email service send nothing", async () => {
  const { env } = fresh();
  files();
  const sends = net.mails.length;
  const bad = [
    { kind: "watch" }, { option: "Option 9" }, { party: { adults: 0, kid_ages: [5, 6] } }, { party: { adults: 4, kid_ages: [1, 2] } },
    { guests: [] }, { guest1: { email: "nope", phone: "1" } }, { sender: { is_guest1: false, name: "", email: "sam@example.com" } },
    { florida: { residents: "yes", address: null } },
  ];
  for (const over of bad) assert.equal((await post(worker, env, "/booking", bookingBody(over))).status, 400, JSON.stringify(over));
  const edits = [b => { b.guests[0].latitudes = "12ab"; }, b => { b.guests[0].first = "x".repeat(61); }, b => { b.bookings[0].lines = []; },
                 b => { b.bookings[0].lines[0].value = 5; }, b => { b.bookings[0].onboard = [ONBOARD[0], ONBOARD[0]]; }, b => { b.bookings[0].total = "1"; }];
  for (const edit of edits) {
    const b = bookingBody();
    b.bookings[0] = structuredClone(b.bookings[0]);
    b.guests = structuredClone(b.guests);
    edit(b);
    assert.equal((await post(worker, env, "/booking", b)).status, 400, edit.toString());
  }
  assert.equal((await post(worker, env, "/booking", bookingBody({ turnstile: "bad-token" }))).body.error, "check");
  assert.equal(net.mails.length, sends);
  net.mailMode = "quota";
  const busy = await post(worker, env, "/booking", bookingBody());
  net.mailMode = "ok";
  assert.deepEqual([busy.status, busy.body.error], [503, "mail"]);
});

test("the Worker's logs hold nothing personal; it calls no other address", async () => {
  const text = logs.join("\n");
  assert.ok(logs.length > 5);
  for (const x of ["@", "Tester", "Sam Sender", "Test Street", "123456789", "1980", "305 555"]) assert.ok(!text.includes(x), x);
  const hosts = new Set(net.calls.map(u => new URL(u).host));
  assert.deepEqual([...hosts].sort(), ["challenges.cloudflare.com", "script.google.test"]);
  assert.ok(net.calls.every(u => !/ncl\.com/i.test(u)));
});

test("the Worker file: TEST_ORIGIN off and no em dash", () => {
  const src = readFileSync(new URL("tools/family-alerts/worker.js", REPO), "utf-8");
  assert.match(src, /^const TEST_ORIGIN = "";$/m, "the preview address is switched off in the committed Worker");
  assert.ok(!src.includes(EM_DASH));
});

test("booking: three credits with NCL's TripleUp offer (5.3.0); credits must match the choice", async () => {
  const { env } = fresh();
  files();
  const three = bookingBody({ page_version: "5.3.0" });
  three.bookings[0] = { ...three.bookings[0], deposit_choice: "credit3", credits: 3, credit_offer: "TripleUp!", credit_value: 750, balance: 1339.5, pay_david: 375 };
  const r = await post(worker, env, "/booking", three);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const body = net.mails[net.mails.length - 2].body;
  for (const x of ["Deposit: Three of David's CruiseNext credits, NCL's TripleUp offer ($750 toward the cruise, pay David $375)",
                   "CruiseNext credits toward the cruise: $750", "Pay David for the credits: $375"]) {
    assert.ok(body.includes(x), x);
  }
  assert.ok(!body.includes("DoubleUp"));
  const bad = (k) => { const b = bookingBody(); b.bookings[0] = { ...b.bookings[0], ...k }; return b; };
  for (const k of [{ deposit_choice: "credit3", credits: 2 }, { deposit_choice: "credit5", credits: 5 }, { deposit_choice: "ncl", credits: 1 },
                   { deposit_choice: "credit2", credits: 2, credit_offer: "x".repeat(41) }]) {
    assert.equal((await post(worker, env, "/booking", bad(k))).status, 400, JSON.stringify(k));
  }
});

test("1 guest booking: one guest, the Florida question in the singular, NCL's deposit for 1 guest, the solo cabin line", async () => {
  const { env } = fresh();
  files();
  const one = bookingBody({ party: { adults: 1, kid_ages: [] }, florida: { residents: true, address: { street: "1 Test Street", city: "Miami", state: "FL", zip: "33101" } } });
  one.guests = [one.guests[0]];
  Object.assign(one.bookings[0], { cabin_type: "Inside", category: "IT", description: "Solo Inside, Decks 5 and 9", total: 625,
    lines: [{ item: "Cruise fare", value: "$359" }, { item: "Taxes, fees and port expenses: 1 x $150", value: "$150" }],
    onboard: [], deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 50, balance: 575, pay_david: 0,
    ncl_deposit: { amount: 50, rule: "for 1 guest", due_hours: 84, offer: "2-For-1 Deposits" } });
  const sends = net.mails.length;
  const r = await post(worker, env, "/booking", one);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [toDavid, copy] = net.mails.slice(sends);
  for (const body of [toDavid.body, copy.body]) {
    for (const x of ["Party: 1 adult", "Is guest 1 a Florida resident? Yes (Florida resident prices aren't checked for 1 guest, so the answer doesn't change the price.)",
                     "Cabin: Inside: Solo Inside, Decks 5 and 9 (IT). A solo cabin can't add a second guest later.",
                     "Deposit: NCL's deposit: $50 for 1 guest, due within 84 hours of booking\n"]) assert.ok(body.includes(x), x + "\n" + body);
    assert.ok(!body.includes("guest 2") && !body.includes("Guest 2"), body);
  }
  // A regular cabin for 1 guest has no solo line.
  one.bookings[0].category = "IF";
  await post(worker, env, "/booking", one);
  assert.ok(!lastMail().body.includes("A solo cabin"), lastMail().body);
  // The party must match the guests: 1 adult with 2 guests listed is refused.
  const bad = bookingBody({ party: { adults: 1, kid_ages: [] } });
  assert.equal((await post(worker, env, "/booking", bad)).status, 400);
});

// ---------- 5.4.1: the Latitudes Rewards choice with a CruiseNext credit ----------
const LAT_NEED = "Guest 1 needs a Latitudes Rewards number. David creates the NCL account.";
const LAT_NEED_COPY = "David will create guest 1's free NCL account and Latitudes Rewards number and email it to you before booking.";
const LAT_PASSWORD = "When David sends guest 1's Latitudes number, guest 1 should set their own password with NCL's \"Forgot password\" link.";
function needBody(over = {}) {
  const b = bookingBody({ latitudes_choice: "need", guest1: { email: "ann@example.com", phone: "(305) 555-0100" }, ...over });
  b.guests = b.guests.map((g, i) => i === 0 ? { ...g, latitudes: null } : g);
  return b;
}
const twoBookings = b => {
  const g = b.bookings[0];
  b.option = "Option 3: 8 nights";
  b.bookings = [g, { ...g, ship: "Norwegian Aura", depart: "2027-06-14", return: "2027-06-19", nights: 5, deposit_choice: "ncl", credits: 0,
                     credit_value: 0, due_at_booking: 150, balance: 1939.5, balance_due: "2027-02-14", pay_david: 0 }];
  return b;
};

test("5.4.1 booking, I need a Latitudes number: David's email says so near the top with guest 1's NCL account details; the copy says David creates it", async () => {
  const { env } = fresh();
  files();
  const sends = net.mails.length;
  const r = await post(worker, env, "/booking", needBody());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [toDavid, copy] = net.mails.slice(sends);
  const top = toDavid.body.split("\n").slice(0, 6).join("\n");
  assert.ok(top.includes(LAT_NEED), top);
  for (const x of ["For guest 1's NCL account (NCL's sign-up form; no password was asked for):", "  First name: Ann", "  Last name: Tester",
                   "  Date of birth: Feb 3, 1980", "  Email: ann@example.com", "  Phone: (305) 555-0100",
                   "Guest 1's Latitudes Rewards number: needed, David creates the NCL account"]) assert.ok(toDavid.body.includes(x), x);
  for (const x of [LAT_NEED_COPY, LAT_PASSWORD]) assert.ok(copy.body.includes(x), x);
  for (const x of ["1980", "Feb 3", LAT_NEED + "\nFor guest 1"]) assert.ok(!copy.body.includes(x), "the copy has " + x);
  for (const m of [toDavid, copy]) assert.ok(!m.body.toLowerCase().includes("password:"), "no password in any email");
});

test("5.4.1 booking, I have a Latitudes number: the number is required and shown to David; 8 nights shows the answer on both bookings", async () => {
  const { env } = fresh();
  files();
  let sends = net.mails.length;
  const have = bookingBody({ latitudes_choice: "have" });
  assert.equal((await post(worker, env, "/booking", have)).status, 200);
  let [toDavid, copy] = net.mails.slice(sends);
  assert.ok(toDavid.body.includes("Latitudes number 123456789") && toDavid.body.includes("Guest 1's Latitudes Rewards number: guest 1 has one (in the guest details)"));
  assert.ok(!toDavid.body.includes(LAT_NEED) && !copy.body.includes(LAT_NEED_COPY));
  // 8 nights, I need one, the credit on the Getaway only: the answer on both bookings, the top line once.
  sends = net.mails.length;
  const eight = twoBookings(needBody());
  const r = await post(worker, env, "/booking", eight);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  [toDavid, copy] = net.mails.slice(sends);
  assert.equal(toDavid.body.split("Guest 1's Latitudes Rewards number: needed, David creates the NCL account").length - 1, 2, "on both bookings");
  assert.equal(toDavid.body.split(LAT_NEED).length - 1, 1, "the top line once");
  assert.ok(copy.body.includes(LAT_NEED_COPY));
  const eightHave = twoBookings(bookingBody({ latitudes_choice: "have" }));
  assert.equal((await post(worker, env, "/booking", eightHave)).status, 200);
});

test("5.4.1 booking: requests without latitudes_choice (pages before 5.4.1) work as before; malformed choices send nothing", async () => {
  const { env } = fresh();
  files();
  // Today's live page: no latitudes_choice, with and without a credit, 1 booking and 8 nights.
  const old = bookingBody();
  assert.equal(old.latitudes_choice, undefined);
  for (const b of [old, bookingBody({ bookings: [{ ...old.bookings[0], deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 150, balance: 1939.5, pay_david: 0 }] }),
                   twoBookings(bookingBody())]) {
    const sends = net.mails.length;
    assert.equal((await post(worker, env, "/booking", b)).status, 200);
    assert.ok(!net.mails[sends].body.includes("Latitudes Rewards number:") && !net.mails[sends].body.includes(LAT_NEED));
  }
  // An old page that sent no Latitudes number with a credit is still accepted (it never checked that here).
  const noNumber = bookingBody();
  noNumber.guests = noNumber.guests.map((g, i) => i === 0 ? { ...g, latitudes: null } : g);
  assert.equal((await post(worker, env, "/booking", noNumber)).status, 200);
  const sends = net.mails.length;
  const noCredit = { ...bookingBody({ latitudes_choice: "have" }) };
  noCredit.bookings = [{ ...noCredit.bookings[0], deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 150, balance: 1939.5, pay_david: 0 }];
  for (const [name, b] of [["a choice without any credit", noCredit],
                           ["have without guest 1's number", (() => { const x = bookingBody({ latitudes_choice: "have" }); x.guests[0] = { ...x.guests[0], latitudes: null }; return x; })()],
                           ["need with guest 1's number", bookingBody({ latitudes_choice: "need" })],
                           ["need with a phone NCL won't take", needBody({ guest1: { email: "ann@example.com", phone: "305.555.0100 x12" } })],
                           ["need with a phone over 20 characters", needBody({ guest1: { email: "ann@example.com", phone: "(305) 555-0100 0100 01" } })],
                           ["an unknown choice", bookingBody({ latitudes_choice: "maybe" })]]) {
    const r = await post(worker, env, "/booking", b);
    assert.deepEqual([r.status, r.body.error], [400, "request"], name);
  }
  assert.equal(net.mails.length, sends, "nothing sent for a malformed request");
});

// ---------- 6.0.0: NCL's fare for bookings made from Dec 10, 2026 ----------
const EA_CREDIT = "A CruiseNext credit on an Early Advantage booking is forfeited if the booking is cancelled before final payment.";
const withFare = (fare, k = {}) => { const b = bookingBody({ page_version: "6.0.0" }); b.bookings[0] = { ...b.bookings[0], fare, ...k }; return b; };

test("6.0.0 booking: the fare in both emails; the CruiseNext line on Early Advantage with a credit; Essential only on a Guarantee cabin; Select only after final payment", async () => {
  const { env } = fresh();
  const text = {
    flexible: "Fare: Flexible (costs more than the prices above; David will confirm the Flexible price with NCL)",
    early_advantage: "Fare: Early Advantage (the fare of the prices above)",
    essential: "Fare: Essential (Guarantee cabins only; David will confirm the Essential price with NCL)",
    select: "Fare: Select (NCL's fare inside the final payment window: paid in full, non-refundable)",
  };
  const cases = [["flexible", {}], ["early_advantage", {}], ["essential", { guarantee: true, category: "BX" }],
                 ["select", { balance_due: "when booking", deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 2089.5, balance: 0, pay_david: 0 }]];
  for (const [fare, k] of cases) {
    const sends = net.mails.length;
    const r = await post(worker, env, "/booking", withFare(fare, k));
    assert.equal(r.status, 200, fare + JSON.stringify(r.body));
    const [toDavid, copy] = net.mails.slice(sends);
    for (const m of [toDavid, copy]) {
      assert.ok(m.body.includes(text[fare] + "\n"), fare + "\n" + m.body);
      assert.equal(m.body.includes(EA_CREDIT), fare === "early_advantage", fare + ": the CruiseNext line only on Early Advantage with a credit");
      assert.ok(!m.body.includes(EM_DASH));
    }
  }
  // Early Advantage without a credit: no CruiseNext line.
  await post(worker, env, "/booking", withFare("early_advantage", { deposit_choice: "ncl", credits: 0, credit_value: 0, due_at_booking: 150, balance: 1939.5, pay_david: 0 }));
  assert.ok(!lastMail().body.includes(EA_CREDIT));
  // 8 nights: each booking its own fare.
  const eight = twoBookings(bookingBody());
  eight.bookings[0].fare = "flexible";
  eight.bookings[1].fare = "early_advantage";
  const sends = net.mails.length;
  assert.equal((await post(worker, env, "/booking", eight)).status, 200);
  const body = net.mails[sends].body;
  assert.ok(body.indexOf(text.flexible) < body.indexOf("Booking 2:") && body.indexOf(text.early_advantage) > body.indexOf("Booking 2:"), body);
  // A page from before 6.0.0 sends no fare.
  await post(worker, env, "/booking", bookingBody());
  assert.ok(net.mails[net.mails.length - 2].body.includes("Fare: not asked (the page was from before 6.0.0)"));
  // Refused, nothing sent.
  const before = net.mails.length;
  for (const [name, b] of [["an unknown fare", withFare("cheapest")], ["Essential on a cabin that isn't a Guarantee", withFare("essential")],
                           ["Select before the final payment date", withFare("select")],
                           ["Early Advantage after the final payment date", withFare("early_advantage", { balance_due: "when booking" })]]) {
    const r = await post(worker, env, "/booking", b);
    assert.deepEqual([r.status, r.body.error], [400, "request"], name);
  }
  assert.equal(net.mails.length, before);
});

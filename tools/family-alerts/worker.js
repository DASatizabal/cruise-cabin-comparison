// Cloudflare Worker "cruise-family-alerts": the Make Selection emails for the June 2027 cruise
// page. Separate from the Deck Finder Worker and from cruise-refresh-trigger. Setup:
// tools/family-alerts/README.md. NOTES.md, "Family price watch and booking emails" and
// "Alerts off and NCL's new fares (6.0.0)".
//
// 6.0.0 (2026-12-12): alerts are off. Everyone who was going has booked, so the family price watch
// is gone: /watch, /confirm, /unsubscribe and /manage only answer that alerts were turned off
// (an old email link or a page from before 6.0.0 may still call them), nothing is stored, and
// the cron handler does nothing (the cron triggers are removed in Cloudflare). The D1 database
// is no longer read or written.
//
// Routes (POST with JSON, only from the page's own address; anything else is refused):
//   /booking      Make Selection: checks Turnstile, emails David the request and the sender a
//                 copy. Nothing from a booking request is stored or logged.
//
// Secrets: TURNSTILE_SECRET, APPS_SCRIPT_URL, APPS_SCRIPT_SECRET. Never put them in this repo.
// No NCL calls. Email goes through the owner's Apps Script (apps-script/Code.gs), which sends
// from the owner's Gmail.
// Logs hold counts and fixed words only: never an email address, a name or a token.

const ORIGIN = "https://dasatizabal.github.io";
// Temporary, for testing from a raw.githack.com preview pinned to a commit. While it is set,
// tools/check_release.py fails, so it can't be merged: set it to "" and paste this file into the
// Worker again before merging.
const TEST_ORIGIN = "";
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const AGE_DAY = "2027-06-11";   // kids' ages on the page are on the first sail date
const OPTIONS = {
  G: { label: "Option 1: 3 nights", ships: ["G"] },
  A: { label: "Option 2: 5 nights", ships: ["A"] },
  8: { label: "Option 3: 8 nights", ships: ["G", "A"] },
};
const SHIP_NAMES = { G: "Norwegian Getaway", A: "Norwegian Aura" };
// 5.4.0: 1 guest (solo travelers). Solo cabins hold one guest.
const SOLO_CODES = ["T1", "IT", "OT", "BT"];
const SOLO_NO_SECOND = "A solo cabin can't add a second guest later.";
const MAX_BODY = 32768;
const CHANGE_TEXT = "Prices can change until NCL confirms the booking.";
const CREDITS_MAX = 4;         // CruiseNext credits per booking (QuadUp; the page offers up to the offer's number)
const GUARANTEE_TEXT = "Guarantee: NCL picks your cabin location";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// 6.0.0: what the watch routes answer.
const ALERTS_OFF = "Price alerts were turned off on Dec 11, 2026. Nothing was saved and no more alert emails will be sent.";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return new Response("Cruise family alerts. Nothing to see here.\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    const origin = request.headers.get("Origin") || "";
    if (!origins().includes(origin)) return new Response("Not allowed.\n", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors(origin), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
    }
    if (request.method === "POST" && OFF_ROUTES.includes(url.pathname)) return reply(origin, { ok: false, error: "alerts_off", message: ALERTS_OFF }, 410);
    const route = ROUTES[url.pathname];
    if (request.method !== "POST" || !route) return reply(origin, { ok: false, error: "route", message: "Not found." }, 404);
    const raw = await request.text();
    let body;
    try {
      if (raw.length > MAX_BODY) throw new Error();
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    } catch (e) {
      return reply(origin, { ok: false, error: "request", message: "The request didn't look right, so nothing was done. Please reload the page and try again." }, 400);
    }
    try {
      const [answer, status] = await route(env, body, { origin, ip: request.headers.get("CF-Connecting-IP") || "" });
      return reply(origin, answer, status || 200);
    } catch (e) {
      // Never log the error text: it could quote what was sent.
      console.log(`${url.pathname}: failed`);
      return reply(origin, { ok: false, error: "server", message: "Something went wrong on David's side. Please try again in a few minutes." }, 500);
    }
  },

  // Alerts are off (6.0.0): nothing is checked and nothing is sent, even if a cron trigger is
  // still set in Cloudflare.
  async scheduled() {
    console.log("checks: alerts are off, nothing to do");
  },
};

const ROUTES = { "/booking": booking };
const OFF_ROUTES = ["/watch", "/confirm", "/unsubscribe", "/manage"];

const origins = () => [ORIGIN, TEST_ORIGIN].filter(Boolean);
const cors = origin => ({ "Access-Control-Allow-Origin": origin, Vary: "Origin" });
const reply = (origin, obj, status) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", ...cors(origin) } });
const refuse = (error, message, status = 400) => [{ ok: false, error, message }, status];

// ---------- dates and money ----------
const easternDay = d => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
function fmtEastern(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "unknown";
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    .format(d).replace(/\s/g, " ") + " ET";
}
const ymd = iso => iso.split("-").map(Number);
const fmtIso = iso => { const [y, m, d] = ymd(iso); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const fmtDay = iso => { const [, m, d] = ymd(iso); return `${MONTHS[m - 1]} ${d}`; };
const cents = n => Math.round(n * 100) / 100;
function money(n) {
  const r = cents(n);
  return "$" + r.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 });
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------- email (the owner's Apps Script) ----------
// kind "booking" (the only kind since 6.0.0) may use the sends kept for booking requests.
// Returns one true or false per message.
async function mail(env, kind, messages) {
  if (!env.APPS_SCRIPT_URL || !env.APPS_SCRIPT_SECRET || !messages.length) return messages.map(() => false);
  try {
    const r = await fetch(env.APPS_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: env.APPS_SCRIPT_SECRET, kind, messages }) });
    const a = await r.json();
    if (!a || a.ok !== true || !Array.isArray(a.sent)) return messages.map(() => false);
    return messages.map((_, i) => a.sent[i] === true);
  } catch (e) {
    return messages.map(() => false);
  }
}

async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    if (ip) form.set("remoteip", ip);
    const r = await fetch(SITEVERIFY, { method: "POST", body: form });
    const a = await r.json();
    return a.success === true && origins().map(o => new URL(o).hostname).includes(a.hostname);
  } catch (e) {
    return false;
  }
}

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
const cleanEmail = v => typeof v === "string" && v.trim().length <= 254 && EMAIL_RE.test(v.trim()) ? v.trim().toLowerCase() : null;

// ---------- /booking (Make Selection) ----------
// Nothing from the request is stored or logged: it is checked, turned into the two emails and
// dropped. The amounts are the page's own; David confirms everything with NCL.
class Bad extends Error {}
const fail = () => { throw new Bad(); };
function str(v, max, optional = false) {
  if (v === null || v === undefined || v === "") return optional ? "" : fail();
  if (typeof v !== "string") fail();
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  if ((!s && !optional) || s.length > max) fail();
  return s;
}
const num = v => v === null ? null : typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e6 ? v : fail();
// One line of the window's price breakdown, as the page shows it ("Cruise fare", "$3,138").
const line = x => { obj(x); return { item: str(x.item, 300), value: str(x.value, 60) }; };
const bool = v => typeof v === "boolean" ? v : fail();
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi ? v : fail();
const oneOf = (v, list) => list.includes(v) ? v : fail();
const isoDate = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) ? v : fail();
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : fail();
const list = (v, lo, hi) => Array.isArray(v) && v.length >= lo && v.length <= hi ? v : fail();

function readBooking(b) {
  const party = obj(b.party);
  const adults = int(party.adults, 1, 5);
  const kids = list(party.kid_ages, 0, 4).map(a => int(a, 0, 20));
  const total = adults + kids.length;
  if (total < 1 || total > 5) fail();
  const option = oneOf(b.option, Object.values(OPTIONS).map(o => o.label));
  const fl = obj(b.florida);
  const residents = bool(fl.residents);
  let address = null;
  if (fl.address !== null) {
    const a = obj(fl.address);
    address = { street: str(a.street, 120), city: str(a.city, 60), state: str(a.state, 20), zip: str(a.zip, 10) };
  }
  const sw = obj(b.page_switches);
  const bookings = list(b.bookings, 1, 2).map(k => {
    obj(k);
    const fas = obj(k.free_at_sea);
    const dep = k.ncl_deposit === null ? null : obj(k.ncl_deposit);
    return {
      ship: oneOf(k.ship, Object.values(SHIP_NAMES)), depart: isoDate(k.depart), return: isoDate(k.return), nights: int(k.nights, 1, 30),
      cabin_type: str(k.cabin_type, 60), category: str(k.category, 8), description: str(k.description, 300), guarantee: bool(k.guarantee),
      free_at_sea: { bar: bool(fas.bar), dining: bool(fas.dining), plus: bool(fas.plus) },
      lines: list(k.lines, 1, 12).map(line), price: num(k.total), onboard: list(k.onboard, 0, 1).map(line),
      choice: oneOf(k.deposit_choice, ["ncl", ...Array.from({ length: CREDITS_MAX }, (_, i) => `credit${i + 1}`)]),
      deposit: dep && { amount: num(dep.amount), rule: str(dep.rule, 200, true), hours: num(dep.due_hours), offer: dep.offer === null ? null : str(dep.offer, 120) },
      credits: int(k.credits, 0, CREDITS_MAX), credit_value: num(k.credit_value), due: num(k.due_at_booking), balance: num(k.balance),
      // The multi-credit offer's name, like "TripleUp!" (5.3.0). Pages before 5.3.0 send none:
      // their only multi-credit offer was DoubleUp.
      credit_offer: k.credit_offer === undefined || k.credit_offer === null ? null : str(k.credit_offer, 40),
      balance_due: k.balance_due === null ? null : k.balance_due === "when booking" ? "when booking" : isoDate(k.balance_due), pay_david: num(k.pay_david),
      // 6.0.0: NCL's fare for bookings made from Dec 10, 2026. A page from before 6.0.0 sends none.
      fare: k.fare === undefined || k.fare === null ? null : oneOf(k.fare, Object.keys(FARES)),
    };
  });
  for (const k of bookings) if (k.credits !== (k.choice === "ncl" ? 0 : Number(k.choice.slice(6)))) fail();
  // Essential is for Guarantee cabins only. Select is NCL's only fare once the final payment date
  // has passed (the balance is due when booking), and only then.
  for (const k of bookings) {
    if (k.fare === "essential" && !k.guarantee) fail();
    if (k.fare && (k.fare === "select") !== (k.balance_due === "when booking")) fail();
  }
  if (bookings.length !== OPTIONS[Object.keys(OPTIONS).find(x => OPTIONS[x].label === option)].ships.length) fail();
  const guests = list(b.guests, total, total).map((g, i) => {
    obj(g);
    if (g.position !== i + 1) fail();
    const adult = bool(g.adult);
    return { position: i + 1, adult, age: adult ? (g.age_on_sail_date === null ? null : fail()) : int(g.age_on_sail_date, 0, 20),
             first: str(g.first, 60), middle: str(g.middle, 60, true), last: str(g.last, 60), dob: isoDate(g.date_of_birth),
             gender: oneOf(g.gender, ["Female", "Male"]), citizenship: str(g.citizenship, 60),
             latitudes: g.latitudes === null ? null : /^\d{4,15}$/.test(g.latitudes) ? g.latitudes : fail() };
  });
  const g1 = obj(b.guest1), sender = obj(b.sender);
  const g1email = cleanEmail(g1.email), senderEmail = cleanEmail(sender.email);
  if (!g1email || !senderEmail) fail();
  // 5.4.1: with a CruiseNext credit, whether guest 1 has a Latitudes Rewards number ("have": the
  // number is required) or needs one ("need": no number, David creates guest 1's NCL account). A
  // request without the field (a page from before 5.4.1) is read as before.
  const latChoice = b.latitudes_choice === undefined || b.latitudes_choice === null ? null : oneOf(b.latitudes_choice, ["have", "need"]);
  if (latChoice) {
    if (!bookings.some(k => k.credits > 0)) fail();
    if (latChoice === "have" && !guests[0].latitudes) fail();
    if (latChoice === "need" && (guests[0].latitudes || !NCL_PHONE.test(str(g1.phone, 30)))) fail();
  }
  return {
    option, party: { adults, kids }, residents, address, prepay: bool(sw.prepay_gratuities), flSwitch: bool(sw.florida_resident_rate),
    bookings, guests, g1: { email: g1email, phone: str(g1.phone, 30) }, latChoice,
    sender: { isGuest1: bool(sender.is_guest1), name: str(sender.name, 120), email: senderEmail },
    savedAt: str(b.prices_saved_at, 40), version: str(b.page_version, 20),
  };
}

const yes = v => v ? "yes" : "no";
// 6.0.0: NCL's fares for bookings made on or after Dec 10, 2026 (NCL's terms as of Dec 11, 2026,
// https://www.ncl.com/terms). The page's prices are the Early Advantage fare; any other fare's
// price is confirmed by David with NCL, never guessed. NOTES.md, "Alerts off and NCL's new fares (6.0.0)".
const FARES = {
  flexible: "Flexible (costs more than the prices above; David will confirm the Flexible price with NCL)",
  early_advantage: "Early Advantage (the fare of the prices above)",
  essential: "Essential (Guarantee cabins only; David will confirm the Essential price with NCL)",
  select: "Select (NCL's fare inside the final payment window: paid in full, non-refundable)",
};
const EA_CREDIT = "A CruiseNext credit on an Early Advantage booking is forfeited if the booking is cancelled before final payment.";
// 5.4.1: guest 1 needs a Latitudes Rewards number (NOTES.md, "Latitudes Rewards choice (5.4.1)").
const NCL_PHONE = /^[0-9 ()-]{1,20}$/;   // NCL's sign-up form: 20 characters or fewer, no special characters
const LAT_NEED = "Guest 1 needs a Latitudes Rewards number. David creates the NCL account.";
const LAT_NEED_COPY = "David will create guest 1's free NCL account and Latitudes Rewards number and email it to you before booking.";
const LAT_PASSWORD = "When David sends guest 1's Latitudes number, guest 1 should set their own password with NCL's \"Forgot password\" link.";
// CruiseNext credits: $250 toward the cruise, $125 to David each; up to 4 with NCL's QuadUp offer.
const CREDIT = { value: 250, cost: 125 };
const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four"];
const amount = v => v === null ? "David will confirm" : money(v);
function partyText(p) {
  const kids = p.kids.length ? ` and ${plural(p.kids.length, "kid", "kids")} (${p.kids.length === 1 ? "age" : "ages"} ${p.kids.join(" and ")} on ${fmtIso(AGE_DAY)})` : "";
  return plural(p.adults, "adult", "adults") + kids;
}
function depositText(k) {
  if (k.choice === "credit1") return `One of David's CruiseNext credits (${money(CREDIT.value)} toward the cruise, pay David ${money(CREDIT.cost)})`;
  if (k.credits > 1) {
    const offer = (k.credit_offer || "DoubleUp!").replace(/!+$/, "").trim();
    return `${NUMBER_WORDS[k.credits]} of David's CruiseNext credits, NCL's ${offer} offer (${money(k.credits * CREDIT.value)} toward the cruise, pay David ${money(k.credits * CREDIT.cost)})`;
  }
  const d = k.deposit;
  if (!d || d.amount === null) return "NCL's deposit (not found on NCL today; David will confirm it)";
  // 6.0.0: NCL's deposit offers (2-For-1 Deposits) ended with NCL's new fares; an offer sent by an
  // older page is not repeated.
  return `NCL's deposit: ${money(d.amount)}${d.rule === "for 1 guest" ? " for 1 guest" : d.rule ? ` (${d.rule})` : ""}${d.hours ? `, due within ${d.hours} hours of booking` : ""}`;
}
const dueText = k => k.balance_due === "when booking" ? "due when booking" : k.balance_due ? `due by ${fmtIso(k.balance_due)}` : "due by NCL's final payment date (not found on NCL today)";

// full: David's email (everything). Otherwise the sender's copy: no dates of birth, no Latitudes
// numbers, and guest 1's address, email and phone only when the sender is guest 1.
function bookingText(b, full) {
  const out = [];
  const mine = full || b.sender.isGuest1;
  if (full) out.push("Booking request from the cruise page", "", `Sent by: ${b.sender.name} <${b.sender.email}>${b.sender.isGuest1 ? " (guest 1)" : ""}`);
  else out.push(`Hi ${b.sender.name},`, "", "David got your selection and will confirm by email. This is your copy. Dates of birth and Latitudes numbers went only to David.");
  if (b.latChoice === "need") {
    const g = b.guests[0];
    if (full) out.push("", LAT_NEED, "For guest 1's NCL account (NCL's sign-up form; no password was asked for):",
                       `  First name: ${g.first}`, `  Last name: ${g.last}`, `  Date of birth: ${fmtIso(g.dob)}`, `  Email: ${b.g1.email}`, `  Phone: ${b.g1.phone}`);
    else out.push("", LAT_NEED_COPY, LAT_PASSWORD);
  }
  out.push("", CHANGE_TEXT, "", `Option: ${b.option}`, `Party: ${partyText(b.party)}`,
           `Prepay gratuities on the page: ${b.prepay ? "yes" : "no, service charges are paid onboard"}`,
           `Florida resident rate switch on the page: ${b.flSwitch ? "on" : "off"}`,
           b.guests.length === 1
             ? `Is guest 1 a Florida resident? ${b.residents ? "Yes" : "No"} (Florida resident prices aren't checked for 1 guest, so the answer doesn't change the price.)`
             : `Are guest 1 and guest 2 Florida residents? ${b.residents ? "Yes" : "No"}`);
  if (b.address && mine) out.push(`Guest 1's Florida home address: ${b.address.street}, ${b.address.city}, ${b.address.state} ${b.address.zip}`);
  b.bookings.forEach((k, i) => {
    out.push("", `${b.bookings.length > 1 ? `Booking ${i + 1}: ` : ""}${k.ship}, ${fmtDay(k.depart)} to ${fmtIso(k.return)} (${plural(k.nights, "night", "nights")})`,
             `Cabin: ${k.cabin_type}: ${k.description} (${k.category})${k.guarantee ? `. ${GUARANTEE_TEXT}` : ""}${b.guests.length === 1 && SOLO_CODES.includes(k.category) ? `. ${SOLO_NO_SECOND}` : ""}`,
             `Free at Sea: Unlimited Open Bar ${yes(k.free_at_sea.bar)}, Specialty Dining ${yes(k.free_at_sea.dining)}, Free at Sea Plus ${yes(k.free_at_sea.plus)}`,
             `Fare: ${k.fare ? FARES[k.fare] : "not asked (the page was from before 6.0.0)"}`);
    out.push(...k.lines.map(x => `${x.item}: ${x.value}`), `Total: ${amount(k.price)}`);
    if (k.onboard.length) out.push(...k.onboard.map(x => `${x.item}: ${x.value}`), "  Can be removed at Guest Services.");
    out.push(`Deposit: ${depositText(k)}`);
    if (b.latChoice) out.push(`Guest 1's Latitudes Rewards number: ${b.latChoice === "need" ? "needed, David creates the NCL account" : "guest 1 has one (in the guest details)"}`);
    if (k.credits) out.push(`CruiseNext ${k.credits > 1 ? "credits" : "credit"} toward the cruise: ${amount(k.credit_value)}`);
    if (k.credits && k.fare === "early_advantage") out.push(EA_CREDIT);
    out.push(`Paid to NCL at booking: ${amount(k.due)}`, `Balance, ${dueText(k)}: ${amount(k.balance)}`);
    if (k.credits) out.push(`Pay David for the credits: ${amount(k.pay_david)}`);
  });
  if (b.bookings.length > 1) {
    const sum = f => b.bookings.some(k => k[f] === null) ? null : b.bookings.reduce((t, k) => t + k[f], 0);
    out.push("", "Both bookings together", `Total: ${amount(sum("price"))}`, `Paid to NCL at booking: ${amount(sum("due"))}`, `Balances: ${amount(sum("balance"))}`);
    const david = sum("pay_david");
    if (david) out.push(`Pay David for the credits: ${money(david)}`);
  }
  out.push("", "Guests, in NCL's order (adults first, then kids oldest first):");
  for (const g of b.guests) {
    const name = [g.first, g.middle, g.last].filter(Boolean).join(" ");
    out.push(`Guest ${g.position}: ${name}, ${g.adult ? "adult" : `age ${g.age} on ${fmtIso(AGE_DAY)}`}${full ? `, born ${fmtIso(g.dob)}` : ""}, ${g.gender}, citizenship ${g.citizenship}${full && g.latitudes ? `, Latitudes number ${g.latitudes}` : ""}`);
  }
  if (mine) out.push(`Guest 1's email: ${b.g1.email}`, `Guest 1's mobile phone: ${b.g1.phone}`);
  out.push("", `Prices as of ${fmtEastern(b.savedAt)} (page version ${b.version}).`, CHANGE_TEXT);
  return out.join("\n");
}

async function booking(env, body, req) {
  let b;
  try {
    if (body.kind !== "booking") fail();
    b = readBooking(body);
  } catch (e) {
    if (!(e instanceof Bad)) throw e;
    return refuse("request", "The request didn't look right, so nothing was sent. Please reload the page and try again.");
  }
  if (!(await turnstileOk(env, body.turnstile, req.ip))) return refuse("check", "The check above the Send button didn't pass. Please try it again.");
  const sent = await mail(env, "booking", [
    { to: "owner", subject: `Booking request: ${b.option} (${b.sender.name})`, body: bookingText(b, true), replyTo: b.sender.email },
    { to: b.sender.email, subject: "Your cruise selection was sent to David", body: bookingText(b, false) },
  ]);
  if (!sent[0]) {
    console.log("/booking: not sent");
    return refuse("mail", "David's email service couldn't send it right now. Nothing was sent or saved. Please try again later.", 503);
  }
  console.log(`/booking: sent${sent[1] ? " with the copy" : ", the copy failed"}`);
  return [{ ok: true, copy: sent[1] }];
}

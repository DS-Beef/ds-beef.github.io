window.__BUILD__ = "bc3c70d92b26";
(function () {
"use strict";
const __defs = {}; const __cache = {};
function __r(id) { const c = __cache[id]; if (c) return c.exports; const m = { exports: {} }; __cache[id] = m; __defs[id](m.exports); return m.exports; }
__defs["engine/errors.mjs"] = function (__exports) {
// Structured engine errors. Every refusal carries a stable code so tests and the future UI can rely on it.
class EngineError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.details = details;
  }
}
const fail = (code, message, details) => { throw new EngineError(code, message, details); };

__exports.fail = fail;
__exports.EngineError = EngineError;
};
__defs["engine/money.mjs"] = function (__exports) {
// Integer money (cents), weight (grams) and rates (cents per kg). No floating point is ever stored.
// All arithmetic that could exceed 2^53 or needs exact rounding uses BigInt.
const { fail } = __r("engine/errors.mjs");

const isInt = (n) => Number.isSafeInteger(n);
function assertInt(n, what = 'value') {
  if (!isInt(n)) fail('NOT_INTEGER', `${what} must be a whole number (got ${String(n)})`, { what, value: n });
  return n;
}

// Divide BigInt a by positive BigInt b, rounding half AWAY from zero.
function divRoundHalfAway(a, b) {
  if (b <= 0n) throw new Error('divisor must be positive');
  const neg = a < 0n; const abs = neg ? -a : a;
  let q = abs / b; const r = abs % b;
  if (r * 2n >= b) q += 1n;
  return neg ? -q : q;
}

// Parse a decimal string with at most `dp` decimals to an integer scaled by 10^dp. Strings only.
function parseScaled(str, dp, what) {
  if (typeof str === 'number') {
    // numbers are accepted only when they are already integers of the SCALED unit is NOT allowed here;
    // callers must pass strings or use the *FromInt helpers. This keeps floats out of the engine.
    fail('FLOAT_REFUSED', `${what}: pass a decimal string, not a number`, { value: str });
  }
  const s = String(str).trim().replace(/,/g, '');
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) fail('BAD_NUMBER', `${what}: "${str}" is not a number`, { value: str });
  const frac = m[3] || '';
  if (frac.length > dp) {
    if (/[1-9]/.test(frac.slice(dp))) fail('TOO_MANY_DECIMALS', `${what}: "${str}" has more than ${dp} decimals`, { value: str });
  }
  const scaled = BigInt(m[2] + (frac + '0'.repeat(dp)).slice(0, dp));
  const v = m[1] ? -scaled : scaled;
  if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < -BigInt(Number.MAX_SAFE_INTEGER)) fail('TOO_LARGE', `${what}: too large`, { value: str });
  return Number(v);
}
const rupeesToCents = (s, what = 'amount') => parseScaled(s, 2, what);
const kgToGrams = (s, what = 'weight') => parseScaled(s, 3, what);
const rateToCentsPerKg = (s, what = 'rate') => parseScaled(s, 2, what);

// Line amount (cents) = grams x cents_per_kg / 1000, rounded ONCE, half away from zero.
function lineAmount(grams, centsPerKg) {
  assertInt(grams, 'grams'); assertInt(centsPerKg, 'rate (cents per kg)');
  return Number(divRoundHalfAway(BigInt(grams) * BigInt(centsPerKg), 1000n));
}
// VAT (cents) on a net line amount, rate in basis points (1000 = 10%), rounded ONCE, half away from zero.
function vatAmount(netCents, rateBp) {
  assertInt(netCents, 'net'); assertInt(rateBp, 'VAT rate (basis points)');
  return Number(divRoundHalfAway(BigInt(netCents) * BigInt(rateBp), 10000n));
}
// Display helpers (never used for arithmetic).
function centsToString(c) {
  const neg = c < 0; const a = Math.abs(c);
  const s = `${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
  return (neg ? '-' : '') + s;
}
function gramsToString(g) {
  const neg = g < 0; const a = Math.abs(g);
  return (neg ? '-' : '') + `${Math.floor(a / 1000)}.${String(a % 1000).padStart(3, '0')}`;
}
// Accept either an integer already in the scaled unit (from the engine) or a string (from the owner).
function toCents(v, what) { return typeof v === 'string' ? rupeesToCents(v, what) : assertInt(v, what); }
function toGrams(v, what) { return typeof v === 'string' ? kgToGrams(v, what) : assertInt(v, what); }
function toRate(v, what) { return typeof v === 'string' ? rateToCentsPerKg(v, what) : assertInt(v, what); }

__exports.isInt = isInt;
__exports.rupeesToCents = rupeesToCents;
__exports.kgToGrams = kgToGrams;
__exports.rateToCentsPerKg = rateToCentsPerKg;
__exports.assertInt = assertInt;
__exports.divRoundHalfAway = divRoundHalfAway;
__exports.lineAmount = lineAmount;
__exports.vatAmount = vatAmount;
__exports.centsToString = centsToString;
__exports.gramsToString = gramsToString;
__exports.toCents = toCents;
__exports.toGrams = toGrams;
__exports.toRate = toRate;
};
__defs["app/fmt.mjs"] = function (__exports) {
// Formatting and parsing for screens. Money is integer cents, weight integer grams (engine rule); nothing here uses floating point for money.
const { toCents, toGrams } = __r("engine/money.mjs");
const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const rs = (cents, { sign = false, dash = true } = {}) => {
  if (cents === null || cents === undefined) return dash ? '-' : '';
  const neg = cents < 0; const a = Math.abs(cents); const whole = Math.trunc(a / 100); const frac = String(a % 100).padStart(2, '0');
  return `${neg ? '-' : sign && cents > 0 ? '+' : ''}Rs ${group(String(whole))}.${frac}`;
};
const plain = (cents) => { if (cents === null || cents === undefined) return ''; const neg = cents < 0; const a = Math.abs(cents); return `${neg ? '-' : ''}${group(String(Math.trunc(a / 100)))}.${String(a % 100).padStart(2, '0')}`; };
const kg = (grams) => { if (grams === null || grams === undefined) return '-'; const neg = grams < 0; const a = Math.abs(grams); return `${neg ? '-' : ''}${group(String(Math.trunc(a / 1000)))}.${String(a % 1000).padStart(3, '0')} kg`; };
const pct = (num, den) => { if (!den) return '-'; const t = Math.round((num * 1000) / den); const neg = t < 0; const a = Math.abs(t); return `${neg ? '-' : ''}${Math.trunc(a / 10)}.${a % 10}%`; };
// Owner typing: "1,234.5" -> cents. Returns { ok, cents } or { ok:false, error }.
const parseMoney = (text) => { const t = String(text ?? '').replace(/[\s,]/g, '').replace(/^Rs/i, ''); if (t === '') return { ok: false, empty: true }; try { return { ok: true, cents: toCents(t) }; } catch { return { ok: false, error: 'Enter an amount such as 1250 or 1250.50' }; } };
const parseKg = (text) => { const t = String(text ?? '').replace(/[\s,]/g, ''); if (t === '') return { ok: false, empty: true }; try { return { ok: true, grams: toGrams(t) }; } catch { return { ok: false, error: 'Enter kilograms such as 12 or 12.350' }; } };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const niceDate = (iso) => { if (!iso) return '-'; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`; };
const niceMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Mauritius is UTC+4 all year (no daylight saving). "Today" for the owner is the Mauritius calendar date.
const todayMU = (now = new Date()) => new Date(now.getTime() + 4 * 3600 * 1000).toISOString().slice(0, 10);
const timeMU = (iso) => { const d = new Date(new Date(iso).getTime() + 4 * 3600 * 1000).toISOString(); return `${d.slice(0, 10)} ${d.slice(11, 16)}`; };

__exports.rs = rs;
__exports.plain = plain;
__exports.kg = kg;
__exports.pct = pct;
__exports.parseMoney = parseMoney;
__exports.parseKg = parseKg;
__exports.DAYS = DAYS;
__exports.MONTHS = MONTHS;
__exports.niceDate = niceDate;
__exports.niceMonth = niceMonth;
__exports.esc = esc;
__exports.todayMU = todayMU;
__exports.timeMU = timeMU;
};
__defs["ui/state.mjs"] = function (__exports) {
// Shared state of the running app and the small helpers every screen uses.
const { esc, rs, niceDate } = __r("app/fmt.mjs");
const S = { engine: null, db: null, ops: null, mc: null, bm: null, config: null, origin: '', route: { tab: 'home', screen: null, p: {} }, back: [], form: null, toast: null, busy: false, banners: [], update: false, boot: null, mig: {}, bk: {}, weekPick: null, monthPick: null, basis: 'trading', acct: 'customer' };
const ACT = {};
const clock = () => new Date().toISOString();
const el = (id) => document.getElementById(id);
const newId = () => `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const m = (c) => `<span class="num">${esc(rs(c))}</span>`;
const mSigned = (c) => `<span class="num ${c < 0 ? 'neg' : ''}">${esc(rs(c))}</span>`;
const card = (title, body, cls = '') => `<section class="card ${cls}">${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
const row = (label, value, cls = '') => `<div class="row ${cls}"><span>${label}</span><b>${value}</b></div>`;
const btn = (label, act, data = {}, cls = '') => `<button class="btn ${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;
const note = (t, cls = '') => `<p class="note ${cls}">${t}</p>`;
const empty = (t) => `<div class="empty">${t}</div>`;
const go = (tab, screen = null, p = {}) => { S.back.push({ ...S.route }); if (S.back.length > 40) S.back.shift(); S.route = { tab: tab || S.route.tab, screen, p }; S.render(); window.scrollTo(0, 0); };
const back = () => { const r = S.back.pop(); S.route = r || { tab: 'home', screen: null, p: {} }; S.render(); };
const toast = (text, kind = 'ok') => { S.toast = { text, kind }; S.render(); clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = null; const t = el('toast'); if (t) { t.className = 'toast'; t.textContent = ''; } }, kind === 'err' ? 8000 : 3500); };
const today = () => new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 10);
const fieldKg = (g) => `${Math.trunc(g / 1000)}.${String(g % 1000).padStart(3, '0')}`;
const safe = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e && e.message ? e.message : 'Something went wrong. Nothing was changed.', 'err'); S.busy = false; S.render(); return null; } };

__exports.S = S;
__exports.ACT = ACT;
__exports.clock = clock;
__exports.el = el;
__exports.newId = newId;
__exports.m = m;
__exports.mSigned = mSigned;
__exports.card = card;
__exports.row = row;
__exports.btn = btn;
__exports.note = note;
__exports.empty = empty;
__exports.go = go;
__exports.back = back;
__exports.toast = toast;
__exports.today = today;
__exports.fieldKg = fieldKg;
__exports.safe = safe;
__exports.esc = esc;
__exports.rs = rs;
__exports.niceDate = niceDate;
};
__defs["app/config.mjs"] = function (__exports) {
// Build configuration. The deployment bundle replaces this object (tools/build_deploy.mjs); sources and tests use the defaults.
// Test and production are separate on purpose: separate origin, separate database names, separate Home Screen install.
const injected = globalThis.__DSB_CONFIG__;
const CONFIG = Object.freeze({
  env: 'test',                                              // 'test' is the only environment this package can build (production is not authorised)
  version: '0.7.1',
  appName: 'DS Beef accounts app',
  shortName: 'DS Beef TEST',
  banner: 'TEST - NOT FOR LIVE BUSINESS',
  expectedOrigin: 'https://ds-beef.github.io',              // the planned test origin (the hyphen matters); other origins are warned about, never trusted silently
  dbPrefix: 'ds-beef-test', backupPrefix: 'DSBeef-TEST',                                 // every database this build creates starts with this; a production build uses another prefix
  oldAppOrigin: 'https://chebelmeatshop.github.io',          // the existing app; this build refuses to run there
  ...(injected || {}),
});

__exports.CONFIG = CONFIG;
};
__defs["engine/store.mjs"] = function (__exports) {
// In-memory working store with an undo log (atomic rollback) and a change set for the durable adapter.
// The store itself enforces the append-only rules (safeguards 3 and 16): posted lines, audit rows, attachments and
// approvals can never be changed or deleted; journals and source transactions may change only their status fields.
const { fail } = __r("engine/errors.mjs");

const COLLECTIONS = [
  'meta', 'settings', 'accounts', 'journals', 'lines', 'source_txns', 'audit_log', 'periods', 'parties',
  'number_series', 'invoices', 'payments', 'allocations', 'cheques', 'bank_accounts', 'supplier_invoices', 'purchase_links',
  'tax_codes', 'offals_tariffs', 'offals_entitlements', 'custody_lots', 'custody_moves', 'stock_counts', 'stock_timing',
  'recurring_templates', 'due_items', 'fixed_assets', 'depreciation_rows', 'loans', 'loan_events', 'week_archives',
  'attachments', 'corrections', 'approvals', 'invoice_capture_drafts', 'integrity_runs', 'backup_log', 'entry_defaults', 'idempotency',
];
// Which fields of an existing record may change, per collection. '*' = free. [] = never (record is immutable).
const MUTABLE = {
  lines: [], audit_log: [], attachments: [], approvals: [], corrections: ['status', 'superseded_by'], integrity_runs: [],
  journals: ['status', 'reversed_by'],
  source_txns: ['status', 'replaced_by', 'void_reason', 'voided_at', 'voided_by'],
  idempotency: [], week_archives: [],
  // An issued customer invoice keeps its snapshot, number and hash for ever; only its status and credit total may move.
  invoices: ['status', 'credited', 'superseded_by'],
};
const NO_DELETE = new Set(COLLECTIONS.filter((c) => !['meta'].includes(c)));

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
// Every record held by the store is deeply frozen (0.3.1, audit finding 7): a caller that receives a stored record, directly or
// inside a result, cannot change the ledger by changing that record. The only way to change a record is Store.put().
function deepFreeze(v) {
  if (v === null || typeof v !== 'object' || Object.isFrozen(v)) return v;
  Object.freeze(v);
  for (const k of Object.keys(v)) deepFreeze(v[k]);
  return v;
}

class Store {
  constructor() {
    this.data = new Map(COLLECTIONS.map((c) => [c, new Map()]));
    this.tx = null;
  }
  _c(name) { const c = this.data.get(name); if (!c) throw new Error(`unknown collection ${name}`); return c; }
  // While a unit of work is waiting for the durable write, readers outside it see the COMMITTED state only (audit finding 7):
  // what is not yet safely stored must never look completed. Inside the unit of work (before the write starts) the working state is read.
  _v(name) {
    const c = this._c(name);
    if (!this.tx || !this.tx.committed) return c;
    const out = new Map();
    for (const [k, v] of c) { const b = this.tx.before.get(`${name}\u0000${k}`); if (b === undefined && this.tx.before.has(`${name}\u0000${k}`)) continue; out.set(k, b === undefined ? v : b); }
    for (const [kk, b] of this.tx.before) { const i = kk.indexOf('\u0000'); if (kk.slice(0, i) === name && b !== undefined && !c.has(kk.slice(i + 1))) out.set(kk.slice(i + 1), b); }
    return out;
  }
  get(name, key) { const v = this._v(name).get(key); return v === undefined ? undefined : v; }
  has(name, key) { return this._v(name).has(key); }
  all(name) { return Array.from(this._v(name).values()); }
  count(name) { return this._v(name).size; }
  keys(name) { return Array.from(this._v(name).keys()); }
  find(name, pred) { for (const v of this._v(name).values()) if (pred(v)) return v; return undefined; }
  filter(name, pred) { const out = []; for (const v of this._v(name).values()) if (pred(v)) out.push(v); return out; }

  // Load a full snapshot (from the durable adapter) without logging changes.
  load(snapshot) {
    for (const [name, rows] of Object.entries(snapshot)) {
      const c = this._c(name);
      for (const [k, v] of rows) c.set(k, deepFreeze(v));
    }
  }
  begin() {
    if (this.tx) throw new Error('nested transaction');
    this.tx = { undo: [], changes: new Map() };
  }
  put(name, key, value) {
    if (!this.tx) throw new Error('write outside a transaction');
    const c = this._c(name); const prev = c.get(key);
    // The ledger's identity and TEST/PRODUCTION mode are fixed when the ledger is created; no code path may rewrite them.
    if (name === 'meta' && key === 'ledger' && prev !== undefined && (prev.mode !== value.mode || prev.id !== value.id)) fail('LEDGER_MODE_LOCKED', 'The ledger identity and mode cannot be changed', { collection: name, key });
    if (prev !== undefined) {
      const allowed = MUTABLE[name] === undefined ? '*' : MUTABLE[name];
      if (allowed !== '*') {
        const changed = [...new Set([...Object.keys(prev), ...Object.keys(value)])].filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(value[k]));
        const bad = changed.filter((k) => !allowed.includes(k));
        if (bad.length) fail('HISTORY_IMMUTABLE', `${name} record ${key} cannot be changed (fields: ${bad.join(', ')})`, { collection: name, key, fields: bad });
      }
    }
    const v = deepFreeze(clone(value));
    this.tx.undo.push([name, key, prev]);
    c.set(key, v);
    this.tx.changes.set(`${name}\u0000${key}`, { coll: name, key, value: v });
    return v;
  }
  delete(name, key) {
    if (NO_DELETE.has(name)) fail('HISTORY_IMMUTABLE', `${name} records can never be deleted`, { collection: name, key });
    if (!this.tx) throw new Error('write outside a transaction');
    const c = this._c(name); const prev = c.get(key);
    this.tx.undo.push([name, key, prev]); c.delete(key);
    this.tx.changes.set(`${name}\u0000${key}`, { coll: name, key, value: null });
  }
  pendingChanges() { return Array.from(this.tx.changes.values()); }
  // The unit of work has finished planning and now waits for the durable write: from here outside readers see the old, committed state.
  beginCommit() {
    const before = new Map();
    for (const [name, key, prev] of this.tx.undo) { const k = `${name}\u0000${key}`; if (!before.has(k)) before.set(k, prev); }
    this.tx.before = before; this.tx.committed = true;
  }
  finish() { this.tx = null; }
  rollback() {
    if (!this.tx) return;
    for (let i = this.tx.undo.length - 1; i >= 0; i--) {
      const [name, key, prev] = this.tx.undo[i]; const c = this._c(name);
      if (prev === undefined) c.delete(key); else c.set(key, prev);
    }
    this.tx = null;
  }
}

// ---- Durable adapters. All commits are ONE atomic write of a change set. ----
class StaleStateError extends Error { constructor(m) { super(m); this.name = 'StaleStateError'; this.code = 'STALE_STATE'; } }
class MemoryPersistence {
  constructor() { this.disk = new Map(COLLECTIONS.map((c) => [c, new Map()])); this.failNext = null; this.commits = 0; }
  async load() { const o = {}; for (const [n, m] of this.disk) o[n] = Array.from(m.entries()).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]); return o; }
  async commit(changes) {
    if (this.failNext) { const e = this.failNext; this.failNext = null; throw e; }   // simulated crash BEFORE anything is written
    const rv = changes.find((c) => c.coll === 'meta' && c.key === 'rev'); const cur = (this.disk.get('meta').get('rev') || { n: 0 }).n;
    if (rv && rv.value.n !== cur + 1) throw new StaleStateError(`stored revision ${cur}, commit expects ${rv.value.n - 1}`);
    const staged = changes.map((ch) => ({ ...ch, value: ch.value === null ? null : JSON.parse(JSON.stringify(ch.value)) }));
    for (const ch of staged) { const m = this.disk.get(ch.coll); if (ch.value === null) m.delete(ch.key); else m.set(ch.key, ch.value); }
    this.commits++;
  }
}

__exports.COLLECTIONS = COLLECTIONS;
__exports.MUTABLE = MUTABLE;
__exports.NO_DELETE = NO_DELETE;
__exports.deepFreeze = deepFreeze;
__exports.Store = Store;
__exports.StaleStateError = StaleStateError;
__exports.MemoryPersistence = MemoryPersistence;
};
__defs["engine/chart_data.mjs"] = function (__exports) {
// GENERATED by tools/export_fixtures.py from the approved Stage 2 data. Do not edit by hand.
const CHART = [
 {
  "code": "1000",
  "name": "Cash in hand (shop till)",
  "cls": "A",
  "normal": "D",
  "tag": "cash",
  "party_kind": "",
  "active": true,
  "notes": "Physical cash only. Never holds Juice or bank money."
 },
 {
  "code": "1100",
  "name": "MCB bank account (main)",
  "cls": "A",
  "normal": "D",
  "tag": "bank",
  "party_kind": "",
  "active": true,
  "notes": "One GL account per real bank account. Juice money reaches the bank only by an explicit transfer (R22)."
 },
 {
  "code": "1110",
  "name": "Additional bank account (template)",
  "cls": "A",
  "normal": "D",
  "tag": "bank",
  "party_kind": "",
  "active": false,
  "notes": "Owner creates further accounts from this template; each has its own opening balance and reconciliation."
 },
 {
  "code": "1150",
  "name": "Juice funds (running balance)",
  "cls": "A",
  "normal": "D",
  "tag": "juice",
  "party_kind": "",
  "active": true,
  "notes": "Business money held in Juice. Rises with Juice sales; falls with transfers to bank or cash and with supplier, expense and personal payments made from Juice (C-05, C-34, C-35)."
 },
 {
  "code": "1160",
  "name": "Cheques received, awaiting clearance",
  "cls": "A",
  "normal": "D",
  "tag": "clearing",
  "party_kind": "",
  "active": true,
  "notes": "Cheque sale or customer cheque sits here until deposited or cleared."
 },
 {
  "code": "1200",
  "name": "Trade receivables, customers (control)",
  "cls": "A",
  "normal": "D",
  "tag": "control",
  "party_kind": "customer",
  "active": true,
  "notes": "One subledger line per customer, including customers whose meat is held for them."
 },
 {
  "code": "1210",
  "name": "Receivable, Azad (barter: beef supplied)",
  "cls": "A",
  "normal": "D",
  "tag": "control",
  "party_kind": "customer",
  "active": true,
  "notes": "Kept apart from 1200 so the barter offset is an explicit entry (C-07)."
 },
 {
  "code": "1220",
  "name": "Receivable, Dadai (settled through Socovia)",
  "cls": "A",
  "normal": "D",
  "tag": "control",
  "party_kind": "customer",
  "active": true,
  "notes": "Open from the sale until Socovia confirms the deduction (R16, R50, C-06)."
 },
 {
  "code": "1300",
  "name": "Inventory, beef",
  "cls": "A",
  "normal": "D",
  "tag": "inventory",
  "party_kind": "",
  "active": true,
  "notes": "Periodic method: changes only through stock counts and write-offs."
 },
 {
  "code": "1310",
  "name": "Inventory, lamb",
  "cls": "A",
  "normal": "D",
  "tag": "inventory",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "1320",
  "name": "Inventory, chicken",
  "cls": "A",
  "normal": "D",
  "tag": "inventory",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "1330",
  "name": "Inventory, other",
  "cls": "A",
  "normal": "D",
  "tag": "inventory",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "1350",
  "name": "Inventory, dry-aging beef earmarked for customers",
  "cls": "A",
  "normal": "D",
  "tag": "inventory",
  "party_kind": "",
  "active": false,
  "notes": "Only under recognition model P (C-08)."
 },
 {
  "code": "1400",
  "name": "Deposits and prepayments",
  "cls": "A",
  "normal": "D",
  "tag": "other",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "1410",
  "name": "VAT input recoverable",
  "cls": "A",
  "normal": "D",
  "tag": "tax",
  "party_kind": "",
  "active": true,
  "notes": "TAX: recoverable input VAT. After a return the balance is a refund due (C-39)."
 },
 {
  "code": "1500",
  "name": "Equipment and fixtures, cost",
  "cls": "A",
  "normal": "D",
  "tag": "fixed",
  "party_kind": "",
  "active": true,
  "notes": "Capital expenditure. Fixed asset register row per asset."
 },
 {
  "code": "1510",
  "name": "Vehicles, cost",
  "cls": "A",
  "normal": "D",
  "tag": "fixed",
  "party_kind": "",
  "active": false,
  "notes": "Enable if applicable."
 },
 {
  "code": "1590",
  "name": "Accumulated depreciation",
  "cls": "A",
  "normal": "C",
  "tag": "contra",
  "party_kind": "",
  "active": true,
  "notes": "Contra to 1500 and 1510."
 },
 {
  "code": "2100",
  "name": "Trade payables, suppliers (control)",
  "cls": "L",
  "normal": "C",
  "tag": "control",
  "party_kind": "supplier",
  "active": true,
  "notes": "Local suppliers and any new supplier. One subledger line per supplier."
 },
 {
  "code": "2110",
  "name": "Payable, Socovia (control)",
  "cls": "L",
  "normal": "C",
  "tag": "control",
  "party_kind": "supplier",
  "active": true,
  "notes": "Socovia purchases, offals adjustments, Dadai purchases and deductions once Socovia confirms them, and payments (C-06, C-09, C-36)."
 },
 {
  "code": "2120",
  "name": "Payable, Azad (barter: chicken supplied)",
  "cls": "L",
  "normal": "C",
  "tag": "control",
  "party_kind": "supplier",
  "active": true,
  "notes": "Kept apart from 2100 so the barter offset is explicit (C-07)."
 },
 {
  "code": "2130",
  "name": "Payable, Dadai (purchases settled through Socovia)",
  "cls": "L",
  "normal": "C",
  "tag": "control",
  "party_kind": "supplier",
  "active": true,
  "notes": "Active from Addendum A (C-36). Holds each Dadai purchase from its delivery date until Socovia's invoice or statement confirms it, then it moves to Socovia (R17, R50). Dadai purchases and sales stay separately identifiable."
 },
 {
  "code": "2200",
  "name": "Other creditors and accruals",
  "cls": "L",
  "normal": "C",
  "tag": "other",
  "party_kind": "",
  "active": true,
  "notes": "Expense bills received and not yet paid."
 },
 {
  "code": "2210",
  "name": "Salaries and wages payable",
  "cls": "L",
  "normal": "C",
  "tag": "other",
  "party_kind": "",
  "active": false,
  "notes": "Enable only if wages are accrued rather than paid in the period."
 },
 {
  "code": "2220",
  "name": "Statutory contributions and PAYE payable",
  "cls": "L",
  "normal": "C",
  "tag": "tax",
  "party_kind": "",
  "active": false,
  "notes": "TAX: payroll treatment to be confirmed (C-11)."
 },
 {
  "code": "2310",
  "name": "Deferred revenue, customer-held stock",
  "cls": "L",
  "normal": "C",
  "tag": "other",
  "party_kind": "",
  "active": false,
  "notes": "Only under recognition model D (C-08)."
 },
 {
  "code": "2400",
  "name": "VAT output payable",
  "cls": "L",
  "normal": "C",
  "tag": "tax",
  "party_kind": "",
  "active": true,
  "notes": "TAX: output VAT on taxable lines. After a return the balance is VAT due (C-39)."
 },
 {
  "code": "2410",
  "name": "Income tax payable",
  "cls": "L",
  "normal": "C",
  "tag": "tax",
  "party_kind": "",
  "active": false,
  "notes": "TAX: to be confirmed with the accountant."
 },
 {
  "code": "2500",
  "name": "Loan principal, lender 1",
  "cls": "L",
  "normal": "C",
  "tag": "loan",
  "party_kind": "",
  "active": true,
  "notes": "One account per lender; template for further lenders."
 },
 {
  "code": "2550",
  "name": "Accrued loan interest",
  "cls": "L",
  "normal": "C",
  "tag": "loan",
  "party_kind": "",
  "active": false,
  "notes": "Enable only if interest is accrued before it is paid."
 },
 {
  "code": "2600",
  "name": "Director's current account",
  "cls": "L",
  "normal": "C",
  "tag": "director",
  "party_kind": "",
  "active": true,
  "notes": "Credit balance: company owes the director. Debit balance: director owes the company, shown as an asset in reports. Personal categories (household, personal loans, school fees, petrol, other) are tags on the entry, not accounts."
 },
 {
  "code": "3000",
  "name": "Share capital",
  "cls": "E",
  "normal": "C",
  "tag": "equity",
  "party_kind": "",
  "active": true,
  "notes": "Owner-entered at migration (C-14)."
 },
 {
  "code": "3100",
  "name": "Retained earnings, prior years",
  "cls": "E",
  "normal": "C",
  "tag": "equity",
  "party_kind": "",
  "active": true,
  "notes": "Owner/accountant-entered at migration; receives year-end close."
 },
 {
  "code": "3200",
  "name": "Opening equity, unallocated (migration residual)",
  "cls": "E",
  "normal": "C",
  "tag": "equity",
  "party_kind": "",
  "active": true,
  "notes": "Balancing figure of the opening journal. Shown flagged until the owner allocates it."
 },
 {
  "code": "3300",
  "name": "Dividends declared",
  "cls": "E",
  "normal": "D",
  "tag": "equity",
  "party_kind": "",
  "active": false,
  "notes": "TAX and company-law position to be confirmed before use (C-10)."
 },
 {
  "code": "4010",
  "name": "Sales, beef",
  "cls": "R",
  "normal": "C",
  "tag": "revenue",
  "party_kind": "",
  "active": true,
  "notes": "Invoiced and credit sales with category."
 },
 {
  "code": "4020",
  "name": "Sales, lamb",
  "cls": "R",
  "normal": "C",
  "tag": "revenue",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "4030",
  "name": "Sales, chicken",
  "cls": "R",
  "normal": "C",
  "tag": "revenue",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "4090",
  "name": "Sales, other",
  "cls": "R",
  "normal": "C",
  "tag": "revenue",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "4095",
  "name": "Retail sales, daily aggregate (category not recorded)",
  "cls": "R",
  "normal": "C",
  "tag": "revenue",
  "party_kind": "",
  "active": true,
  "notes": "Cash, Juice and cheque daily totals. Never split by category without the owner's instruction (C-21)."
 },
 {
  "code": "4900",
  "name": "Sales returns and credit notes",
  "cls": "R",
  "normal": "D",
  "tag": "contra",
  "party_kind": "",
  "active": true,
  "notes": "Contra revenue."
 },
 {
  "code": "5010",
  "name": "Purchases, beef",
  "cls": "C",
  "normal": "D",
  "tag": "purchases",
  "party_kind": "",
  "active": true,
  "notes": "Gross invoice value. Never posts to inventory."
 },
 {
  "code": "5020",
  "name": "Purchases, lamb",
  "cls": "C",
  "normal": "D",
  "tag": "purchases",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5030",
  "name": "Purchases, chicken",
  "cls": "C",
  "normal": "D",
  "tag": "purchases",
  "party_kind": "",
  "active": true,
  "notes": "Business chicken only, including chicken bought from Azad for the business. Household chicken goes to 2600 (R49)."
 },
 {
  "code": "5040",
  "name": "Purchases, offals supplied with half cattle",
  "cls": "C",
  "normal": "D",
  "tag": "purchases",
  "party_kind": "",
  "active": true,
  "notes": "Offals added to a Socovia half cattle at the tariff value. A value, never kilograms (R52)."
 },
 {
  "code": "5090",
  "name": "Purchases, other",
  "cls": "C",
  "normal": "D",
  "tag": "purchases",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5100",
  "name": "Purchase credits, offals owed by suppliers",
  "cls": "C",
  "normal": "C",
  "tag": "contra",
  "party_kind": "",
  "active": true,
  "notes": "Contra purchases. Value only, no kilograms."
 },
 {
  "code": "5110",
  "name": "Purchase returns and other supplier credits",
  "cls": "C",
  "normal": "C",
  "tag": "contra",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5210",
  "name": "Inventory change, beef (opening less closing)",
  "cls": "C",
  "normal": "D",
  "tag": "invchange",
  "party_kind": "",
  "active": true,
  "notes": "Credit when stock rises, debit when it falls."
 },
 {
  "code": "5220",
  "name": "Inventory change, lamb",
  "cls": "C",
  "normal": "D",
  "tag": "invchange",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5230",
  "name": "Inventory change, chicken",
  "cls": "C",
  "normal": "D",
  "tag": "invchange",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5290",
  "name": "Inventory change, other",
  "cls": "C",
  "normal": "D",
  "tag": "invchange",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "5300",
  "name": "Stock losses and wastage (recorded write-offs)",
  "cls": "C",
  "normal": "D",
  "tag": "cogs",
  "party_kind": "",
  "active": true,
  "notes": ""
 },
 {
  "code": "6010",
  "name": "Salaries and wages",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Salary."
 },
 {
  "code": "6020",
  "name": "Employer statutory contributions",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": false,
  "notes": "TAX (C-11)."
 },
 {
  "code": "6030",
  "name": "Director's remuneration",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "TAX: classification and any statutory deductions to be confirmed (C-10)."
 },
 {
  "code": "6100",
  "name": "Consumables and packaging",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Consumables."
 },
 {
  "code": "6110",
  "name": "Electricity",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Electricity."
 },
 {
  "code": "6120",
  "name": "Water",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Water."
 },
 {
  "code": "6130",
  "name": "Permits and licences",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Permits."
 },
 {
  "code": "6140",
  "name": "Promotions and advertising",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Promotions / Adverts."
 },
 {
  "code": "6150",
  "name": "Repairs and maintenance",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Maintenance."
 },
 {
  "code": "6160",
  "name": "Legal fees",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Legal."
 },
 {
  "code": "6170",
  "name": "Accountancy fees",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Accountant."
 },
 {
  "code": "6180",
  "name": "Consultancy fees",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Consultants."
 },
 {
  "code": "6190",
  "name": "Services",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Services."
 },
 {
  "code": "6900",
  "name": "Other operating expenses",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Legacy category Other."
 },
 {
  "code": "6910",
  "name": "Cash over and short",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Only through an owner-approved cash count adjustment."
 },
 {
  "code": "6920",
  "name": "Bad debts written off",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": false,
  "notes": "Owner-approved write-off only."
 },
 {
  "code": "6950",
  "name": "Depreciation expense",
  "cls": "X",
  "normal": "D",
  "tag": "expense",
  "party_kind": "",
  "active": true,
  "notes": "Policy and rates to be confirmed (C-12)."
 },
 {
  "code": "7000",
  "name": "Other income",
  "cls": "O",
  "normal": "C",
  "tag": "other",
  "party_kind": "",
  "active": true,
  "notes": "Includes interest received."
 },
 {
  "code": "7100",
  "name": "Interest expense, loans",
  "cls": "O",
  "normal": "D",
  "tag": "finance",
  "party_kind": "",
  "active": true,
  "notes": "Interest only, never principal."
 },
 {
  "code": "7200",
  "name": "Bank charges",
  "cls": "O",
  "normal": "D",
  "tag": "finance",
  "party_kind": "",
  "active": true,
  "notes": "Also Juice fees."
 },
 {
  "code": "7900",
  "name": "Income tax expense",
  "cls": "O",
  "normal": "D",
  "tag": "tax",
  "party_kind": "",
  "active": false,
  "notes": "TAX: to be confirmed with the accountant."
 },
 {
  "code": "9000",
  "name": "Unclassified payments and receipts (needs classification)",
  "cls": "S",
  "normal": "D",
  "tag": "suspense",
  "party_kind": "",
  "active": true,
  "notes": "Holding account for entries whose class is unknown. Listed on Home until cleared."
 },
 {
  "code": "9990",
  "name": "Migration suspense (accepted unresolved differences)",
  "cls": "S",
  "normal": "D",
  "tag": "suspense",
  "party_kind": "",
  "active": true,
  "notes": "Visible on every balance sheet and on Home until zero. Each posting needs a reason."
 }
];
const OFFALS_DEFAULT_TARIFF = [{"from_g": 0, "to_g": 80000, "value_cents": 180000}, {"from_g": 80000, "to_g": 100000, "value_cents": 200000}, {"from_g": 100000, "to_g": 135000, "value_cents": 220000}, {"from_g": 135000, "to_g": null, "value_cents": 260000}];

__exports.CHART = CHART;
__exports.OFFALS_DEFAULT_TARIFF = OFFALS_DEFAULT_TARIFF;
};
__defs["engine/dates.mjs"] = function (__exports) {
// Civil business dates, yyyy-mm-dd (Mauritius, UTC+4, no daylight saving). Pure calendar arithmetic; no time zones.
const { fail } = __r("engine/errors.mjs");
const RE = /^(\d{4})-(\d{2})-(\d{2})$/;
function parseDate(s) {
  const m = RE.exec(String(s));
  if (!m) fail('BAD_DATE', `"${s}" is not a date (yyyy-mm-dd)`, { value: s });
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) fail('BAD_DATE', `"${s}" is not a real date`, { value: s });
  return dt;
}
const isDate = (s) => { try { parseDate(s); return true; } catch { return false; } };
const fmt = (dt) => dt.toISOString().slice(0, 10);
const monthOf = (s) => { parseDate(s); return s.slice(0, 7); };
const addDays = (s, n) => { const d = parseDate(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
// Monday = 0 ... Sunday = 6
const weekday = (s) => (parseDate(s).getUTCDay() + 6) % 7;
const weekStart = (s) => addDays(s, -weekday(s));
const weekEnd = (s) => addDays(weekStart(s), 6);
const firstOfMonth = (m) => `${m}-01`;
function nextMonth(m) { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; }
// A trading week belongs to the month in which it ends (C-40 default).
const weekMonth = (weekStartDate) => monthOf(addDays(weekStartDate, 6));
// ISO week-year and week number (for invoice numbers, section 11.2).
function isoWeek(s) {
  const d = parseDate(s); const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);               // Thursday of this week
  const y = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(y, 0, 4)); const j4 = (jan4.getUTCDay() + 6) % 7;
  const w1 = new Date(jan4); w1.setUTCDate(jan4.getUTCDate() - j4);
  return { year: y, week: 1 + Math.round((d - w1) / 604800000) };
}
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

__exports.isDate = isDate;
__exports.fmt = fmt;
__exports.monthOf = monthOf;
__exports.addDays = addDays;
__exports.weekday = weekday;
__exports.weekStart = weekStart;
__exports.weekEnd = weekEnd;
__exports.firstOfMonth = firstOfMonth;
__exports.weekMonth = weekMonth;
__exports.cmp = cmp;
__exports.parseDate = parseDate;
__exports.nextMonth = nextMonth;
__exports.isoWeek = isoWeek;
};
__defs["engine/hash.mjs"] = function (__exports) {
// SHA-256 and a stable JSON stringifier. Uses node:crypto in Node, SubtleCrypto-free pure implementation in browsers.
// (A small pure implementation keeps the engine dependency-free and synchronous.)
const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotr = (x, n) => (x >>> n) | (x << (32 - n));
function sha256Bytes(bytes) {
  const l = bytes.length; const bitLen = l * 8;
  const padded = new Uint8Array(((l + 9 + 63) >> 6) << 6); padded.set(bytes); padded[l] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000)); dv.setUint32(padded.length - 4, bitLen >>> 0);
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
      const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25); const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22); const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}
const sha256Text = (s) => sha256Bytes(new TextEncoder().encode(s));
// Stable JSON: keys sorted, undefined dropped. Used for idempotency/approval comparison and hashing.
function stable(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
}
const hashOf = (v) => sha256Text(stable(v));

__exports.sha256Text = sha256Text;
__exports.hashOf = hashOf;
__exports.sha256Bytes = sha256Bytes;
__exports.stable = stable;
};
__defs["engine/rules.mjs"] = function (__exports) {
// The 53 posting rules (R01-R53) of the approved specification, as pure planners.
// A planner turns a business event (integers / decimal strings) into journal drafts plus side-effects on registers.
// It never writes a journal itself: the engine validates and writes every journal (safeguards 1-17).
const { fail } = __r("engine/errors.mjs");
const { toCents, toGrams, toRate, lineAmount, vatAmount, divRoundHalfAway, assertInt } = __r("engine/money.mjs");
const { isDate, monthOf, cmp, addDays } = __r("engine/dates.mjs");

const SALES_ACCT = { beef: '4010', lamb: '4020', chicken: '4030', other: '4090', retail: '4095' };
const PURCH_ACCT = { beef: '5010', lamb: '5020', chicken: '5030', other: '5090', offals: '5040' };
const INVENTORY = ['1300', '1310', '1320', '1330', '1350'];
const CHANGE_ACCT = { '1300': '5210', '1310': '5220', '1320': '5230', '1330': '5290', '1350': '5210' };
const LEGACY_EXPENSE = { Salary: '6010', Consumables: '6100', Electricity: '6110', Water: '6120', Permits: '6130', 'Promotions / Adverts': '6140', Maintenance: '6150', Legal: '6160', Accountant: '6170', Consultants: '6180', Services: '6190', Other: '6900' };
// 'Assets / Equipment' and 'Personal' are never assumed: they need classification before posting (AC-17).
const LEGACY_NEEDS_CLASSIFICATION = { 'Assets / Equipment': ['1500', '1510', '6150'], Personal: ['2600'] };

const NEEDS_APPROVAL = new Set(['R07', 'R38', 'R43', 'R47']);
const RULES = {};
const def = (id, spec) => { RULES[id] = { id, ...spec }; };

// ---- small helpers ----
const Dr = (account, amount, party) => ({ account: String(account), debit: amount, credit: 0, party: party || undefined });
const Cr = (account, amount, party) => ({ account: String(account), debit: 0, credit: amount, party: party || undefined });
const need = (v, what) => { if (v === undefined || v === null || v === '') fail('FIELD_REQUIRED', `${what} is required`, { field: what }); return v; };
const dateOf = (i) => { need(i.date, 'date'); if (!isDate(i.date)) fail('BAD_DATE', `"${i.date}" is not a date`, { value: i.date }); return i.date; };
const money = (v, what = 'amount') => toCents(need(v, what), what);
const positive = (v, what = 'amount') => { const c = money(v, what); if (c <= 0) fail('AMOUNT_NOT_POSITIVE', `${what} must be more than zero`, { field: what, value: c }); return c; };
const reasonOf = (i, what = 'reason') => { if (!i[what] || !String(i[what]).trim()) fail('REASON_REQUIRED', 'A reason is required', { field: what }); return i[what]; };
const methodAccount = (E, method, bank_account, { allowCheque = false } = {}) => {
  if (method === 'cash') return '1000';
  if (method === 'juice') return '1150';
  if (method === 'bank' || method === undefined) { const b = String(bank_account || '1100'); if (E.account(b).tag !== 'bank') fail('NOT_A_BANK_ACCOUNT', `${b} is not a bank account`, { account: b }); return b; }
  if (method === 'cheque' && allowCheque) return '1160';
  return fail('BAD_METHOD', `Unknown payment method "${method}"`, { method });
};
const bankAcct = (E, a) => { const b = String(a || '1100'); if (E.account(b).tag !== 'bank') fail('NOT_A_BANK_ACCOUNT', `${b} is not a bank account`, { account: b }); return b; };

// Build priced document lines (sales or purchase). Each line is rounded ONCE; VAT is rounded once per line.
function docLines(E, date, lines, { acctMap, defaultCat, vatDefault = '0' }) {
  if (!Array.isArray(lines) || !lines.length) fail('LINES_REQUIRED', 'At least one line is required', {});
  const items = lines.map((l, idx) => {
    const category = l.category || defaultCat; const account = l.account || acctMap[category];
    if (!account) fail('UNKNOWN_CATEGORY', `Unknown category "${category}" on line ${idx + 1}`, { line: idx + 1 });
    let grams = null, rate = null, net;
    if (l.grams !== undefined) {
      grams = toGrams(l.grams, 'grams'); rate = toRate(need(l.rate, 'rate'), 'rate');
      if (grams <= 0) fail('GRAMS_NOT_POSITIVE', `Line ${idx + 1}: the weight must be more than zero`, { line: idx + 1 });
      if (rate <= 0) fail('RATE_NOT_POSITIVE', `Line ${idx + 1}: the rate must be more than zero`, { line: idx + 1 });
      net = lineAmount(grams, rate);
      if (l.amount !== undefined && toCents(l.amount) !== net) fail('LINE_AMOUNT_MISMATCH', `Line ${idx + 1}: amount differs from kilograms x rate`, { line: idx + 1 });
    } else net = money(need(l.amount, 'amount'), `line ${idx + 1} amount`);
    if (net < 0) fail('NEGATIVE_LINE', `Line ${idx + 1}: amount cannot be negative`, { line: idx + 1 });
    const code = l.vat_code || vatDefault; const bp = E.taxRate(code, date);
    const vat = bp > 0 ? vatAmount(net, bp) : 0;
    return { category, account, grams, rate, net, vat_code: code, vat_bp: bp, vat, recoverable: l.vat_recoverable !== false, units: l.units, cut: l.cut, carcass: l.carcass, offals: l.offals, offals_override: l.offals_override, offals_defer: !!l.offals_defer, placeholder: !!l.placeholder, description: l.description };
  });
  const net = items.reduce((s, x) => s + x.net, 0); const vat = items.reduce((s, x) => s + x.vat, 0);
  return { items, net, vat, gross: net + vat };
}
const byAccount = (items, pick) => { const m = new Map(); for (const x of items) { const a = pick(x); m.set(a, (m.get(a) || 0) + x.net); } return m; };
const compact = (lines) => lines.filter((l) => (l.debit || l.credit));

// ---- sales-type posting shared by R04, R16, R08 (model Q), R09 (model P) ----
function saleJournal(E, date, party, doc, memo, { revenue = null, control = null } = {}) {
  const ctl = control || E.partyControl(party, 'customer');
  const lines = [Dr(ctl, doc.gross, party)];
  for (const [a, amt] of byAccount(doc.items, (x) => revenue || x.account)) if (amt) lines.push(Cr(a, amt));
  if (doc.vat) lines.push(Cr('2400', doc.vat));
  return { memo, lines };
}
const openDetail = (party, kind, control, amount) => ({ party, kind, control, amount });
const docDetail = (doc) => ({ items: doc.items, net: doc.net, vat: doc.vat, gross: doc.gross });

// ================= SALES, TAKINGS, RECEIPTS =================
const takings = (acct, id) => def(id, {
  plan(E, i, o = {}) {
    const date = dateOf(i); const amt = positive(i.amount); let vat = 0;
    // One active total per day and channel (spec R01/R02, audit finding 1). A correction replaces the day's total through the edit procedure.
    const dup = E.store.find('source_txns', (t) => t.rule === id && t.status === 'posted' && t.date === date && t.id !== o.replacing);
    if (dup) fail('DUPLICATE_DAILY_TOTAL', `${id === 'R01' ? 'Cash' : 'Juice'} sales for ${date} have already been entered (${dup.ref}). Correct that entry instead of adding a second total.`, { date, existing: dup.ref, existing_amount: dup.detail.amount, options: ['edit_existing', 'void_existing'] });
    if (i.taxable_amount !== undefined) {
      const tg = positive(i.taxable_amount, 'taxable_amount'); if (tg > amt) fail('TAXABLE_EXCEEDS_TOTAL', 'The taxable part cannot exceed the day total', {});
      const bp = E.taxRate(need(i.vat_code, 'vat_code'), date);
      vat = bp > 0 ? Number(divRoundHalfAway(BigInt(tg) * BigInt(bp), BigInt(10000 + bp))) : 0;
    }
    const lines = [Dr(acct, amt), Cr('4095', amt - vat)]; if (vat) lines.push(Cr('2400', vat));
    return { date, journals: [{ memo: i.memo || (id === 'R01' ? 'Cash sales, day total' : 'Juice sales, day total'), lines }], detail: { amount: amt, vat } };
  },
});
takings('1000', 'R01'); takings('1150', 'R02');

def('R03', { // cheque received for a retail sale
  plan(E, i) {
    const date = dateOf(i); const amt = positive(i.amount);
    return { date, journals: [{ memo: 'Cheque received for a retail sale', lines: [Dr('1160', amt), Cr('4095', amt)] }], detail: { amount: amt, ref: i.ref || null },
      effects: [(t) => E._cheque(t.root_id, { id: t.root_id, status: 'awaiting', amount: amt, ref: i.ref || null, received: date, txn_id: t.id })] };
  },
  onVoid(E, t) { E._chequeVoid(t.root_id); }, guardVoid(E, t) { E._guardChequeNotCleared(t.root_id); },
});

const creditSale = (id, requiredControl) => def(id, {
  plan(E, i) {
    const date = dateOf(i); const party = need(i.customer, 'customer'); const p = E.party(party);
    const control = E.partyControl(party, 'customer');
    if (requiredControl && control !== requiredControl) fail('WRONG_CUSTOMER', `${id} is for the customer whose account is ${requiredControl}`, { party });
    const doc = docLines(E, date, i.lines, { acctMap: SALES_ACCT, defaultCat: 'beef', vatDefault: i.vat_code || '0' });
    return { date, journals: [saleJournal(E, date, party, doc, `${id === 'R16' ? 'Credit sale to' : 'Credit sale to'} ${p.name}`)], detail: { ...docDetail(doc), open: openDetail(party, 'customer', control, doc.gross), customer: party } };
  },
});
creditSale('R04'); creditSale('R16', '1220');

def('R05', { // customer payment
  plan(E, i) {
    const date = dateOf(i); const party = need(i.customer, 'customer'); const amt = positive(i.amount);
    const method = i.method || 'bank'; const acct = methodAccount(E, method, i.bank_account, { allowCheque: true });
    const control = E.partyControl(party, 'customer');
    const allocs = E._checkAllocations(party, 'customer', amt, i.allocations || [], control);
    return { date, journals: [{ memo: `Payment received (${method})`, lines: [Dr(acct, amt), Cr(control, amt, party)] }], detail: { amount: amt, method, party, allocations: allocs, unallocated: amt - allocs.reduce((s, a) => s + a.amount, 0) },
      effects: [(t) => { E._storeAllocations(t, party, 'customer', allocs); if (method === 'cheque') E._cheque(t.root_id, { id: t.root_id, status: 'awaiting', amount: amt, ref: i.cheque_ref || null, received: date, txn_id: t.id, customer: party }); }] };
  },
  onVoid(E, t) { E._releaseAllocations(t); if (t.input.method === 'cheque') E._chequeVoid(t.root_id); }, guardVoid(E, t) { if (t.input.method === 'cheque') E._guardChequeNotCleared(t.root_id); },
});

def('R06', { // customer credit note or return
  plan(E, i, o = {}) {
    const date = dateOf(i); const party = need(i.customer, 'customer'); reasonOf(i);
    const doc = docLines(E, date, i.lines, { acctMap: SALES_ACCT, defaultCat: 'beef', vatDefault: i.vat_code || '0' });
    const control = E.partyControl(party, 'customer');
    const lines = [];
    for (const [a, amt] of byAccount(doc.items, () => '4900')) if (amt) lines.push(Dr(a, amt));
    if (doc.vat) lines.push(Dr('2400', doc.vat));
    lines.push(Cr(control, doc.gross, party));
    const release = i.release_allocations === true;
    const against = i.against ? E._checkCreditAgainst(i.against, party, doc.gross, { release, replacing: o.replacing || null, control }) : null;
    return { date, journals: [{ memo: `Credit note: ${i.reason}`, lines }], detail: { ...docDetail(doc), against, party, credit: { party, kind: 'customer', control, amount: doc.gross } },
      effects: release && against ? [(t) => { if (doc.gross > E.openAmount(against)) E._releaseAllocationsTo(against, t.id, `credit note ${t.ref}`); }] : [] };
  },
});

def('R07', { // bad debt written off with owner approval
  plan(E, i) {
    const date = dateOf(i); const party = need(i.customer, 'customer'); const amt = positive(i.amount); reasonOf(i);
    const control = E.partyControl(party, 'customer');
    const bal = E.partyBalance(party, control);
    if (amt > bal) fail('WRITE_OFF_EXCEEDS_BALANCE', 'The write-off exceeds what the customer owes', { balance: bal, amount: amt });
    return { date, journals: [{ memo: `Bad debt written off: ${i.reason}`, lines: [Dr('6920', amt), Cr(control, amt, party)] }], detail: { amount: amt, party, reason: i.reason } };
  },
});

// ---- Customer-owned held stock. Models Q (default), P, D. R08 / R09 / R51 ----
def('R08', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const party = need(i.customer, 'customer'); const model = E.settings.cowfish_model;
    const doc = docLines(E, date, (i.lines || []).map((l) => ({ ...l, account: SALES_ACCT.beef })), { acctMap: SALES_ACCT, defaultCat: 'beef', vatDefault: i.vat_code || '0' });
    const real = { items: doc.items.filter((x) => !x.placeholder) };
    real.net = real.items.reduce((s, x) => s + x.net, 0); real.vat = real.items.reduce((s, x) => s + x.vat, 0); real.gross = real.net + real.vat;
    const control = E.partyControl(party, 'customer'); const journals = [];
    if (model === 'Q' && real.gross > 0) journals.push(saleJournal(E, date, party, real, 'Placement into customer-owned stock (new sale)', { revenue: '4010', control }));
    if (model === 'D' && real.gross > 0) journals.push({ memo: 'Invoice at placement, revenue deferred', lines: [Dr(control, real.gross, party), Cr('2310', real.net), ...(real.vat ? [Cr('2400', real.vat)] : [])] });
    // Correcting a placement: every lot must still hold at least what has already been delivered or lost from it (audit finding 6).
    if (o.replacing) {
      const root = E.txn(o.replacing).root_id;
      doc.items.forEach((x, n) => { const lot = `${root}:${n}`; if (E.store.has('custody_lots', lot)) { const others = E._lotHeld(lot, { excludeTxn: o.replacing }); if (others + (x.grams || 0) < 0) fail('PLACEMENT_BELOW_DELIVERED', `Lot ${n + 1} has already had ${-others} g delivered or lost; the corrected placement is only ${x.grams || 0} g`, { lot, delivered_or_lost: -others, placed: x.grams || 0 }); } });
      for (const l of E.store.filter('custody_lots', (c) => c.txn_root === root)) { const n = Number(l.id.split(':').pop()); if (n >= doc.items.length && E._lotHeld(l.id, { excludeTxn: o.replacing }) !== 0) fail('PLACEMENT_BELOW_DELIVERED', `Lot ${n + 1} has deliveries or losses recorded; it cannot be removed from the placement`, { lot: l.id }); }
    }
    const detail = { ...docDetail(real), model, customer: party, lots: doc.items.map((x) => ({ cut: x.cut || null, grams: x.grams, rate: x.rate, placeholder: x.placeholder })) };
    if (model !== 'P' && real.gross > 0) detail.open = openDetail(party, 'customer', control, real.gross);
    return { date, journals, detail, rules: ['R08'], effects: [(t) => doc.items.forEach((x, n) => E._custodyPlace(t, party, n, x))] };
  },
  onVoid(E, t) { E._custodyVoid(t); },
});
def('R09', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const g = toGrams(need(i.grams, 'grams')); if (g <= 0) fail('AMOUNT_NOT_POSITIVE', 'Delivered weight must be more than zero', {});
    const lot = E.custodyLot(need(i.lot, 'lot')); const model = E.settings.cowfish_model; const journals = []; let detail = { lot: lot.id, grams: g, model };
    const held = E._lotHeld(lot.id, { excludeTxn: o.replacing }); if (g > held) fail('DELIVERY_EXCEEDS_HELD', `Only ${held} g are held in this lot. Record an adjustment with a reason first.`, { held, requested: g });
    if (model === 'P' || model === 'D') {
      const rate = toRate(need(i.rate, 'rate')); const net = lineAmount(g, rate); const bp = E.taxRate(i.vat_code || '0', date); const vat = bp > 0 ? vatAmount(net, bp) : 0;
      const control = E.partyControl(lot.customer, 'customer');
      if (model === 'P') journals.push({ memo: 'Delivery from held stock', lines: [Dr(control, net + vat, lot.customer), Cr('4010', net), ...(vat ? [Cr('2400', vat)] : [])] });
      else journals.push({ memo: 'Delivery releases deferred revenue', lines: [Dr('2310', net), Cr('4010', net)] });
      detail = { ...detail, net, vat, rate, ...(model === 'P' ? { open: openDetail(lot.customer, 'customer', control, net + vat) } : {}) };
    }
    return { date, journals, detail, effects: [(t) => E._custodyMove(t, lot.id, 'delivery', -g, null)] };
  },
  onVoid(E, t) { E._custodyVoid(t); },
});
def('R51', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const lot = E.custodyLot(need(i.lot, 'lot')); const kind = i.kind === 'adjustment' ? 'adjustment' : 'loss'; reasonOf(i);
    const g = toGrams(need(i.grams, 'grams')); if (g === 0) fail('AMOUNT_NOT_POSITIVE', 'The weight must not be zero', {});
    const signed = kind === 'loss' ? -Math.abs(g) : g;
    const heldNow = E._lotHeld(lot.id, { excludeTxn: o.replacing });
    if (heldNow + signed < 0) fail('DELIVERY_EXCEEDS_HELD', `The lot holds ${heldNow} g; this would take it below zero`, { held: heldNow, requested: signed });
    return { date, journals: [], detail: { lot: lot.id, grams: signed, kind, reason: i.reason }, effects: [(t) => E._custodyMove(t, lot.id, kind, signed, i.reason)] };
  },
  onVoid(E, t) { E._custodyVoid(t); },
});

// ================= PURCHASES AND SUPPLIERS =================
function purchasePlan(E, i, ruleId) {
  const date = dateOf(i); const party = need(i.supplier, 'supplier'); const p = E.party(party);
  const via = ruleId === 'R17';
  const invNo = i.invoice_number ? String(i.invoice_number).toLowerCase().replace(/\s+/g, '') : null;
  if (invNo && E.store.find('source_txns', (t) => (t.rule === 'R10') && t.status === 'posted' && t.detail.supplier === party && t.detail.invoice_number_norm === invNo && t.root_id !== (i.__replacing_root || ''))) fail('DUPLICATE_SUPPLIER_INVOICE', `Invoice ${i.invoice_number} has already been entered for this supplier`, { number: i.invoice_number });
  if (via && !E.settings.dadai_via_socovia) fail('R17_SWITCHED_OFF', 'Dadai purchases settled through Socovia are switched off; record this as an ordinary purchase (R10)', {});
  const control = via ? '2130' : E.partyControl(party, 'supplier');
  const doc = docLines(E, date, i.lines, { acctMap: PURCH_ACCT, defaultCat: 'beef', vatDefault: i.vat_code || '0' });
  // Purchase journal: Dr purchase accounts (+ recoverable input VAT, or VAT added to cost), Cr supplier control.
  const costItems = doc.items.map((x) => ({ ...x, net: x.net + (x.recoverable ? 0 : x.vat) }));
  const dl = []; for (const [a, amt] of byAccount(costItems, (x) => x.account)) if (amt) dl.push(Dr(a, amt));
  const rvat = doc.items.reduce((s, x) => s + (x.recoverable ? x.vat : 0), 0); if (rvat) dl.push(Dr('1410', rvat));
  const total = doc.gross; const lines = [...dl, Cr(control, total, party)];
  const rules = [ruleId]; let detailPaid = null; const effects = [];
  if (i.paid) { // R11: purchase paid at once, in one entry and two steps
    const acct = methodAccount(E, i.paid.method, i.paid.bank_account); lines.push(Dr(control, total, party), Cr(acct, total)); rules.push('R11'); detailPaid = { method: i.paid.method, account: acct };
  }
  const journals = [{ memo: `Purchase from ${p.name}${i.memo ? ': ' + i.memo : ''}`, lines }];
  // Offals adjustment per half carcass (R12 deducted / R52 added) at the tariff for the actual weight of that half.
  const ents = [];
  doc.items.forEach((x, n) => {
    if (x.carcass !== 'half') return;
    const kind = x.offals === 'with' ? 'supplied' : (x.offals === 'without' ? 'owed' : fail('OFFALS_STATUS_REQUIRED', `Line ${n + 1}: say whether this half arrived with or without offals`, { line: n + 1 }));
    if (!x.grams) fail('WEIGHT_REQUIRED', `Line ${n + 1}: a half carcass needs its actual weight`, { line: n + 1 });
    const v = E.offalsValue(x.grams, date); const ov = x.offals_override !== undefined ? toCents(x.offals_override, 'offals_override') : null;
    const value = ov !== null ? ov : v.value_cents;
    ents.push({ n, kind, defer: x.offals_defer, grams: x.grams, band: v.band, tariff_id: v.tariff_id, tariff_value: v.value_cents, value, override: ov !== null, note: v.note });
    if (value > 0) {
      if (kind === 'supplied') { journals.push({ memo: `Offals supplied with half carcass line ${n + 1} (value added)`, lines: [Dr('5040', value), Cr(control, value, party)] }); rules.push('R52'); }
      else if (!x.offals_defer) { journals.push({ memo: `Offals owed for half carcass line ${n + 1} (value deducted)`, lines: [Dr(control, value, party), Cr('5100', value)] }); rules.push('R12'); }
    }
  });
  const internal_ref = i.internal_ref || E._purchaseRef(i.__replacing);
  return { date, delivery_date: date, invoice_date: i.invoice_date || null, internal_ref, rules, journals,
    detail: { ...docDetail(doc), total, open: openDetail(party, 'supplier', control, total), supplier: party, invoice_number: i.invoice_number || null, invoice_number_norm: invNo, paid: detailPaid, offals: ents, internal_ref, via_socovia: via },
    effects: [(t) => E._storeEntitlements(t, party, control, ents), ...(i.paid ? [(t) => E._storeAllocations(t, party, 'supplier', [{ target_type: 'purchase', target_id: t.root_id, amount: total }])] : [])] };
}
def('R10', { plan: (E, i, o) => purchasePlan(E, { ...i, __replacing: o.replacing ? E.txn(o.replacing).internal_ref : null, __replacing_root: o.replacing ? E.txn(o.replacing).root_id : null }, 'R10'), onVoid(E, t, c = {}) { E._cancelEntitlements(t); E._releaseAllocations(t); }, guardVoid(E, t) { E._guardEntitlementsOpen(t); E._guardPurchaseReconciled(t); } });
def('R17', { plan: (E, i, o) => purchasePlan(E, { ...i, __replacing: o.replacing ? E.txn(o.replacing).internal_ref : null }, 'R17'), onVoid(E, t, c = {}) { E._cancelEntitlements(t); E._releaseAllocations(t); }, guardVoid(E, t) { E._guardEntitlementsOpen(t); E._guardPurchaseReconciled(t); } });

def('R12', { // clear one offals entitlement once: by deduction, delivery or refund
  noEdit: true,
  plan(E, i) {
    const date = dateOf(i); const ent = E.entitlement(need(i.entitlement, 'entitlement')); const method = need(i.method, 'method');
    const r = E._planClearEntitlement(ent, method, i, date);
    return { date, journals: r.journals, detail: { entitlement: ent.id, method, value: E.entitlementNow(ent).value }, effects: [(t) => E._applyClear(ent.id, method, t.id)] };
  },
  onVoid(E, t) { E._unclearEntitlement(t); },
});
def('R13', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const party = need(i.supplier, 'supplier'); const amt = positive(i.amount); need(i.ref, 'ref');
    const control = E.partyControl(party, 'supplier');
    if (i.against) E._checkSupplierCreditAgainst(i.against, party, amt, { replacing: o.replacing || null, control });
    return { date, journals: [{ memo: `Supplier credit note ${i.ref}`, lines: [Dr(control, amt, party), Cr('5110', amt)] }], detail: { amount: amt, ref: i.ref, party, against: i.against || null, credit: { party, kind: 'supplier', control, amount: amt } } };
  },
});
def('R14', {
  plan(E, i) {
    const date = dateOf(i); const party = need(i.supplier, 'supplier'); const amt = positive(i.amount);
    const method = i.method || 'bank'; const acct = methodAccount(E, method, i.bank_account);
    const control = i.control || E.partyControl(party, 'supplier');
    const allocs = E._checkAllocations(party, 'supplier', amt, i.allocations || [], control);
    return { date, journals: [{ memo: `Supplier payment (${method})`, lines: [Dr(control, amt, party), Cr(acct, amt)] }], detail: { amount: amt, method, party, allocations: allocs, unallocated: amt - allocs.reduce((s, a) => s + a.amount, 0) },
      effects: [(t) => E._storeAllocations(t, party, 'supplier', allocs)] };
  },
  onVoid(E, t) { E._releaseAllocations(t); },
});
def('R15', { // Azad barter settlement: offsets the smaller side, or the amount chosen up to it. The offset is applied to the items on both sides (0.3.2).
  plan(E, i) {
    const date = dateOf(i); const party = need(i.party, 'party');
    const rec = E.partyBalance(party, '1210'); const pay = 0 - E.partyBalance(party, '2120'); const smaller = Math.min(Math.max(rec, 0), Math.max(pay, 0));
    const amt = i.amount === undefined ? smaller : positive(i.amount);
    if (smaller === 0 || amt === 0) return { date, journals: [], detail: { receivable: rec, payable: pay, settled: 0, nothing_to_settle: true } };
    if (amt > smaller) fail('SETTLEMENT_EXCEEDS_SMALLER_SIDE', `At most ${smaller} cents can be offset`, { smaller, requested: amt });
    // The party-level offset is unchanged (the simple combined Azad account). In addition the amount is applied to the individual sales and purchases
    // on each side, oldest first (or to the ones the owner names), so that those items show as settled and are protected like any paid item.
    // Whatever cannot be matched to an item (an opening balance, an unallocated receipt) simply stays on the account.
    const sides = E._barterSides(party, amt, i);
    return { date, journals: [{ memo: `Barter settlement (${i.note || 'smaller side'})`, lines: [Dr('2120', amt, party), Cr('1210', amt, party)] }],
      detail: { receivable: rec, payable: pay, settled: amt, sales: sides.customer, purchases: sides.supplier, on_account: { customer: amt - sides.customer.reduce((x, a) => x + a.amount, 0), supplier: amt - sides.supplier.reduce((x, a) => x + a.amount, 0) } },
      effects: [(t) => { E._storeAllocations(t, party, 'customer', sides.customer, { via: 'barter' }); E._storeAllocations(t, party, 'supplier', sides.supplier, { via: 'barter' }); }] };
  },
  onVoid(E, t) { E._releaseAllocations(t); },
});
def('R49', { // household purchase from a supplier: director's account, outside cost of sales
  plan(E, i) {
    const date = dateOf(i); const party = need(i.supplier, 'supplier'); const amt = positive(i.amount); const control = E.partyControl(party, 'supplier');
    return { date, journals: [{ memo: `Household purchase from ${E.party(party).name}`, lines: [Dr('2600', amt), Cr(control, amt, party)] }], detail: { amount: amt, party, household: true, open: openDetail(party, 'supplier', control, amt) } };
  },
});
def('R50', { // Socovia's invoice or statement confirms the Dadai items (both legs, once, in one entry)
  plan(E, i) {
    const date = dateOf(i); const soc = need(i.supplier, 'supplier'); const dad = need(i.dadai, 'dadai');
    const sales = (i.sales || []).map((r) => E.txn(String(r)).root_id), purchases = (i.purchases || []).map((r) => E.txn(String(r)).root_id);
    if (!sales.length && !purchases.length) fail('NOTHING_TO_CONFIRM', 'Name at least one Dadai sale or purchase to confirm', {});
    // The same sale or purchase may appear only once in a confirmation (audit finding 3); checked before anything is posted.
    const seen = new Set();
    for (const r of [...sales, ...purchases]) { if (seen.has(r)) fail('DUPLICATE_REFERENCE', `${E.txn(r).ref} is named more than once in this confirmation`, { txn: r }); seen.add(r); }
    const sAmts = sales.map((r) => E._confirmable(r, 'sale', dad)), pAmts = purchases.map((r) => E._confirmable(r, 'purchase', dad));
    const sTotal = sAmts.reduce((s, x) => s + x, 0), pTotal = pAmts.reduce((s, x) => s + x, 0);
    const socControl = E.partyControl(soc, 'supplier'); const lines = [];
    if (sTotal) lines.push(Dr(socControl, sTotal, soc), Cr('1220', sTotal, dad));
    if (pTotal) lines.push(Dr('2130', pTotal, dad), Cr(socControl, pTotal, soc));
    // Each confirmed item is settled by this confirmation: an allocation of the amount confirmed, released again if the confirmation is cancelled (CP-13).
    const settle = [...sales.map((r, n) => ({ target_type: 'sale', target_id: r, amount: sAmts[n] })), ...purchases.map((r, n) => ({ target_type: 'purchase', target_id: r, amount: pAmts[n] }))].filter((a) => a.amount > 0);
    return { date, journals: [{ memo: 'Socovia confirms the Dadai items', lines }], detail: { socovia: soc, dadai: dad, sales: sales.map(String), purchases: purchases.map(String), sales_total: sTotal, purchases_total: pTotal },
      effects: [(t) => E._storeAllocations(t, dad, 'deduction', settle)] };
  },
  onVoid(E, t) { E._releaseAllocations(t); },
});

// ================= CASH, BANK, JUICE =================
def('R18', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); return { date, journals: [{ memo: 'Cash deposited to the bank', lines: [Dr(bankAcct(E, i.bank_account), a), Cr('1000', a)] }], detail: { amount: a } }; } });
def('R19', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); return { date, journals: [{ memo: 'Cash withdrawn from the bank for the shop', lines: [Dr('1000', a), Cr(bankAcct(E, i.bank_account), a)] }], detail: { amount: a } }; } });
def('R20', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); const f = bankAcct(E, i.from), t = bankAcct(E, i.to); if (f === t) fail('SAME_ACCOUNT', 'A transfer needs two different bank accounts', {}); return { date, journals: [{ memo: 'Transfer between bank accounts', lines: [Dr(t, a), Cr(f, a)] }], detail: { amount: a, from: f, to: t } }; } });
def('R21', {
  plan(E, i) {
    const date = dateOf(i); const ch = E.cheque(need(i.cheque, 'cheque'));
    if (ch.status !== 'awaiting') fail('CHEQUE_NOT_AWAITING', `This cheque is ${ch.status}; it cannot be cleared again`, { cheque: ch.id, status: ch.status });
    return { date, journals: [{ memo: `Cheque cleared${ch.ref ? ' ' + ch.ref : ''}`, lines: [Dr(bankAcct(E, i.bank_account), ch.amount), Cr('1160', ch.amount)] }], detail: { cheque: ch.id, amount: ch.amount }, effects: [(t) => E._chequeClear(ch.id, t.id)] };
  },
  onVoid(E, t) { E._chequeUnclear(t.input.cheque); },
});
def('R22', {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); const fee = i.fee === undefined ? 0 : money(i.fee, 'fee'); if (fee < 0 || fee >= a) fail('BAD_FEE', 'The fee must be less than the transfer', {});
    const lines = [Dr(bankAcct(E, i.bank_account), a - fee)]; if (fee) lines.push(Dr('7200', fee)); lines.push(Cr('1150', a));
    return { date, journals: [{ memo: 'Juice funds transferred to the bank', lines }], detail: { amount: a, fee } };
  },
});
def('R45', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); return { date, journals: [{ memo: 'Juice funds transferred to cash', lines: [Dr('1000', a), Cr('1150', a)] }], detail: { amount: a } }; } });
const bankItem = (id) => def(id, {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); const b = bankAcct(E, i.bank_account);
    if (i.kind === 'charge') return { date, journals: [{ memo: 'Bank charge', lines: [Dr('7200', a), Cr(b, a)] }], detail: { amount: a, kind: 'charge' } };
    if (i.kind === 'interest') return { date, journals: [{ memo: 'Bank interest received', lines: [Dr(b, a), Cr('7000', a)] }], detail: { amount: a, kind: 'interest' } };
    return fail('BAD_KIND', 'kind must be "charge" or "interest"', { kind: i.kind });
  },
});
bankItem('R23'); bankItem('R39');

// ================= EXPENSES, PERSONAL, DIRECTOR, ASSETS, LOANS =================
function expenseSide(E, date, i, { capex = false } = {}) {
  let account = i.account;
  if (!account && i.legacy_category) {
    if (LEGACY_NEEDS_CLASSIFICATION[i.legacy_category]) {
      if (!i.classify || !LEGACY_NEEDS_CLASSIFICATION[i.legacy_category].includes(String(i.classify))) fail('CLASSIFICATION_REQUIRED', `"${i.legacy_category}" is never assumed: choose ${LEGACY_NEEDS_CLASSIFICATION[i.legacy_category].join(' / ')}`, { options: LEGACY_NEEDS_CLASSIFICATION[i.legacy_category] });
      account = i.classify;
    } else account = LEGACY_EXPENSE[i.legacy_category];
    if (!account) fail('UNKNOWN_CATEGORY', `Unknown legacy category "${i.legacy_category}"`, {});
  }
  need(account, 'account'); const a = E.account(account);
  if (capex ? !['1500', '1510'].includes(String(account)) : a.cls !== 'X') fail('BAD_ACCOUNT_FOR_RULE', `Account ${account} cannot be used here`, { account });
  const net = positive(i.amount); const bp = E.taxRate(i.vat_code || '0', date); const vat = bp > 0 ? vatAmount(net, bp) : 0; const rec = i.vat_recoverable !== false;
  const debit = [Dr(account, net + (rec ? 0 : vat))]; if (vat && rec) debit.push(Dr('1410', vat));
  return { account: String(account), net, vat, gross: net + vat, debit };
}
def('R24', {
  plan(E, i) {
    const date = dateOf(i); const x = expenseSide(E, date, i); const method = i.method || 'bank'; const acct = methodAccount(E, method, i.bank_account);
    return { date, journals: [{ memo: i.memo || 'Operating expense paid', lines: [...x.debit, Cr(acct, x.gross)] }], detail: { account: x.account, net: x.net, vat: x.vat, gross: x.gross, method, recurring_due: i.due_item || null } };
  },
});
def('R26', {
  plan(E, i) {
    const date = dateOf(i);
    if (i.bill) { // paying a bill received earlier: clears 2200, touches no expense account
      const bill = E.txn(String(i.bill));
      if (bill.rule !== 'R26' || bill.status !== 'posted') fail('NOT_A_BILL', 'That entry is not a bill awaiting payment', {});
      const open = E.openAmount(bill.root_id); if (open === 0) fail('BILL_ALREADY_PAID', 'This bill has already been paid', { open });
      const amt = i.amount === undefined ? open : positive(i.amount);
      if (amt > open) fail(open === 0 ? 'BILL_ALREADY_PAID' : 'OVERPAYMENT', open === 0 ? 'This bill has already been paid' : 'The payment exceeds what is still owed on the bill', { open, amount: amt });
      const method = i.method || 'bank'; const acct = methodAccount(E, method, i.bank_account);
      return { date, journals: [{ memo: 'Bill paid', lines: [Dr('2200', amt), Cr(acct, amt)] }], detail: { pays_bill: bill.root_id, amount: amt, method }, effects: [(t) => E._storeAllocations(t, null, 'creditor', [{ target_type: 'purchase', target_id: bill.root_id, amount: amt }])] };
    }
    const x = expenseSide(E, date, i);
    return { date, journals: [{ memo: i.memo || 'Expense bill received, unpaid', lines: [...x.debit, Cr('2200', x.gross)] }], detail: { account: x.account, net: x.net, vat: x.vat, gross: x.gross, creditor: i.creditor || null, due_date: i.due_date || null, open: { party: null, kind: 'creditor', control: '2200', amount: x.gross } } };
  },
  onVoid(E, t) { E._releaseAllocations(t); },
});
def('R27', {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); const acct = methodAccount(E, i.method || 'bank', i.bank_account);
    const lines = [Dr('6010', a), Cr(acct, a)]; if (i.employer_contrib) { const ec = positive(i.employer_contrib, 'employer_contrib'); lines.push(Dr('6020', ec), Cr('2220', ec)); }
    return { date, journals: [{ memo: 'Staff salary paid', lines }], detail: { amount: a } };
  },
});
def('R28', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); const acct = methodAccount(E, i.method || 'bank', i.bank_account); return { date, journals: [{ memo: "Director's remuneration paid", lines: [{ ...Dr('6030', a), meta: { flag: 'TAX' } }, Cr(acct, a)] }], detail: { amount: a, flag: 'TAX' } }; } });
def('R29', { plan(E, i) { const date = dateOf(i); const a = positive(i.amount); const acct = methodAccount(E, i.method || 'cash', i.bank_account); return { date, journals: [{ memo: i.memo || 'Personal withdrawal or personal expenditure', lines: [Dr('2600', a), Cr(acct, a)] }], detail: { amount: a, kind: i.kind || 'withdrawal' } }; } });
def('R30', {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); reasonOf(i); const to = String(need(i.to, 'to'));
    if (!['6030', '3300'].includes(to)) fail('BAD_ACCOUNT_FOR_RULE', 'Reclassify to 6030 (remuneration) or 3300 (dividend)', { to });
    return { date, journals: [{ memo: `Director's account reclassified: ${i.reason}`, lines: [Dr(to, a), Cr('2600', a)] }], detail: { amount: a, to, reason: i.reason } };
  },
});
def('R31', {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); const acct = methodAccount(E, i.method || 'bank', i.bank_account);
    return { date, journals: [{ memo: i.direction === 'repay' ? 'Director repays the company' : 'Director introduces funds', lines: i.direction === 'repay' ? [Dr('2600', a), Cr(acct, a)] : [Dr(acct, a), Cr('2600', a)] }], detail: { amount: a, direction: i.direction || 'introduce' } };
  },
});
def('R32', {
  guardVoid(E, t, ctx) { E._guardAssetVoid(t, ctx); },
  plan(E, i, o = {}) {
    const date = dateOf(i); const x = expenseSide(E, date, i, { capex: true }); const lines = [...x.debit];
    if (i.supplier) lines.push(Cr('2100', x.gross, i.supplier)); else if (i.creditor) lines.push(Cr('2200', x.gross)); else lines.push(Cr(methodAccount(E, i.method || 'bank', i.bank_account), x.gross));
    const asset = { name: need(i.asset && i.asset.name, 'asset.name'), life_months: i.asset.life_months || null, residual: i.asset.residual === undefined ? 0 : money(i.asset.residual, 'residual') };
    if (o.replacing) { const old = E.txn(o.replacing); const done = E._depreciationDone(old.root_id); const base = x.net + (i.vat_recoverable === false ? x.vat : 0) - asset.residual;
      if (done > 0 && base < done) fail('EDIT_BELOW_DEPRECIATED', `The corrected cost leaves ${base} to depreciate, less than the ${done} already depreciated. Cancel the depreciation entries first.`, { depreciable: base, depreciated: done, options: ['void_depreciation'] }); }
    return { date, journals: [{ memo: `Equipment purchased: ${asset.name}`, lines }], detail: { account: x.account, cost: x.net + (i.vat_recoverable === false ? x.vat : 0), asset },
      effects: [(t) => E._asset(t, { cost: x.net + (i.vat_recoverable === false ? x.vat : 0), account: x.account, in_service: date, ...asset })] };
  },
  onVoid(E, t) { E._assetVoid(t); },
});
def('R33', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const month = need(i.month, 'month'); const a = E.assetRec(need(i.asset, 'asset'));
    const acq = E.store.get('source_txns', a.txn_id); if (!acq || acq.status !== 'posted') fail('ASSET_NOT_ACTIVE', `${a.name} has been cancelled; it cannot be depreciated`, { asset: a.id });
    const amt = E._depreciationDue(a, month, o.replacing || null);
    return { date, journals: [{ memo: `Depreciation ${month}: ${a.name}`, lines: [Dr('6950', amt), Cr('1590', amt)] }], detail: { asset: a.id, month, amount: amt }, effects: [(t) => E._depRow(a.id, month, t, amt)] };
  },
  onVoid(E, t) { E._depVoid(t); },
});
def('R34', {
  guardVoid(E, t, ctx) { E._guardLoanVoid(t, ctx); },
  plan(E, i, o = {}) {
    const date = dateOf(i); const a = positive(i.amount);
    if (o.replacing) { const repaid = E.loanRepaid(E.txn(o.replacing).root_id); if (a < repaid) fail('EDIT_BELOW_REPAID', `The corrected loan of ${a} is less than the ${repaid} already repaid. Cancel the repayments first.`, { amount: a, repaid, options: ['void_repayments'] }); }
    return { date, journals: [{ memo: `Loan received from ${i.lender || 'lender'}`, lines: [Dr(bankAcct(E, i.bank_account), a), Cr('2500', a)] }], detail: { amount: a, lender: i.lender || null, rate_bp: i.rate_bp || null }, effects: [(t) => E._loan(t, { principal: a, lender: i.lender || null })] };
  },
  onVoid(E, t) { E._loanVoid(t); },
});
def('R35', {
  plan(E, i, o = {}) {
    const date = dateOf(i); const loan = E.loanRec(need(i.loan, 'loan'));
    if (i.principal === undefined || i.interest === undefined) fail('SPLIT_REQUIRED', 'A loan repayment needs the principal and the interest shown separately (from the lender statement)', {});
    const p = positive(i.principal, 'principal'); const it = money(i.interest, 'interest'); if (it < 0) fail('NEGATIVE_LINE', 'Interest cannot be negative', {});
    const outstanding = E.loanOutstanding(loan.id, o.replacing || null);   // a repayment being corrected is replaced, not added to
    if (p > outstanding) fail('PRINCIPAL_EXCEEDS_LOAN', 'The principal repaid exceeds the loan outstanding', { outstanding });
    const lines = [Dr('2500', p)]; if (it) lines.push(Dr('7100', it)); lines.push(Cr(bankAcct(E, i.bank_account), p + it));
    return { date, journals: [{ memo: 'Loan repayment', lines }], detail: { loan: loan.id, principal: p, interest: it }, effects: [(t) => E._loanEvent(t, loan.id, p, it)] };
  },
  onVoid(E, t) { E._loanEventVoid(t); },
});

// ================= STOCK =================
def('R36', { // period stock count of OUR OWN stock; the entry is the difference against the ledger balance AT THE COUNT DATE (a later count is restated by the engine)
  plan(E, i) {
    const date = dateOf(i); const counts = need(i.counts, 'counts'); const debits = [], credits = []; const net = {}; const rows = [];
    for (const [acct, v] of Object.entries(counts)) {
      if (!CHANGE_ACCT[acct]) fail('NOT_AN_INVENTORY_ACCOUNT', `${acct} is not an inventory account`, { account: acct });
      // What the ledger held when the count was taken: not the movement the owner has said happened after it (0.3.2, D-15 revised).
      const counted = money(v, `count ${acct}`); const after = E._afterCountMovement(acct, date); const ledger = E.balance(acct, { asOf: date }) - after; const delta = counted - ledger; rows.push({ account: acct, counted, ledger, delta, ...(after ? { after_count: after } : {}) });
      if (delta > 0) debits.push(Dr(acct, delta)); else if (delta < 0) credits.push(Cr(acct, -delta));
      net[CHANGE_ACCT[acct]] = (net[CHANGE_ACCT[acct]] || 0) + delta;
    }
    const lines = [...debits, ...credits];
    for (const [ca, d] of Object.entries(net)) if (d > 0) lines.push(Cr(ca, d)); else if (d < 0) lines.push(Dr(ca, -d));
    const journals = rows.some((r) => r.delta) ? [{ memo: 'Period stock count', lines: compact(lines) }] : [];
    return { date, journals, detail: { rows } };
  },
});
def('R37', {
  plan(E, i) {
    const date = dateOf(i); const a = positive(i.amount); reasonOf(i); const inv = String(i.account || '1300'); if (!CHANGE_ACCT[inv] || inv === '1350') fail('NOT_AN_INVENTORY_ACCOUNT', `${inv} cannot be written off here`, {});
    return { date, journals: [{ memo: `Stock written off: ${i.reason}`, lines: [Dr('5300', a), Cr(inv, a)] }], detail: { amount: a, account: inv, reason: i.reason } };
  },
});
def('R38', {
  plan(E, i) {
    const date = dateOf(i); const counted = money(need(i.counted, 'counted')); const ledger = E.balance('1000', { asOf: date }); const d = counted - ledger;
    if (d === 0) return { date, journals: [], detail: { counted, ledger, difference: 0 } };
    return { date, journals: [{ memo: 'Cash count adjustment (owner approved)', lines: d < 0 ? [Dr('6910', -d), Cr('1000', -d)] : [Dr('1000', d), Cr('6910', d)] }], detail: { counted, ledger, difference: d } };
  },
});

// ================= OPENING, AMENDMENT, CLOSE, VAT =================
def('R42', {
  plan(E, i) {
    const date = dateOf(i); const lines = []; let d = 0, c = 0;
    for (const l of need(i.lines, 'lines')) {
      const a = E.account(l.account); const amt = positive(l.amount, `opening ${l.account}`); const side = l.side || a.normal;
      if (String(l.account) === '3200') fail('BAD_ACCOUNT_FOR_RULE', 'Account 3200 is the balancing residual; it is not entered', {});
      if (INVENTORY.includes(String(l.account)) && E._countAnchors(String(l.account)).length) fail('OPENING_STOCK_HAS_COUNTS', 'Stock counts already exist for this account; correct the stock with a count (R36), not an opening balance', { account: String(l.account) });
      if (side === 'D') { lines.push(Dr(l.account, amt, l.party)); d += amt; } else { lines.push(Cr(l.account, amt, l.party)); c += amt; }
    }
    if (d > c) lines.push(Cr('3200', d - c)); else if (c > d) lines.push(Dr('3200', c - d));
    return { date, journals: [{ memo: i.memo || 'Opening balances (confirmed items)', lines }], detail: { residual: d - c } };
  },
});
def('R43', { // opening-balance amendment: moves only the balance sheet (the party and 3200); profit untouched
  noEdit: true,
  plan(E, i) {
    const date = dateOf(i); const a = E.account(need(i.account, 'account')); const amt = positive(i.amount); const side = i.side || a.normal; reasonOf(i);
    if (!['A', 'L', 'E'].includes(a.cls)) fail('PROFIT_ACCOUNT_REFUSED', 'An opening-balance amendment can only move balance-sheet accounts', { account: a.code });
    if (INVENTORY.includes(a.code) && E._countAnchors(a.code).length) fail('OPENING_STOCK_HAS_COUNTS', 'Stock counts already exist for this account; correct the stock with a count (R36), not an opening amendment', { account: a.code });
    const cut = E.settings.cutoff; const closed = !!cut && E.isClosed(monthOf(cut));
    return { date, journals: [{ memo: `Opening amendment: ${i.reason}`, lines: side === 'D' ? [Dr(a.code, amt, i.party), Cr('3200', amt)] : [Dr('3200', amt), Cr(a.code, amt, i.party)] }], detail: { account: a.code, amount: amt, side, relates_to: cut, reason: i.reason }, relates_to: cut, force_adjustment: closed, rules: closed ? ['R43', 'R53'] : ['R43'] };
  },
});
def('R44', {
  plan(E, i) {
    const date = dateOf(i); const year = need(i.year, 'year'); if (monthOf(date).slice(0, 4) !== String(year)) fail('BAD_DATE', 'The closing date must be in the year closed', {});
    if (E._yearClose(year)) fail('YEAR_ALREADY_CLOSED', `${year} already has a closing entry`, { year });
    const lines = []; let net = 0;
    for (const a of E.store.all('accounts')) {
      if (!['R', 'C', 'X', 'O'].includes(a.cls)) continue;
      const b = E.sum({ account: a.code, from: `${year}-01-01`, to: `${year}-12-31` }); if (!b) continue;
      lines.push(b > 0 ? Cr(a.code, b) : Dr(a.code, -b)); net += b;
    }
    if (net < 0) lines.push(Cr('3100', -net)); else if (net > 0) lines.push(Dr('3100', net));
    if (lines.length < 2) fail('NOTHING_TO_CLOSE', 'There is no profit or loss to close', { year });
    return { date, journals: [{ memo: `Year-end close ${year}`, lines, kind: 'close' }], detail: { year: String(year), profit: -net } };
  },
  onVoid(E, t) { /* a voided closing entry leaves the year open again; locking is checked separately */ },
});
def('R48', {
  plan(E, i) {
    const date = dateOf(i); const kind = need(i.kind, 'kind'); const out = 0 - E.balance('2400'); const inp = E.balance('1410');
    if (kind === 'offset') { const a = i.amount === undefined ? Math.min(Math.max(out, 0), Math.max(inp, 0)) : positive(i.amount); if (a > Math.min(out, inp) || a <= 0) fail('NOTHING_TO_OFFSET', 'The offset cannot exceed the smaller of VAT output and VAT input', { output: out, input: inp }); return { date, journals: [{ memo: 'VAT return: input offset against output', lines: [Dr('2400', a), Cr('1410', a)] }], detail: { kind, amount: a } }; }
    if (kind === 'payment') { const a = i.amount === undefined ? out : positive(i.amount); if (a > out || a <= 0) fail('PAYMENT_EXCEEDS_VAT_DUE', 'The payment exceeds the VAT output outstanding', { output: out }); return { date, journals: [{ memo: 'VAT paid', lines: [Dr('2400', a), Cr(bankAcct(E, i.bank_account), a)] }], detail: { kind, amount: a } }; }
    if (kind === 'refund') { const a = i.amount === undefined ? inp : positive(i.amount); if (a > inp || a <= 0) fail('REFUND_EXCEEDS_VAT_INPUT', 'The refund exceeds the VAT input outstanding', { input: inp }); return { date, journals: [{ memo: 'VAT refund received', lines: [Dr(bankAcct(E, i.bank_account), a), Cr('1410', a)] }], detail: { kind, amount: a } }; }
    return fail('BAD_KIND', 'kind must be offset, payment or refund', { kind });
  },
});

// ================= SUPPLIER INVOICES (R46, R47) and recurring (R25) =================
def('R46', { // an invoice linked to existing purchases posts nothing
  noEdit: true,
  plan(E, i) {
    const date = dateOf(i); const inv = E._planInvoice(i, date);
    // Credit notes already recorded against a covered purchase are deducted from the invoice's balance (the ledger already holds them). If the printed
    // invoice already shows the purchase net of that credit, the credit would be counted twice: say so now, never silently (0.3.2, decision D-24).
    const warnings = inv.links.map((l) => ({ l, c: E._creditsAgainst(l.purchase_root) })).filter((x) => x.c.length).map((x) => ({ code: 'PURCHASE_HAS_CREDIT_NOTE', message: `${x.l.purchase_ref} already has credit note(s) ${x.c.map((c) => c.ref).join(', ')} totalling ${x.c.reduce((n, c) => n + c.detail.credit.amount, 0)}. The invoice balance will be the invoice less those credits. If the printed invoice amount already deducts them, cancel the credit note instead, otherwise the credit is counted twice.`, purchase: x.l.purchase_root }));
    return { date, journals: [], invoice_date: inv.invoice_date, detail: { invoice: inv.id, number: inv.number, supplier: inv.supplier, total: inv.total }, ...(warnings.length ? { warnings } : {}), effects: [(t) => E._storeInvoice(t, inv)] };
  },
  guardVoid(E, t) { E._guardInvoiceUnused(t.detail.invoice); E._guardInvoiceReturn(t.detail.invoice); },
  onVoid(E, t) { E._voidInvoice(t.detail.invoice, t.id); },
});
def('R47', {
  noEdit: true,
  plan(E, i, opts) {
    const entry = dateOf(i); const x = E._planAcceptance(i);
    const journals = x.diff === 0 ? [] : [{ memo: `Accepted invoice difference ${x.number}, delivery ${x.purchase_ref}`, lines: x.diff > 0 ? [Dr(x.account, x.diff), Cr(x.control, x.diff, x.supplier)] : [Dr(x.control, -x.diff, x.supplier), Cr(x.account, -x.diff)] }];
    const od = E._offalsDeltaJournal(x.offals); if (od) journals.push(od);
    return { date: x.delivery_date, entry_date: entry, delivery_date: x.delivery_date, invoice_date: x.invoice_date, journals, adjust: true, detail: { ...x.detail }, effects: [(t) => E._storeAcceptance(t, x)] };
  },
});
def('R25', { // a recurring item falls due: a reminder only, never a posting
  noEdit: true,
  plan(E, i) { const date = dateOf(i); return { date, journals: [], detail: { template: i.template, due: date } }; },
});
// R40 (void), R41 (edit) and R53 (adjustment in the first open period) are engine procedures: see engine.mjs.
for (const id of ['R40', 'R41', 'R53']) RULES[id] = { id, procedure: true, plan() { fail('NOT_A_POSTING_RULE', `${id} is an engine procedure, not a posting`, {}); } };

__exports.SALES_ACCT = SALES_ACCT;
__exports.PURCH_ACCT = PURCH_ACCT;
__exports.INVENTORY = INVENTORY;
__exports.CHANGE_ACCT = CHANGE_ACCT;
__exports.LEGACY_EXPENSE = LEGACY_EXPENSE;
__exports.LEGACY_NEEDS_CLASSIFICATION = LEGACY_NEEDS_CLASSIFICATION;
__exports.NEEDS_APPROVAL = NEEDS_APPROVAL;
__exports.RULES = RULES;
__exports.methodAccount = methodAccount;
__exports.docLines = docLines;
};
__defs["engine/bytes.mjs"] = function (__exports) {
// Base64 for attachments (stored as text so the store stays JSON-safe) without Buffer, so it also runs on iPhone Safari.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64encode(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (i + 1 < bytes.length ? A[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? A[n & 63] : '=');
  }
  return out;
}
function b64decode(s) {
  const clean = s.replace(/=+$/, ''); const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let o = 0, buf = 0, bits = 0;
  for (const ch of clean) { buf = (buf << 6) | A.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; out[o++] = (buf >> bits) & 255; } }
  return out.slice(0, o);
}

__exports.b64encode = b64encode;
__exports.b64decode = b64decode;
};
__defs["engine/reports.mjs"] = function (__exports) {
// Engine-level queries needed to prove the accounting (weekly trading summary, funds, purchase statistics, week archive)
// and the integrity run. Full reports and screens are Stage 5 / Stage 6; nothing here is stored as a balance.
const { fail } = __r("engine/errors.mjs");
const { addDays, weekday, isDate, monthOf } = __r("engine/dates.mjs");
const { hashOf, stable } = __r("engine/hash.mjs");
const { sha256Bytes } = __r("engine/hash.mjs");
const { b64decode } = __r("engine/bytes.mjs");
const { divRoundHalfAway } = __r("engine/money.mjs");

function installReports(E) {
  const cls = (c, from, to) => E.sum({ cls: c, from, to, perf: true });
  E.reports = {
    // Monday to Sunday trading profit and loss, from journal lines only (WP-02).
    weeklyTrading(weekStart) {
      if (!isDate(weekStart) || weekday(weekStart) !== 0) fail('NOT_A_MONDAY', 'A trading week starts on a Monday', { weekStart });
      const from = weekStart, to = addDays(weekStart, 6);
      const revenue = 0 - cls('R', from, to); const cost_of_sales = cls('C', from, to);
      const byAcct = {}; for (const a of E.store.all('accounts')) if (a.cls === 'C') { const v = E.sum({ account: a.code, from, to, perf: true }); if (v) byAcct[a.code] = v; }
      const kg = E.reports.purchaseKg(from, to);
      const stockCount = E.store.find('source_txns', (t) => t.rule === 'R36' && t.status === 'posted' && t.effective_date >= from && t.effective_date <= to);
      const awaiting = E.suppliers.waitingForInvoice(to).filter((p) => p.delivery_date >= from && p.delivery_date <= to);
      const adjustments = E.store.filter('journals', (j) => j.kind === 'adjustment' && j.date >= from && j.date <= to).map((j) => ({ journal: j.id, relates_to: j.relates_to }));
      // Own stock only (1300-1330; customer-owned 1350 is never included). Opening = balance before the week plus opening-balance journals dated in it.
      const own = ['1300', '1310', '1320', '1330'];
      let opening_stock = E.sum({ accounts: own, asOf: addDays(from, -1) });
      for (const t of E.store.all('source_txns')) if (t.rule === 'R42' && t.status === 'posted') for (const jid of t.journal_ids) { const j = E.journal(jid); if (j.date >= from && j.date <= to) for (const l of E.linesOf(jid)) if (own.includes(l.account)) opening_stock += l.debit - l.credit; }
      const closing_stock = E.sum({ accounts: own, asOf: to });
      const gross_purchases = ['5010', '5020', '5030', '5090'].reduce((t, a) => t + (byAcct[a] || 0), 0);
      const warnings = []; if (revenue > 0 && gross_purchases * 100 > revenue * 95) warnings.push({ code: 'PURCHASES_ABOVE_95PCT', message: 'Purchases are more than 95% of revenue this week. Check the figures; the week can still be archived.', purchases: gross_purchases, revenue });
      return { from, to, opening_stock, closing_stock, revenue, cost_of_sales, gross_profit: revenue - cost_of_sales, gross_purchases, warnings, cost_by_account: byAcct, purchase_kg_grams: kg, provisional: !stockCount || awaiting.length > 0, awaiting_invoice: awaiting.map((p) => p.ref), adjustments };
    },
    // Kilograms of BEEF bought on delivery dates in the range, with kilogram corrections from accepted invoices; chicken is excluded.
    purchaseKg(from, to) {
      let g = 0;
      for (const t of E.store.all('source_txns')) {
        if (t.status !== 'posted') continue;
        if ((t.rule === 'R10' || t.rule === 'R17') && t.delivery_date >= from && t.delivery_date <= to) for (const x of t.detail.items) if (x.account === '5010' && x.grams) g += x.grams;
        if (t.rule === 'R47' && t.delivery_date >= from && t.delivery_date <= to) g += t.detail.grams_delta || 0;
      }
      return g;
    },
    purchaseStats(from, to) {
      const kg = E.reports.purchaseKg(from, to); const p = E.sum({ account: '5010', from, to, perf: true }); const net = E.sum({ accounts: ['5010', '5020', '5030', '5090', '5040', '5100', '5110'], from, to, perf: true });
      const per = (c) => (kg > 0 ? Number(divRoundHalfAway(BigInt(c) * 1000n, BigInt(kg))) : null);
      return { kg_grams: kg, beef_purchases: p, offals_supplied: E.sum({ account: '5040', from, to, perf: true }), offals_credits: 0 - E.sum({ account: '5100', from, to, perf: true }), purchase_credits: 0 - E.sum({ account: '5110', from, to, perf: true }), cost_per_kg_gross: per(p), cost_per_kg_net: per(net) };
    },
    // VAT by code from the source lines, tied to the ledger accounts 2400 and 1410 (VT-07).
    vat(from, to) {
      const out = {}, inp = {}; const add = (m, code, net, vat) => { const r = m[code] || (m[code] = { net: 0, vat: 0 }); r.net += net; r.vat += vat; };
      for (const t of E.store.all('source_txns')) {
        if (t.status !== 'posted' || t.effective_date < from || t.effective_date > to) continue;
        if (['R04', 'R16', 'R08'].includes(t.rule) && t.detail.items) for (const x of t.detail.items) if (!x.placeholder) add(out, x.vat_code, x.net, x.vat);
        if (t.rule === 'R06') for (const x of t.detail.items) add(out, x.vat_code, -x.net, -x.vat);
        if (['R24', 'R26', 'R32'].includes(t.rule) && t.detail.vat) add(inp, t.input.vat_code || '0', t.detail.net, t.input.vat_recoverable === false ? 0 : t.detail.vat);
      }
      const sum = (m, k) => Object.values(m).reduce((s, r) => s + r[k], 0);
      const moves = (acct) => { let v = 0; for (const l of E.store.all('lines')) { if (l.account !== acct || l.date < from || l.date > to) continue; const j = E.journal(l.journal_id); const t = E.store.get('source_txns', j.txn_id); if (t && t.rule === 'R48') continue; v += l.debit - l.credit; } return v; };
      return { output: out, input: inp, output_vat: sum(out, 'vat'), input_vat_recoverable: sum(inp, 'vat'), ledger_2400_movement_excl_returns: -moves('2400'), ledger_1410_movement_excl_returns: moves('1410') };
    },
    // Cash, each bank account, Juice funds and cheques awaiting clearance, separately and as a total (JF-10).
    funds(asOf) {
      const banks = E.store.all('accounts').filter((a) => a.tag === 'bank').map((a) => ({ account: a.code, balance: E.balance(a.code, { asOf }) })).filter((b) => b.balance || E.account(b.account).active);
      const cash = E.balance('1000', { asOf }), juice = E.balance('1150', { asOf }), cheques = E.balance('1160', { asOf });
      return { cash, banks, juice, cheques_awaiting: cheques, total: cash + banks.reduce((s, b) => s + b.balance, 0) + juice + cheques, juice_negative: juice < 0 };
    },
    // One party's lines for a control account, in date order, with a running balance (drill-down, TR).
    partyLedger(party, control) {
      let run = 0; return E.store.filter('lines', (l) => l.party === party && l.account === String(control)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)).map((l) => { run += l.debit - l.credit; const j = E.journal(l.journal_id); return { date: l.date, journal: j.ref, txn: j.txn_id, debit: l.debit, credit: l.credit, running: run }; });
    },
    // Trace one journal line back to its source entry and rule (TR-01).
    trace(lineId) { const l = E.store.get('lines', lineId); const j = E.journal(l.journal_id); const t = E.txn(j.txn_id); return { line: l, journal: j, txn: { id: t.id, ref: t.ref, rule: t.rule, rules: t.rules, input: t.input, status: t.status }, audit: E.store.filter('audit_log', (a) => a.entity_id === t.id) }; },
  };

  E.weeks = {
    archive: (weekStart, opts = {}) => E._tx('archive_week', () => {
      E._actor = opts.actor || E.actor;
      try {
        const cur = E.reports.weeklyTrading(weekStart); const n = E.store.filter('week_archives', (a) => a.week === weekStart).length + 1;
        const snapshot = { ...cur }; const id = `${weekStart}:${n}`;
        E.store.put('week_archives', id, { id, week: weekStart, n, archived_at: E._now(), archived_by: E._actor, provisional: cur.provisional, snapshot, hash: hashOf(snapshot), closes_period: false });
        E._audit('week_archived', 'week', weekStart, { n, hash: hashOf(snapshot), provisional: cur.provisional });
        return E.store.get('week_archives', id);
      } finally { E._actor = null; }
    }),
    // The archived copy is never changed; the live week is recomputed and the revision since archiving is shown (CR-03).
    view(weekStart) {
      const arch = E.store.filter('week_archives', (a) => a.week === weekStart).sort((a, b) => a.n - b.n); const latest = arch[arch.length - 1] || null; const current = E.reports.weeklyTrading(weekStart);
      const corrections = latest ? E.store.all('corrections').filter((c) => c.effective_date >= weekStart && c.effective_date <= addDays(weekStart, 6) && c.entered_at > latest.archived_at).map((c) => ({ id: c.id, kinds: c.kinds, effective_date: c.effective_date, entered_at: c.entered_at })) : [];
      return { current, archived: latest, revised_after_archive: latest ? current.cost_of_sales - latest.snapshot.cost_of_sales : 0, gross_profit_change: latest ? current.gross_profit - latest.snapshot.gross_profit : 0, corrections };
    },
  };
  E.corrections = { register: () => E.store.all('corrections').sort((a, b) => (a.entered_at < b.entered_at ? -1 : 1)) };

  // ---------------- integrity ----------------
  const allNumbersAreIntegers = (v, path, bad) => { if (typeof v === 'number') { if (!Number.isSafeInteger(v)) bad.push(path); } else if (Array.isArray(v)) v.forEach((x, i) => allNumbersAreIntegers(x, `${path}[${i}]`, bad)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) allNumbersAreIntegers(x, `${path}.${k}`, bad); };
  E.integrity = {
    // The check reads the ledger through an index of lines by journal that is built once and dropped when the check ends (a scan per entry would make it quadratic).
    check() {
      try { return E.integrity._check(); } finally { E._linesIdx = null; }
    },
    _check() {
      const checks = []; const add = (id, name, failures) => checks.push({ id, name, ok: failures.length === 0, failures: failures.slice(0, 20), count: failures.length });
      const lines = E.store.all('lines'); const byJ = new Map(); for (const l of lines) { if (!byJ.has(l.journal_id)) byJ.set(l.journal_id, []); byJ.get(l.journal_id).push(l); } E._linesIdx = byJ;
      const f1 = []; for (const j of E.store.all('journals')) { const ls = byJ.get(j.id) || []; const d = ls.reduce((s, l) => s + l.debit, 0), c = ls.reduce((s, l) => s + l.credit, 0); if (ls.length < 2 || d !== c) f1.push(j.ref); }
      add('IC-01', 'Every journal has at least two lines and balances', f1);
      add('IC-02', 'Every line has exactly one non-zero, non-negative whole-number side', lines.filter((l) => !(Number.isSafeInteger(l.debit) && Number.isSafeInteger(l.credit) && l.debit >= 0 && l.credit >= 0 && (l.debit === 0) !== (l.credit === 0))).map((l) => l.id));
      const f3 = []; for (const l of lines) { const a = E.store.get('accounts', l.account); if (!a) { f3.push(l.id); continue; } if (a.tag === 'control') { const p = E.store.get('parties', l.party); if (!p || !p.kinds.includes(a.party_kind)) f3.push(l.id); } else if (l.party) f3.push(l.id); }
      add('IC-03', 'Every line names a real account; control-account lines carry a party of the right kind; others carry none', f3);
      const tb = E.trialBalance(); add('IC-04', 'Trial balance: debits equal credits', tb.balanced ? [] : [`${tb.debit} vs ${tb.credit}`]);
      const f5 = []; for (const a of E.store.all('accounts').filter((x) => x.tag === 'control')) { const bal = E.balance(a.code); const parties = new Map(); for (const l of lines) if (l.account === a.code) parties.set(l.party, (parties.get(l.party) || 0) + l.debit - l.credit); const sum = [...parties.values()].reduce((s, v) => s + v, 0); if (sum !== bal || parties.has(null) || parties.has(undefined)) f5.push(a.code); }
      add('IC-05', 'Party subledgers add up to their control account and no control line is without a party', f5);
      const f6 = []; for (const t of E.store.all('source_txns')) for (const jid of t.journal_ids) { const j = E.journal(jid); if (!j || j.txn_id !== t.id) f6.push(t.ref); }
      for (const j of E.store.all('journals')) if (!E.store.get('source_txns', j.txn_id)) f6.push(j.ref);
      add('IC-06', 'Every journal belongs to a source entry and every entry lists its journals', f6);
      const f7 = []; for (const j of E.store.all('journals')) { if (j.status === 'reversed') { const r = E.journal(j.reversed_by); const a = (byJ.get(j.id) || []).map((l) => `${l.account}|${l.debit}|${l.credit}|${l.party || ''}`).sort(); const b = r ? (byJ.get(r.id) || []).map((l) => `${l.account}|${l.credit}|${l.debit}|${l.party || ''}`).sort() : null; if (!r || r.reverses !== j.id || stable(a) !== stable(b)) f7.push(j.ref); } if (j.kind === 'reversal' && !E.journal(j.reverses)) f7.push(j.ref); }
      add('IC-07', 'Every reversed journal has an exact mirror-image reversal', f7);
      const bad = []; for (const c of ['lines', 'journals', 'source_txns', 'allocations', 'offals_entitlements', 'fixed_assets', 'loans', 'loan_events', 'custody_lots', 'custody_moves', 'supplier_invoices', 'purchase_links', 'invoices', 'cheques', 'depreciation_rows', 'recurring_templates', 'tax_codes', 'offals_tariffs']) for (const r of E.store.all(c)) allNumbersAreIntegers(r, c, bad);
      add('IC-08', 'No floating-point value is stored anywhere (money in cents, weight in grams)', bad);
      const f9 = []; for (const p of E.store.all('periods')) if (p.status === 'closed' && !p.year_lock_pending) { if (E._monthHash(p.month) !== p.close_hash) f9.push(p.month); }
      add('IC-09', 'Closed months are unchanged since they were closed (hash)', f9);
      const f10 = []; for (const e of E.store.all('offals_entitlements')) { const eff = (e.status === 'deducted' && !E.store.find('source_txns', (t) => t.rule === 'R12' && t.status === 'posted' && t.input.entitlement === e.id) && e.cleared_by === null ? 1 : 0) + E.store.filter('source_txns', (t) => t.rule === 'R12' && t.status === 'posted' && t.input.entitlement === e.id && ['deduction', 'refund'].includes(t.input.method)).length; if (eff > 1) f10.push(e.id); }
      add('IC-10', 'Each offals entitlement has at most one financial effect', f10);
      const f11 = []; const seenS = new Map(); for (const t of E.store.all('source_txns')) if (t.rule === 'R50' && t.status === 'posted') for (const r of [...t.detail.sales, ...t.detail.purchases]) { seenS.set(r, (seenS.get(r) || 0) + 1); if (seenS.get(r) > 1) f11.push(r); }
      add('IC-11', 'Each Dadai sale is deducted, and each Dadai purchase added, at most once', f11);
      const f12 = []; for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.detail.open && t.detail.open.kind !== 'creditor' && E.openAmount(t.root_id) < 0) f12.push(t.ref); for (const i of E.store.all('supplier_invoices')) if (i.status === 'active' && E.invoiceOpen(i.id) < 0) f12.push(i.number);
      for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.detail.allocations) { const s = t.detail.allocations.reduce((x, a) => x + a.amount, 0); if (s > t.detail.amount) f12.push(t.ref); }
      add('IC-12', 'Allocations never exceed the item or the payment', f12);
      const f13 = []; const seenN = new Set(); for (const i of E.store.all('supplier_invoices')) if (i.status === 'active') { const k = `${i.supplier}|${i.number_norm}`; if (seenN.has(k)) f13.push(i.number); seenN.add(k); }
      const seenI = new Set(); for (const i of E.store.all('invoices')) { if (seenI.has(i.number)) f13.push(i.number); seenI.add(i.number); }
      add('IC-13', 'Invoice numbers are unique (supplier invoice numbers per supplier, spacing and case ignored)', f13);
      add('IC-14', 'Every attachment still matches its SHA-256', E.store.all('attachments').filter((a) => sha256Bytes(b64decode(a.data_b64)) !== a.sha256).map((a) => a.id));
      add('IC-15', 'No customer-owned stock lot is below zero', E.store.all('custody_lots').filter((l) => E.custodyHeld(l.id) < 0).map((l) => l.id));
      add('IC-16', 'Every idempotency key points to its own entry', E.store.all('source_txns').filter((t) => { const k = E.store.get('idempotency', t.idempotency_key); return !k || k.txn_id !== t.id; }).map((t) => t.ref));
      const f17 = []; const yc = new Map(); for (const t of E.store.all('source_txns')) if (t.rule === 'R44' && t.status === 'posted') { yc.set(t.detail.year, (yc.get(t.detail.year) || 0) + 1); if (yc.get(t.detail.year) > 1) f17.push(t.detail.year); }
      add('IC-17', 'At most one year-end close per year', f17);
      const f18 = []; for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.adjustment) { const c = E.store.get('corrections', t.id); if (!c) f18.push(t.ref); }
      add('IC-18', 'Every adjustment has a corrections-register row with reason and approver', f18.concat(E.store.all('corrections').filter((c) => c.kinds.includes('R53') && (!c.reason || !c.approver)).map((c) => c.id)));
      add('IC-19', 'Every journal still matches its own hash (detects changes made outside the app)', E.store.all('journals').filter((j) => hashOf({ date: j.date, lines: (byJ.get(j.id) || []).sort((a, b) => a.n - b.n).map((l) => [l.account, l.debit, l.credit, l.party || '']) }) !== j.hash).map((j) => j.ref));
      // ---- added in 0.3.1 ----
      const f20 = []; const days = new Map(); for (const t of E.store.all('source_txns')) if (t.status === 'posted' && (t.rule === 'R01' || t.rule === 'R02')) { const k = `${t.rule}|${t.date}`; days.set(k, (days.get(k) || 0) + 1); if (days.get(k) === 2) f20.push(k); }
      add('IC-20', 'At most one active cash total and one active Juice total per day', f20);
      const f21 = []; for (const a of E.store.all('allocations')) { if (a.status !== 'active') continue; const p = E.store.get('source_txns', a.payment_txn); if (!p || p.status !== 'posted') { f21.push(a.id); continue; } if (a.target_type === 'invoice') { const iv = E.store.get('supplier_invoices', a.target_id); if (!iv || iv.status !== 'active') f21.push(a.id); } else if (!E._latest(a.target_id)) f21.push(a.id); }
      add('IC-21', 'Every active allocation points at a standing payment and at a standing entry or supplier invoice', f21);
      const f22 = []; for (const l of E.store.all('purchase_links')) { const iv = E.store.get('supplier_invoices', l.invoice); if (!iv || (l.status === 'active' && iv.status !== 'active')) f22.push(l.id); if (l.status === 'active' && !E.store.find('source_txns', (t) => t.root_id === l.purchase_root)) f22.push(l.id); }
      for (const t of E.store.all('source_txns')) if (t.rule === 'R47' && t.status === 'posted') { const iv = E.store.get('supplier_invoices', t.detail.invoice); if (!iv || iv.status !== 'active' || !E._latest(t.detail.purchase_root)) f22.push(t.ref); }
      add('IC-22', 'Supplier-invoice links and accepted differences point at standing invoices and purchases', f22);
      add('IC-23', 'Each stock count still holds on its own date, apart from entries made later on that same date', E._stockCountsHold());
      const f24 = []; for (const l of E.store.all('loans')) { if (E.loanOutstanding(l.id) < 0) f24.push(`loan ${l.id}`); }
      for (const r of E.store.all('depreciation_rows')) { const t = E.store.get('source_txns', r.txn_id); if (t && t.status === 'posted') { const a = E.store.get('fixed_assets', r.asset); const acq = a && E.store.get('source_txns', a.txn_id); if (!a || !acq || acq.status !== 'posted') f24.push(`depreciation ${t.ref}`); } }
      for (const a of E.store.all('fixed_assets')) if (E._depreciationDone(a.id) > a.cost - a.residual) f24.push(`asset ${a.name}`);
      add('IC-24', 'No loan is repaid beyond what was borrowed; depreciation belongs to standing equipment and never exceeds cost less residual', f24);
      // ---- 0.3.2: settlements, credit notes and invoices agree with the control accounts (independent review of 0.3.1, findings 1-4) ----
      const sumOf = (xs) => xs.reduce((n, x) => n + x, 0);
      const f25 = [];
      for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.detail && t.detail.open) { const o = t.detail.open; const e = E._primaryEffect(t, o.control, o.party); const own = o.kind === 'customer' ? e.debit : e.credit; if (own !== o.amount) f25.push(`${t.ref}: recorded as owed ${o.amount}, posted ${own} to account ${o.control}`); }
      add('IC-25', 'Every open sale and purchase equals what its own journal posted to its party\'s control account', f25);
      const f26 = []; const perSide = new Map();
      for (const a of E.store.all('allocations')) { if (a.status !== 'active' || a.kind === 'deduction') continue; const m = E._allocationProblem(a); if (m) f26.push(m); const k = `${a.payment_txn}|${a.kind}`; const cur = perSide.get(k); if (cur) cur.v += a.amount; else perSide.set(k, { v: a.amount, any: a }); }
      for (const [k, { v, any }] of perSide) { const [pid, kind] = k.split('|'); const p = E.store.get('source_txns', pid); if (!p) continue; const party = any.party; const ctl = E._paymentControlOf(any); const e = E._effectOn(p, ctl, party); const own = kind === 'customer' ? e.credit : e.debit; if (v > own) f26.push(`${p.ref}: ${v} allocated, but it posted only ${own} to account ${ctl}`); }
      add('IC-26', 'Every payment allocation is on the same side, party and control account as the item it settles, and never exceeds what the payment posted', f26);
      const f27 = []; const credited = new Map();
      for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.detail && t.detail.credit) { const m = E._creditProblem(t); if (m) f27.push(m); if (t.detail.against) credited.set(t.detail.against, (credited.get(t.detail.against) || 0) + t.detail.credit.amount); }
      for (const [root, v] of credited) { const t = E._latest(root); if (t && t.detail.open && v > t.detail.open.amount) f27.push(`${t.ref}: credit notes total ${v}, more than the ${t.detail.open.amount} it was for`); }
      add('IC-27', 'Every credit note is on the same side, party and control account as the entry it reduces, and posted exactly what it records', f27);
      const f28 = [];
      for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.rule === 'R15' && t.detail.settled > 0) {
        const party = t.input.party; const dr = E._effectOn(t, '2120', party).debit, cr = E._effectOn(t, '1210', party).credit;
        if (dr !== t.detail.settled || cr !== t.detail.settled) f28.push(`${t.ref}: settlement of ${t.detail.settled} posted ${dr} against payables and ${cr} against receivables`);
        for (const side of ['customer', 'supplier']) { const al = E.store.filter('allocations', (a) => a.payment_txn === t.id && a.kind === side && a.status === 'active'); const v = sumOf(al.map((a) => a.amount)); if (v > t.detail.settled) f28.push(`${t.ref}: ${v} settled on ${side} items, more than the settlement of ${t.detail.settled}`); }
      }
      for (const a of E.store.all('allocations')) if (a.via === 'barter' && a.status === 'active') { const t = E.store.get('source_txns', a.payment_txn); if (!t || t.status !== 'posted' || t.rule !== 'R15') f28.push(a.id); }
      add('IC-28', 'Every barter settlement posted equal amounts on both sides, and every item it settled is on the right side and still stands', f28);
      const f29 = [];
      for (const inv of E.store.all('supplier_invoices')) {
        if (inv.status !== 'active') continue;
        const open = E.invoiceOpen(inv.id); if (open < 0) f29.push(`${inv.number}: balance ${open} is below zero`);
        const allocs = sumOf(E.store.filter('allocations', (a) => a.target_type === 'invoice' && a.target_id === inv.id && a.status === 'active').map((a) => a.amount)); let ledger = 0;
        for (const l of inv.links) {
          const link = E.store.get('purchase_links', `${inv.id}:${l.purchase_root}`); if (!link || link.status !== 'active') continue;
          const p = E._latest(l.purchase_root); if (p && p.detail.open) ledger += E._primaryEffect(p, p.detail.open.control, p.detail.open.party).credit;
          for (const x of E.store.all('source_txns')) if (x.status === 'posted' && x.rule === 'R47' && x.detail.invoice === inv.id && x.detail.purchase_root === l.purchase_root) ledger += x.detail.diff;
          for (const c of E._creditsAgainst(l.purchase_root)) { const e = E._effectOn(c, c.detail.credit.control, c.detail.credit.party); ledger -= e.debit - e.credit; }
        }
        const d = E.discrepancies(inv.id); const unresolved = sumOf(d.per_purchase.map((r) => r.difference)) + d.unmatched;
        if (open - (ledger - allocs) !== unresolved) f29.push(`${inv.number}: the invoice asks for ${open}, the ledger for ${ledger - allocs}, and the unresolved differences are ${unresolved}`);
      }
      add('IC-29', 'Each supplier invoice\'s balance agrees with the ledger once payments, credit notes and the differences still open are taken into account', f29);
      return { ok: checks.every((c) => c.ok), checks };
    },
    // A recorded run (immutable) for the audit trail.
    run: (opts = {}) => E._tx('integrity_run', () => { const r = E.integrity.check(); const id = `IR-${String(E._seq('integrity')).padStart(5, '0')}`; E.store.put('integrity_runs', id, { id, at: E._now(), actor: opts.actor || E.actor, ok: r.ok, checks: r.checks.map((c) => ({ id: c.id, ok: c.ok, count: c.count })) }); E._audit('integrity_run', 'integrity_run', id, { ok: r.ok }); return { id, ...r }; }),
  };
}

__exports.installReports = installReports;
};
__defs["engine/services.mjs"] = function (__exports) {
// Registers and services used by the posting rules and by the future screens: parties, tax codes, allocations, cheques,
// customer-owned stock, offals entitlements, supplier invoices and corrections, invoices and credit notes, recurring
// items, assets, loans, attachments, years. Reports and integrity runs are in reports.mjs.
const { fail } = __r("engine/errors.mjs");
const { toCents, toGrams, lineAmount, divRoundHalfAway } = __r("engine/money.mjs");
const { isDate, monthOf, cmp, isoWeek, addDays, nextMonth } = __r("engine/dates.mjs");
const { sha256Bytes, hashOf } = __r("engine/hash.mjs");
const { b64encode, b64decode } = __r("engine/bytes.mjs");
const { installReports } = __r("engine/reports.mjs");
const { INVENTORY } = __r("engine/rules.mjs");

const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
const normNumber = (s) => String(s).toLowerCase().replace(/\s+/g, '');
const pad = (n, w) => String(n).padStart(w, '0');

const M = {
  // ---------------- parties ----------------
  partyControl(id, kind) {
    const p = this.party(id); if (!p.kinds.includes(kind)) fail('PARTY_KIND_MISMATCH', `${p.name} is not a ${kind}`, { party: id });
    return (p.control && p.control[kind]) || (kind === 'customer' ? '1200' : '2100');
  },
  // ---------------- tax ----------------
  taxRate(code, date) {
    const c = this.store.get('tax_codes', code); if (!c) fail('UNKNOWN_TAX_CODE', `VAT code "${code}" does not exist`, { code });
    const r = c.rates.filter((x) => x.from <= date).sort((a, b) => cmp(b.from, a.from))[0];
    if (!r) fail('NO_TAX_RATE', `VAT code "${code}" has no rate on ${date}`, { code, date });
    return r.bp;
  },
  // ---------------- cheques ----------------
  cheque(id) { const c = this.store.get('cheques', id); if (!c) fail('UNKNOWN_CHEQUE', `Cheque ${id} does not exist`, { id }); return c; },
  _cheque(id, rec) { this.store.put('cheques', id, rec); },
  _chequeVoid(id) { const c = this.store.get('cheques', id); if (c) this.store.put('cheques', id, { ...c, status: 'void' }); },
  _guardChequeNotCleared(id) { const c = this.store.get('cheques', id); if (c && c.status === 'cleared') fail('CHEQUE_CLEARED', 'This cheque has been cleared. Cancel the clearing entry first.', { cheque: id }); },
  _chequeClear(id, txnId) { const c = this.cheque(id); this.store.put('cheques', id, { ...c, status: 'cleared', cleared_by: txnId }); },
  _chequeUnclear(id) { const c = this.cheque(id); this.store.put('cheques', id, { ...c, status: 'awaiting', cleared_by: null }); },
  // ---------------- open items and allocations ----------------
  _latest(root) { return this.store.find('source_txns', (t) => t.root_id === root && t.status === 'posted'); },
  openAmount(root) {
    const t = this._latest(root); if (!t || !t.detail.open) return 0;
    let open = t.detail.open.amount;
    for (const a of this.store.all('allocations')) if (a.target_type !== 'invoice' && a.target_id === root && a.status === 'active') open -= a.amount;
    for (const x of this.store.all('source_txns')) if (x.status === 'posted' && x.detail.credit && x.detail.against === root) open -= x.detail.credit.amount;
    return open;
  },
  invoiceOpen(invoiceId) {
    const inv = this.store.get('supplier_invoices', invoiceId); if (!inv) fail('UNKNOWN_INVOICE', 'Unknown supplier invoice', { id: invoiceId });
    let open = inv.total; for (const a of this.store.all('allocations')) if (a.target_type === 'invoice' && a.target_id === invoiceId && a.status === 'active') open -= a.amount;
    // Credit notes the supplier has issued against the purchases this invoice covers are part of what the invoice no longer asks for (0.3.2, review finding 2).
    // They are already in the supplier's ledger; netting them here is what makes the invoice balance and the ledger agree, without posting anything again.
    open -= this._invoiceCredits(invoiceId);
    return open;
  },
  _invoiceCredits(invoiceId) {
    let c = 0; for (const l of this.store.all('purchase_links')) if (l.invoice === invoiceId && l.status === 'active') for (const x of this._creditsAgainst(l.purchase_root)) c += x.detail.credit.amount;
    return c;
  },
  // A payment settles only what it can honestly settle (0.3.2, review findings 3 and 4). Matching the party is not enough: the party may be both
  // a customer and a supplier. The target must be on the same side (a customer receipt settles a customer sale; a supplier payment settles a supplier
  // purchase or invoice), on the same control account the payment posts to, and named by the field that belongs to that side.
  // `control` is the account the payment itself posts to for this party.
  _checkAllocations(party, kind, amount, allocs, control = null) {
    const used = new Map(); let sum = 0; const out = [];
    const ctl = control || this.partyControl(party, kind); const side = kind === 'customer' ? 'sale' : 'purchase'; const wrongField = kind === 'customer' ? 'purchase' : 'sale';
    for (const a of allocs) {
      const amt = toCents(a.amount, 'allocation amount'); if (amt <= 0) fail('AMOUNT_NOT_POSITIVE', 'An allocation must be more than zero', {});
      let type, id, open;
      if (a.invoice) {
        if (kind !== 'supplier') fail('ALLOCATION_TARGET_INVALID', 'A customer receipt cannot be allocated to a supplier invoice', { invoice: a.invoice });
        type = 'invoice'; id = a.invoice; const inv = this.store.get('supplier_invoices', id); if (!inv || inv.status !== 'active' || inv.supplier !== party) fail('ALLOCATION_TARGET_INVALID', 'That invoice does not belong to this supplier', { invoice: id });
        const ic = this._invoiceControl(inv); if (ic !== ctl) fail('ALLOCATION_TARGET_INVALID', `That invoice is on account ${ic}, but this payment is on account ${ctl}`, { invoice: id, invoice_account: ic, payment_account: ctl });
        open = this.invoiceOpen(id);
      } else {
        if (a[wrongField] && !a[side] && !a.txn) fail('ALLOCATION_TARGET_INVALID', kind === 'customer' ? 'A customer receipt can only be allocated to a sale, not to a purchase' : 'A supplier payment can only be allocated to a purchase or a supplier invoice, not to a sale', { field: wrongField });
        const t = this.txn(a.txn || a[side]); id = t.root_id; type = side;
        const live = this._latest(id); const o = live && live.detail.open;
        if (!o || o.party !== party) fail('ALLOCATION_TARGET_INVALID', 'That entry is not an open item of this party', { txn: t.id });
        if (o.kind !== kind) fail('ALLOCATION_TARGET_INVALID', kind === 'customer' ? `${live.ref} is a purchase from this party, not a sale to them; a customer receipt cannot settle it` : `${live.ref} is a sale to this party, not a purchase from them; a supplier payment cannot settle it`, { txn: t.id, item_kind: o.kind, payment_kind: kind });
        if (o.control !== ctl) fail('ALLOCATION_TARGET_INVALID', `${live.ref} is on account ${o.control}, but this payment is on account ${ctl}`, { txn: t.id, item_account: o.control, payment_account: ctl });
        if (kind === 'supplier' && this.store.find('purchase_links', (l) => l.purchase_root === id && l.status === 'active')) fail('PURCHASE_COVERED_BY_INVOICE', 'This purchase is covered by a supplier invoice; allocate the payment to the invoice', { txn: t.id });
        open = this.openAmount(id);
      }
      const key = `${type}:${id}`; const left = open - (used.get(key) || 0);
      if (amt > left) fail('ALLOCATION_EXCEEDS_OPEN', `The allocation of ${amt} exceeds the ${left} still open`, { open: left, amount: amt });
      used.set(key, (used.get(key) || 0) + amt); sum += amt; out.push({ target_type: type, target_id: id, amount: amt });
    }
    if (sum > amount) fail('ALLOCATION_EXCEEDS_PAYMENT', 'The allocations add up to more than the payment', { allocated: sum, payment: amount });
    return out;
  },
  // The account a supplier invoice is owed on: that of the purchases it covers (an invoice that covers none is on the supplier's own account).
  _invoiceControl(inv) {
    for (const l of inv.links || []) { const t = this._latest(l.purchase_root); if (t && t.detail.open) return t.detail.open.control; }
    return this.partyControl(inv.supplier, 'supplier');
  },
  // The items a barter settlement of `amt` is applied to, on each side of a party that is both a customer and a supplier (account 1210 / 2120).
  // Named items (i.sales / i.purchases) are validated exactly like the allocations of a payment; otherwise the oldest open items are settled first.
  _barterSides(party, amt, i) {
    const oldest = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    const fill = (rows) => { let left = amt; const out = []; for (const r of rows.sort(oldest)) { if (left <= 0) break; const take = Math.min(left, r.open); if (take > 0) { out.push({ target_type: r.type, target_id: r.id, amount: take }); left -= take; } } return out; };
    let customer, supplier;
    if (i.sales && i.sales.length) customer = this._checkAllocations(party, 'customer', amt, i.sales, '1210');
    else customer = fill(this.store.filter('source_txns', (t) => t.status === 'posted' && t.detail && t.detail.open && t.detail.open.party === party && t.detail.open.kind === 'customer' && t.detail.open.control === '1210')
      .map((t) => ({ type: 'sale', id: t.root_id, open: this.openAmount(t.root_id), key: `${t.date}|${t.entered_at}|${t.id}` })));
    if (i.purchases && i.purchases.length) supplier = this._checkAllocations(party, 'supplier', amt, i.purchases, '2120');
    else {
      const rows = this.store.filter('source_txns', (t) => t.status === 'posted' && t.detail && t.detail.open && t.detail.open.party === party && t.detail.open.kind === 'supplier' && t.detail.open.control === '2120'
        && !this.store.find('purchase_links', (l) => l.purchase_root === t.root_id && l.status === 'active')).map((t) => ({ type: 'purchase', id: t.root_id, open: this.openAmount(t.root_id), key: `${t.date}|${t.entered_at}|${t.id}` }));
      for (const inv of this.store.filter('supplier_invoices', (x) => x.supplier === party && x.status === 'active' && this._invoiceControl(x) === '2120')) {
        const first = inv.links.map((l) => this._latest(l.purchase_root)).filter(Boolean).map((t) => t.date).sort()[0] || inv.entered;
        rows.push({ type: 'invoice', id: inv.id, open: this.invoiceOpen(inv.id), key: `${first}|${inv.entered}|${inv.id}` });
      }
      supplier = fill(rows);
    }
    return { customer, supplier };
  },
  // `extra.via` marks allocations made by a barter settlement (R15); they are locked like a Socovia confirmation's deductions (see guards.mjs).
  _storeAllocations(t, party, kind, allocs, extra = {}) {
    const tag = extra.via ? kind[0] : '';
    allocs.forEach((a, n) => this.store.put('allocations', `${t.id}:${tag}${n}`, { id: `${t.id}:${tag}${n}`, payment_txn: t.id, payment_root: t.root_id, party, kind, ...a, ...extra, status: 'active' }));
  },
  _releaseAllocations(t) { for (const a of this.store.filter('allocations', (x) => x.payment_txn === t.id && x.status === 'active')) this.store.put('allocations', a.id, { ...a, status: 'released' }); },
  // ---------------- customer-owned stock ----------------
  custodyLot(id) { const l = this.store.get('custody_lots', id); if (!l) fail('UNKNOWN_LOT', `Stock lot ${id} does not exist`, { id }); return l; },
  custodyHeld(lotId) { return this._lotHeld(lotId); },
  custodyRegister(customer) { return this.store.filter('custody_lots', (l) => !customer || l.customer === customer).map((l) => ({ ...l, held: this.custodyHeld(l.id), moves: this.store.filter('custody_moves', (m) => m.lot === l.id && this.store.get('source_txns', m.txn_id).status === 'posted') })); },
  _custodyPlace(t, party, n, x) {
    const id = `${t.root_id}:${n}`; this.store.put('custody_lots', id, { id, customer: party, cut: x.cut || null, rate: x.rate, placeholder: !!x.placeholder, placed_on: t.date, txn_root: t.root_id });
    this._custodyMove(t, id, 'placement', x.grams || 0, null, n);
  },
  _custodyMove(t, lot, kind, grams, reason, n = 0) { const id = `${t.id}:${lot}:${kind}:${n}`; this.store.put('custody_moves', id, { id, lot, kind, grams, txn_id: t.id, date: t.date, reason: reason || null }); },
  _custodyVoid() {},
  // ---------------- offals ----------------
  offalsValue(grams, date) {
    const tariffs = this.store.all('offals_tariffs').filter((x) => x.effective_from <= date).sort((a, b) => cmp(b.effective_from, a.effective_from));
    if (!tariffs.length) fail('NO_TARIFF', `No offals tariff applies on ${date}`, { date });
    const t = tariffs[0]; const band = t.bands.find((b) => grams >= b.from_g && (b.to_g === null || grams < b.to_g));
    if (!band) fail('NO_TARIFF_BAND', `No tariff band for ${grams} g`, { grams });
    const boundary = t.bands.some((b) => b.from_g > 0 && b.from_g === grams);
    return { value_cents: band.value_cents, band: { from_g: band.from_g, to_g: band.to_g }, tariff_id: t.id, note: boundary ? 'C-37: exactly on a band boundary; the higher band applies (to be verified)' : null };
  },
  // Current value and weight of an entitlement: the original plus active (posted) weight-correction adjustments.
  entitlementNow(e) {
    let value = e.value, weight = e.weight_g;
    for (const a of e.adjustments || []) if (this.store.get('source_txns', a.txn).status === 'posted') { value += a.delta; weight = a.weight_after; }
    return { value, weight };
  },
  entitlement(id) { const e = this.store.get('offals_entitlements', id); if (!e) fail('UNKNOWN_ENTITLEMENT', `Offals entitlement ${id} does not exist`, { id }); return e; },
  _storeEntitlements(t, party, control, ents) {
    for (const e of ents) {
      const id = `${t.root_id}:${e.n}`;
      const status = e.kind === 'supplied' ? 'supplied' : (e.value === 0 ? 'none' : (e.defer ? 'open' : 'deducted'));
      this.store.put('offals_entitlements', id, { id, root: t.root_id, line: e.n, supplier: party, control, weight_g: e.grams, band: e.band, tariff_id: e.tariff_id, tariff_value: e.tariff_value, value: e.value, override: e.override, kind: e.kind, status, note: e.note || null, purchase_txn: t.id, cleared_by: null });
    }
  },
  _cancelEntitlements(t) { for (const e of this.store.filter('offals_entitlements', (x) => x.root === t.root_id)) this.store.put('offals_entitlements', e.id, { ...e, status: 'cancelled' }); },
  _guardEntitlementsOpen(t) { const e = this.store.find('offals_entitlements', (x) => x.root === t.root_id && ['delivered', 'refunded'].includes(x.status)); if (e) fail('ENTITLEMENT_CLEARED', 'An offals entitlement of this purchase has already been cleared by delivery or refund. Cancel that entry first.', { entitlement: e.id }); },
  _planClearEntitlement(ent, method, i, date) {
    if (!['delivery', 'refund', 'deduction'].includes(method)) fail('BAD_METHOD', 'method must be delivery, refund or deduction', { method });
    if (['delivered', 'refunded', 'cancelled'].includes(ent.status)) fail('ENTITLEMENT_ALREADY_CLEARED', `This entitlement is ${ent.status}; it has one financial effect only`, { status: ent.status });
    if (ent.kind === 'supplied' || ent.status === 'none') fail('NOTHING_OWED', 'No offals are owed on this line', {});
    const v = this.entitlementNow(ent).value; const party = ent.supplier;
    if (method === 'delivery') return { journals: ent.status === 'deducted' ? [{ memo: 'Offals delivered: deduction reversed', lines: [{ account: '5100', debit: v, credit: 0 }, { account: ent.control, debit: 0, credit: v, party }] }] : [] };
    if (ent.status === 'deducted') fail('ENTITLEMENT_ALREADY_CLEARED', 'The value has already been deducted from the supplier', { status: ent.status });
    if (method === 'deduction') return { journals: [{ memo: 'Offals owed: value deducted', lines: [{ account: ent.control, debit: v, credit: 0, party }, { account: '5100', debit: 0, credit: v }] }] };
    const bank = String(i.bank_account || '1100'); return { journals: [{ memo: 'Offals owed: refunded by the supplier', lines: [{ account: bank, debit: v, credit: 0 }, { account: '5100', debit: 0, credit: v }] }] };
  },
  _applyClear(id, method, txnId) { const e = this.entitlement(id); this.store.put('offals_entitlements', id, { ...e, prev_status: e.status, status: method === 'delivery' ? 'delivered' : method === 'refund' ? 'refunded' : 'deducted', cleared_by: txnId }); },
  _unclearEntitlement(t) { const e = this.entitlement(t.input.entitlement); this.store.put('offals_entitlements', e.id, { ...e, status: e.prev_status || 'open', cleared_by: null }); },
  // ---------------- Dadai confirmation ----------------
  // What a Socovia confirmation deducts or adds for one Dadai item: what is still open on it (a part already paid by Dadai is not deducted again).
  _confirmable(root, kind, dadai) {
    const t = this._latest(root); if (!t) fail('UNKNOWN_TRANSACTION', 'Not a posted entry', { root });
    const already = this.store.find('source_txns', (x) => x.rule === 'R50' && x.status === 'posted' && (x.detail.sales.includes(root) || x.detail.purchases.includes(root)));
    if (already) fail('CONFIRMATION_ALREADY_APPLIED', 'Socovia has already confirmed this Dadai item; it cannot be applied twice', { txn: root, confirmed_by: already.id });
    if (kind === 'sale') { if (!['R04', 'R16'].includes(t.rule) || t.detail.open.party !== dadai || t.detail.open.control !== '1220') fail('NOT_A_DADAI_SALE', 'That entry is not a credit sale to Dadai', { root }); }
    else if (t.rule !== 'R17' || t.detail.open.party !== dadai || t.detail.open.control !== '2130') fail('NOT_A_DADAI_PURCHASE', 'That entry is not a Dadai purchase held for Socovia', { root });
    const open = this.openAmount(root);
    if (open <= 0) fail('NOTHING_OPEN_TO_CONFIRM', `${t.ref} has nothing left open (it has been paid or credited already)`, { txn: root, open });
    return open;
  },
  // ---------------- purchases: references ----------------
  _purchaseRef(existing) { if (existing) return existing; return `P-${pad(this._seq('purchase'), 4)}`; },
  // ---------------- supplier invoices (R46) and accepted differences (R47) ----------------
  invoice(id) { const i = this.store.get('supplier_invoices', id); if (!i) fail('UNKNOWN_INVOICE', 'Unknown supplier invoice', { id }); return i; },
  _recordedFor(root) {
    const t = this._latest(root); let total = t ? t.detail.total : 0;
    for (const x of this.store.all('source_txns')) if (x.rule === 'R47' && x.status === 'posted' && x.detail.purchase_root === root) total += x.detail.diff;
    return total;
  },
  _planInvoice(i, date) {
    const supplier = i.supplier; this.party(supplier); if (!i.number || !String(i.number).trim()) fail('FIELD_REQUIRED', 'The supplier invoice number is required', { field: 'number' });
    const nn = normNumber(i.number);
    const dup = this.store.find('supplier_invoices', (x) => x.supplier === supplier && x.number_norm === nn && x.status === 'active');
    if (dup) fail('DUPLICATE_SUPPLIER_INVOICE', `Invoice ${dup.number} is already registered for this supplier`, { existing: dup.id });
    const links = (i.purchases || []).map((p) => {
      const t = this.txn(p.purchase); const root = t.root_id; const live = this._latest(root);
      if (!live || live.rule !== 'R10' || live.detail.supplier !== supplier) fail('PURCHASE_NOT_LINKABLE', 'That entry is not a purchase from this supplier', { txn: t.id });
      if (this.store.find('purchase_links', (l) => l.purchase_root === root && l.status === 'active')) fail('PURCHASE_ALREADY_LINKED', 'That purchase is already linked to a supplier invoice', { txn: t.id });
      const recorded = this._recordedFor(root);
      return { purchase_root: root, purchase_ref: live.internal_ref, recorded, invoice_amount: p.amount === undefined ? recorded : toCents(p.amount, 'invoice amount') };
    });
    const sum = links.reduce((s, l) => s + l.invoice_amount, 0); const total = i.total === undefined ? sum : toCents(i.total, 'total');
    return { id: this.newId(), supplier, number: String(i.number).trim(), number_norm: nn, invoice_date: i.invoice_date || null, entered: date, links, total, unmatched: total - sum };
  },
  _storeInvoice(t, inv) {
    this.store.put('supplier_invoices', inv.id, { ...inv, txn_id: t.id, status: 'active' });
    inv.links.forEach((l) => this.store.put('purchase_links', `${inv.id}:${l.purchase_root}`, { id: `${inv.id}:${l.purchase_root}`, invoice: inv.id, purchase_root: l.purchase_root, invoice_amount: l.invoice_amount, status: 'active' }));
    // Payments already made against these purchases now count against the invoice (audit finding 4).
    this._transferAllocationsToInvoice(t, inv);
  },
  _guardInvoiceUnused(id) {
    if (this.store.find('allocations', (a) => a.target_type === 'invoice' && a.target_id === id && a.status === 'active' && !a.from_purchase)) fail('INVOICE_IN_USE', 'Payments are allocated to this invoice; cancel them first', { invoice: id });
    if (this.store.find('source_txns', (x) => x.rule === 'R47' && x.status === 'posted' && x.detail.invoice === id)) fail('INVOICE_IN_USE', 'Accepted differences depend on this invoice; reverse them first', { invoice: id });
  },
  // Cancelling a registration puts the payments that moved onto the invoice back on their purchases. A purchase that has been corrected down since
  // may no longer be worth what was paid on it: say so BEFORE anything is written (0.3.2; the final safety net would also have refused it).
  _guardInvoiceReturn(id) {
    const back = new Map();
    for (const a of this.store.all('allocations')) { if (a.status !== 'transferred' || a.transferred_to !== id) continue; const pay = this.store.get('source_txns', a.payment_txn); if (!pay || pay.status !== 'posted') continue; back.set(a.target_id, (back.get(a.target_id) || 0) + a.amount); }
    for (const [root, sum] of back) { const t = this._latest(root); if (!t) continue; const open = this.openAmount(root); if (open < sum) fail('INVOICE_PAYMENTS_EXCEED_PURCHASE', `Cancelling this registration would put ${sum} of payments back on ${t.ref}, which is now worth only ${open} unpaid. Correct the purchase or those payments first.`, { purchase: t.ref, payments: sum, open, options: ['edit_purchase', 'edit_payment', 'void_payment'] }); }
  },
  _voidInvoice(id, byTxn = null) { this._transferAllocationsBack(id, byTxn); const inv = this.invoice(id); this.store.put('supplier_invoices', id, { ...inv, status: 'void' }); for (const l of this.store.filter('purchase_links', (x) => x.invoice === id)) this.store.put('purchase_links', l.id, { ...l, status: 'void' }); },
  discrepancies(invoiceId) {
    const inv = this.invoice(invoiceId); const rows = inv.links.map((l) => {
      const link = this.store.get('purchase_links', `${inv.id}:${l.purchase_root}`); const recorded = this._recordedFor(l.purchase_root);
      return { purchase_root: l.purchase_root, purchase_ref: l.purchase_ref, invoice_amount: link.invoice_amount, recorded, difference: link.invoice_amount - recorded };
    }).filter((r) => r.difference !== 0);
    return { invoice: inv.id, number: inv.number, per_purchase: rows, unmatched: inv.unmatched };
  },
  _planAcceptance(i, { allowZero = false } = {}) {
    const inv = this.invoice(need(i.invoice)); const root = this.txn(need(i.purchase)).root_id; const line = i.line || 0;
    const link = this.store.find('purchase_links', (l) => l.invoice === inv.id && l.purchase_root === root && l.status === 'active'); if (!link) fail('NOT_LINKED', 'That purchase is not linked to this invoice', {});
    if (this.store.find('source_txns', (x) => x.rule === 'R47' && x.status === 'posted' && x.detail.invoice === inv.id && x.detail.purchase_root === root && x.detail.line === line)) fail('DIFFERENCE_ALREADY_ACCEPTED', 'This difference has already been accepted. Use a correction to change it.', { invoice: inv.id });
    const p = this._latest(root); const recorded = this._recordedFor(root); const diff = link.invoice_amount - recorded;
    const orig = p.detail.items[line]; let grams_delta = 0, new_rate = null; let offals = null;
    if (i.corrected) {
      const g = i.corrected.grams === undefined ? orig.grams : toGrams(i.corrected.grams); const r = i.corrected.rate === undefined ? orig.rate : toCentsRate(i.corrected.rate);
      if (p.detail.items.length === 1 && lineAmount(g, r) !== link.invoice_amount) fail('CORRECTION_MISMATCH', 'Kilograms x rate do not equal the invoice amount', { computed: lineAmount(g, r), invoice: link.invoice_amount });
      grams_delta = g - (orig.grams || 0); new_rate = r;
      // A corrected half-carcass weight that crosses a tariff boundary re-values the offals entitlement by the DIFFERENCE only.
      const ent = this.store.get('offals_entitlements', `${root}:${line}`);
      if (ent && grams_delta !== 0 && !ent.override && ['deducted', 'supplied', 'open'].includes(ent.status)) {
        const now = this.entitlementNow(ent); const nv = this.offalsValue(g, p.delivery_date); const d = nv.value_cents - now.value;
        if (d !== 0 || g !== now.weight) offals = { entitlement: ent.id, status: ent.status, supplier: ent.supplier, control: ent.control, delta: d, weight_before: now.weight, weight_after: g, band: nv.band, value_before: now.value, value_after: nv.value_cents };
      }
    }
    if (diff === 0 && grams_delta === 0 && !offals && !allowZero) fail('NO_DIFFERENCE', 'The invoice agrees with the purchase; there is nothing to accept', {});
    return { diff, offals, number: inv.number, purchase_ref: p.internal_ref, account: orig.account, control: p.detail.open.control, supplier: inv.supplier, delivery_date: p.delivery_date, invoice_date: inv.invoice_date, detail: { invoice: inv.id, purchase_root: root, line, diff, grams_delta, new_rate, number: inv.number, offals_delta: offals ? offals.delta : 0 } };
  },
  _storeAcceptance(t, x) {
    const p = this._latest(x.detail.purchase_root); this._correction({ kind: 'R47', original_txn: p.id, replacement_txn: t.id });
    if (x.offals) { const e = this.entitlement(x.offals.entitlement); this.store.put('offals_entitlements', e.id, { ...e, adjustments: [...(e.adjustments || []), { txn: t.id, delta: x.offals.delta, weight_before: x.offals.weight_before, weight_after: x.offals.weight_after, band: x.offals.band }] }); }
  },
  // The journal that moves an entitlement's value after a weight correction (difference only, never a duplicate of the original).
  _offalsDeltaJournal(o) {
    if (!o || o.delta === 0 || o.status === 'open') return null;
    const d = Math.abs(o.delta); const up = o.delta > 0;
    if (o.status === 'deducted') return { memo: 'Offals value re-calculated after a weight correction (difference only)', lines: up ? [{ account: o.control, debit: d, credit: 0, party: o.supplier }, { account: '5100', debit: 0, credit: d }] : [{ account: '5100', debit: d, credit: 0 }, { account: o.control, debit: 0, credit: d, party: o.supplier }] };
    return { memo: 'Offals value re-calculated after a weight correction (difference only)', lines: up ? [{ account: '5040', debit: d, credit: 0 }, { account: o.control, debit: 0, credit: d, party: o.supplier }] : [{ account: o.control, debit: d, credit: 0, party: o.supplier }, { account: '5040', debit: 0, credit: d }] };
  },
  _correction({ kind, original_txn, replacement_txn }) {
    const t = this.txn(replacement_txn); const ap = t.approval_id ? this.store.get('approvals', t.approval_id) : null;
    if (this.store.has('corrections', replacement_txn)) return;
    const kinds = [kind]; if (t.adjustment && kind !== 'R53') kinds.push('R53');
    this.store.put('corrections', replacement_txn, { id: replacement_txn, kinds, original_txn: original_txn || null, replacement_txn, reason: t.reason || null, approver: ap ? ap.by : null, delivery_date: t.delivery_date, invoice_date: t.invoice_date, entered_at: t.entered_at, effective_date: t.effective_date, relates_to: t.relates_to, status: 'active' });
  },
  // ---------------- recurring (R25) ----------------
  // ---------------- assets and loans ----------------
  assetRec(id) { const a = this.store.get('fixed_assets', id); if (!a) fail('UNKNOWN_ASSET', 'Unknown asset', { id }); return a; },
  _asset(t, a) { this.store.put('fixed_assets', t.root_id, { id: t.root_id, txn_id: t.id, ...a }); },
  _assetVoid() {},
  _depreciationRows(asset, exclude = null) { return this.store.filter('depreciation_rows', (r) => r.asset === asset && r.txn_id !== exclude && this.store.get('source_txns', r.txn_id).status === 'posted'); },
  _depreciationDone(asset, exclude = null) { return this._depreciationRows(asset, exclude).reduce((s, r) => s + r.amount, 0); },
  _depreciationDue(asset, month, exclude = null) {
    if (!asset.life_months) fail('DEPRECIATION_POLICY_MISSING', 'This asset has no depreciation policy; none is assumed', { asset: asset.id });
    const posted = this._depreciationRows(asset.id, exclude);
    if (posted.some((r) => r.month === month)) fail('DEPRECIATION_ALREADY_POSTED', `Depreciation for ${month} has already been posted`, { month });
    const depreciable = asset.cost - asset.residual; const done = posted.reduce((s, r) => s + r.amount, 0); const remaining = depreciable - done;
    if (remaining <= 0) fail('DEPRECIATION_COMPLETE', 'The asset is fully depreciated', {});
    const monthly = Number(divRoundHalfAway(BigInt(depreciable), BigInt(asset.life_months)));
    return posted.length >= asset.life_months - 1 ? remaining : Math.min(monthly, remaining);
  },
  _depRow(asset, month, t, amount) { this.store.put('depreciation_rows', `${asset}:${month}:${t.id}`, { id: `${asset}:${month}:${t.id}`, asset, month, amount, txn_id: t.id }); },
  _depVoid() {},
  loanRec(id) { const l = this.store.get('loans', id); if (!l) fail('UNKNOWN_LOAN', 'Unknown loan', { id }); return l; },
  _loan(t, rec) { this.store.put('loans', t.root_id, { id: t.root_id, txn_id: t.id, ...rec }); },
  loanRepaid(id, exclude = null) { return this.store.filter('loan_events', (e) => e.loan === id && e.txn_id !== exclude && this.store.get('source_txns', e.txn_id).status === 'posted').reduce((s, e) => s + e.principal, 0); },
  loanOutstanding(id, exclude = null) {
    const l = this.loanRec(id); const live = this.store.get('source_txns', l.txn_id).status === 'posted' ? l.principal : 0;
    return live - this.loanRepaid(id, exclude);
  },
  _loanEvent(t, loan, principal, interest) { this.store.put('loan_events', t.id, { id: t.id, loan, principal, interest, txn_id: t.id, date: t.date }); },
  _loanVoid() {}, _loanEventVoid() {},
  _yearClose(year) { return this.store.find('source_txns', (t) => t.rule === 'R44' && t.status === 'posted' && t.detail.year === String(year)); },
};
const need = (v) => { if (v === undefined || v === null || v === '') fail('FIELD_REQUIRED', 'A required field is missing', {}); return v; };
const toCentsRate = (v) => (typeof v === 'string' ? Math.round(parseFloat(v) * 100) : v);

function installServices(E) {
  Object.assign(E, M);
  installReports(E);
  const tx = (name, fn) => E._tx(name, fn);
  const as = (opts, fn) => { E._actor = (opts && opts.actor) || E.actor; try { return fn(); } finally { E._actor = null; } };

  E.parties = {
    create: (spec) => tx('party', () => as(spec, () => {
      const name = String(spec.name || '').trim(); if (!name) fail('FIELD_REQUIRED', 'A name is required', { field: 'name' });
      const kinds = spec.kinds || [spec.kind]; if (!kinds.every((k) => ['customer', 'supplier'].includes(k))) fail('BAD_KIND', 'kind must be customer or supplier', {});
      const dup = E.store.find('parties', (p) => norm(p.name) === norm(name) || (p.aliases || []).some((a) => norm(a) === norm(name)));
      if (dup) fail('DUPLICATE_PARTY', `"${dup.name}" already exists`, { existing: dup.id });
      const control = spec.control || {};
      for (const [k, v] of Object.entries(control)) if (E.account(v).party_kind !== k) fail('BAD_CONTROL_ACCOUNT', `${v} is not a ${k} control account`, {});
      const id = E.newId(); let code = null;
      if (kinds.includes('customer')) code = String(spec.code || (2600 + E._seq('customer_code')));
      const p = { id, kinds, name, control, code, terms_days: spec.terms_days || 7, aliases: [], active: true, created_at: E._now() };
      E.store.put('parties', id, p); E._audit('party_created', 'party', id, { name, kinds }); return p;
    })),
    addAlias: (id, alias) => tx('alias', () => { const p = E.party(id); E.store.put('parties', id, { ...p, aliases: [...p.aliases, alias] }); E._audit('party_alias', 'party', id, { alias }); }),
    byName: (name) => E.store.find('parties', (p) => norm(p.name) === norm(name) || (p.aliases || []).some((a) => norm(a) === norm(name))),
    list: () => E.store.all('parties'),
    // The automatic net for a party that is both customer and supplier (Azad barter): receivable less payable.
    net: (id) => { const p = E.party(id); const rec = p.kinds.includes('customer') ? E.partyBalance(id, E.partyControl(id, 'customer')) : 0; const pay = p.kinds.includes('supplier') ? 0 - E.partyBalance(id, E.partyControl(id, 'supplier')) : 0; return { receivable: rec, payable: pay, net: rec - pay }; },
  };
  E.history = (root) => E.store.filter('source_txns', (t) => t.root_id === root).sort((a, b) => a.version - b.version).map((t) => ({ txn: t.id, version: t.version, status: t.status, journals: E.journalsOf(t.id).map((j) => ({ ref: j.ref, kind: j.kind, status: j.status, date: j.date })) }));
  E.tax = {
    createCode: ({ code, label, kind = 'output', bp, from = '1900-01-01' }) => tx('tax', () => { if (E.store.has('tax_codes', code)) fail('DUPLICATE_TAX_CODE', 'VAT code exists', { code }); E.store.put('tax_codes', code, { code, label, kind, rates: [{ from, bp }] }); E._audit('tax_code_created', 'tax_code', code, { bp, from }); }),
    setRate: (code, { from, bp, reason }) => tx('tax', () => { const c = E.store.get('tax_codes', code); if (!c) fail('UNKNOWN_TAX_CODE', 'Unknown VAT code', { code }); if (!isDate(from)) fail('BAD_DATE', 'bad date', {}); if (c.rates.some((r) => r.from === from)) fail('RATE_EXISTS', 'A rate already starts on that date', {}); E.store.put('tax_codes', code, { ...c, rates: [...c.rates, { from, bp }] }); E._audit('tax_rate_set', 'tax_code', code, { from, bp, reason }); }),
  };
  E.offals = {
    setTariff: ({ effective_from, bands, note }) => tx('tariff', () => {
      if (!isDate(effective_from)) fail('BAD_DATE', 'bad date', {});
      if (E.store.find('offals_tariffs', (t) => t.effective_from === effective_from)) fail('TARIFF_EXISTS', 'A tariff already starts on that date', {});
      let prev = 0; bands.forEach((b, i) => { if (b.from_g !== prev) fail('BAD_TARIFF', 'Bands must be contiguous from 0', { band: i }); if (b.to_g !== null && b.to_g <= b.from_g) fail('BAD_TARIFF', 'Band end must exceed its start', { band: i }); if (!Number.isSafeInteger(b.value_cents) || b.value_cents < 0) fail('BAD_TARIFF', 'Band value must be whole cents', {}); prev = b.to_g; });
      if (bands[bands.length - 1].to_g !== null) fail('BAD_TARIFF', 'The last band must be open-ended', {});
      const id = `T-${effective_from}`; E.store.put('offals_tariffs', id, { id, effective_from, bands, provisional: false, note: note || null }); E._audit('tariff_set', 'tariff', id, { effective_from }); return id;
    }),
    value: (grams, date) => E.offalsValue(grams, date),
    clear: (entitlement, input, opts = {}) => E.post('R12', { entitlement, ...input }, opts),
    list: (supplier) => E.store.filter('offals_entitlements', (e) => !supplier || e.supplier === supplier),
  };
  E.custody = {
    register: (customer) => E.custodyRegister(customer), held: (lot) => E.custodyHeld(lot),
    // Dry-aged stock statement: placed, delivered, lost and remaining kilograms per cut; value at the last rate, as information only.
    statement: (customer) => E.custodyRegister(customer).map((l) => { const sum = (k) => l.moves.filter((m) => m.kind === k).reduce((a, m) => a + m.grams, 0); return { lot: l.id, cut: l.cut, placed: sum('placement'), delivered: -sum('delivery'), lost: -sum('loss'), adjusted: sum('adjustment'), remaining: l.held, value_info_only: l.rate ? lineAmount(Math.max(l.held, 0), l.rate) : 0, last_rate: l.rate }; }),
  };

  // ---------------- same-day stock entries: what happened before or after the count (0.3.2, D-15 revised) ----------------
  E.stock = {
    // Say what actually happened: 'before_count', 'after_count', or 'entry_order' (go back to the default: the order of entry decides).
    classify: (txnId, when, opts = {}) => tx('classify', () => as(opts, () => {
      const t = E.txn(txnId); if (t.status !== 'posted') fail('NOT_POSTED', `Transaction ${t.ref} is ${t.status}`, { id: txnId });
      if (!opts.reason || !String(opts.reason).trim()) fail('REASON_REQUIRED', 'A reason is required', {});
      const accounts = new Set(); for (const j of E.journalsOf(t.id)) if (j.status === 'posted' && j.kind !== 'reversal' && j.kind !== 'restatement') for (const l of E.linesOf(j.id)) if (INVENTORY.includes(l.account)) accounts.add(l.account);
      if (!accounts.size) fail('NO_STOCK_EFFECT', `${t.ref} does not move any stock account`, { id: txnId });
      const changed = E._recordTiming(t.root_id, when, { ruleId: t.rule, reason: opts.reason, source: 'classified' });
      if (!changed) return { ...E._result(t.id), unchanged: true, restated_journals: [] };
      for (const a of accounts) E._touchInventory(a);
      const approvalId = opts.approval ? E._approval('STOCK_TIMING', { txn: t.id, when }, opts, t.id, false) : null;
      const restated = E._syncCountAnchors({ id: t.id, ref: t.ref, group_id: E.newId(), approval_id: approvalId }, { adjust: opts.adjust, reason: opts.reason, approval: opts.approval, entry_date: opts.date, exclude: [] });
      return { ...E._result(t.id), when, restated_journals: restated };
    })),
    // For the audit and for deciding: every entry that moves a stock account on the day of a count, how it is being treated, and why.
    sameDay: (date, account = null) => {
      const out = [];
      for (const acct of account ? [String(account)] : INVENTORY) {
        const a = E._effectiveAnchors(acct).find((x) => x.date === date); if (!a) continue;
        for (const t of E.store.all('source_txns')) {
          if (t.status !== 'posted' || t.rule === 'R36') continue;
          const moves = E.journalsOf(t.id).some((j) => j.status === 'posted' && j.kind !== 'reversal' && j.kind !== 'restatement' && E.linesOf(j.id).some((l) => l.account === acct && l.date === date)); if (!moves) continue;
          const rec = E.store.get('stock_timing', t.root_id); const explicit = rec && (rec.when === 'before_count' || rec.when === 'after_count');
          const after = explicit ? rec.when === 'after_count' : t.age > a.op;
          out.push({ account: acct, count: a.ref, entry: t.ref, rule: t.rule, treated_as: after ? 'after_count' : 'before_count', basis: explicit ? 'stated' : 'entry_order', stated_by: explicit ? rec.by : null, stated_reason: explicit ? rec.reason : null });
        }
      }
      return out;
    },
  };
  E.suppliers = {
    registerInvoice: (input, opts = {}) => E.post('R46', input, opts),
    // Approving the same correction twice (or after an interruption) is the same operation: it returns the first result and posts nothing.
    accept: (input, opts = {}) => {
      const root = E.txn(input.purchase).root_id; const line = input.line || 0;
      const done = E.store.find('source_txns', (x) => x.rule === 'R47' && x.status === 'posted' && x.detail.invoice === input.invoice && x.detail.purchase_root === root && x.detail.line === line);
      if (done) return Promise.resolve({ ...E._result(done.id), replayed: true });
      return E.post('R47', input, { key: `R47:${input.invoice}:${root}:${line}`, ...opts });
    },
    discrepancies: (id) => E.discrepancies(id),
    // Correct an accepted difference: reverse the earlier acceptance and replace it, with the SAME effective date.
    correctAcceptance: (acceptanceTxn, { invoice_amount, reason, approval, date, key, corrected }) => tx('correct', () => as({}, () => {
      const old = E.txn(acceptanceTxn); if (old.rule !== 'R47' || old.status !== 'posted') fail('NOT_AN_ACCEPTANCE', 'That entry is not an accepted difference', {});
      if (!reason || !String(reason).trim()) fail('REASON_REQUIRED', 'A reason is required', {}); if (!approval || !approval.by) fail('APPROVAL_REQUIRED', 'The owner\'s approval is required', {});
      const link = E.store.get('purchase_links', `${old.detail.invoice}:${old.detail.purchase_root}`);
      const amt = toCents(invoice_amount, 'invoice amount'); const ihash = hashOf({ old: old.id, amt });
      const k = key || `R47c:${old.id}:${amt}`; const prior = E._idem(k, ihash); if (prior) return { ...E._result(prior.txn_id), replayed: true };
      const group = E.newId();
      E._reverseJournals(old, { group_id: group, date: old.effective_date, reason, adjust: true, approval });
      E.store.put('source_txns', old.id, { ...old, status: 'superseded', void_reason: reason, voided_at: E._now(), voided_by: E.actor });
      E.store.put('purchase_links', link.id, { ...link, invoice_amount: amt });
      const invRec = E.invoice(old.detail.invoice); E.store.put('supplier_invoices', invRec.id, { ...invRec, total: invRec.total - link.invoice_amount + amt, links: invRec.links.map((l) => (l.purchase_root === old.detail.purchase_root ? { ...l, invoice_amount: amt } : l)) });
      const input = { date: date || old.entered_at.slice(0, 10), invoice: old.detail.invoice, purchase: old.detail.purchase_root, line: old.detail.line, ...(corrected ? { corrected } : {}) };
      const x = E._planAcceptance(input, { allowZero: true });
      const plan = { date: x.delivery_date, entry_date: input.date, delivery_date: x.delivery_date, invoice_date: x.invoice_date, adjust: true, journals: [...(x.diff === 0 ? [] : [{ memo: `Corrected invoice difference ${x.number}`, lines: x.diff > 0 ? [{ account: x.account, debit: x.diff, credit: 0 }, { account: x.control, debit: 0, credit: x.diff, party: x.supplier }] : [{ account: x.control, debit: -x.diff, credit: 0, party: x.supplier }, { account: x.account, debit: 0, credit: -x.diff }] }]), ...(E._offalsDeltaJournal(x.offals) ? [E._offalsDeltaJournal(x.offals)] : [])], detail: x.detail, effects: [(t) => E._storeAcceptance(t, x)] };
      const res = E._commitPlan('R47', input, ihash, k, plan, { approval, reason, adjust: true }, { group_id: group, root_id: old.root_id, version: old.version + 1 });
      E.store.put('source_txns', old.id, { ...E.txn(old.id), replaced_by: res.txn.id });
      return E._result(res.txn.id);
    })),
    // Reconciliation built from the SOURCE ENTRIES (not from the ledger) so that it is an independent cross-check of 2110.
    reconciliation: (supplier) => {
      const live = E.store.filter('source_txns', (t) => t.status === 'posted'); const control = E.partyControl(supplier, 'supplier'); let purchases = 0, accepted = 0, offalsDeducted = 0, offalsAdded = 0, payments = 0, credits = 0, dadaiPurchases = 0, dadaiSales = 0, opening = 0, household = 0, barter = 0;
      for (const t of live) {
        if (t.rule === 'R10' && t.detail.supplier === supplier) purchases += t.detail.total;
        if (t.rule === 'R47' && t.detail.invoice && E.invoice(t.detail.invoice).supplier === supplier) accepted += t.detail.diff;
        if (t.rule === 'R14' && t.detail.party === supplier) payments += t.detail.amount;
        if (t.rule === 'R13' && t.detail.party === supplier) credits += t.detail.amount;
        if (t.rule === 'R49' && t.detail.party === supplier) household += t.detail.amount;
        if (t.rule === 'R15' && t.input.party === supplier) barter += t.detail.settled;
        if (t.rule === 'R50' && t.detail.socovia === supplier) { dadaiPurchases += t.detail.purchases_total; dadaiSales += t.detail.sales_total; }
        if (t.rule === 'R42') for (const l of E.linesOf(t.journal_ids[0])) if (l.account === control && l.party === supplier) opening += l.credit - l.debit;
      }
      for (const e of E.store.filter('offals_entitlements', (x) => x.supplier === supplier)) { if (e.status === 'cancelled') continue; const v = E.entitlementNow(e).value; if (e.status === 'deducted') offalsDeducted += v; if (e.status === 'supplied') offalsAdded += v; }
      for (const t of live) if (t.rule === 'R12' && t.input && E.store.get('offals_entitlements', t.input.entitlement) && E.store.get('offals_entitlements', t.input.entitlement).supplier === supplier && t.input.method === 'deduction') { /* counted through the entitlement status */ }
      const outstanding = opening + purchases + accepted + offalsAdded - offalsDeducted + dadaiPurchases - dadaiSales - payments - credits + household - barter;
      return { opening, purchases, accepted_differences: accepted, offals_added: offalsAdded, offals_deducted: offalsDeducted, dadai_purchases_confirmed: dadaiPurchases, dadai_deductions_confirmed: dadaiSales, household, barter_offsets: barter, payments, credits, outstanding, ledger: 0 - E.partyBalance(supplier, control), ties: outstanding === 0 - E.partyBalance(supplier, control) };
    },
    waitingForInvoice: (asOf) => E.store.all('source_txns').filter((t) => t.rule === 'R10' && t.status === 'posted' && !E.store.find('purchase_links', (l) => l.purchase_root === t.root_id && l.status === 'active')).map((t) => ({ txn: t.id, ref: t.internal_ref, supplier: t.detail.supplier, delivery_date: t.delivery_date, amount: t.detail.total, age_days: asOf ? Math.round((Date.parse(asOf) - Date.parse(t.delivery_date)) / 86400000) : null })),
    // Socovia's screen: what is expected to be paid, including Dadai purchases and sales not yet confirmed.
    combinedPayable: (socovia, dadai) => {
      const payable = 0 - E.partyBalance(socovia, '2110'); const dadaiPurchases = 0 - E.partyBalance(dadai, '2130'); const dadaiSales = E.partyBalance(dadai, '1220');
      return { socovia_payable: payable, dadai_purchases_pending: dadaiPurchases, dadai_sales_pending: dadaiSales, combined: payable + dadaiPurchases - dadaiSales };
    },
    openItems: (supplier) => {
      const items = []; for (const inv of E.store.filter('supplier_invoices', (x) => x.supplier === supplier && x.status === 'active')) items.push({ type: 'invoice', id: inv.id, number: inv.number, open: E.invoiceOpen(inv.id) });
      for (const t of E.store.all('source_txns')) if (t.status === 'posted' && t.detail.open && t.detail.open.party === supplier && t.detail.open.kind === 'supplier' && !E.store.find('purchase_links', (l) => l.purchase_root === t.root_id && l.status === 'active')) items.push({ type: 'purchase', id: t.root_id, ref: t.internal_ref || t.ref, open: E.openAmount(t.root_id) });
      return items;
    },
  };

  // ---------------- customer invoices (section 11) ----------------
  E.invoices = {
    // Issue = one atomic transaction: allocate the number, store the snapshot, and (document-first) post the sale.
    issue: ({ txn, sale, date, due_date, replaces }, opts = {}) => tx('invoice', () => as(opts, () => {
      let t;
      if (txn) t = E.txn(txn); else { const r = E._post('R04', sale, { ...opts, key: opts.key }); t = r.txn; if (r.replayed) { const ex = E.store.find('invoices', (v) => v.txn_root === t.root_id); return { ...E._result(t.id), invoice: ex, replayed: true }; } }
      if (!['R04', 'R16', 'R08'].includes(t.rule) || t.status !== 'posted' || !t.detail.open) fail('NOT_INVOICEABLE', 'That entry cannot be invoiced', {});
      if (E.store.find('invoices', (v) => v.txn_root === t.root_id && v.status !== 'void')) fail('ALREADY_ISSUED', 'This sale is already on an issued invoice', {});
      const cust = E.party(t.detail.open.party); const wk = isoWeek(t.date); const yy = String(wk.year).slice(2); const base = `${cust.code}-${yy}${pad(wk.week, 2)}`;
      const sk = `inv:${base}`; const last = (E.store.get('number_series', sk) || { n: 0 }).n; const n = last + 1; const number = n === 1 ? base : `${base}-${n}`;
      if (E.store.has('number_series', `num:${number}`)) fail('INVOICE_NUMBER_EXISTS', 'Invoice number already exists', { number });
      E.store.put('number_series', sk, { key: sk, n }); E.store.put('number_series', `num:${number}`, { key: `num:${number}`, number });
      const snap = { schema: 1, number, issue_date: date || t.date, due_date: due_date || addDays(date || t.date, cust.terms_days || 7), customer: { id: cust.id, name: cust.name, code: cust.code }, lines: t.detail.items.map((x) => ({ description: x.description || x.cut || x.category, grams: x.grams, rate: x.rate, net: x.net, vat_code: x.vat_code, vat: x.vat })), net: t.detail.net, vat: t.detail.vat, gross: t.detail.gross, journal_ids: t.journal_ids, txn_id: t.id, notice: E.ledgerInfo.mode === 'TEST' ? 'TEST — NOT VALID FOR PAYMENT' : null };
      const id = E.newId(); const inv = { id, number, txn_root: t.root_id, txn_id: t.id, customer: cust.id, status: 'issued', kind: 'invoice', snapshot: snap, snapshot_hash: hashOf(snap), credited: 0, issued_at: E._now(), replaces: replaces || null };
      E.store.put('invoices', id, inv);
      if (replaces) { const o = E.store.get('invoices', replaces); if (o) E.store.put('invoices', replaces, { ...o, status: 'superseded', superseded_by: id }); }
      E._audit('invoice_issued', 'invoice', id, { number }); return { ...E._result(t.id), invoice: E.store.get('invoices', id) };
    })),
    // Credit note: reverses lines through R06, takes the next CN number, never edits the invoice.
    creditNote: (invoiceId, { date, lines, reason, vat_code }, opts = {}) => tx('credit_note', () => as(opts, () => {
      const inv = E.store.get('invoices', invoiceId); if (!inv || inv.kind !== 'invoice') fail('UNKNOWN_INVOICE', 'Unknown invoice', {});
      const t = E.txn(inv.txn_id);
      const r = E._post('R06', { date, customer: inv.customer, against: inv.txn_id, lines: lines || t.detail.items.map((x) => ({ category: x.category, account: undefined, grams: x.grams === null ? undefined : x.grams, rate: x.rate === null ? undefined : x.rate, amount: x.grams === null ? x.net : undefined, vat_code: x.vat_code })), reason, vat_code }, { ...opts });
      const yy = date.slice(2, 4); const sk = `cn:${yy}`; const n = (E.store.get('number_series', sk) || { n: 0 }).n + 1; const number = `CN-${yy}-${pad(n, 4)}`;
      E.store.put('number_series', sk, { key: sk, n }); E.store.put('number_series', `num:${number}`, { key: `num:${number}`, number });
      const id = E.newId(); const gross = r.txn.detail.gross;
      E.store.put('invoices', id, { id, number, txn_root: r.txn.root_id, txn_id: r.txn.id, customer: inv.customer, status: 'issued', kind: 'credit_note', against_invoice: inv.id, snapshot: { schema: 1, number, issue_date: date, gross, reason, notice: E.ledgerInfo.mode === 'TEST' ? 'TEST — NOT VALID FOR PAYMENT' : null }, issued_at: E._now() });
      const credited = inv.credited + gross; E.store.put('invoices', inv.id, { ...E.store.get('invoices', inv.id), credited, status: credited >= inv.snapshot.gross ? 'credited' : 'issued' });
      E._audit('credit_note_issued', 'invoice', id, { number, against: inv.number }); return { ...E._result(r.txn.id), credit_note: E.store.get('invoices', id) };
    })),
    get: (id) => E.store.get('invoices', id),
    list: () => E.store.all('invoices'),
  };

  // ---------------- recurring items (R25, R24) ----------------
  E.recurring = {
    createTemplate: (t) => tx('recurring', () => {
      // A template is validated when it is made, not months later when it falls due.
      need(t.name); need(t.account); need(t.first_due); if (!isDate(t.first_due)) fail('BAD_DATE', 'first_due must be a date', {});
      if (E.account(t.account).cls !== 'X') fail('BAD_ACCOUNT_FOR_RULE', `Account ${t.account} is not an expense account`, { account: t.account });
      if (!(toCents(need(t.amount)) > 0)) fail('AMOUNT_NOT_POSITIVE', 'A recurring amount must be more than zero', {});
      if (!Number.isInteger(t.day) || t.day < 1 || t.day > 28) fail('BAD_DAY', 'The day of the month must be 1 to 28', { day: t.day });
      const id = E.newId(); E.store.put('recurring_templates', id, { id, name: t.name, account: t.account, amount: toCents(t.amount), method: t.method || 'bank', frequency: 'monthly', day: t.day, next_due: t.first_due, active: true, vat_code: t.vat_code || '0' }); return id; }),
    // On the due date the engine creates a reminder and a due item and posts NOTHING.
    runDue: (asOf) => tx('run_due', () => {
      const made = [];
      for (const tpl of E.store.all('recurring_templates')) {
        let due = tpl.next_due; let cur = tpl;
        while (cur.active && due <= asOf) {
          const key = `due:${tpl.id}:${due}`;
          if (!E.store.has('due_items', key)) { E.store.put('due_items', key, { id: key, template: tpl.id, due_date: due, status: 'due', txn: null }); E._post('R25', { date: due, template: tpl.id }, { key: `R25:${key}` }); made.push(key); }
          const [y, m] = due.split('-').map(Number); const nm = nextMonth(`${y}-${pad(m, 2)}`); due = `${nm}-${pad(tpl.day || Number(due.slice(8)), 2)}`;
        }
        if (due !== tpl.next_due) E.store.put('recurring_templates', tpl.id, { ...tpl, next_due: due });
      }
      return made;
    }),
    markPaid: (dueId, { date, method, bank_account }, opts = {}) => tx('mark_paid', () => as(opts, () => {
      const d = E.store.get('due_items', dueId); if (!d) fail('UNKNOWN_DUE_ITEM', 'Unknown due item', {});
      if (d.status === 'paid') fail('DUE_ALREADY_PAID', 'This item has already been marked paid', { due: dueId });
      const tpl = E.store.get('recurring_templates', d.template);
      const r = E._post('R24', { date, account: tpl.account, amount: tpl.amount, method: method || tpl.method, bank_account, vat_code: tpl.vat_code, due_item: dueId, memo: tpl.name }, { ...opts });
      E.store.put('due_items', dueId, { ...d, status: 'paid', txn: r.txn.id }); return r;
    })),
  };

  // ---------------- attachments (safeguard 16) ----------------
  E.attachments = {
    add: ({ bytes, name, mime, owner }) => tx('attachment', () => {
      const sha = sha256Bytes(bytes); const ex = E.store.find('attachments', (a) => a.sha256 === sha);
      if (ex) return { ...ex, duplicate: true };
      const id = E.newId(); const rec = { id, sha256: sha, size: bytes.length, name, mime: mime || 'application/octet-stream', owner: owner || null, added_at: E._now(), data_b64: b64encode(bytes) };
      E.store.put('attachments', id, rec); E._audit('attachment_added', 'attachment', id, { sha256: sha, size: bytes.length }); return rec;
    }),
    get: (id) => { const a = E.store.get('attachments', id); return a ? { ...a, bytes: b64decode(a.data_b64) } : null; },
    verify: (id) => { const a = E.store.get('attachments', id); const ok = !!a && sha256Bytes(b64decode(a.data_b64)) === a.sha256; return { id, ok }; },
  };

  // ---------------- loans that existed at the opening (R42 carries the balance; this records the register entry) ----------------
  E.loans = {
    registerOpening: ({ opening_txn, lender, principal }) => tx('loan_opening', () => {
      const t = E.txn(opening_txn); if (t.rule !== 'R42') fail('NOT_AN_OPENING', 'The loan must be registered against an opening-balance entry', {});
      const id = E.newId(); E.store.put('loans', id, { id, txn_id: t.id, principal: toCents(principal), lender: lender || null, opening: true }); E._audit('loan_registered', 'loan', id, {}); return id;
    }),
    outstanding: (id) => E.loanOutstanding(id),
  };
  // ---------------- invoice capture hooks: drafts that never post by themselves (safeguard 15). No OCR in Stage 3. ----------------
  E.capture = {
    createDraft: ({ attachment, kind, extracted }) => tx('draft', () => {
      if (!['purchase', 'supplier_invoice'].includes(kind)) fail('BAD_KIND', 'kind must be purchase or supplier_invoice', {});
      const a = E.store.get('attachments', attachment); if (!a) fail('UNKNOWN_ATTACHMENT', 'Attach the image first', {});
      const dup = E.store.find('invoice_capture_drafts', (d) => d.attachment === attachment && d.status !== 'rejected'); if (dup) fail('DUPLICATE_ATTACHMENT', 'This exact file has already been read', { draft: dup.id });
      const id = E.newId(); E.store.put('invoice_capture_drafts', id, { id, attachment, kind, extracted, status: 'draft', created_at: E._now() }); E._audit('draft_created', 'draft', id, { kind }); return E.store.get('invoice_capture_drafts', id);
    }),
    // One action: approve the extraction as it is, or approve edited values. The APPROVED values post, never the raw extraction.
    approve: (id, { by, values }, opts = {}) => tx('draft_approve', () => as(opts, () => {
      const d = E.store.get('invoice_capture_drafts', id); if (!d || d.status !== 'draft') fail('DRAFT_NOT_OPEN', 'This draft is not open', { id });
      if (!by) fail('APPROVAL_REQUIRED', 'Name who approved', {});
      const v = values || d.extracted; const rule = d.kind === 'purchase' ? 'R10' : 'R46';
      const r = E._post(rule, v, { proposal: true, approval: { by, values: v }, key: `draft:${id}` });
      E.store.put('invoice_capture_drafts', id, { ...d, status: 'approved', approved_values: v, edited: values !== undefined, approved_by: by, txn: r.txn.id, approval_id: r.txn.approval_id });
      E._audit('draft_approved', 'draft', id, { txn: r.txn.id }); return { draft: E.store.get('invoice_capture_drafts', id), result: r };
    })),
    reject: (id, { reason, keep_attachment = true }) => tx('draft_reject', () => { const d = E.store.get('invoice_capture_drafts', id); if (!d || d.status !== 'draft') fail('DRAFT_NOT_OPEN', 'This draft is not open', { id }); E.store.put('invoice_capture_drafts', id, { ...d, status: 'rejected', reject_reason: reason || null, keep_attachment }); E._audit('draft_rejected', 'draft', id, { reason }); }),
  };
  // ---------------- years ----------------
  E.yearEnd = {
    close: (year, date, opts = {}) => E.post('R44', { date, year }, opts),
    lock: (year, opts = {}) => tx('lock_year', () => as(opts, () => {
      if (!E._yearClose(year)) fail('YEAR_NOT_CLOSED', `${year} has no closing entry yet; the year locks only after it`, { year });
      for (let m = 1; m <= 12; m++) { const month = `${year}-${pad(m, 2)}`; if (!E.isClosed(month)) { const prev = E.store.get('periods', month) || { month, filed: false, closes: 0 }; E.store.put('periods', month, { ...prev, month, status: 'closed', closed_at: E._now(), closed_by: E._actor, close_hash: E._monthHash(month), closes: (prev.closes || 0) + 1, year_lock: String(year) }); } }
      E._audit('year_locked', 'year', String(year), {});
    })),
  };
}

__exports.installServices = installServices;
};
__defs["engine/guards.mjs"] = function (__exports) {
// Dependency safeguards added in 0.3.1 (independent audit of Stage 3, findings 1-8).
//
// Principle: an operation is checked BEFORE anything is written, with a message that names the dependent entries and the correct
// procedure. A final backstop (_postConditions) runs inside the unit of work just before the durable write; if any guard above
// were ever missed, the operation is refused there, the in-memory changes are undone and nothing reaches storage.
//
//   - open items (sales, purchases, bills): payments allocated, credit notes, Socovia confirmation, supplier-invoice links
//   - customer-owned stock: no valid operation may leave a lot below zero
//   - stock counts: a correction dated earlier than a later count must not change what that later count recorded
//   - funds: Cash, each bank account and Juice funds warn and need confirmation before going below zero
const { fail } = __r("engine/errors.mjs");
const { CHANGE_ACCT, INVENTORY } = __r("engine/rules.mjs");


const refOf = (E, id) => { const t = E.store.get('source_txns', id); return t ? t.ref : id; };

const M = {
  // ---------- open items ----------
  _activeAllocationsTo(root, exceptPayment = null) {
    return this.store.filter('allocations', (a) => a.target_type !== 'invoice' && a.target_id === root && a.status === 'active' && a.payment_txn !== exceptPayment);
  },
  _creditsAgainst(root) { return this.store.filter('source_txns', (x) => x.status === 'posted' && x.detail && x.detail.credit && x.detail.against === root); },
  _confirmationOf(root) { return this.store.find('source_txns', (x) => x.rule === 'R50' && x.status === 'posted' && (x.detail.sales.includes(root) || x.detail.purchases.includes(root))); },
  // A payment allocated to an entry is never left pointing at an entry that no longer exists. The owner may release the allocations
  // explicitly (the money stays with the party as an unallocated balance, which is a legitimate overpayment, not an invoice below zero).
  // Allocations made by a barter settlement (R15) or by a Socovia confirmation (R50) are never released one-sidedly: releasing only one side
  // of an offset would leave the other side settled against nothing. They are undone together, by cancelling the settlement or the confirmation.
  _isLocked(a) { return a.via === 'barter' || a.kind === 'deduction'; },
  _lockedAllocationsTo(root, exceptPayment = null) { return this._activeAllocationsTo(root, exceptPayment).filter((a) => this._isLocked(a)); },
  _settlementRefs(allocs) { return [...new Set(allocs.map((a) => refOf(this, a.payment_txn)))].join(', '); },
  _releaseAllocationsTo(root, byTxn, reason, exceptPayment = null) {
    const rel = this._activeAllocationsTo(root, exceptPayment).filter((a) => !this._isLocked(a));
    for (const a of rel) this.store.put('allocations', a.id, { ...a, status: 'released', released_by: byTxn, release_reason: reason });
    return rel.length;
  },
  // Cancelling or correcting an open item (R40 / R41). `ctx`: { op: 'void'|'edit', release: boolean }
  _guardOpenItem(t, ctx = {}) {
    if (!t.detail || !t.detail.open) return;
    const root = t.root_id;
    const conf = this._confirmationOf(root);
    if (conf) fail('CONFIRMED_BY_SOCOVIA', `${t.ref} has been confirmed by Socovia (${conf.ref}). Cancel that confirmation first.`, { confirmation: conf.ref, options: ['void_confirmation'] });
    const credits = this._creditsAgainst(root);
    if (credits.length && ctx.op === 'void') fail('HAS_CREDIT_NOTES', `${t.ref} has credit notes against it (${credits.map((c) => c.ref).join(', ')}). Cancel them first.`, { credit_notes: credits.map((c) => c.ref), options: ['void_credit_notes'] });
    const locked = this._lockedAllocationsTo(root, t.id);
    if (locked.length && ctx.op === 'void') fail('SETTLED_BY_BARTER', `${t.ref} has been settled by the barter settlement ${this._settlementRefs(locked)}. Cancel that settlement first (it is undone on both sides together), then cancel this entry.`, { settlements: [...new Set(locked.map((a) => refOf(this, a.payment_txn)))], options: ['void_settlement'] });
    const allocs = this._activeAllocationsTo(root, t.id);
    if (allocs.length && ctx.op === 'void' && !ctx.release) {
      fail('HAS_ACTIVE_ALLOCATIONS', `${t.ref} has ${allocs.length} payment allocation(s) (${[...new Set(allocs.map((a) => refOf(this, a.payment_txn)))].join(', ')}). Correct those payments first, or confirm that the allocations are released (the money stays on the party's account).`,
        { payments: [...new Set(allocs.map((a) => refOf(this, a.payment_txn)))], options: ['void_payment', 'edit_payment', 'release_allocations'], confirm: 'release_allocations' });
    }
  },
  // After the corrected version has been planned: it may not fall below what is already paid or credited, and may not move to another party.
  _guardEditOpenItem(old, plan) {
    const o = old.detail && old.detail.open; const n = plan.detail && plan.detail.open;
    if (!o) return;
    const root = old.root_id; const allocs = this._activeAllocationsTo(root, old.id); const credits = this._creditsAgainst(root);
    const paid = allocs.reduce((s, a) => s + a.amount, 0); const credited = credits.reduce((s, c) => s + c.detail.credit.amount, 0);
    if (!allocs.length && !credits.length) return;
    if (!n) fail('EDIT_REMOVES_OPEN_ITEM', `${old.ref} has payments or credit notes against it; the corrected entry must still be owed`, { options: ['void_payment', 'edit_payment', 'release_allocations'] });
    if (n.party !== o.party) fail('EDIT_CHANGES_PARTY', `${old.ref} has payments or credit notes from ${o.party}; its party cannot be changed`, { options: ['void_payment', 'release_allocations'] });
    const locked = allocs.filter((a) => this._isLocked(a));
    if (n.amount < paid + credited) {
      if (locked.length) fail('EDIT_BELOW_SETTLED', `The corrected amount ${n.amount} is less than the ${paid + credited} already settled, paid or credited (${this._settlementRefs(locked)} settled part of it by barter). Cancel the settlement first; it is undone on both sides together.`, { amount: n.amount, paid, credited, settlements: [...new Set(locked.map((a) => refOf(this, a.payment_txn)))], options: ['void_settlement'] });
      fail('EDIT_BELOW_SETTLED', `The corrected amount ${n.amount} is less than the ${paid + credited} already paid or credited. Correct those entries first, or confirm that the allocations are released.`, { amount: n.amount, paid, credited, options: ['edit_payment', 'void_payment', 'release_allocations'], confirm: 'release_allocations' });
    }
  },
  // Credit notes: the total credited against one sale never exceeds the sale; credit beyond what is still unpaid needs the payments to be released.
  _checkCreditAgainst(against, party, gross, { release = false, replacing = null, control = null } = {}) {
    const t = this.txn(against); const root = t.root_id; const live = this._latest(root); const o = live && live.detail.open;
    if (!o || o.party !== party) fail('CREDIT_TARGET_INVALID', 'That entry is not a sale to this customer', {});
    // A customer credit note reduces a customer sale, on the customer account the credit note itself posts to (0.3.2, review finding 4).
    if (o.kind !== 'customer') fail('CREDIT_TARGET_INVALID', `${live.ref} is a purchase from this party, not a sale to them; a customer credit note cannot be recorded against it`, { txn: root, item_kind: o.kind });
    const ctl = control || this.partyControl(party, 'customer');
    if (o.control !== ctl) fail('CREDIT_TARGET_INVALID', `${live.ref} is on account ${o.control}, but this credit note is on account ${ctl}`, { txn: root, item_account: o.control, credit_account: ctl });
    const conf = this._confirmationOf(root);
    if (conf) fail('CONFIRMED_BY_SOCOVIA', `${live.ref} has been confirmed by Socovia (${conf.ref}). Cancel that confirmation first, or record the credit after it.`, { confirmation: conf.ref, options: ['void_confirmation'] });
    // A credit note being corrected is replaced, not added to: its old amount does not count.
    const others = this._creditsAgainst(root).filter((c) => c.id !== replacing); const credited = others.reduce((s, c) => s + c.detail.credit.amount, 0);
    if (credited + gross > o.amount) fail('CREDIT_EXCEEDS_SALE', `The credit notes would total ${credited + gross}, more than the sale of ${o.amount}`, { sale: o.amount, credited, requested: gross });
    const locked = this._lockedAllocationsTo(root);
    const open = this.openAmount(root) + this._creditsAgainst(root).filter((c) => c.id === replacing).reduce((s, c) => s + c.detail.credit.amount, 0);
    if (gross > open) {
      const fixed = locked.reduce((s, a) => s + a.amount, 0);
      if (locked.length && (!release || credited + gross + fixed > o.amount)) fail('SETTLED_BY_BARTER', `The credit of ${gross} is more than is still open on ${live.ref}: ${fixed} of it was settled by barter (${this._settlementRefs(locked)}). Cancel that settlement first; it is undone on both sides together.`, { open, requested: gross, settlements: [...new Set(locked.map((a) => refOf(this, a.payment_txn)))], options: ['void_settlement'] });
      if (!release) fail('CREDIT_EXCEEDS_OPEN', `The credit of ${gross} is more than the ${open} still unpaid on this sale, because payments are allocated to it. Release those allocations (the money stays on the customer's account) or correct the payments first.`, { open, requested: gross, options: ['release_allocations', 'edit_payment'], confirm: 'release_allocations' });
    }
    return root;
  },

  // A supplier's credit note that names the purchase it relates to may not exceed that purchase, nor what is still unpaid on it. (A credit note that
  // names no purchase is a general credit on the supplier's account and is not limited in this way.)
  _checkSupplierCreditAgainst(against, party, amount, { replacing = null, control = null } = {}) {
    const t = this.txn(against); const root = t.root_id; const live = this._latest(root); const o = live && live.detail.open;
    if (!o || o.party !== party) fail('CREDIT_TARGET_INVALID', 'That entry is not a purchase from this supplier', {});
    if (o.kind !== 'supplier') fail('CREDIT_TARGET_INVALID', `${live.ref} is a sale to this party, not a purchase from them; a supplier credit note cannot be recorded against it`, { txn: root, item_kind: o.kind });
    const ctl = control || this.partyControl(party, 'supplier');
    if (o.control !== ctl) fail('CREDIT_TARGET_INVALID', `${live.ref} is on account ${o.control}, but this credit note is on account ${ctl}`, { txn: root, item_account: o.control, credit_account: ctl });
    const conf = this._confirmationOf(root);
    if (conf) fail('CONFIRMED_BY_SOCOVIA', `${live.ref} has been confirmed by Socovia (${conf.ref}). Cancel that confirmation first, or record the credit after it.`, { confirmation: conf.ref, options: ['void_confirmation'] });
    const credits = this._creditsAgainst(root); const others = credits.filter((c) => c.id !== replacing).reduce((s, c) => s + c.detail.credit.amount, 0);
    if (others + amount > o.amount) fail('CREDIT_EXCEEDS_PURCHASE', `The credit notes would total ${others + amount}, more than the purchase of ${o.amount}`, { purchase: o.amount, credited: others, requested: amount });
    const replaced = credits.filter((c) => c.id === replacing).reduce((s, c) => s + c.detail.credit.amount, 0);
    // A purchase covered by a supplier invoice is owed through that invoice (payments moved onto it), so the credit may not exceed what the invoice still asks for.
    const link = this.store.find('purchase_links', (l) => l.purchase_root === root && l.status === 'active');
    let open = this.openAmount(root) + replaced; if (link) open = Math.min(open, this.invoiceOpen(link.invoice) + replaced);
    const locked = this._lockedAllocationsTo(root);
    if (amount > open) {
      if (locked.length) fail('SETTLED_BY_BARTER', `The credit of ${amount} is more than is still open on ${live.ref}: part of it was settled by barter (${this._settlementRefs(locked)}). Cancel that settlement first; it is undone on both sides together.`, { open, requested: amount, settlements: [...new Set(locked.map((a) => refOf(this, a.payment_txn)))], options: ['void_settlement'] });
      fail('CREDIT_EXCEEDS_OPEN', `The credit of ${amount} is more than the ${open} still unpaid on this purchase${link ? ' (its supplier invoice)' : ''}. Correct the payments first, or record the credit without naming the purchase (a general credit on the supplier's account).`, { open, requested: amount, options: ['edit_payment', 'void_payment', 'general_credit'] });
    }
    return root;
  },
  // ---------- equipment and loans ----------
  _guardAssetVoid(t, ctx) { if (ctx.op === 'void' && this._depreciationDone(t.root_id) > 0) fail('ASSET_HAS_DEPRECIATION', `${t.ref} has depreciation posted against it. Cancel the depreciation entries first.`, { depreciation: this._depreciationDone(t.root_id), options: ['void_depreciation'] }); },
  _guardLoanVoid(t, ctx) { if (ctx.op === 'void' && this.loanRepaid(t.root_id) > 0) fail('LOAN_HAS_REPAYMENTS', `${t.ref} has repayments recorded against it. Cancel the repayments first.`, { repaid: this.loanRepaid(t.root_id), options: ['void_repayments'] }); },

  // ---------- supplier invoices: payments made before the invoice was registered move onto the invoice ----------
  _transferAllocationsToInvoice(t, inv) {
    let room = inv.total - this._invoiceCredits(inv.id); let moved = 0;
    for (const l of inv.links) {
      for (const a of this.store.filter('allocations', (x) => x.target_type === 'purchase' && x.target_id === l.purchase_root && x.status === 'active')) {
        const take = Math.min(a.amount, Math.max(0, room));
        this.store.put('allocations', a.id, { ...a, status: 'transferred', transferred_to: inv.id, transferred_by: t.id });
        if (take > 0) {
          const id = `${a.id}>${inv.id}`;
          this.store.put('allocations', id, { id, payment_txn: a.payment_txn, payment_root: a.payment_root, party: a.party, kind: a.kind, ...(a.via ? { via: a.via } : {}), target_type: 'invoice', target_id: inv.id, amount: take, status: 'active', from_purchase: l.purchase_root, transferred_by: t.id });
          room -= take; moved += take;
        }
      }
    }
    return moved;
  },
  // Cancelling the registration puts the payments back on the purchases they were first allocated to.
  _transferAllocationsBack(invoiceId, byTxn) {
    for (const a of this.store.filter('allocations', (x) => x.target_type === 'invoice' && x.target_id === invoiceId && x.status === 'active' && x.from_purchase)) {
      this.store.put('allocations', a.id, { ...a, status: 'released', released_by: byTxn, release_reason: 'invoice registration cancelled' });
    }
    for (const a of this.store.filter('allocations', (x) => x.status === 'transferred' && x.transferred_to === invoiceId)) {
      const pay = this.store.get('source_txns', a.payment_txn);
      if (pay && pay.status === 'posted') this.store.put('allocations', a.id, { ...a, status: 'active', transferred_to: null });
      else this.store.put('allocations', a.id, { ...a, status: 'released', released_by: byTxn, release_reason: 'payment no longer stands' });
    }
  },
  // A purchase whose invoice difference has been accepted (R47) is reconciled: the acceptance is cancelled first, so no adjustment is left orphaned.
  // A purchase that is only linked to a supplier invoice may be corrected (SP-11): the link and the discrepancy are recomputed.
  _guardPurchaseReconciled(t) {
    const acc = this.store.find('source_txns', (x) => x.rule === 'R47' && x.status === 'posted' && x.detail.purchase_root === t.root_id);
    if (acc) fail('PURCHASE_RECONCILED', `${t.ref} has an accepted invoice difference (${acc.ref}). Cancel that acceptance first.`, { acceptance: acc.ref, options: ['void_acceptance'] });
  },

  // ---------- customer-owned stock ----------
  // What the lot would hold if `exclude` entries did not count (an entry being corrected) and `extra` moves were added.
  _lotHeld(lot, { excludeTxn = null, extra = 0 } = {}) {
    let g = extra;
    for (const m of this.store.all('custody_moves')) if (m.lot === lot && m.txn_id !== excludeTxn && this.store.get('source_txns', m.txn_id).status === 'posted') g += m.grams;
    return g;
  },
  _guardCustodyVoid(t) {
    for (const lot of new Set(this.store.filter('custody_moves', (m) => m.txn_id === t.id).map((m) => m.lot))) {
      const after = this._lotHeld(lot, { excludeTxn: t.id });
      if (after < 0) fail('HELD_STOCK_WOULD_GO_NEGATIVE', `Cancelling ${t.ref} would leave lot ${lot} at ${after} g. Cancel or correct the later deliveries and losses first.`, { lot, after, options: ['void_later_deliveries'] });
    }
  },

  // ---------- stock counts (audit finding 2) ----------
  // A count records what was physically held at its date. A correction (a count, a write-off, the cancellation or amendment of either) dated
  // EARLIER than a later count would silently change what that later count recorded. After every unit of work that touches stock, the engine
  // therefore restates: for each date that carries an active count, it posts the difference needed on that date so the stock on that date is
  // again the counted figure. Two things are deliberately NOT shielded: an entry made after the count and dated on the count's own day (a
  // same-day entry that the count could not have included), and the older of two counts for the same account and day (the later one stands).
  // The result is the same whatever the order in which things were entered, corrected or cancelled. IC-23 checks it from the ledger alone.
  _touchInventory(account) { if (this._invTouched) this._invTouched.add(String(account)); },
  _noteInventoryMove(account, date, amount, restate = false, age = 0) { if (this._invMoves) this._invMoves.push({ account, date, amount, restate, age }); },
  // The count that stands for each date of an account: the latest entered of the active counts (a count being posted right now counts as entered last).
  _effectiveAnchors(account, exclude = [], virtual = null) {
    const byDate = new Map();
    const consider = (t) => { const r = t.detail.rows && t.detail.rows.find((x) => x.account === account); if (!r) return; const cur = byDate.get(t.effective_date); if (!cur || t.op > cur.op) byDate.set(t.effective_date, { id: t.id, date: t.effective_date, op: t.op, counted: r.counted, ref: t.ref }); };
    for (const t of this.store.all('source_txns')) if (t.rule === 'R36' && t.status === 'posted' && !exclude.includes(t.id)) consider(t);
    if (virtual) consider(virtual);
    return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  },
  _countAnchors(account, exclude = []) { return this._effectiveAnchors(account, exclude); },
  // Ledger stock of one account on date D (a restatement made through the adjustment procedure counts on the date it restates) and the part of it
  // that comes from entries made after the count and dated on D itself.
  _anchorState(lines, jr, account, D, countOp) {
    let balance = 0, later = 0; const timing = this._timingMap();
    for (const l of lines) {
      if (l.account !== account) continue; const j = jr.get(l.journal_id);
      const rs = j.kind === 'restatement' || (j.kind === 'reversal' && jr.get(j.reverses) && jr.get(j.reverses).kind === 'restatement');
      const eff = rs && j.relates_to ? j.relates_to : l.date;
      if (eff > D) continue; balance += l.debit - l.credit;
      if (eff === D && !rs && this._happenedAfterCount(j, countOp, timing)) later += l.debit - l.credit;
    }
    return { balance, later };
  },
  // ---------- when a same-day entry happened, as against when it was entered (0.3.2, decision D-15 revised) ----------
  // An entry dated on the day of a stock count either happened before the count (the counted stock already reflects it) or after it (it moves the
  // stock the count found). By default the order in which they were ENTERED decides, which needs no extra step in ordinary use. Because entries are
  // sometimes completed afterwards, the owner can say what actually happened: `occurred: 'before_count' | 'after_count'` on the entry, or
  // stock.classify() afterwards. That statement overrides entry order for that entry only, is kept with the reason in the audit log, and applies to
  // the entry's corrections and cancellation as well (they share its root).
  _timingMap() { const m = new Map(); for (const r of this.store.all('stock_timing')) if (r.when === 'before_count' || r.when === 'after_count') m.set(r.root, r.when); return m; },
  _happenedAfterCount(j, countOp, timing = null) {
    const w = j.root && (timing || this._timingMap()).get(j.root);
    if (w === 'after_count') return true; if (w === 'before_count') return false;
    return (j.age == null ? j.op : j.age) > countOp;
  },
  // The movement on an account, dated D, that the owner has said happened AFTER that day's count (needed when the count itself is being entered).
  _afterCountMovement(account, D) {
    const timing = this._timingMap(); if (!timing.size) return 0; let sum = 0;
    for (const l of this.store.all('lines')) {
      if (l.account !== account || l.date !== D) continue; const j = this.store.get('journals', l.journal_id);
      const rs = j.kind === 'restatement' || (j.kind === 'reversal' && (this.store.get('journals', j.reverses) || {}).kind === 'restatement'); if (rs) continue;
      if (j.root && timing.get(j.root) === 'after_count') sum += l.debit - l.credit;
    }
    return sum;
  },
  _recordTiming(root, when, { ruleId = null, plan = null, reason = null, source = 'entry', txn = null } = {}) {
    if (!['before_count', 'after_count', 'entry_order'].includes(when)) fail('BAD_TIMING', "occurred must be 'before_count', 'after_count' or 'entry_order'", { value: when });
    if (ruleId === 'R36') fail('COUNT_HAS_NO_TIMING', 'A stock count is the reference point; it has no before or after', {});
    const moves = plan ? (plan.journals || []).some((jd) => jd.lines.some((l) => INVENTORY.includes(String(l.account)))) : true;
    if (!moves) fail('NO_STOCK_EFFECT', 'This entry does not move any stock account, so "before the count / after the count" does not apply to it', {});
    const cur = this.store.get('stock_timing', root);
    if (cur && cur.when === when) return false;
    this.store.put('stock_timing', root, { id: root, root, when, reason, source, by: this._actor || this.actor, at: this._now() });
    this._audit('stock_timing', 'source_txn', root, { when, previous: cur ? cur.when : null, reason, source });
    return true;
  },
  // A short, non-blocking note when the order of entry might not be the order of events (only where a stock count and a stock-moving entry share a date).
  _stockTimingWarnings(txn) {
    const out = []; const timing = this._timingMap();
    if (txn.rule === 'R36') {
      for (const r of txn.detail.rows || []) {
        const same = this.store.filter('source_txns', (t) => t.status === 'posted' && t.rule !== 'R36' && t.op < txn.op && !timing.has(t.root_id) && this.journalsOf(t.id).some((j) => j.status === 'posted' && j.kind !== 'reversal' && j.kind !== 'restatement' && this.linesOf(j.id).some((l) => l.account === r.account && l.date === txn.effective_date)));
        if (same.length) out.push({ code: 'SAME_DAY_ENTRIES_BEFORE_COUNT', message: `${same.map((t) => t.ref).join(', ')} move stock account ${r.account} on ${txn.effective_date}, the day of this count. They were entered before the count, so they are treated as having happened before it. If any happened after the count, say so with stock.classify(entry, 'after_count').`, account: r.account, entries: same.map((t) => t.id) });
      }
      return out;
    }
    if (timing.has(txn.root_id)) return out;
    for (const jid of txn.journal_ids || []) { const j = this.store.get('journals', jid); if (!j || j.kind === 'restatement') continue;
      for (const l of this.linesOf(jid)) if (INVENTORY.includes(l.account)) { const a = this._effectiveAnchors(l.account).find((x) => x.date === l.date && x.op < txn.op); if (a) { out.push({ code: 'SAME_DAY_AS_STOCK_COUNT', message: `This entry moves stock account ${l.account} on ${l.date}, the day of the stock count ${a.ref}. It was entered after the count, so it is treated as having happened after it. If it happened before the count, say so with occurred: 'before_count' (or stock.classify(entry, 'before_count')).`, account: l.account, count: a.ref }); break; } } }
    return out;
  },
  _syncCountAnchors(host, opts = {}, virtual = null) {
    const accounts = new Set([...(this._invMoves || []).map((m) => m.account), ...(this._invTouched || [])]); if (!accounts.size) return [];
    const out = []; const jr = new Map(this.store.all('journals').map((j) => [j.id, j]));
    for (const account of accounts) {
      const anchors = this._effectiveAnchors(account, [host.id, ...(opts.exclude || [])], virtual);
      // A restatement exists only to keep a count true. When that count no longer stands (cancelled, replaced by a corrected one, or superseded by a later
      // count for the same day), its restatements are taken back, so cancelling a count leaves the stock exactly as if the count had never been made (0.3.2).
      const standing = new Set(anchors.map((a) => a.id));
      for (const j of [...jr.values()]) {
        if (j.kind !== 'restatement' || j.status !== 'posted' || !j.anchor || standing.has(j.anchor)) continue;
        const ls = this.linesOf(j.id); if (!ls.some((l) => l.account === account)) continue;
        const r = this._resolveDate(j.date, { adjust: opts.adjust, entryDate: opts.entry_date, reason: opts.reason, approver: opts.approval && opts.approval.by });
        const rv = this._writeJournal({ date: r.date, memo: `Reversal of ${j.ref}: the stock count it restated no longer stands`, lines: ls.map((l) => ({ account: l.account, debit: l.credit, credit: l.debit, party: l.party, meta: l.meta })) },
          { txn_id: host.id, group_id: host.group_id, kind: 'reversal', restate: true, age: j.age == null ? j.op : j.age, reverses: j.id, relates_to: j.relates_to || r.relates_to || null, approval_id: host.approval_id || null, noAnchor: true });
        this.store.put('journals', j.id, { ...this.store.get('journals', j.id), status: 'reversed', reversed_by: rv.id }); jr.set(j.id, this.store.get('journals', j.id)); jr.set(rv.id, this.store.get('journals', rv.id)); out.push(rv.id);
      }
      if (!anchors.length) continue;
      const lines = this.store.all('lines').filter((l) => l.account === account);
      for (const a of anchors) {
        const st = this._anchorState(lines, jr, account, a.date, a.op); const gap = a.counted + st.later - st.balance;
        if (gap === 0) continue;
        const change = CHANGE_ACCT[account]; const abs = Math.abs(gap);
        const r = this._resolveDate(a.date, { adjust: opts.adjust, entryDate: opts.entry_date, reason: opts.reason, approver: opts.approval && opts.approval.by });
        const dl = gap > 0 ? [{ account, debit: abs, credit: 0 }, { account: change, debit: 0, credit: abs }] : [{ account: change, debit: abs, credit: 0 }, { account, debit: 0, credit: abs }];
        const j = this._writeJournal({ date: r.date, memo: `Stock count of ${a.date} held: restated after a correction (${host.ref})`, lines: dl },
          { txn_id: host.id, group_id: host.group_id, kind: 'restatement', anchor: a.id, relates_to: r.relates_to || null, approval_id: host.approval_id || null, noAnchor: true });
        jr.set(j.id, this.store.get('journals', j.id));
        for (const ln of this.linesOf(j.id)) lines.push(ln);
        out.push(j.id);
      }
    }
    return out;
  },
  // After-the-fact check of the same rule (IC-23).
  _stockCountsHold() {
    const bad = []; const jr = new Map(this.store.all('journals').map((j) => [j.id, j]));
    for (const j of jr.values()) if (j.kind === 'restatement' && j.status === 'posted' && j.anchor) { const acct = this.linesOf(j.id).map((l) => l.account).find((a) => INVENTORY.includes(a)); if (acct && !this._effectiveAnchors(acct).some((a) => a.id === j.anchor)) bad.push(`${j.ref} restates a stock count that no longer stands`); }
    for (const account of INVENTORY) {
      const lines = this.store.all('lines').filter((l) => l.account === account);
      for (const a of this._effectiveAnchors(account)) { const st = this._anchorState(lines, jr, account, a.date, a.op); if (st.balance !== a.counted + st.later) bad.push(`${a.ref} ${account} ${a.date}`); }
    }
    return bad;
  },

  // ---------- funds that may not silently go below zero (decision 9) ----------
  _fundsSnapshot() {
    const snap = { '1000': this.balance('1000'), '1150': this.balance('1150') };
    for (const a of this.store.all('accounts')) if (a.tag === 'bank') snap[a.code] = this.balance(a.code);
    return snap;
  },
  _fundsCheck(before, opts = {}) {
    const confirmed = (code) => opts.confirm_negative_funds === true || (Array.isArray(opts.confirm_negative_funds) && opts.confirm_negative_funds.map(String).includes(code)) || (code === '1150' && opts.confirm_negative_juice === true);
    for (const [code, was] of Object.entries(before)) {
      const now = this.balance(code);
      if (now < 0 && now < was && !confirmed(code)) {
        const name = code === '1000' ? 'Cash' : code === '1150' ? 'Juice funds' : `Bank account ${code}`;
        fail(code === '1150' ? 'NEGATIVE_JUICE_FUNDS' : code === '1000' ? 'NEGATIVE_CASH_FUNDS' : 'NEGATIVE_BANK_FUNDS', `${name} would be ${now} cents (below zero). Confirm to go ahead.`, { account: code, balance: now, confirm: code === '1150' ? 'confirm_negative_juice' : 'confirm_negative_funds' });
      }
    }
  },

  // ---------- settlements agree with the ledger (0.3.2, review findings 1, 3, 4) ----------
  // These read the ledger lines of the payment or credit note, not the figures recorded on it, so they stay independent of the pre-posting checks.
  // Used by the backstop below and by integrity checks IC-25 to IC-29.
  _lines(jid) { return (this._linesIdx && this._linesIdx.get(jid)) || this.linesOf(jid); },
  _effectOn(txn, account, party) {
    let credit = 0, debit = 0;
    for (const jid of (txn && txn.journal_ids) || []) { const j = this.store.get('journals', jid); if (!j || j.status !== 'posted') continue; for (const l of this._lines(jid)) if (l.account === account && l.party === party) { credit += l.credit; debit += l.debit; } }
    return { credit, debit };
  },
  // The same, for the entry's first journal only (the sale or purchase itself, before any offals journal that follows it).
  _primaryEffect(txn, account, party) {
    let credit = 0, debit = 0; const jid = txn && txn.journal_ids && txn.journal_ids[0]; if (!jid) return { credit, debit };
    for (const l of this._lines(jid)) if (l.account === account && l.party === party) { credit += l.credit; debit += l.debit; }
    return { credit, debit };
  },
  // The account a payment, receipt or one side of a barter settlement actually posted to for the party.
  _paymentControlOf(a) {
    const p = this.store.get('source_txns', a.payment_txn); if (!p) return null;
    for (const jid of p.journal_ids || []) for (const l of this._lines(jid)) if (l.party === a.party && (a.kind === 'customer' ? l.credit > 0 : l.debit > 0)) return l.account;
    return null;
  },
  // What is wrong, if anything, with one active allocation: wrong side, wrong party, wrong account, or more than the payment.
  _allocationProblem(a) {
    if (a.status !== 'active' || a.kind === 'deduction') return null;
    let o, ref;
    if (a.target_type === 'invoice') { const inv = this.store.get('supplier_invoices', a.target_id); if (!inv) return null; o = { kind: 'supplier', party: inv.supplier, control: this._invoiceControl(inv) }; ref = `invoice ${inv.number}`; }
    else { const t = this._latest(a.target_id); if (!t || !t.detail.open) return null; o = t.detail.open; ref = t.ref; }
    const pay = this.store.get('source_txns', a.payment_txn); const pref = pay ? pay.ref : a.payment_txn;
    if (a.kind !== o.kind) return `${pref} (${a.kind}) is allocated to ${ref}, which is a ${o.kind} item`;
    if (a.party !== o.party) return `${pref} is allocated to ${ref}, which belongs to another party`;
    const pc = this._paymentControlOf(a); if (pc !== o.control) return `${pref} posts to account ${pc} but is allocated to ${ref} on account ${o.control}`;
    return null;
  },
  _creditProblem(c) {
    const cr = c.detail && c.detail.credit; if (!cr) return null;
    const eff0 = this._effectOn(c, cr.control, cr.party); const own0 = cr.kind === 'customer' ? eff0.credit - eff0.debit : eff0.debit - eff0.credit;
    if (own0 !== cr.amount) return `${c.ref} records a credit of ${cr.amount} but posted ${own0} to account ${cr.control}`;
    if (!c.detail.against) return null;
    const t = this._latest(c.detail.against); if (!t || !t.detail.open) return null; const o = t.detail.open;
    if (cr.kind !== o.kind) return `${c.ref} (${cr.kind} credit note) is recorded against ${t.ref}, which is a ${o.kind} item`;
    if (cr.party !== o.party) return `${c.ref} is recorded against ${t.ref}, which belongs to another party`;
    if (cr.control !== o.control) return `${c.ref} is on account ${cr.control} but ${t.ref} is on account ${o.control}`;
    return null;
  },

  // ---------- backstop: runs inside the unit of work, before the durable write ----------
  _postConditions() {
    const ch = this.store.pendingChanges(); if (!ch.length) return;
    const roots = new Set(), lots = new Set(), invoices = new Set(), dailies = new Set(), gone = new Set(), loans = new Set(), assets = new Set();
    for (const c of ch) {
      const v = c.value; if (!v) continue;
      if (c.coll === 'source_txns' && v.status !== 'posted') gone.add(v.id);
      if (c.coll === 'allocations') { if (v.target_type === 'invoice') invoices.add(v.target_id); else roots.add(v.target_id); }
      else if (c.coll === 'source_txns') { if (v.detail && v.detail.open) roots.add(v.root_id); if (v.detail && v.detail.credit && v.detail.against) roots.add(v.detail.against); if (v.status === 'posted' && (v.rule === 'R01' || v.rule === 'R02')) dailies.add(`${v.rule}|${v.date}`); if (v.rule === 'R50') for (const r of [...v.detail.sales, ...v.detail.purchases]) roots.add(r); }
      else if (c.coll === 'loans') loans.add(v.id);
      else if (c.coll === 'loan_events') loans.add(v.loan);
      else if (c.coll === 'fixed_assets') assets.add(v.id);
      else if (c.coll === 'depreciation_rows') assets.add(v.asset);
      else if (c.coll === 'custody_moves') lots.add(v.lot);
      else if (c.coll === 'custody_lots') lots.add(v.id);
      else if (c.coll === 'supplier_invoices') invoices.add(v.id);
      else if (c.coll === 'purchase_links') { invoices.add(v.invoice); roots.add(v.purchase_root); }
    }
    for (const root of roots) for (const l of this.store.filter('purchase_links', (x) => x.purchase_root === root && x.status === 'active')) invoices.add(l.invoice);
    for (const root of roots) {
      const t = this._latest(root);
      const live = this.store.filter('allocations', (a) => a.target_type !== 'invoice' && a.target_id === root && a.status === 'active');
      if (!t) { if (live.length) fail('ORPHAN_ALLOCATION', `Payments are still allocated to an entry that no longer stands (${root})`, { root }); continue; }
      if (t.detail.open && this.openAmount(root) < 0) fail('NEGATIVE_OPEN_ITEM', `${t.ref} would be paid or credited for more than it is worth`, { txn: t.ref, open: this.openAmount(root) });
      for (const a of live) { const p = this.store.get('source_txns', a.payment_txn); if (!p || p.status !== 'posted') fail('ORPHAN_ALLOCATION', 'An allocation would point at a payment that no longer stands', { allocation: a.id }); }
      for (const a of live) { const m = this._allocationProblem(a); if (m) fail('ALLOCATION_KIND_MISMATCH', m, { allocation: a.id }); }
      for (const c of this._creditsAgainst(root)) { const m = this._creditProblem(c); if (m) fail('CREDIT_KIND_MISMATCH', m, { credit: c.id }); }
    }
    if (gone.size) for (const a of this.store.all('allocations')) if (a.status === 'active' && gone.has(a.payment_txn)) fail('ORPHAN_ALLOCATION', 'An allocation would point at a payment that no longer stands', { allocation: a.id });
    for (const id of loans) { const l = this.store.get('loans', id); if (l && this.loanOutstanding(id) < 0) fail('NEGATIVE_LOAN', `Loan ${id} would be repaid for more than was borrowed`, { loan: id, outstanding: this.loanOutstanding(id) }); }
    for (const id of assets) {
      const a = this.store.get('fixed_assets', id); const done = this._depreciationDone(id); if (!a) { if (done > 0) fail('ORPHAN_DEPRECIATION', `Depreciation is posted against an asset that does not exist (${id})`, { asset: id }); continue; }
      const acq = this.store.get('source_txns', a.txn_id); if (done > 0 && (!acq || acq.status !== 'posted')) fail('ORPHAN_DEPRECIATION', `Depreciation would stay posted against cancelled equipment ${a.name}`, { asset: id });
      if (done > a.cost - a.residual) fail('DEPRECIATION_EXCEEDS_COST', `Depreciation of ${done} would exceed the depreciable amount of ${a.name}`, { asset: id, depreciation: done, depreciable: a.cost - a.residual });
    }
    for (const lot of lots) { if (this.custodyHeld(lot) < 0) fail('NEGATIVE_HELD_STOCK', `Lot ${lot} would hold less than zero`, { lot, held: this.custodyHeld(lot) }); }
    for (const id of invoices) {
      const inv = this.store.get('supplier_invoices', id); if (!inv) continue;
      const live = this.store.filter('allocations', (a) => a.target_type === 'invoice' && a.target_id === id && a.status === 'active');
      if (inv.status !== 'active' && live.length) fail('ORPHAN_ALLOCATION', `Payments are still allocated to cancelled supplier invoice ${inv.number}`, { invoice: id });
      if (inv.status === 'active' && this.invoiceOpen(id) < 0) fail('NEGATIVE_OPEN_ITEM', `Supplier invoice ${inv.number} would be paid or credited for more than it is worth`, { invoice: id, open: this.invoiceOpen(id) });
      for (const a of live) { const m = this._allocationProblem(a); if (m) fail('ALLOCATION_KIND_MISMATCH', m, { allocation: a.id }); }
    }
    for (const key of dailies) {
      const [rule, date] = key.split('|');
      const same = this.store.filter('source_txns', (t) => t.rule === rule && t.status === 'posted' && t.date === date);
      if (same.length > 1) fail('DUPLICATE_DAILY_TOTAL', `There is already an active ${rule === 'R01' ? 'cash' : 'Juice'} sales total for ${date}`, { date, existing: same.map((t) => t.ref) });
    }
  },
};

function installGuards(E) { Object.assign(E, M); }

__exports.installGuards = installGuards;
};
__defs["engine/engine.mjs"] = function (__exports) {
// The accounting engine core: opening, atomic saves, validation of every journal, idempotency, reversal, edit, void,
// periods, audit trail. Business-event posting rules live in rules.mjs; services (suppliers, offals, custody, invoices,
// reports, ...) live in services.mjs. Everything is integer cents / grams. No interface code, no network access.
const { EngineError, fail } = __r("engine/errors.mjs");
const { Store, COLLECTIONS, deepFreeze } = __r("engine/store.mjs");
const { CHART, OFFALS_DEFAULT_TARIFF } = __r("engine/chart_data.mjs");
const { isDate, monthOf, cmp, firstOfMonth, nextMonth, addDays } = __r("engine/dates.mjs");
const { hashOf, stable } = __r("engine/hash.mjs");
const { RULES, NEEDS_APPROVAL, INVENTORY } = __r("engine/rules.mjs");
const { installServices } = __r("engine/services.mjs");
const { installGuards } = __r("engine/guards.mjs");

const uuid = () => (globalThis.crypto && globalThis.crypto.randomUUID ? globalThis.crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (globalThis.crypto.getRandomValues(new Uint8Array(1))[0] & 15); return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

// A posting dated more than this many days after today carries a warning (never a refusal).
const FUTURE_DATE_DAYS = 31;
class Engine {
  // `requireExisting` / `expectLedgerId`: an application that has run before passes one of them, so that storage which has gone
  // missing is reported (LEDGER_MISSING) instead of silently starting a new, empty business (DS-23).
  static async open({ persistence, clock, ids, actor = 'owner', requireExisting = false, expectLedgerId = null } = {}) {
    const e = new Engine({ persistence, clock, ids, actor });
    const snap = await persistence.load();
    const hasData = Object.values(snap).some((rows) => rows.length);
    if (!hasData && (requireExisting || expectLedgerId)) fail('LEDGER_MISSING', 'The stored ledger is missing. Restore from a verified backup; a new empty ledger is never started automatically', {});
    e.store.load(snap);
    if (hasData && expectLedgerId && e.ledgerInfo.id !== expectLedgerId) fail('LEDGER_MISMATCH', 'The stored ledger is not the one this device last used', { expected: expectLedgerId, found: e.ledgerInfo.id });
    if (!hasData) await e._tx('seed', () => e._seed());
    return e;
  }
  constructor({ persistence, clock, ids, actor }) {
    this.persistence = persistence; this.store = new Store(); this.actor = actor;
    this.clock = clock || (() => new Date().toISOString());
    this.newId = ids || uuid;
    this._queue = Promise.resolve();
    installServices(this);
    installGuards(this);
  }

  // ---------- atomic unit of work ----------
  _tx(name, fn) {
    const run = async () => {
      this.store.begin(); this._invMoves = []; this._invTouched = new Set(); this._opNo = null;
      try {
        const res = fn();
        if (this.store.pendingChanges().length) { const rev = (this.store.get('meta', 'rev') || { n: 0 }).n + 1; this.store.put('meta', 'rev', { n: rev }); }
        this._postConditions();                       // backstop: an operation that would leave the books inconsistent is refused here, before anything is written
        const changes = this.store.pendingChanges();
        if (changes.length) { this.store.beginCommit(); await this.persistence.commit(changes); }
        this.store.finish();
        return deepFreeze(res);
      } catch (err) { this.store.rollback(); throw err; }
    };
    const p = this._queue.then(run, run);
    this._queue = p.catch(() => {});
    return p;
  }
  _now() { return this.clock(); }
  // Number of the unit of work that wrote a record: the order in which things were entered, independent of the clock (used by the stock-count check IC-23).
  _op() { if (this._opNo == null) this._opNo = this._seq('op'); return this._opNo; }
  _seq(name) { const m = this.store.get('meta', `seq:${name}`) || { n: 0 }; const n = m.n + 1; this.store.put('meta', `seq:${name}`, { n }); return n; }
  _audit(action, entity, entity_id, details = {}) {
    const seq = this._seq('audit');
    const id = `A-${String(seq).padStart(8, '0')}`;
    this.store.put('audit_log', id, { id, seq, at: this._now(), actor: this._actor || this.actor, action, entity, entity_id, details });
  }
  _seed() {
    this.store.put('meta', 'ledger', { id: this.newId(), mode: 'TEST', created_at: this._now(), schema_version: 1, engine_version: '0.3.2' });
    for (const a of CHART) this.store.put('accounts', a.code, { ...a });
    this.store.put('settings', 'main', { cutoff: null, cowfish_model: 'Q', dadai_via_socovia: true, require_vat_code: true });
    this.store.put('tax_codes', '0', { code: '0', label: 'Zero-rated (default)', kind: 'output', rates: [{ from: '1900-01-01', bp: 0 }] });
    this.store.put('offals_tariffs', 'T-default', { id: 'T-default', effective_from: '1900-01-01', bands: OFFALS_DEFAULT_TARIFF, provisional: true, note: 'Provisional (C-37): amounts, boundaries and dates are configurable.' });
    this._audit('seed', 'ledger', 'ledger', { accounts: CHART.length });
  }

  // ---------- reading helpers (synchronous) ----------
  get settings() { return this.store.get('settings', 'main'); }
  get ledgerInfo() { return this.store.get('meta', 'ledger'); }
  account(code) { const a = this.store.get('accounts', String(code)); if (!a) fail('UNKNOWN_ACCOUNT', `Account ${code} does not exist`, { account: code }); return a; }
  party(id) { const p = this.store.get('parties', id); if (!p) fail('UNKNOWN_PARTY', `Party ${id} does not exist`, { party: id }); return p; }
  txn(id) { const t = this.store.get('source_txns', id); if (!t) fail('UNKNOWN_TRANSACTION', `Transaction ${id} does not exist`, { id }); return t; }
  journal(id) { return this.store.get('journals', id); }
  journalsOf(txnId) { return this.store.filter('journals', (j) => j.txn_id === txnId).sort((a, b) => a.seq - b.seq); }
  linesOf(journalId) { return this.store.filter('lines', (l) => l.journal_id === journalId).sort((a, b) => a.n - b.n); }
  allJournals() { return this.store.all('journals').sort((a, b) => a.seq - b.seq); }
  // Balances are never stored: they are summed from journal lines (safeguard 9). Debit minus credit, in cents.
  sum({ account, accounts, party, cls, from, to, asOf, group, perf } = {}) {
    let d = 0, c = 0;
    // perf: trading performance only; year-end closing entries (and their reversals) stay in the ledger but are not performance (audit finding 8)
    const closing = perf ? new Set(this.store.filter('journals', (j) => j.closing).map((j) => j.id)) : null;
    const set = accounts ? new Set(accounts.map(String)) : null;
    for (const l of this.store.all('lines')) {
      if (account !== undefined && l.account !== String(account)) continue;
      if (set && !set.has(l.account)) continue;
      if (party !== undefined && l.party !== party) continue;
      if (cls && this.store.get('accounts', l.account).cls !== cls) continue;
      if (from && l.date < from) continue;
      if (to && l.date > to) continue;
      if (asOf && l.date > asOf) continue;
      if (closing && closing.has(l.journal_id)) continue;
      d += l.debit; c += l.credit;
    }
    return d - c;
  }
  balance(account, opts = {}) { return this.sum({ account, ...opts }); }
  trialBalance(asOf) {
    const rows = {}; let d = 0, c = 0;
    for (const l of this.store.all('lines')) { if (asOf && l.date > asOf) continue; const r = rows[l.account] || (rows[l.account] = { account: l.account, debit: 0, credit: 0 }); r.debit += l.debit; r.credit += l.credit; d += l.debit; c += l.credit; }
    return { rows: Object.values(rows).sort((a, b) => cmp(a.account, b.account)), debit: d, credit: c, balanced: d === c };
  }
  // The party's subledger for one control account (or all of that party's lines).
  partyBalance(partyId, control, opts = {}) { return this.sum({ account: control, party: partyId, ...opts }); }

  // ---------- accounts, activation ----------
  async activateAccount(code, { reason, actor } = {}) { return this._setActive(code, true, reason, actor); }
  async deactivateAccount(code, { reason, actor } = {}) { return this._setActive(code, false, reason, actor); }
  _setActive(code, active, reason, actor) {
    return this._tx('activate', () => {
      if (!reason || !String(reason).trim()) fail('REASON_REQUIRED', 'A reason is required to change an account', { account: code });
      const a = this.account(code);
      if (!active && this.sum({ account: code }) !== 0) fail('ACCOUNT_IN_USE', `Account ${code} has a balance and cannot be switched off`, { account: code });
      if (a.active === active) return a;
      this._actor = actor || this.actor;
      const next = this.store.put('accounts', a.code, { ...a, active });
      this._audit(active ? 'account_activated' : 'account_deactivated', 'account', a.code, { reason, actor: this._actor });
      this._actor = null;
      return next;
    });
  }

  // ---------- settings (restricted) ----------
  async setSetting(key, value, { reason, actor } = {}) {
    return this._tx('setting', () => {
      const ok = { cowfish_model: ['Q', 'P', 'D'], dadai_via_socovia: [true, false] };
      if (key === 'mode' || key === 'test_mode') fail('PRODUCTION_ACTIVATION_NOT_AVAILABLE', 'The ledger mode cannot be changed by a setting. Production activation is outside Stage 3 and needs the owner\'s explicit approval process.', { key });
      if (key === 'cutoff') { if (!isDate(value)) fail('BAD_DATE', 'cut-off must be a date'); }
      else if (!ok[key] || !ok[key].includes(value)) fail('BAD_SETTING', `Unknown or invalid setting ${key}=${value}`, { key, value });
      if (key === 'cowfish_model' && this.store.count('custody_lots') > 0 && this.settings.cowfish_model !== value) fail('MODEL_LOCKED', 'The customer-owned stock model cannot change after lots exist', { key });
      if (key === 'cowfish_model' && value === 'P' && !this.account('1350').active) fail('ACCOUNT_INACTIVE', 'Model P needs account 1350 to be activated first', { account: '1350' });
      if (key === 'cowfish_model' && value === 'D' && !this.account('2310').active) fail('ACCOUNT_INACTIVE', 'Model D needs account 2310 to be activated first', { account: '2310' });
      const next = this.store.put('settings', 'main', { ...this.settings, [key]: value });
      this._actor = actor || this.actor; this._audit('setting_changed', 'settings', key, { value, reason }); this._actor = null;
      return next;
    });
  }

  // ---------- periods ----------
  periodStatus(month) { const p = this.store.get('periods', month); return p ? p.status : 'open'; }
  isClosed(month) { return this.periodStatus(month) === 'closed'; }
  // The first day on or after `fromDate` that lies in an open period (and not before the cut-off).
  firstOpenDate(fromDate) {
    const cut = this.settings.cutoff; const d = cut && fromDate < cut ? cut : fromDate;
    let m = monthOf(d);
    if (!this.isClosed(m)) return d;
    while (this.isClosed(m)) m = nextMonth(m);
    return firstOfMonth(m);
  }
  // Decide the journal date for an entry that wants `effective`. Returns {date, adjustment, relates_to}.
  _resolveDate(effective, { adjust, entryDate, reason, approver } = {}) {
    if (!isDate(effective)) fail('BAD_DATE', `"${effective}" is not a date`, { value: effective });
    const cut = this.settings.cutoff; const month = monthOf(effective);
    const before = cut && effective < cut; const closed = this.isClosed(month);
    if (!before && !closed) return { date: effective, adjustment: false };
    if (!adjust) {
      fail(before ? 'BEFORE_CUTOFF' : 'PERIOD_CLOSED',
        before ? `${effective} is before the cut-off date ${cut}. Use an opening-balance amendment (R43).` : `${month} is formally closed. Choose controlled reopening (reason and typed approval) or the adjustment procedure (R53).`,
        { date: effective, month, cutoff: cut, options: ['reopen', 'adjust'] });
    }
    if (!reason || !String(reason).trim()) fail('REASON_REQUIRED', 'The adjustment procedure needs a reason', { month });
    if (!approver) fail('APPROVAL_REQUIRED', 'The adjustment procedure needs the owner\'s approval', { month });
    return { date: this.firstOpenDate(entryDate || effective), adjustment: true, relates_to: effective };
  }

  _monthHash(month) { return hashOf(this.store.filter('lines', (l) => l.date.slice(0, 7) === month).map((l) => [l.id, l.account, l.debit, l.credit, l.party || '']).sort()); }
  async closePeriod(month, { actor } = {}) {
    return this._tx('close_period', () => {
      if (!/^\d{4}-\d{2}$/.test(month)) fail('BAD_MONTH', 'month must be yyyy-mm');
      if (this.isClosed(month)) fail('ALREADY_CLOSED', `${month} is already closed`, { month });
      const close_hash = this._monthHash(month);
      const prev = this.store.get('periods', month) || { month, filed: false, closes: 0 };
      const p = this.store.put('periods', month, { ...prev, month, status: 'closed', closed_at: this._now(), closed_by: actor || this.actor, close_hash, closes: (prev.closes || 0) + 1 });
      this._actor = actor || this.actor; this._audit('period_closed', 'period', month, { close_hash }); this._actor = null;
      return p;
    });
  }
  async reopenPeriod(month, { reason, typed, actor } = {}) {
    return this._tx('reopen_period', () => {
      const p = this.store.get('periods', month);
      if (!p || p.status !== 'closed') fail('NOT_CLOSED', `${month} is not closed`, { month });
      if (p.filed) fail('PERIOD_FILED', `${month} is marked as filed and can never be reopened. Use the adjustment procedure (R53).`, { month });
      if (!reason || !String(reason).trim()) fail('REASON_REQUIRED', 'Reopening needs a reason', { month });
      if (typed !== `REOPEN ${month}`) fail('TYPED_APPROVAL_REQUIRED', `Type exactly "REOPEN ${month}" to approve`, { month });
      const next = this.store.put('periods', month, { ...p, status: 'open', reopened_at: this._now(), reopened_by: actor || this.actor });
      this._actor = actor || this.actor; this._audit('period_reopened', 'period', month, { reason, typed, previous_close_hash: p.close_hash }); this._actor = null;
      return next;
    });
  }
  async markFiled(month, { actor } = {}) {
    return this._tx('mark_filed', () => {
      const p = this.store.get('periods', month);
      if (!p || p.status !== 'closed') fail('NOT_CLOSED', 'Only a closed month can be marked as filed', { month });
      const next = this.store.put('periods', month, { ...p, filed: true });
      this._actor = actor || this.actor; this._audit('period_filed', 'period', month, {}); this._actor = null; return next;
    });
  }

  // ---------- idempotency, approvals ----------
  _idem(key, inputHash) {
    const rec = this.store.get('idempotency', key);
    if (!rec) return null;
    if (rec.input_hash !== inputHash) fail('IDEMPOTENCY_CONFLICT', `Idempotency key "${key}" was already used for different data`, { key });
    return rec;
  }
  _approval(rule, input, opts, txnId, required) {
    const a = opts.approval;
    if (!a) { if (required) fail('APPROVAL_REQUIRED', `${rule} needs the owner's approval`, { rule }); return null; }
    if (!a.by || !String(a.by).trim()) fail('APPROVAL_REQUIRED', 'The approval must name who approved', { rule });
    const vh = hashOf(input);
    if (a.values !== undefined && hashOf(a.values) !== vh) fail('APPROVAL_MISMATCH', 'The approved values differ from the values being posted', { rule });
    const id = `AP-${String(this._seq('approval')).padStart(6, '0')}`;
    this.store.put('approvals', id, { id, by: a.by, at: this._now(), rule, txn_id: txnId, values_hash: vh, values: input, reason: opts.reason || null });
    return id;
  }

  // ---------- journal validation (safeguards 1, 2, 5, 6, 14) ----------
  _validateDraft(draft, ctx = {}) {
    const { lines, date } = draft;
    if (!Array.isArray(lines) || lines.length < 2) fail('JOURNAL_TOO_SHORT', 'A journal needs at least two lines', { lines: lines && lines.length });
    let d = 0, c = 0;
    lines.forEach((l, i) => {
      const where = { line: i + 1, account: l.account };
      for (const f of ['debit', 'credit']) {
        if (!Number.isSafeInteger(l[f])) fail('NOT_INTEGER', `Line ${i + 1}: ${f} must be a whole number of cents`, where);
        if (l[f] < 0) fail('NEGATIVE_LINE', `Line ${i + 1}: a posting side cannot be negative`, where);
      }
      if ((l.debit === 0) === (l.credit === 0)) fail(l.debit === 0 ? 'ZERO_LINE' : 'TWO_SIDED_LINE', l.debit === 0 ? `Line ${i + 1}: a line needs a non-zero amount` : `Line ${i + 1}: a line cannot be both debit and credit`, where);
      const a = this.store.get('accounts', String(l.account));
      if (!a) fail('UNKNOWN_ACCOUNT', `Line ${i + 1}: account ${l.account} does not exist`, where);
      if (!a.active) fail('ACCOUNT_INACTIVE', `Line ${i + 1}: account ${a.code} (${a.name}) is not active. Activate it first, with a reason.`, where);
      if (a.tag === 'control') {
        if (!l.party) fail('PARTY_REQUIRED', `Line ${i + 1}: account ${a.code} needs a ${a.party_kind}`, where);
        const p = this.store.get('parties', l.party);
        if (!p) fail('UNKNOWN_PARTY', `Line ${i + 1}: party ${l.party} does not exist`, where);
        if (!p.kinds.includes(a.party_kind)) fail('PARTY_KIND_MISMATCH', `Line ${i + 1}: ${p.name} is not a ${a.party_kind}`, { ...where, party: l.party });
      } else if (l.party) fail('PARTY_NOT_ALLOWED', `Line ${i + 1}: account ${a.code} is not a control account and takes no party`, where);
      d += l.debit; c += l.credit;
    });
    if (d !== c) fail('JOURNAL_UNBALANCED', `Debits ${d} and credits ${c} differ by ${Math.abs(d - c)} cents`, { debit: d, credit: c });
    if (!isDate(date)) fail('BAD_DATE', `"${date}" is not a date`, { value: date });
    return { debit: d, credit: c };
  }
  // Write one journal and its lines. `meta` holds txn_id, group_id, kind, approval, reverses, relates_to.
  _writeJournal(draft, meta) {
    this._validateDraft(draft);
    if (!meta.skipPeriodCheck) {
      const month = monthOf(draft.date);
      if (this.isClosed(month)) fail('PERIOD_CLOSED', `${month} is formally closed`, { month, options: ['reopen', 'adjust'] });
      const cut = this.settings.cutoff;
      if (cut && draft.date < cut) fail('BEFORE_CUTOFF', `${draft.date} is before the cut-off ${cut}`, { date: draft.date, cutoff: cut });
    }
    const seq = this._seq('journal'); const id = this.newId();
    const ref = `J-${String(seq).padStart(6, '0')}`;
    const hash = hashOf({ date: draft.date, lines: draft.lines.map((l) => [String(l.account), l.debit, l.credit, l.party || '']) });
    const closing = !!meta.closing; const op = this._op(); const age = meta.age == null ? op : meta.age;
    const j = { id, ref, seq, hash, closing, op, age, txn_id: meta.txn_id, root: meta.root || null, anchor: meta.anchor || null, group_id: meta.group_id, date: draft.date, memo: draft.memo || '', kind: meta.kind || 'normal', status: 'posted', reverses: meta.reverses || null, reversed_by: null, relates_to: meta.relates_to || null, approval_id: meta.approval_id || null, entered_at: this._now(), actor: this._actor || this.actor };
    this.store.put('journals', id, j);
    draft.lines.forEach((l, i) => {
      const lid = `${id}:${i + 1}`;
      this.store.put('lines', lid, { id: lid, journal_id: id, n: i + 1, date: draft.date, account: String(l.account), debit: l.debit, credit: l.credit, party: l.party || null, meta: l.meta || null });
      if (!meta.noAnchor && INVENTORY.includes(String(l.account))) this._noteInventoryMove(String(l.account), draft.date, l.debit - l.credit, !!meta.restate, age);
    });
    return j;
  }

  // ---------- posting a business event ----------
  post(ruleId, input, opts = {}) { return this._tx('post', () => this._post(ruleId, input, opts)); }
  _post(ruleId, input, opts = {}) {
    const rule = RULES[ruleId];
    if (!rule) fail('UNKNOWN_RULE', `Unknown posting rule ${ruleId}`, { rule: ruleId });
    const prevActor = this._actor; this._actor = opts.actor || this.actor;
    try {
      const canon = JSON.parse(stable(input));
      const ihash = hashOf({ rule: ruleId, input: canon });
      const key = opts.key || `auto:${this.newId()}`;
      const prior = this._idem(key, ihash);
      if (prior) return { ...this._result(prior.txn_id), replayed: true };
      const funds = this._fundsSnapshot();
      const plan = rule.plan(this, canon, opts);
      const res = this._commitPlan(ruleId, canon, ihash, key, plan, opts, {});
      this._fundsCheck(funds, opts);
      const warnings = this._warnings(plan.date, ruleId, plan, res.txn); if (warnings.length) res.warnings = warnings;
      return res;
    } finally { this._actor = prevActor; }
  }
  // Warnings never block a posting (DS-20). A real transaction dated after today is most often a typing slip (owner decision, 0.3.1);
  // a recurring commitment that is merely planned (R25, recurring templates) is not a transaction and carries no such warning.
  _warnings(date, ruleId, plan = null, txn = null) {
    const out = []; const today = this._now().slice(0, 10);
    if (plan && plan.warnings) out.push(...plan.warnings);
    if (txn) out.push(...this._stockTimingWarnings(txn));
    if (date && date > today && ruleId !== 'R25') out.push({ code: 'FUTURE_DATE', message: `${date} is after today (${today}). Check the date.`, date });
    return out;
  }
  // plan: {date, journals:[{date?,memo,lines}], detail, effects:[fn(txn)], delivery_date, invoice_date}
  _commitPlan(ruleId, canon, ihash, key, plan, opts, ex) {
    const txnId = this.newId(); const groupId = ex.group_id || this.newId();
    const seq = this._seq('txn'); const ref = `T-${String(seq).padStart(6, '0')}`;
    const needsApproval = NEEDS_APPROVAL.has(ruleId) || opts.proposal === true;
    const approvalId = this._approval(ruleId, canon, opts, txnId, needsApproval);
    const entered_at = this._now();
    const jids = [];
    const resolvedJournals = (plan.journals || []).map((jd) => {
      const eff = jd.date || plan.date;
      const r = this._resolveDate(eff, { adjust: opts.adjust || plan.adjust, entryDate: opts.entry_date || plan.entry_date, reason: opts.reason, approver: opts.approval && opts.approval.by });
      return { jd, r };
    });
    // Optional, only for an entry that moves stock: did it happen before or after that day's stock count? (0.3.2, decision D-15 revised)
    if (canon.occurred !== undefined) this._recordTiming(ex.root_id || txnId, canon.occurred, { ruleId, plan, reason: opts.reason || canon.reason || null, source: 'entry' });
    const adjustment = resolvedJournals.some((x) => x.r.adjustment) || !!plan.force_adjustment;
    if (adjustment && !approvalId) fail('APPROVAL_REQUIRED', 'The adjustment procedure needs the owner\'s approval', {});
    for (const { jd, r } of resolvedJournals) {
      const adj = r.adjustment || !!plan.force_adjustment;
      const kind = adj ? 'adjustment' : (ex.kind || jd.kind || 'normal');
      const j = this._writeJournal({ date: r.date, memo: jd.memo, lines: jd.lines }, { txn_id: txnId, root: ex.root_id || txnId, group_id: groupId, kind, age: ex.age, closing: (ex.kind || jd.kind) === 'close', relates_to: r.relates_to || plan.relates_to || null, approval_id: approvalId, skipPeriodCheck: false });
      jids.push(j.id);
    }
    const host = { id: txnId, ref, group_id: groupId, approval_id: approvalId };
    if (ruleId === 'R36') for (const r of plan.detail.rows || []) this._touchInventory(r.account);   // a count that changes nothing may still replace an earlier count for that day
    const virtual = ruleId === 'R36' ? { id: txnId, effective_date: resolvedJournals.length ? resolvedJournals[0].r.date : plan.date, op: this._op(), ref, detail: plan.detail } : null;
    jids.push(...this._syncCountAnchors(host, { ...opts, adjust: opts.adjust || plan.adjust, entry_date: opts.entry_date || plan.entry_date, exclude: ex.replacing ? [ex.replacing] : [] }, virtual));
    const effective = resolvedJournals.length ? resolvedJournals[0].r.date : plan.date;
    const txn = {
      id: txnId, ref, rule: ruleId, root_id: ex.root_id || txnId, version: ex.version || 1, input: canon, input_hash: ihash, date: plan.date, effective_date: effective,
      delivery_date: plan.delivery_date || null, invoice_date: plan.invoice_date || null, entered_at, actor: this._actor || this.actor,
      status: 'posted', replaced_by: null, void_reason: null, group_id: groupId, op: this._op(), age: ex.age == null ? this._op() : ex.age, journal_ids: jids, idempotency_key: key,
      approval_id: approvalId, detail: plan.detail || {}, rules: [...new Set([...(plan.rules || [ruleId]), ...(adjustment ? ['R53'] : [])])], adjustment, relates_to: adjustment ? (plan.relates_to || plan.date) : null, reason: opts.reason || canon.reason || null, internal_ref: plan.internal_ref || null,
    };
    this.store.put('source_txns', txnId, txn);
    this.store.put('idempotency', key, { key, txn_id: txnId, input_hash: ihash, at: entered_at });
    for (const fx of plan.effects || []) fx(txn);
    if (adjustment) this._correction({ kind: 'R53', original_txn: null, replacement_txn: txnId, reason: opts.reason || null, approver: opts.approval && opts.approval.by });
    this._audit(`post:${ruleId}`, 'source_txn', txnId, { ref, journals: jids.length, adjustment });
    return this._result(txnId);
  }
  _result(txnId) {
    const t = this.txn(txnId); const journals = this.journalsOf(txnId).map((j) => ({ ...j, lines: this.linesOf(j.id) }));
    return { txn: t, journals, ref: t.ref };
  }

  // ---------- reversal (R40) and edit (R41) ----------
  _reverseJournals(txn, { group_id, date, reason, adjust, approval }) {
    const out = [];
    for (const j of this.journalsOf(txn.id)) {
      if (j.status !== 'posted' || j.kind === 'reversal') continue;
      const lines = this.linesOf(j.id).map((l) => ({ account: l.account, debit: l.credit, credit: l.debit, party: l.party, meta: l.meta }));
      const r = this._resolveDate(date || j.date, { adjust, entryDate: date, reason, approver: approval && approval.by });
      const jr = this._writeJournal({ date: r.date, memo: `Reversal of ${j.ref}: ${reason}`, lines }, { txn_id: txn.id, root: txn.root_id, group_id, kind: 'reversal', closing: j.closing, restate: j.kind === 'restatement', age: j.age == null ? j.op : j.age, reverses: j.id, relates_to: r.relates_to || null, approval_id: null });
      this.store.put('journals', j.id, { ...this.journal(j.id), status: 'reversed', reversed_by: jr.id });
      out.push(jr.id);
    }
    return out;
  }
  void(txnId, opts = {}) { return this._tx('void', () => this._void(txnId, opts)); }
  _void(txnId, { reason, actor, adjust, approval, date, key, release_allocations, confirm_negative_funds, confirm_negative_juice } = {}) {
    const prevActor = this._actor; this._actor = actor || this.actor;
    try {
      const txn = this.txn(txnId);
      if (!reason || !String(reason).trim()) fail('REASON_REQUIRED', 'A reason is required to cancel an entry', { id: txnId });
      if (txn.status === 'voided') return { ...this._result(txnId), replayed: true };
      if (txn.status !== 'posted') fail('NOT_POSTED', `Transaction ${txn.ref} is ${txn.status}`, { id: txnId });
      const ctx = { op: 'void', release: release_allocations === true };
      this._guardNotIssued(txn);
      const rule = RULES[txn.rule];
      if (rule && rule.guardVoid) rule.guardVoid(this, txn, ctx);
      this._guardOpenItem(txn, ctx);
      this._guardCustodyVoid(txn);
      const funds = this._fundsSnapshot();
      const group = this.newId();
      if (ctx.release) this._releaseAllocationsTo(txn.root_id, txn.id, `entry ${txn.ref} cancelled: ${reason}`, txn.id);
      const rev = this._reverseJournals(txn, { group_id: group, date, reason, adjust, approval });
      this.store.put('source_txns', txn.id, { ...txn, status: 'voided', void_reason: reason, voided_at: this._now(), voided_by: this._actor });
      if (rule && rule.onVoid) rule.onVoid(this, this.txn(txn.id), ctx);
      if (txn.rule === 'R36') for (const r of txn.detail.rows || []) this._touchInventory(r.account);
      const restated = this._syncCountAnchors({ ...this.txn(txn.id) }, { adjust, reason, approval, entry_date: date, exclude: [txn.id] });
      this._fundsCheck(funds, { confirm_negative_funds, confirm_negative_juice });
      this._audit('void', 'source_txn', txn.id, { reason, reversal_journals: rev, restated_journals: restated, released_allocations: ctx.release });
      return this._result(txnId);
    } finally { this._actor = prevActor; }
  }
  edit(txnId, newInput, opts = {}) { return this._tx('edit', () => this._edit(txnId, newInput, opts)); }
  _edit(txnId, newInput, opts = {}) {
    const prevActor = this._actor; this._actor = opts.actor || this.actor;
    try {
      const old = this.txn(txnId);
      if (!opts.reason || !String(opts.reason).trim()) fail('REASON_REQUIRED', 'A reason is required to edit an entry', { id: txnId });
      const rule = RULES[old.rule];
      const canon = JSON.parse(stable(newInput));
      const ihash = hashOf({ rule: old.rule, input: canon, edit_of: old.root_id });
      const key = opts.key || `edit:${old.id}:${ihash}`;
      // A retry of an edit that already succeeded returns that edit (idempotency comes before every other check).
      const prior = this._idem(key, ihash);
      if (prior) return { ...this._result(prior.txn_id), replayed: true };
      if (old.status !== 'posted') fail('NOT_POSTED', `Transaction ${old.ref} is ${old.status} and cannot be edited`, { id: txnId });
      this._guardNotIssued(old);
      if (!rule || rule.noEdit) fail('EDIT_NOT_SUPPORTED', `${old.rule} entries are corrected by their own procedure`, { rule: old.rule });
      const ctx = { op: 'edit', release: opts.release_allocations === true };
      if (rule.guardVoid) rule.guardVoid(this, old, ctx);
      this._guardOpenItem(old, ctx);
      const funds = this._fundsSnapshot();
      const group = this.newId();
      if (ctx.release) this._releaseAllocationsTo(old.root_id, old.id, `entry ${old.ref} corrected: ${opts.reason}`, old.id);
      const rev = this._reverseJournals(old, { group_id: group, date: opts.reversal_date, reason: opts.reason, adjust: opts.adjust, approval: opts.approval });
      if (rule.onVoid) rule.onVoid(this, old, ctx);
      // Taking the old version out may itself disturb a later count; settle that first so the corrected entry is planned against the true ledger.
      let restated = [];
      if (old.rule === 'R36') { for (const r of old.detail.rows || []) this._touchInventory(r.account); restated = this._syncCountAnchors({ ...old }, { adjust: opts.adjust, reason: opts.reason, approval: opts.approval, entry_date: opts.reversal_date, exclude: [old.id] }); }
      const plan = rule.plan(this, canon, { ...opts, replacing: old.id });
      this._guardEditOpenItem(old, plan);
      const res = this._commitPlan(old.rule, canon, ihash, key, plan, { ...opts, approval: opts.approval }, { group_id: group, root_id: old.root_id, version: old.version + 1, kind: 'normal', replacing: old.id, age: old.rule === 'R36' ? undefined : (old.age == null ? old.op : old.age) });
      this.store.put('source_txns', old.id, { ...this.txn(old.id), status: 'superseded', replaced_by: res.txn.id, void_reason: opts.reason, voided_at: this._now(), voided_by: this._actor });
      this._fundsCheck(funds, opts);
      this._audit('edit', 'source_txn', old.id, { reason: opts.reason, replaced_by: res.txn.id, reversal_journals: rev, restated_journals: restated, released_allocations: ctx.release });
      const out = this._result(res.txn.id); const warnings = this._warnings(plan.date, old.rule, plan, res.txn); if (warnings.length) out.warnings = warnings;
      return out;
    } finally { this._actor = prevActor; }
  }
  // Safeguard: an issued invoice is never edited or deleted; a credit note is the remedy (AC-26).
  _guardNotIssued(txn) {
    const inv = this.store.find('invoices', (i) => i.txn_root === txn.root_id && i.status !== 'void');
    if (inv) fail('INVOICE_ISSUED', `Invoice ${inv.number} has been issued. It cannot be edited or deleted; issue a credit note and a new invoice instead.`, { invoice: inv.number, options: ['credit_note'] });
  }
}


__exports.FUTURE_DATE_DAYS = FUTURE_DATE_DAYS;
__exports.Engine = Engine;
__exports.EngineError = EngineError;
__exports.COLLECTIONS = COLLECTIONS;
};
__defs["engine/idb_persistence.mjs"] = function (__exports) {
// IndexedDB adapter (browser). One object store per collection; one readwrite transaction per commit, so a save is
// all-or-nothing even if the app is killed. Opened with a database name unique to the ledger (test and production
// databases are separate by name AND by origin).
const { COLLECTIONS, StaleStateError } = __r("engine/store.mjs");

class IdbPersistence {
  constructor(dbName, idb = globalThis.indexedDB) { this.dbName = dbName; this.idb = idb; this.db = null; }
  open() {
    return new Promise((resolve, reject) => {
      const req = this.idb.open(this.dbName, 2);
      req.onupgradeneeded = () => { const db = req.result; for (const c of COLLECTIONS) if (!db.objectStoreNames.contains(c)) db.createObjectStore(c); };
      req.onsuccess = () => { this.db = req.result; resolve(this); };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB open blocked'));
    });
  }
  async load() {
    const out = {};
    await new Promise((resolve, reject) => {
      const tx = this.db.transaction(COLLECTIONS, 'readonly');
      for (const c of COLLECTIONS) {
        out[c] = [];
        const req = tx.objectStore(c).openCursor();
        req.onsuccess = () => { const cur = req.result; if (cur) { out[c].push([cur.key, cur.value]); cur.continue(); } };
      }
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('aborted'));
    });
    return out;
  }
  commit(changes) {
    return new Promise((resolve, reject) => {
      const names = [...new Set(changes.map((c) => c.coll))];
      if (!names.length) return resolve();
      const tx = this.db.transaction(names, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
      try {
        const rv = changes.find((c) => c.coll === 'meta' && c.key === 'rev');
        const apply = () => { for (const ch of changes) { const os = tx.objectStore(ch.coll); if (ch.value === null) os.delete(ch.key); else os.put(ch.value, ch.key); } };
        if (rv) { // optimistic revision check inside the same transaction: a second tab with stale state is refused
          const g = tx.objectStore('meta').get('rev');
          g.onsuccess = () => { const cur = g.result ? g.result.n : 0; if (rv.value.n !== cur + 1) { try { tx.abort(); } catch { /* done */ } reject(new StaleStateError(`stored revision ${cur}, commit expects ${rv.value.n - 1}`)); } else { try { apply(); } catch (e) { try { tx.abort(); } catch { /* done */ } reject(e); } } };
          return;
        }
        for (const ch of changes) {
          const os = tx.objectStore(ch.coll);
          if (ch.value === null) os.delete(ch.key); else os.put(ch.value, ch.key);
        }
      } catch (e) { try { tx.abort(); } catch { /* already finished */ } reject(e); }
    });
  }
  close() { this.db && this.db.close(); }
}

__exports.IdbPersistence = IdbPersistence;
};
__defs["app/errors.mjs"] = function (__exports) {
// Errors raised by the application layer (the engine has its own EngineError). Every one has a stable code, a plain message for the owner and details.
class AppError extends Error {
  constructor(code, message, details = {}) { super(message); this.name = 'AppError'; this.code = code; this.details = details; }
}
const afail = (code, message, details) => { throw new AppError(code, message, details); };

__exports.afail = afail;
__exports.AppError = AppError;
};
__defs["app/appdb.mjs"] = function (__exports) {
// The application's own database (separate from the accounting ledger, which stays untouched by the Migration Centre):
// registry of which ledger is active, the legacy snapshot and its records, migration runs, items, versions, aliases, reports,
// backup status and small settings. All commits are one atomic write. Evidence stores are append-only: a record can be added,
// never changed or removed (tests MG-04, MG-09).
const { AppError } = __r("app/errors.mjs");
const APP_STORES = ['registry', 'legacy_snapshots', 'legacy_records', 'mig_runs', 'mig_items', 'mig_versions', 'aliases', 'mig_decisions', 'mig_reports', 'mig_log', 'backups', 'settings', 'drafts'];
const APPEND_ONLY = new Set(['legacy_snapshots', 'legacy_records', 'mig_versions', 'mig_reports', 'mig_log']);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const freeze = (v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze(v[k]); } return v; };

class Base {
  constructor() { this.data = new Map(APP_STORES.map((s) => [s, new Map()])); this.failNext = null; this.commits = 0; }
  _s(name) { const m = this.data.get(name); if (!m) throw new AppError('UNKNOWN_STORE', `Unknown app store ${name}`); return m; }
  get(store, key) { return this._s(store).get(key); }
  all(store) { return Array.from(this._s(store).values()); }
  find(store, fn) { for (const v of this._s(store).values()) if (fn(v)) return v; return undefined; }
  filter(store, fn) { return this.all(store).filter(fn); }
  count(store) { return this._s(store).size; }
  // ops: [{ store, key, value }] ; value null deletes (refused for every evidence store). One durable write.
  async commit(ops) {
    if (!ops.length) return;
    const seen = new Set();
    for (const o of ops) {
      const k = `${o.store}\u0000${o.key}`; if (seen.has(k)) throw new AppError('DUPLICATE_OP', `The same record is written twice in one commit (${o.store}/${o.key})`);
      seen.add(k); this._s(o.store);
      if (APPEND_ONLY.has(o.store)) {
        const cur = this._s(o.store).get(o.key);
        if (o.value === null) throw new AppError('EVIDENCE_IMMUTABLE', `Records in ${o.store} are never deleted`, { store: o.store, key: o.key });
        if (cur !== undefined && JSON.stringify(cur) !== JSON.stringify(o.value)) throw new AppError('EVIDENCE_IMMUTABLE', `A record in ${o.store} cannot be changed after it is written`, { store: o.store, key: o.key });
      }
    }
    const staged = ops.map((o) => ({ store: o.store, key: o.key, value: o.value === null ? null : clone(o.value) }));
    if (this.failNext) { const e = this.failNext; this.failNext = null; throw e; }
    await this._write(staged);
    for (const o of staged) { const m = this._s(o.store); if (o.value === null) m.delete(o.key); else m.set(o.key, freeze(clone(o.value))); }
    this.commits++;
  }
}
class MemoryAppDb extends Base {
  constructor() { super(); this.disk = new Map(APP_STORES.map((s) => [s, new Map()])); }
  async open() { for (const [s, m] of this.disk) for (const [k, v] of m) this.data.get(s).set(k, freeze(clone(v))); return this; }
  async _write(staged) { for (const o of staged) { const m = this.disk.get(o.store); if (o.value === null) m.delete(o.key); else m.set(o.key, clone(o.value)); } }
}
class IdbAppDb extends Base {
  constructor(name, idb = globalThis.indexedDB) { super(); this.name = name; this.idb = idb; this.db = null; }
  open() {
    return new Promise((resolve, reject) => {
      const req = this.idb.open(this.name, 1);
      req.onupgradeneeded = () => { const db = req.result; for (const s of APP_STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
      req.onsuccess = async () => {
        this.db = req.result;
        try {
          await new Promise((res, rej) => { const tx = this.db.transaction(APP_STORES, 'readonly'); for (const s of APP_STORES) { const c = tx.objectStore(s).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { this.data.get(s).set(cur.key, freeze(cur.value)); cur.continue(); } }; } tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
          resolve(this);
        } catch (e) { reject(e); }
      };
      req.onerror = () => reject(req.error); req.onblocked = () => reject(new AppError('DB_BLOCKED', 'The app database is open in another window. Close the other window and try again.'));
    });
  }
  _write(staged) {
    return new Promise((resolve, reject) => {
      const names = [...new Set(staged.map((o) => o.store))]; const tx = this.db.transaction(names, 'readwrite');
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('aborted'));
      try { for (const o of staged) { const os = tx.objectStore(o.store); if (o.value === null) os.delete(o.key); else os.put(o.value, o.key); } } catch (e) { try { tx.abort(); } catch { /* done */ } reject(e); }
    });
  }
  close() { this.db && this.db.close(); }
}

__exports.APP_STORES = APP_STORES;
__exports.APPEND_ONLY = APPEND_ONLY;
__exports.MemoryAppDb = MemoryAppDb;
__exports.IdbAppDb = IdbAppDb;
};
__defs["app/open.mjs"] = function (__exports) {
// Opening the application: origin guard, schema compatibility check BEFORE anything is opened, ledger registry.
// Schema rule (owner's instruction of 13 December): an older or newer database is never silently upgraded or repaired. It is reported, left untouched,
// and the owner is told the ways forward (a verified backup into a new ledger, or the older build). IndexedDB would otherwise upgrade version 1 on open.
const { Engine } = __r("engine/engine.mjs");
const { IdbPersistence } = __r("engine/idb_persistence.mjs");
const { MemoryPersistence, COLLECTIONS } = __r("engine/store.mjs");
const { AppError } = __r("app/errors.mjs");
const { MemoryAppDb, IdbAppDb } = __r("app/appdb.mjs");
const { CONFIG: DEFAULT_CONFIG } = __r("app/config.mjs");

const ENGINE_DB_VERSION = 2;

// What is stored under this name, without creating or upgrading it.
async function inspectIdb(name, idb) {
  if (!idb) return { supported: false, exists: false };
  if (typeof idb.databases === 'function') {
    const list = await idb.databases(); const hit = (list || []).find((d) => d.name === name);
    if (!hit) return { supported: true, exists: false };
    const stores = await new Promise((resolve, reject) => { const r = idb.open(name); r.onsuccess = () => { const db = r.result; const s = Array.from(db.objectStoreNames); const v = db.version; db.close(); resolve({ s, v }); }; r.onerror = () => reject(r.error); });
    return { supported: true, exists: true, version: stores.v, stores: stores.s };
  }
  // Older Safari: open without a version and abort the creation if the database did not exist.
  return new Promise((resolve, reject) => {
    let created = false; const r = idb.open(name);
    r.onupgradeneeded = () => { created = true; try { r.transaction.abort(); } catch { /* nothing */ } };
    r.onsuccess = () => { const db = r.result; const out = { supported: true, exists: true, version: db.version, stores: Array.from(db.objectStoreNames) }; db.close(); resolve(out); };
    r.onerror = () => (created ? resolve({ supported: true, exists: false }) : reject(r.error));
  });
}

// 'refuse' on the existing app's origin, 'warn' on any other origin than the planned one, never silent.
function originCheck(origin, config = DEFAULT_CONFIG) {
  if (!origin || origin === 'null' || origin.startsWith('file:')) return { level: 'warn', code: 'FILE_ORIGIN', message: 'The app is not running from its web address, so its data will not be kept with the Home Screen app.' };
  if (origin === config.oldAppOrigin) return { level: 'refuse', code: 'OLD_APP_ORIGIN', message: 'This build must never run on the address of the existing Chebel app. Nothing was opened.' };
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return { level: 'ok', code: 'LOCAL', message: 'Local development address.' };
  if (origin !== config.expectedOrigin) return { level: 'warn', code: 'UNEXPECTED_ORIGIN', message: `This address is not the planned test address (${config.expectedOrigin}). Data kept here stays on this address only.` };
  return { level: 'ok', code: 'EXPECTED', message: 'Planned test address.' };
}

// Compatibility of an existing ledger database with what this engine writes.
function compatibility(info) {
  if (!info.exists) return { ok: true, state: 'absent' };
  if (info.version < ENGINE_DB_VERSION) return { ok: false, state: 'older', code: 'SCHEMA_OLDER', message: `This test database was made by an older version (database version ${info.version}; this build uses ${ENGINE_DB_VERSION}). It was not opened, upgraded or changed. Export or keep it as it is; start a new test ledger or restore from a verified backup.` };
  if (info.version > ENGINE_DB_VERSION) return { ok: false, state: 'newer', code: 'SCHEMA_NEWER', message: `This database was made by a newer version (database version ${info.version}; this build uses ${ENGINE_DB_VERSION}). It was not opened or changed. Update the app files first.` };
  const missing = COLLECTIONS.filter((c) => !info.stores.includes(c));
  if (missing.length) return { ok: false, state: 'incompatible', code: 'SCHEMA_INCOMPATIBLE', message: `The database is marked as version ${info.version} but is missing parts (${missing.join(', ')}). It was not opened or repaired.`, missing };
  return { ok: true, state: 'current' };
}

const ledgerDbName = (config, n) => `${config.dbPrefix}-ledger-${n}`;
const appDbName = (config) => `${config.dbPrefix}-app`;

// Returns { engine, db, status }. `idb` is the browser's indexedDB; `memory: true` is for tests and the Node demonstration.
async function openStores({ idb = globalThis.indexedDB, memory = false, config = DEFAULT_CONFIG, origin = null, clock, ids, memoryStores = null } = {}) {
  const oc = origin === null ? { level: 'ok', code: 'NONE', message: '' } : originCheck(origin, config);
  if (oc.level === 'refuse') throw new AppError(oc.code, oc.message, { origin });
  const status = { origin: oc, schema: { state: 'n/a' }, firstStart: false, ledgerDb: null };
  let db, persistence;
  if (memory) { db = memoryStores?.db || await new MemoryAppDb().open(); } else {
    const info = await inspectIdb(appDbName(config), idb); if (info.exists && info.version > 1) throw new AppError('APP_DB_NEWER', 'The app database is newer than this build. Update the app files first.', { version: info.version });
    db = await new IdbAppDb(appDbName(config), idb).open();
  }
  let reg = db.get('registry', 'active');
  if (!reg) {
    const name = ledgerDbName(config, 1);
    if (!memory) { const info = await inspectIdb(name, idb); if (info.exists) throw new AppError('ORPHAN_LEDGER', 'A ledger database exists on this device that this app does not know. It was not opened. Restore from a verified backup or ask for help; nothing was changed.', { dbName: name }); }
    status.firstStart = true; status.ledgerDb = name;
    persistence = memory ? (memoryStores?.persistence || new MemoryPersistence()) : await new IdbPersistence(name, idb).open();
    const engine = await Engine.open({ persistence, clock, ids });
    reg = { id: 'active', ledger_db: name, ledger_id: engine.ledgerInfo.id, created_at: engine.ledgerInfo.created_at, db_version: ENGINE_DB_VERSION };
    await db.commit([{ store: 'registry', key: 'active', value: reg }]);
    return { engine, db, status };
  }
  status.ledgerDb = reg.ledger_db;
  if (memory) persistence = memoryStores?.persistence || new MemoryPersistence();
  else {
    const info = await inspectIdb(reg.ledger_db, idb);
    if (!info.exists) throw new AppError('LEDGER_MISSING', 'The stored ledger is missing from this device (the phone may have cleared website data). It was not recreated. Restore from your latest verified backup.', { ledger_id: reg.ledger_id });
    const comp = compatibility(info); status.schema = comp;
    if (!comp.ok) throw new AppError(comp.code, comp.message, { dbName: reg.ledger_db, version: info.version, state: comp.state, missing: comp.missing || [] });
    persistence = await new IdbPersistence(reg.ledger_db, idb).open();
  }
  const engine = await Engine.open({ persistence, clock, ids, expectLedgerId: reg.ledger_id });
  status.schema = { ok: true, state: 'current' };
  return { engine, db, status };
}

__exports.ENGINE_DB_VERSION = ENGINE_DB_VERSION;
__exports.ledgerDbName = ledgerDbName;
__exports.appDbName = appDbName;
__exports.inspectIdb = inspectIdb;
__exports.originCheck = originCheck;
__exports.compatibility = compatibility;
__exports.openStores = openStores;
};
__defs["app/migration/legacy.mjs"] = function (__exports) {
// The legacy (old app) data model, read from the raw stored text of each key. Values are kept as the old app wrote them (text) in the snapshot;
// this module only READS them into integer cents and grams to compute control totals and proposals. It never changes or completes anything.
// Blank daily values count as zero, exactly as the old app's own totals did. Floating-point numbers are never used for money.
const { hashOf } = __r("engine/hash.mjs");

// Decimal text (or a number) to an integer scaled by 10^dp, rounding half away from zero. Returns null for blank, undefined for unreadable.
function scaled(v, dp) {
  if (v === null || v === undefined) return null;
  let s = typeof v === 'number' ? (Number.isFinite(v) ? v.toFixed(dp + 6) : 'x') : String(v).trim().replace(/,/g, '');
  if (s === '') return null;
  const m = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(s); if (!m || (m[2] === '' && (m[3] || '') === '')) return undefined;
  const frac = (m[3] || '') + '0'.repeat(dp + 1); const whole = BigInt((m[2] || '0') + frac.slice(0, dp)); const round = frac.charCodeAt(dp) >= 53 ? 1n : 0n; // '5' is code 53
  const v2 = Number(whole + round); return m[1] === '-' ? -v2 : v2;
}
const cents = (v) => { const x = scaled(v, 2); return x === null || x === undefined ? 0 : x; };
const gramsOf = (v) => { const x = scaled(v, 3); return x === null || x === undefined ? 0 : x; };
const normName = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const arr = (v) => (Array.isArray(v) ? v : []);
const parse = (raw) => { if (raw === undefined) return { present: false }; try { const v = JSON.parse(raw); return { present: true, valid: true, value: v }; } catch { return { present: true, valid: false, value: null }; } };

function parseLegacy(raw) {
  const problems = []; const P = {}; for (const k of Object.keys(raw)) P[k] = parse(raw[k]);
  const val = (k) => (P[k] && P[k].valid ? P[k].value : undefined);
  const m = { keys: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, { present: true, valid: p.valid, isNull: p.valid && p.value === null }])), problems, weeks: [], draft: null, customers: [], payments: [], creditLedger: [], register: { bankOpening: null, entries: [], present: false }, cashFlow: {}, expenses: [], lists: {}, olderFormat: null };
  const norm = (id, src, w, stored) => {
    const d = w || {}; const days = {}; for (const day of DAYS) days[day] = { cash: scaled(d.cash && d.cash[day], 2), juice: scaled(d.juice && d.juice[day], 2) };
    return {
      id: String(id ?? d.id ?? ''), source: src, start: d.weekStart || '', end: d.weekEnd || '', status: d.status || '', savedAt: stored ? stored.savedAt || null : null,
      days, cheque: scaled(d.cheque, 2), notes: d.notes || '',
      credit: arr(d.creditEntries).map((e) => ({ id: String(e.id ?? ''), day: e.day || '', client: e.client ?? '', product: e.product ?? '', qty: gramsOf(e.qty), qtyBlank: scaled(e.qty, 3) === null, rate: cents(e.rate), rateBlank: scaled(e.rate, 2) === null, amount: cents(e.amount), category: e.category || '', date: e.date || '', customerId: e.customerId || null, delivery: e.deliveryStatus || 'delivered' })),
      purchases: arr(d.purchases).map((p) => ({ id: String(p.id ?? ''), supplier: p.supplier ?? '', description: p.description ?? '', category: p.category || '', qty: gramsOf(p.qty), qtyBlank: scaled(p.qty, 3) === null, rate: cents(p.rate), rateBlank: scaled(p.rate, 2) === null, amount: cents(p.amount), date: p.date || '', owed: p.isOwed === true, invoiceRef: p.invoiceRef || '' })),
      opening: arr(d.openingStock).map((s) => ({ id: String(s.id ?? ''), name: s.name ?? '', qty: gramsOf(s.qty), rate: cents(s.rate), amount: cents(s.amount) })),
      closing: arr(d.closingStock).map((s) => ({ id: String(s.id ?? ''), name: s.name ?? '', qty: gramsOf(s.qty), rate: cents(s.rate), amount: cents(s.amount) })),
      deliveries: arr(d.stockDeliveries).map((x) => ({ id: String(x.id ?? ''), customerId: x.customerId || null, product: x.product ?? '', qty: gramsOf(x.qty), date: x.date || '' })),
      stored: stored ? { revenue: stored.revenue, cos: stored.cos, profit: stored.profit } : null,
    };
  };
  const wk = val('chebel:weeks');
  if (P['chebel:weeks'] && P['chebel:weeks'].valid && wk !== null) { if (!Array.isArray(wk)) problems.push('chebel:weeks is not a list'); else wk.forEach((w, i) => { if (!w || !w.data) { problems.push(`week #${i + 1} has no data`); return; } m.weeks.push(norm(w.id, 'archived', w.data, w)); }); }
  m.weeks.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id < b.id ? -1 : 1));
  const dr = val('chebel:data'); if (dr && typeof dr === 'object') m.draft = norm(dr.id, 'draft', dr, null);
  m.customers = arr(val('chebel:customers')).map((c) => ({ id: String(c.id), name: c.name || '', code: c.code || '', address: c.address || '', terms: c.paymentTerms ?? null, holding: !!c.hasStockHolding, stockType: c.stockType || '', rollingNo: c.rollingNo ?? null, year: c.currentYear ?? null, opening: cents(c.openingBalance), notes: c.notes || '' }));
  m.payments = arr(val('chebel:payments')).map((p) => ({ id: String(p.id ?? ''), customerId: p.customerId ?? null, date: p.date || '', amount: cents(p.amount), method: p.method || '', reference: p.reference || '', notes: p.notes || '' }));
  m.creditLedger = arr(val('chebel:credit_ledger')).map((e) => ({ id: String(e.id ?? ''), client: e.client ?? '', amount: cents(e.amount), date: e.date || '', note: e.note || '' }));
  const cr = val('chebel:cash_register'); if (cr && typeof cr === 'object') { m.register.present = true; m.register.bankOpening = scaled(cr.bankOpening, 2); m.register.entries = arr(cr.entries).map((e) => ({ id: String(e.id ?? ''), type: e.type || '', amount: cents(e.amount), date: e.date || '', description: e.description || '', ref: e.ref || '', supplier: e.supplier || '' })); }
  const cf = val('chebel:cash_flow'); if (cf && typeof cf === 'object') m.cashFlow = cf;
  const me = val('chebel:monthly_expenses'); if (me && typeof me === 'object') for (const [mk, list] of Object.entries(me)) for (const e of arr(list)) m.expenses.push({ id: String(e.id ?? ''), month: mk, category: e.category || '', description: e.description || '', amount: cents(e.amount), date: e.date || '' });
  m.lists = val('chebel:lists') || {};
  const old = val('chebel_weekly_data_v1'); if (old !== undefined) m.olderFormat = { present: true, key: 'chebel_weekly_data_v1' };
  return m;
}

// ---- totals as the old app computes them (blank = zero), in integer cents ----
function weekTotals(w) {
  let cash = 0; let juice = 0; for (const d of DAYS) { cash += w.days[d].cash || 0; juice += w.days[d].juice || 0; }
  const cheque = w.cheque || 0; const credit = w.credit.reduce((s, e) => s + e.amount, 0); const purchases = w.purchases.reduce((s, p) => s + p.amount, 0);
  const opening = w.opening.reduce((s, x) => s + x.amount, 0); const closing = w.closing.reduce((s, x) => s + x.amount, 0);
  const revenue = cash + juice + cheque + credit; const cos = purchases + opening - closing;
  return { cash, juice, cheque, credit, revenue, purchases, opening, closing, cos, gross: revenue - cos };
}
function legacyTotals(model) {
  const T = { weeks: model.weeks.length, cash: 0, juice: 0, cheque: 0, credit: 0, revenue: 0, purchasesNet: 0, purchasesPositive: 0, purchaseCredits: 0, negativeLines: 0, creditEntries: 0, purchaseLines: 0, firstWeek: null, lastWeek: null, storedMismatch: 0 };
  for (const w of model.weeks) {
    const t = weekTotals(w); T.cash += t.cash; T.juice += t.juice; T.cheque += t.cheque; T.credit += t.credit; T.revenue += t.revenue; T.creditEntries += w.credit.length; T.purchaseLines += w.purchases.length;
    for (const p of w.purchases) { T.purchasesNet += p.amount; if (p.amount >= 0) T.purchasesPositive += p.amount; else { T.purchaseCredits += -p.amount; T.negativeLines++; } }
    if (!T.firstWeek || w.start < T.firstWeek) T.firstWeek = w.start; if (!T.lastWeek || w.end > T.lastWeek) T.lastWeek = w.end;
    if (w.stored && w.stored.revenue !== undefined && Math.abs(cents(w.stored.revenue) - t.revenue) > 1) T.storedMismatch++;
  }
  const bySupplier = {}; for (const w of model.weeks) for (const p of w.purchases) { const k = String(p.supplier).trim(); const r = bySupplier[k] || (bySupplier[k] = { lines: 0, net: 0 }); r.lines++; r.net += p.amount; }
  T.bySupplier = bySupplier;
  T.creditLedger = { count: model.creditLedger.length, total: model.creditLedger.reduce((s, e) => s + e.amount, 0) };
  T.expenses = { count: model.expenses.length, total: model.expenses.reduce((s, e) => s + e.amount, 0) };
  T.payments = { count: model.payments.length, total: model.payments.reduce((s, p) => s + p.amount, 0) };
  return T;
}

// ---- customers: names to profiles through approved aliases only ----
function customerNames(model) {
  const names = new Map();   // normalised -> { spellings:Set, entries:[...] }
  const add = (spell, kind, ref) => { const n = normName(spell); if (!n) return; const r = names.get(n) || { norm: n, spellings: new Set(), credit: 0, settled: 0, creditEntries: 0, settlements: 0, withId: 0, withoutId: 0 }; r.spellings.add(String(spell).trim().replace(/\s+/g, ' ')); if (kind === 'credit') { r.credit += ref.amount; r.creditEntries++; ref.customerId ? r.withId++ : r.withoutId++; } else { r.settled += ref.amount; r.settlements++; } names.set(n, r); };
  for (const w of [...model.weeks, ...(model.draft ? [model.draft] : [])]) for (const e of w.credit) add(e.client, 'credit', e);
  for (const s of model.creditLedger) add(s.client, 'settle', s);
  return names;
}
// Proposed aliases: spellings that differ only by case or spacing share one normalised name (spec 10.7). Anything else is never proposed as the same.
function proposeAliases(model) {
  const spell = new Map();   // normalised -> Set of exact spellings (case kept, spaces collapsed only for display)
  const see = (s) => { const n = normName(s); if (!n) return; const set = spell.get(n) || new Set(); set.add(String(s).trim()); spell.set(n, set); };
  for (const w of [...model.weeks, ...(model.draft ? [model.draft] : [])]) for (const e of w.credit) see(e.client); for (const s of model.creditLedger) see(s.client);
  return Array.from(spell.entries()).filter(([, set]) => set.size > 1).map(([norm, set]) => ({ norm, spellings: Array.from(set).sort() }));
}

// ---- irregularities (spec 10.5): each with its record ids; nothing is changed ----
function irregularities(model) {
  const out = []; const add = (code, text, ids) => { if (ids.length) out.push({ code, text, count: ids.length, ids: ids.slice(0, 50) }); };
  const weeks = model.weeks; const profileIds = new Set(model.customers.map((c) => c.id));
  add('WEEK_NOT_7_DAYS', 'Weeks that are not seven days long (kept as recorded)', weeks.filter((w) => { if (!w.start || !w.end) return false; const days = Math.round((Date.parse(w.end) - Date.parse(w.start)) / 86400000) + 1; return days !== 7; }).map((w) => w.id));
  const outside = []; for (const w of weeks) { for (const e of w.credit) if (e.date && w.start && (e.date < w.start || e.date > w.end)) outside.push(e.id); for (const p of w.purchases) if (p.date && w.start && (p.date < w.start || p.date > w.end)) outside.push(p.id); }
  add('DATED_OUTSIDE_WEEK', 'Credit entries or purchase lines dated outside their week (never redated)', outside);
  const noId = []; for (const w of weeks) for (const e of w.credit) if (!e.customerId) noId.push(e.id); add('CREDIT_WITHOUT_CUSTOMER_ID', 'Credit entries with a name and no customer id (listed for alias approval)', noId);
  add('ALIAS_PROPOSED', 'Names that differ only by case or spacing (proposed as one alias)', proposeAliases(model).map((a) => a.norm));
  const orphanIds = new Set(); for (const w of weeks) for (const e of w.credit) if (e.customerId && !profileIds.has(e.customerId)) orphanIds.add(e.customerId); for (const p of model.payments) if (p.customerId && !profileIds.has(p.customerId)) orphanIds.add(p.customerId);
  add('CUSTOMER_ID_WITHOUT_PROFILE', 'Customer ids with no profile (listed as unmatched, never settled by guess)', Array.from(orphanIds));
  const onStock = []; for (const w of weeks) for (const e of w.credit) if (e.delivery === 'on_stock') onStock.push(e.id); add('ON_STOCK_LINES', 'Credit lines marked on stock (imported as zero-value custody quantity, no revenue)', onStock);
  const neg = []; for (const w of weeks) for (const p of w.purchases) if (p.amount < 0) neg.push(p.id); add('NEGATIVE_PURCHASE_LINES', 'Negative purchase lines (credits; value only; kilograms never added or taken from received weight)', neg);
  const diff = []; for (const w of weeks) for (const p of w.purchases) if (!p.qtyBlank && !p.rateBlank && p.amount >= 0) { const calc = Math.round((p.qty * p.rate) / 1000); if (Math.abs(calc - p.amount) >= 1 && Math.abs(calc - p.amount) <= 1) diff.push(p.id); } add('AMOUNT_DIFFERS_FROM_QTY_TIMES_RATE', 'Purchase lines whose amount differs from kilograms times rate by a cent (imported as stored)', diff);
  const blanks = []; for (const w of weeks) for (const d of DAYS) { if (w.days[d].cash === null) blanks.push(`${w.id}:${d}:cash`); if (w.days[d].juice === null) blanks.push(`${w.id}:${d}:juice`); } add('BLANK_DAILY_VALUES', 'Blank daily values (stay blank in the snapshot; totals count them as zero as the old app did)', blanks);
  add('CHEQUE_FIGURE_NO_CUSTOMER', 'Weeks carrying a weekly cheque figure with no customer (stays unattributed)', weeks.filter((w) => w.cheque).map((w) => w.id));
  const cfIds = Object.keys(model.cashFlow || {}); add('SUPPLIER_PAYMENT_FIGURE_NO_SUPPLIER', 'Weekly supplier-payment figures with no supplier named (applied to no supplier)', cfIds);
  if (model.expenses.length) { const months = new Set(model.expenses.map((e) => e.month)); out.push({ code: 'EXPENSES_PARTIAL', text: `Monthly expenses exist for ${months.size} month(s) only; the legacy expense view is labelled incomplete`, count: months.size, ids: Array.from(months).sort() }); }
  const stale = weeks.filter((w) => w.stored && w.stored.profit !== undefined && /\d\.\d{4,}/.test(String(w.stored.profit))).map((w) => w.id); add('STORED_FLOAT_VALUES', 'Stored weekly figures with floating-point noise (kept as informational; the new app recomputes from lines)', stale);
  if (model.olderFormat) out.push({ code: 'OLDER_FORMAT_KEY', text: 'An older-format weekly record (chebel_weekly_data_v1) is present: stored and listed, not imported', count: 1, ids: ['chebel_weekly_data_v1'] });
  if (model.draft && (model.draft.credit.length || model.draft.purchases.length || model.draft.days.Mon.cash !== null)) out.push({ code: 'OPEN_DRAFT_WEEK', text: 'A draft week with entries is open in the old app (archive or discard it there before the final export)', count: 1, ids: [model.draft.id] });
  return out;
}

// stable id and hash for every record of the snapshot
const recordHash = (v) => hashOf(v);

__exports.cents = cents;
__exports.gramsOf = gramsOf;
__exports.normName = normName;
__exports.DAYS = DAYS;
__exports.recordHash = recordHash;
__exports.scaled = scaled;
__exports.parseLegacy = parseLegacy;
__exports.weekTotals = weekTotals;
__exports.legacyTotals = legacyTotals;
__exports.customerNames = customerNames;
__exports.proposeAliases = proposeAliases;
__exports.irregularities = irregularities;
};
__defs["app/parties.mjs"] = function (__exports) {
// Which control account a named customer or supplier belongs on. Azad, Dadai and Socovia have their own accounts (barter, Socovia-settled, Socovia payable);
// everyone else uses the general customer and supplier accounts. The same rule serves the Migration Centre and the "add a customer or supplier" screen.
const { normName } = __r("app/migration/legacy.mjs");
const specialOf = (name) => { const n = normName(name); return n.includes('azad') ? 'azad' : n.includes('dadai') ? 'dadai' : n.includes('socovia') ? 'socovia' : null; };
function controlFor(name, kinds) {
  const s = specialOf(name); const c = {};
  if (kinds.includes('customer')) c.customer = s === 'azad' ? '1210' : s === 'dadai' ? '1220' : '1200';
  if (kinds.includes('supplier')) c.supplier = s === 'azad' ? '2120' : s === 'dadai' ? '2130' : s === 'socovia' ? '2110' : '2100';
  return c;
}

__exports.specialOf = specialOf;
__exports.controlFor = controlFor;
};
__defs["app/entries.mjs"] = function (__exports) {
// Saved entries in plain words: what an entry is called, who it is with, how much, and how to put it back into its form for correcting.
// Read-only: nothing here posts anything. Every figure comes from the engine's own record of the entry.
const { centsToString, gramsToString } = __r("engine/money.mjs");

const LABEL = {
  R01: 'Cash sales', R02: 'Juice sales', R03: 'Cheque or transfer sale', R04: 'Credit sale', R16: 'Credit sale (Dadai)', R05: 'Customer payment', R06: 'Credit note to a customer', R07: 'Bad debt written off', R43: 'Opening balance corrected', R25: 'Regular bill reminder', R44: 'Year closed',
  R08: 'Meat placed into customer-owned stock', R09: 'Delivery from customer-owned stock', R51: 'Customer-owned stock adjustment', R10: 'Purchase', R17: 'Purchase (Dadai, through Socovia)', R13: 'Credit note from a supplier',
  R14: 'Payment to a supplier', R15: 'Azad offset', R50: 'Socovia statement: Dadai items confirmed', R18: 'Cash deposited to the bank', R21: 'Cheque cleared by the bank', R19: 'Cash taken from the bank', R22: 'Juice moved to the bank', R45: 'Juice moved to cash',
  R23: 'Bank charge or interest', R24: 'Expense', R26: 'Expense (bill to pay later)', R27: 'Bill paid', R28: 'Director put money in', R29: 'Personal withdrawal', R31: 'Director funds', R36: 'Stock count', R37: 'Stock written off',
  R38: 'Cash count', R32: 'Equipment bought', R33: 'Equipment wear for a month', R34: 'Loan received', R35: 'Loan repayment', R48: 'VAT return', R42: 'Opening balances', R46: 'Supplier invoice', R47: 'Invoice difference accepted',
};
// Which Save form puts an entry of this kind back for correcting.
const FORM_OF = { R01: 'takings', R02: 'takings', R03: 'cheque_sale', R04: 'credit_sale', R16: 'credit_sale', R05: 'customer_payment', R06: 'customer_credit_note', R08: 'credit_sale', R09: 'held_delivery', R10: 'purchase', R17: 'purchase',
  R13: 'supplier_credit', R14: 'supplier_payment', R15: 'azad_barter', R50: 'socovia_confirm', R18: 'cash_to_bank', R21: 'cheque_cleared', R19: 'bank_to_cash', R22: 'juice_to_bank', R45: 'juice_to_cash', R23: 'bank_item', R24: 'expense', R26: 'expense',
  R29: 'personal', R31: 'director_funds', R36: 'stock_count', R37: 'write_off', R38: 'cash_count', R32: 'equipment', R33: 'depreciation', R34: 'loan_received', R35: 'loan_repayment', R48: 'vat_settle' };

// Which Save form corrects this entry. Offals owed (a credit note typed in the weekly Purchases step) and a closing count with items have their own screens.
const formFor = (t) => { const i = t.input || {}; if (t.rule === 'R13' && i.kind === 'offals_owed') return 'offals_owed'; if (t.rule === 'R36' && Array.isArray(i.items)) return 'closing'; return FORM_OF[t.rule] || null; };
const c2 = (n) => (n === undefined || n === null ? '' : centsToString(n));
const g3 = (n) => (n === undefined || n === null ? '' : gramsToString(n));
const STOCK_FIELD = { '1300': 'beef', '1310': 'lamb', '1320': 'chicken', '1330': 'other' };

function amountOf(t) {
  const i = t.input || {}; const d = t.detail || {};
  if (t.rule === 'R36') return (d.rows || []).reduce((s, r) => s + r.counted, 0);
  if (t.rule === 'R04' || t.rule === 'R16' || t.rule === 'R08') return d.gross !== undefined ? d.gross : 0;
  if (t.rule === 'R10' || t.rule === 'R17') return d.total !== undefined ? d.total : 0;
  if (t.rule === 'R09') return 0;
  if (i.amount !== undefined) return i.amount; if (i.counted !== undefined) return i.counted; if (d.amount !== undefined) return d.amount; if (d.total !== undefined) return d.total; if (d.gross !== undefined) return d.gross;
  return 0;
}

function describe(E, t) {
  const i = t.input || {}; const pid = i.customer || i.supplier || i.party || (t.detail && t.detail.party) || null; const p = pid ? E.party(pid) : null;
  let title = LABEL[t.rule] || t.rule;
  if (t.rule === 'R24' && i.account) { const a = E.store.get('accounts', String(i.account)); if (a) title = `Expense: ${a.name}`; }
  if (t.rule === 'R13' && i.kind === 'offals_owed') title = 'Offals owed by a supplier';
  return { id: t.id, root: t.root_id, ref: t.ref, rule: t.rule, label: title, date: t.effective_date || t.date, entered_at: t.entered_at, party: pid, party_name: p ? p.name : '', amount: amountOf(t), status: t.status, version: t.version || 1, editable: !!formFor(t), form: formFor(t) };
}

const linesBack = (items) => (items || []).map((x) => ({ category: x.category || 'beef', cut: x.cut || x.description || '', kg: x.grams ? g3(x.grams) : '', rate: x.rate ? c2(x.rate) : '', amount: x.grams ? '' : c2(x.net), ...(x.carcass === 'half' ? { carcass: 'half', offals: x.offals } : {}) }));

// The values the form for this entry would have had, so the owner corrects what was typed rather than starting again.
// Where a payment was applied: what the owner chose, or else the first item it was applied to, so that correcting the payment keeps it there.
const firstTarget = (i) => i.apply_to || ((i.allocations || [])[0] ? ((i.allocations[0].sale || i.allocations[0].purchase || i.allocations[0].invoice) || '') : '');
function valuesOf(E, t) {
  const i = t.input || {}; const d = t.detail || {}; const date = i.date || t.date; const r = t.rule;
  const form = formFor(t); if (!form || form === 'closing') return null; let v;
  if (r === 'R01') v = { date, cash: c2(i.amount) }; else if (r === 'R02') v = { date, juice: c2(i.amount) }; else if (r === 'R03') v = { date, amount: c2(i.amount), ref: i.ref || '' };
  else if (r === 'R04' || r === 'R16' || r === 'R08') v = { date, customer: i.customer, lines: linesBack(d.items), ...(r === 'R08' ? { delivery: 'stock' } : {}) };
  else if (r === 'R05') v = { date, customer: i.customer, amount: c2(i.amount), method: i.method, cheque_ref: i.cheque_ref || '', apply_to: firstTarget(i) };
  else if (r === 'R06') v = { date, customer: i.customer, against: i.against, amount: c2(((i.lines || [])[0] || {}).amount), reason: i.reason || '' };
  else if (r === 'R10' || r === 'R17') v = { date, supplier: i.supplier, lines: linesBack(d.items), paid_method: i.paid ? i.paid.method : '', ...(i.invoice_number ? { invoice_number: i.invoice_number } : {}) };
  else if (r === 'R13') v = { date, supplier: i.supplier, amount: c2(i.amount), ref: i.ref || '', against: i.against || '', ...(i.item ? { item: i.item } : {}), ...(i.kg ? { kg: i.kg } : {}) };
  else if (r === 'R14') v = { date, supplier: i.supplier, amount: c2(i.amount), method: i.method, apply_to: firstTarget(i) };
  else if (r === 'R15') v = { date, amount: i.amount !== undefined ? c2(i.amount) : '' };
  else if (r === 'R50') v = { date, sales: i.sales || [], purchases: i.purchases || [] };
  else if (r === 'R18' || r === 'R19' || r === 'R45') v = { date, amount: c2(i.amount) };
  else if (r === 'R22') v = { date, amount: c2(i.amount), fee: i.fee ? c2(i.fee) : '' };
  else if (r === 'R23') v = { date, kind: i.kind, amount: c2(i.amount) };
  else if (r === 'R24') v = { date, account: i.account, amount: c2(i.amount), method: i.method, memo: i.memo || '' };
  else if (r === 'R26') v = { date, account: i.account, amount: c2(i.amount), method: 'later', creditor: i.creditor || '', memo: i.memo || '' };
  else if (r === 'R29') v = { date, amount: c2(i.amount), method: i.method, memo: i.memo || '' };
  else if (r === 'R31') v = { date, direction: i.direction, amount: c2(i.amount), method: i.method };
  else if (r === 'R34') v = { date, lender: i.lender || '', amount: c2(i.amount) };
  else if (r === 'R35') v = { date, loan: i.loan, principal: c2(i.principal), interest: c2(i.interest) };
  else if (r === 'R32') v = { date, name: (i.asset && i.asset.name) || '', amount: c2(i.amount), method: i.method || 'bank', life: String((i.asset && i.asset.life_months) || ''), residual: i.asset && i.asset.residual ? c2(i.asset.residual) : '' };
  else if (r === 'R33') v = { date, asset: i.asset, month: i.month };
  else if (r === 'R48') v = { date, kind: i.kind, amount: i.amount ? c2(i.amount) : '' };
  else if (r === 'R36') { v = { date }; for (const [a, cents] of Object.entries(i.counts || {})) v[STOCK_FIELD[a]] = c2(cents); }
  else if (r === 'R37') v = { date, account: i.account, amount: c2(i.amount), reason: i.reason };
  else if (r === 'R38') v = { date, counted: c2(i.counted), approve: false };
  else if (r === 'R09') v = { date, lot: i.lot, kg: g3(i.grams) };
  return { form, values: v };
}

// Every version of one entry, oldest first, so the owner can see what was changed or cancelled and why. Nothing is ever deleted.
function history(E, txnId) {
  const t = E.txn(txnId); const root = t.root_id;
  return E.store.filter('source_txns', (x) => x.root_id === root).sort((a, b) => (a.version || 1) - (b.version || 1)).map((x) => ({
    id: x.id, ref: x.ref, version: x.version || 1, status: x.status, entered_at: x.entered_at, reason: x.void_reason || null, at: x.voided_at || null, by: x.voided_by || null, ...describe(E, x),
  }));
}

__exports.LABEL = LABEL;
__exports.FORM_OF = FORM_OF;
__exports.formFor = formFor;
__exports.amountOf = amountOf;
__exports.describe = describe;
__exports.valuesOf = valuesOf;
__exports.history = history;
};
__defs["app/groups.mjs"] = function (__exports) {
// One physical delivery is saved as one step per placement it draws from, all with the same Save identifier. That identifier is what makes them ONE delivery on the screen and in the documents,
// and what lets the whole delivery be cancelled or repeated safely (0.7.0, F). A placement or an old entry that has no identifier is its own group.
const groupOf = (E, t, fallback) => { const k = t && t.idempotency_key ? String(t.idempotency_key) : ''; const i = k.indexOf(':'); return t && t.rule === 'R09' && i > 0 ? k.slice(0, i) : fallback; };
const deliveryParts = (E, txnId) => { const t = E.store.get('source_txns', txnId); if (!t || t.rule !== 'R09') return [txnId]; const g = groupOf(E, t, txnId); if (g === txnId) return [txnId]; return E.store.filter('source_txns', (x) => x.rule === 'R09' && x.status === 'posted' && groupOf(E, x, x.id) === g).map((x) => x.id).sort(); };

__exports.groupOf = groupOf;
__exports.deliveryParts = deliveryParts;
};
__defs["app/ops.mjs"] = function (__exports) {
// Everyday transactions as plain forms over the engine. A form is a list of fields (what the screen asks) and a builder (what the engine is told).
// Nothing here keeps a second set of figures: every posting goes through engine.post, every number shown comes from the engine.
// One Save intent has one key. A retry of the same intent replays the first result and never posts twice.
const { parseMoney, parseKg, todayMU, rs } = __r("app/fmt.mjs");
const { AppError } = __r("app/errors.mjs");
const { controlFor, specialOf } = __r("app/parties.mjs");
const { describe, valuesOf, history, FORM_OF, formFor } = __r("app/entries.mjs");
const { lineAmount } = __r("engine/money.mjs");
const { deliveryParts } = __r("app/groups.mjs");

const CATS = [{ value: 'beef', label: 'Beef' }, { value: 'lamb', label: 'Lamb' }, { value: 'chicken', label: 'Chicken' }, { value: 'other', label: 'Other' }];
const METHODS = { pay: [{ value: 'cash', label: 'Cash from the till' }, { value: 'bank', label: 'Bank' }, { value: 'juice', label: 'Juice' }], receive: [{ value: 'cash', label: 'Cash' }, { value: 'bank', label: 'Bank transfer' }, { value: 'juice', label: 'Juice' }, { value: 'cheque', label: 'Cheque' }] };
const NEEDS_ACCOUNT = { bad_debt: ['6920'] };
const f = (id, label, type, o = {}) => ({ id, label, type, required: true, ...o });
const date = (label = 'Date') => f('date', label, 'date', { default: 'today' });
const lines = (unit) => f('lines', unit === 'sale' ? 'What was sold' : 'What was delivered', 'lines', { categories: CATS });
const cents = (v) => parseMoney(v).cents; const grams = (v) => parseKg(v).grams;
// One line of what was sold or bought. Kilograms and a rate give the amount; an amount alone is also fine (a "Mix", chicken by the box).
// A typed amount that differs from kilograms x rate is kept as typed, with the weight written beside it. Offals are a value, never a weight.
const OFFALS_ITEM = /^offals?$/i; const HALF_WITH = /^1\/2\s+with\s+offals/i; const HALF_WITHOUT = /^1\/2\s+(no|without)\s+offals/i;
const has = (x) => x !== undefined && x !== null && String(x).trim() !== '';
const isHalfCut = (cut) => HALF_WITH.test(String(cut || '').trim()) || HALF_WITHOUT.test(String(cut || '').trim());
function lineInput(l, purchase) {
  const category = l.category || 'beef'; const cut = String(l.cut || '').trim(); const out = { category, ...(cut ? { cut } : {}) };
  const g = has(l.kg) ? grams(l.kg) : 0; const r = has(l.rate) ? cents(l.rate) : 0; const a = has(l.amount) ? cents(l.amount) : 0;
  if (purchase && category === 'beef' && isHalfCut(cut)) return { ...out, grams: g, rate: r, carcass: 'half', offals: HALF_WITH.test(cut) ? 'with' : 'without' };
  if (has(l.kg) && has(l.rate) && !OFFALS_ITEM.test(cut) && (!has(l.amount) || a === lineAmount(g, r))) return { ...out, grams: g, rate: r };
  const amount = has(l.amount) ? a : (has(l.kg) && has(l.rate) ? lineAmount(g, r) : 0);
  return { ...out, amount, ...(has(l.kg) ? { description: `${String(l.kg).trim()} kg${has(l.rate) ? ` at Rs ${String(l.rate).trim()}` : ''}${cut ? ` ${cut}` : ''}` } : {}) };
}
const lineInputs = (v, o = {}) => v.lines.map((l) => lineInput(l, !!o.purchase));
const lineProblem = (l, purchase, strict = false) => {
  const kgE = !has(l.kg), rtE = !has(l.rate), amE = !has(l.amount); const kgOk = kgE || (parseKg(l.kg).ok && parseKg(l.kg).grams > 0); const rtOk = rtE || (parseMoney(l.rate).ok && parseMoney(l.rate).cents > 0); const amOk = amE || (parseMoney(l.amount).ok && parseMoney(l.amount).cents > 0);
  if (!kgOk) return 'Enter the kilograms as a number such as 12 or 12.350'; if (!rtOk) return 'Enter the price per kilogram as a number'; if (!amOk) return 'Enter the amount as a number more than zero';
  if (purchase && (l.category || 'beef') === 'beef' && isHalfCut(l.cut) && (kgE || rtE)) return 'A half carcass needs its weight and its price per kilogram';
  if (strict && (kgE || rtE)) return 'Customer-owned stock needs the kilograms and the price per kilogram of each cut';
  if (amE && (kgE || rtE)) return 'Enter the amount, or both the kilograms and the price per kilogram';
  return null;
};

const FORMS = {
  takings: { title: 'Daily takings', group: 'Takings', help: 'Cash, Juice and cheque takings for one day. Leave a box empty if there was none. A day that is already saved is shown as it stands; only what you change is saved.', fields: [date(), f('cash', 'Cash sales', 'money', { required: false }), f('juice', 'Juice sales', 'money', { required: false }), f('cheque', 'Cheque sales', 'money', { required: false }), f('cheque_ref', 'Cheque number', 'text', { required: false, showIf: 'cheque' })],
    anyOf: ['cash', 'juice', 'cheque'], steps: (v, c) => c.ops.takingsSteps(v) },
  credit_sale: { title: 'Credit sale', group: 'Sales', help: 'Meat sold on account to a named customer.', fields: [date(), f('customer', 'Customer', 'customer'), f('delivery', 'Delivery status', 'choice', { required: false, options: [{ value: '', label: 'Delivered' }, { value: 'stock', label: 'On Stock (Dry Aged)' }], when: (v, ops) => ops.holdsStock(v.customer) }), lines('sale')],
    build: (v, c) => [{ rule: v.delivery === 'stock' && c.ops.holdsStock(v.customer) ? 'R08' : (c.ops.isDadai(v.customer) ? 'R16' : 'R04'), input: { date: v.date, customer: v.customer, lines: lineInputs(v) } }] },
  customer_payment: { title: 'Customer payment', group: 'Sales', help: 'Money received from a customer. It is applied to the oldest unpaid item first, starting with any balance brought forward. You can choose a particular sale instead.', fields: [date(), f('customer', 'Customer', 'customer'), f('amount', 'Amount received', 'money'), f('method', 'Received by', 'choice', { options: METHODS.receive, default: 'bank' }), f('cheque_ref', 'Cheque number', 'text', { required: false, showIf: 'method=cheque' }), f('reference', 'Bank or payment reference', 'text', { required: false, showIf: 'method=bank' }), f('apply_to', 'Apply to', 'apply_to', { required: false, of: 'customer' })],
    build: (v, c) => [{ rule: 'R05', input: { date: v.date, customer: v.customer, amount: cents(v.amount), method: v.method, ...(v.cheque_ref ? { cheque_ref: v.cheque_ref } : {}), ...(v.reference ? { reference: String(v.reference).trim().slice(0, 60) } : {}), ...(v.apply_to ? { apply_to: v.apply_to } : {}), allocations: c.ops.allocateOldest(v.customer, cents(v.amount), 'customer', v.apply_to || null) } }] },
  customer_credit_note: { title: 'Credit note to a customer', group: 'Sales', help: 'A return or an allowance on an earlier sale.', fields: [date(), f('customer', 'Customer', 'customer'), f('against', 'Which sale', 'open_item', { of: 'customer' }), f('amount', 'Credit amount', 'money'), f('reason', 'Reason', 'text')],
    build: (v) => [{ rule: 'R06', input: { date: v.date, customer: v.customer, against: v.against, lines: [{ amount: cents(v.amount) }], reason: v.reason } }] },
  purchase: { title: 'Purchase from a supplier', group: 'Purchases', help: 'Meat delivered by a supplier. Paying now is optional; an unpaid purchase stays owed.', fields: [date('Delivery date'), f('supplier', 'Supplier', 'supplier'), lines('purchase'), f('invoice_number', 'Invoice or reference number (optional)', 'text', { required: false }), f('paid_method', 'Paid now by', 'choice', { required: false, options: [{ value: '', label: 'Not paid yet' }, ...METHODS.pay] })],
    build: (v, c) => [{ rule: c.ops.isDadaiSupplier(v.supplier) ? 'R17' : 'R10', input: { date: v.date, supplier: v.supplier, lines: lineInputs(v, { purchase: true }), ...(has(v.invoice_number) ? { invoice_number: String(v.invoice_number).trim() } : {}), ...(v.paid_method ? { paid: { method: v.paid_method } } : {}) } }] },
  offals_owed: { title: 'Offals Owed (Credit Note)', group: 'Purchases', help: 'The supplier\'s credit note for offals owed on a half carcass. If the offals were already deducted when the carcass was entered, choose that carcass: the credit note only confirms it and nothing is deducted a second time.', fields: [date(), f('supplier', 'Supplier', 'supplier'), f('entitlement', 'Which carcass', 'offals_entitlement', { required: false }), f('amount', 'Value on the credit note', 'money'), f('ref', 'Credit note number (optional)', 'text', { required: false }), f('item', 'Item', 'text', { required: false }), f('kg', 'Weight in kg (optional)', 'kg', { required: false })],
    special: (ops, v, o) => ops.offalsCreditNote(v, o),
    build: (v) => [{ rule: 'R13', input: { date: v.date, supplier: v.supplier, amount: cents(v.amount), ref: has(v.ref) ? String(v.ref).trim() : `Offals owed ${v.date}`, kind: 'offals_owed', ...(has(v.item) ? { item: String(v.item).trim() } : {}), ...(has(v.kg) ? { kg: String(v.kg).trim() } : {}) } }] },
  cheque_sale: { title: 'Cheque / Bank Transfer', group: 'Takings', help: 'A customer paid for a sale by cheque or bank transfer.', fields: [date(), f('amount', 'Amount', 'money'), f('ref', 'Cheque or transfer reference (optional)', 'text', { required: false })],
    build: (v) => [{ rule: 'R03', input: { date: v.date, amount: cents(v.amount), ...(has(v.ref) ? { ref: String(v.ref).trim() } : {}) } }] },
  supplier_payment: { title: 'Pay a supplier', group: 'Purchases', help: 'A payment to a supplier. It is applied to the oldest unpaid item first, starting with any balance brought forward. You can choose a particular purchase or invoice instead.', fields: [date(), f('supplier', 'Supplier', 'supplier'), f('amount', 'Amount paid', 'money'), f('method', 'Paid from', 'choice', { options: METHODS.pay, default: 'bank' }), f('apply_to', 'Apply to', 'apply_to', { required: false, of: 'supplier' })],
    build: (v, c) => [{ rule: 'R14', input: { date: v.date, supplier: v.supplier, amount: cents(v.amount), method: v.method, ...(v.apply_to ? { apply_to: v.apply_to } : {}), allocations: c.ops.allocateOldest(v.supplier, cents(v.amount), 'supplier', v.apply_to || null) } }] },
  supplier_credit: { title: 'Credit note from a supplier', group: 'Purchases', help: 'A credit or return from a supplier.', fields: [date(), f('supplier', 'Supplier', 'supplier'), f('amount', 'Credit amount', 'money'), f('ref', 'Credit note number', 'text'), f('against', 'Which purchase', 'open_item', { of: 'supplier', required: false })],
    build: (v) => [{ rule: 'R13', input: { date: v.date, supplier: v.supplier, amount: cents(v.amount), ...(v.ref ? { ref: v.ref } : {}), ...(v.against ? { against: v.against } : {}) } }] },
  supplier_invoice: { title: 'Supplier invoice', group: 'Purchases', help: 'Match the invoice to the deliveries it covers. This posts nothing by itself: it records which deliveries the invoice is for, and any difference is accepted separately.', fields: [date('Date entered'), f('supplier', 'Supplier', 'supplier'), f('number', 'Invoice number', 'text'), f('invoice_date', 'Date printed on the invoice', 'date', { required: false, default: '' }),
    f('purchases', 'Deliveries covered', 'invoice_deliveries', { showIf: 'supplier', requiredMessage: 'Tick the deliveries this invoice covers' }),
    f('net_choice', 'Does the printed amount already take the credit note off?', 'choice', { when: (v, ops) => ops.selectedCredits(v) > 0, requiredMessage: 'Choose one. This is what stops the credit note being taken off twice.', options: [{ value: '', label: 'Choose…' }, { value: 'gross', label: 'No: the printed amount is before the credit note (gross)' }, { value: 'net', label: 'Yes: the printed amount is already after the credit note (net)' }], default: '' })],
    build: (v, c) => [{ rule: 'R46', input: { date: v.date, supplier: v.supplier, number: String(v.number).trim(), ...(v.invoice_date ? { invoice_date: v.invoice_date } : {}), purchases: c.ops.invoiceAmounts(v) } }] },
  expense: { title: 'Expense', group: 'Expenses', help: 'A bill paid now, or recorded to pay later.', fields: [date(), f('account', 'Type of expense', 'expense_account'), f('amount', 'Amount', 'money'), f('method', 'Paid from', 'choice', { options: [{ value: 'later', label: 'Not paid yet (a bill)' }, ...METHODS.pay], default: 'cash' }), f('creditor', 'Owed to', 'text', { required: false, showIf: 'method=later' }), f('memo', 'Note', 'text', { required: false }), f('commitment', 'Regular bill', 'hidden', { required: false })],
    build: (v) => (v.method === 'later' ? [{ rule: 'R26', input: { date: v.date, account: v.account, amount: cents(v.amount), creditor: v.creditor || 'Creditor', memo: v.memo || undefined, ...(v.commitment ? { commitment: String(v.commitment) } : {}) } }] : [{ rule: 'R24', input: { date: v.date, account: v.account, amount: cents(v.amount), method: v.method, memo: v.memo || undefined, ...(v.commitment ? { commitment: String(v.commitment) } : {}) } }]) },
  personal: { title: 'Personal withdrawal', group: 'Director', help: "Money taken for personal use. It goes to the director's account, not to expenses.", fields: [date(), f('amount', 'Amount', 'money'), f('method', 'Taken from', 'choice', { options: METHODS.pay, default: 'cash' }), f('memo', 'Note', 'text', { required: false })], build: (v) => [{ rule: 'R29', input: { date: v.date, amount: cents(v.amount), method: v.method, memo: v.memo || undefined } }] },
  director_funds: { title: 'Director puts in or repays', group: 'Director', help: 'Money the director introduces to the business, or repays to it.', fields: [date(), f('direction', 'What happened', 'choice', { options: [{ value: 'introduce', label: 'Director put money in' }, { value: 'repay', label: 'Director repaid the business' }], default: 'introduce' }), f('amount', 'Amount', 'money'), f('method', 'Through', 'choice', { options: [{ value: 'bank', label: 'Bank' }, { value: 'cash', label: 'Cash' }], default: 'bank' })], build: (v) => [{ rule: 'R31', input: { date: v.date, direction: v.direction, amount: cents(v.amount), method: v.method } }] },
  loan_received: { title: 'Loan received', group: 'Loans, equipment, VAT', help: 'Money borrowed from a lender and paid into the bank.', fields: [date(), f('lender', 'Lender', 'text'), f('amount', 'Amount borrowed', 'money')], build: (v) => [{ rule: 'R34', input: { date: v.date, lender: v.lender, amount: cents(v.amount) } }] },
  loan_repayment: { title: 'Loan repayment', group: 'Loans, equipment, VAT', help: 'Take the two amounts from the lender statement: the part that reduces the loan, and the interest.', fields: [date(), f('loan', 'Which loan', 'loan'), f('principal', 'Part that reduces the loan', 'money'), f('interest', 'Interest', 'money', { allowZero: true })], build: (v) => [{ rule: 'R35', input: { date: v.date, loan: v.loan, principal: cents(v.principal), interest: cents(v.interest || '0') } }] },
  equipment: { title: 'Equipment bought', group: 'Loans, equipment, VAT', help: 'Something that lasts for years (a fridge, a scale). It is not an expense when bought; its cost is spread over its life.', fields: [date(), f('name', 'What was bought', 'text'), f('amount', 'Cost', 'money'), f('method', 'Paid from', 'choice', { options: METHODS.pay, default: 'bank' }), f('life', 'Useful life in months (for example 60 for five years)', 'text'), f('residual', 'Value at the end (optional)', 'money', { required: false, allowZero: true })], build: (v) => [{ rule: 'R32', input: { date: v.date, account: '1500', amount: cents(v.amount), method: v.method, asset: { name: v.name, life_months: Number(v.life), residual: v.residual ? cents(v.residual) : 0 } } }] },
  depreciation: { title: 'Equipment: this month\'s wear', group: 'Loans, equipment, VAT', help: 'Spreads the cost of one piece of equipment over its life, one month at a time.', fields: [date(), f('asset', 'Which equipment', 'asset'), f('month', 'For the month', 'month', { default: 'thisMonth' })], build: (v) => [{ rule: 'R33', input: { date: v.date, asset: v.asset, month: v.month } }] },
  vat_settle: { title: 'VAT return', group: 'Loans, equipment, VAT', help: 'Offset VAT paid on purchases against VAT charged on sales, pay what is due, or record a refund.', fields: [date(), f('kind', 'What happened', 'choice', { options: [{ value: 'offset', label: 'Set VAT paid against VAT charged' }, { value: 'payment', label: 'Paid VAT to the tax office' }, { value: 'refund', label: 'VAT refund received' }], default: 'offset' }), f('amount', 'Amount (leave empty for the most that applies)', 'money', { required: false })], build: (v) => [{ rule: 'R48', input: { date: v.date, kind: v.kind, amount: v.amount ? cents(v.amount) : undefined, bank_account: undefined } }] },
  cash_to_bank: { title: 'Cash deposited to the bank', group: 'Cash and bank', fields: [date(), f('amount', 'Amount deposited', 'money')], build: (v) => [{ rule: 'R18', input: { date: v.date, amount: cents(v.amount) } }] },
  bank_to_cash: { title: 'Cash taken from the bank', group: 'Cash and bank', fields: [date(), f('amount', 'Amount withdrawn', 'money')], build: (v) => [{ rule: 'R19', input: { date: v.date, amount: cents(v.amount) } }] },
  juice_to_bank: { title: 'Juice moved to the bank', group: 'Juice', help: 'Juice money reaches the bank only by this transfer.', fields: [date(), f('amount', 'Amount moved', 'money'), f('fee', 'Fee charged', 'money', { required: false })], build: (v) => [{ rule: 'R22', input: { date: v.date, amount: cents(v.amount), ...(v.fee ? { fee: cents(v.fee) } : {}) } }] },
  juice_to_cash: { title: 'Juice moved to cash', group: 'Juice', fields: [date(), f('amount', 'Amount moved', 'money')], build: (v) => [{ rule: 'R45', input: { date: v.date, amount: cents(v.amount) } }] },
  cheque_cleared: { title: 'Cheque cleared by the bank', group: 'Cash and bank', help: 'A cheque from a customer has been paid by the bank. The money moves from "cheques not yet cleared" into the bank. It is not a sale: the sale was recorded when the cheque was received. If you cancel this entry the cheque goes back to waiting.', fields: [date('Date the bank cleared it'), f('cheque', 'Which cheque', 'cheque')], build: (v) => [{ rule: 'R21', input: { date: v.date, cheque: v.cheque } }] },
  bank_item: { title: 'Bank charge or interest', group: 'Cash and bank', fields: [date(), f('kind', 'What it is', 'choice', { options: [{ value: 'charge', label: 'Bank charge' }, { value: 'interest', label: 'Interest received' }], default: 'charge' }), f('amount', 'Amount', 'money')], build: (v) => [{ rule: 'R23', input: { date: v.date, kind: v.kind, amount: cents(v.amount) } }] },
  stock_count: { title: 'Stock count', group: 'Stock', help: 'The value of the stock you counted. Leave a type empty if you did not count it. Zero is a real count: it means none was left.', fields: [date('Count date'), f('beef', 'Beef stock value', 'money', { required: false, allowZero: true }), f('lamb', 'Lamb stock value', 'money', { required: false, allowZero: true }), f('chicken', 'Chicken stock value', 'money', { required: false, allowZero: true }), f('other', 'Other stock value', 'money', { required: false, allowZero: true })], anyOf: ['beef', 'lamb', 'chicken', 'other'],
    build: (v) => [{ rule: 'R36', input: { date: v.date, counts: Object.fromEntries([['beef', '1300'], ['lamb', '1310'], ['chicken', '1320'], ['other', '1330']].filter(([k]) => v[k] !== undefined && v[k] !== '').map(([k, a]) => [a, cents(v[k])])) } }] },
  write_off: { title: 'Stock written off', group: 'Stock', help: 'Spoilt or lost stock.', fields: [date(), f('account', 'Which stock', 'choice', { options: [{ value: '1300', label: 'Beef' }, { value: '1310', label: 'Lamb' }, { value: '1320', label: 'Chicken' }, { value: '1330', label: 'Other' }], default: '1300' }), f('amount', 'Value lost', 'money'), f('reason', 'Reason', 'text')], build: (v) => [{ rule: 'R37', input: { date: v.date, account: v.account, amount: cents(v.amount), reason: v.reason } }] },
  cash_count: { title: 'Cash count', group: 'Cash and bank', help: 'The cash you counted in the till. A difference is recorded as cash over or short, and needs your approval.', fields: [date('Count date'), f('counted', 'Cash counted', 'money'), f('approve', 'I approve recording any difference', 'approve')], build: (v) => [{ rule: 'R38', input: { date: v.date, counted: cents(v.counted) }, opts: { approval: true } }] },
  bad_debt: { title: 'Write off a bad debt', group: 'Sales', help: 'A customer who will not pay. It needs your approval, it is recorded as an expense on the day you choose, and the customer\'s balance goes down by that amount. It is kept in the history and can be cancelled.', fields: [date(), f('customer', 'Customer', 'customer'), f('amount', 'Amount written off', 'money'), f('reason', 'Reason', 'text'), f('approve', 'I approve writing this off', 'approve')],
    build: (v) => [{ rule: 'R07', input: { date: v.date, customer: v.customer, amount: cents(v.amount), reason: String(v.reason).trim() }, opts: { approval: true } }] },
  opening_amend: { title: 'Correct an opening balance', group: 'Opening balances', help: 'Use this only when a customer or supplier balance brought from the old app was wrong. It changes what they owed at the start, not your profit. It needs your approval and a reason, and stays in the history.', fields: [date('Date of the correction'), f('kind', 'Whose balance', 'choice', { options: [{ value: 'customer', label: 'A customer' }, { value: 'supplier', label: 'A supplier' }], default: 'customer' }), f('customer', 'Customer', 'customer', { showIf: 'kind=customer' }), f('supplier', 'Supplier', 'supplier', { showIf: 'kind=supplier' }), f('direction', 'The balance should be', 'choice', { options: [{ value: 'more', label: 'More than the app shows' }, { value: 'less', label: 'Less than the app shows' }], default: 'more' }), f('amount', 'By how much', 'money'), f('reason', 'Reason', 'text'), f('approve', 'I approve this correction', 'approve')],
    build: (v, c) => { const kind = v.kind === 'supplier' ? 'supplier' : 'customer'; const party = kind === 'supplier' ? v.supplier : v.customer; const account = String(c.ops.engine.partyControl(party, kind)); const more = v.direction !== 'less'; const side = kind === 'customer' ? (more ? 'D' : 'C') : (more ? 'C' : 'D'); return [{ rule: 'R43', input: { date: v.date, account, party, amount: cents(v.amount), side, reason: String(v.reason).trim() }, opts: { approval: true } }]; } },
  azad_barter: { title: 'Azad: offset beef against chicken', group: 'Azad', help: 'Offsets what Azad owes for beef against what the business owes him for chicken. Leave the amount empty to offset as much as both sides allow.', fields: [date(), f('amount', 'Amount to offset', 'money', { required: false })], build: (v, c) => [{ rule: 'R15', input: { date: v.date, party: c.ops.azadId(), ...(v.amount ? { amount: cents(v.amount) } : {}) } }] },
  socovia_confirm: { title: 'Socovia statement: confirm Dadai items', group: 'Socovia', help: "When Socovia's invoice or statement confirms Dadai's sales and purchases.", fields: [date(), f('sales', 'Dadai sales confirmed', 'open_items', { of: 'dadai_sales', required: false }), f('purchases', 'Dadai purchases confirmed', 'open_items', { of: 'dadai_purchases', required: false })], anyOf: ['sales', 'purchases'],
    build: (v, c) => [{ rule: 'R50', input: { date: v.date, supplier: c.ops.partyId('socovia'), dadai: c.ops.partyId('dadai'), sales: v.sales || [], purchases: v.purchases || [] } }] },
  held_placement: { title: 'Meat placed into customer-owned stock', group: 'Customer-owned stock', help: 'New meat placed into dry-ageing for a customer.', fields: [date(), f('customer', 'Customer', 'customer'), lines('sale')], build: (v) => [{ rule: 'R08', input: { date: v.date, customer: v.customer, lines: lineInputs(v) } }] },
  held_delivery: { title: 'Delivery from customer-owned stock', group: 'Customer-owned stock', fields: [date(), f('lot', 'Which stock', 'lot'), f('kg', 'Kilograms delivered', 'kg')], build: (v) => [{ rule: 'R09', input: { date: v.date, lot: v.lot, grams: grams(v.kg) } }] },
};

const NEG = { NEGATIVE_CASH_FUNDS: '1000', NEGATIVE_JUICE_FUNDS: '1150', NEGATIVE_BANK_FUNDS: null };

class Ops {
  constructor({ engine, clock = () => new Date().toISOString(), actor = 'owner', lists = null }) { this.engine = engine; this.clock = clock; this.actor = actor; this.lists = lists; }
  // A customer who has meat held for them (dry-ageing): the owner marked them so, or meat is already held in their name.
  // What a customer is set up for (0.7.0, D). A customer with no choice recorded is an ordinary credit customer, EXCEPT one who already has meat held for them, or who is also a supplier (Azad: beef set off against chicken):
  // those keep formal invoices (and the stock section), so nothing the owner already relies on disappears when the app is updated.
  customerCaps(id) { const stock = this.holdsStock(id); const rec = this.lists && this.lists.capsRecord ? this.lists.capsRecord(id) : null; if (rec) return { invoicing: !!rec.invoicing, stock: stock || !!rec.stock, stock_section: !!rec.stock_section && (stock || !!rec.stock), explicit: true, locked_stock: this.engine.store.all('custody_lots').some((l) => l.customer === id) }; const party = this.engine.party(id); const both = !!party && party.kinds.includes('customer') && party.kinds.includes('supplier'); return { invoicing: stock || both, stock, stock_section: stock, explicit: false, locked_stock: this.engine.store.all('custody_lots').some((l) => l.customer === id) }; }
  holdsStock(id) { return !!id && ((!!this.lists && this.lists.holds(id)) || this.engine.store.all('custody_lots').some((l) => l.customer === id)); }
  today() { return todayMU(new Date(this.clock())); }
  // Add a customer or supplier. Azad is both (barter), Dadai is settled through Socovia, Socovia has its own payable account.
  async createParty({ name, kinds }) {
    const n = String(name || '').trim(); if (!n) throw new AppError('NAME_REQUIRED', 'Enter a name.'); const k = (kinds || []).filter((x) => ['customer', 'supplier'].includes(x)); if (!k.length) throw new AppError('KIND_REQUIRED', 'Choose customer, supplier or both.');
    const kinds2 = specialOf(n) === 'azad' ? ['customer', 'supplier'] : k;
    try { return await this.engine.parties.create({ name: n, kinds: kinds2, control: controlFor(n, kinds2), actor: this.actor }); }
    catch (e) { if (e && e.code === 'DUPLICATE_PARTY') throw new AppError('DUPLICATE_PARTY', e.message, e.details); throw e; }
  }
  // ---- lookups for the pickers ----
  parties(kind) { return this.engine.parties.list().filter((p) => p.active && p.kinds.includes(kind)).sort((a, b) => a.name.localeCompare(b.name)); }
  partyId(word) { const p = this.engine.parties.list().find((x) => x.name.toLowerCase().includes(word)); return p ? p.id : undefined; }
  azadId() { return this.partyId('azad'); }
  isDadai(id) { return this.engine.partyControl(id, 'customer') === '1220'; }
  loans() { const E = this.engine; return E.store.all('loans').filter((l) => { const t = E.store.get('source_txns', l.txn_id); return t && t.status === 'posted'; }).map((l) => ({ id: l.id, lender: l.lender || 'Lender', principal: l.principal, repaid: E.loanRepaid(l.id), outstanding: E.loanOutstanding(l.id) })); }
  assets() { const E = this.engine; return E.store.all('fixed_assets').filter((a) => { const t = E.store.get('source_txns', a.txn_id); return t && t.status === 'posted'; }).map((a) => { const done = E._depreciationDone(a.id); return { id: a.id, name: a.name, cost: a.cost, residual: a.residual || 0, life_months: a.life_months, in_service: a.in_service, depreciated: done, book_value: a.cost - done }; }); }
  // Cheques received and not yet cleared by the bank, oldest first. They are not bank funds until the bank has paid them.
  awaitingCheques() { const E = this.engine; return E.store.filter('cheques', (c) => c.status === 'awaiting').map((c) => { const who = c.customer ? (E.store.get('parties', c.customer) || {}).name : ''; return { id: c.id, amount: c.amount, ref: c.ref || '', received: c.received, customer: who || '' }; }).sort((a, b) => (a.received < b.received ? -1 : a.received > b.received ? 1 : a.id < b.id ? -1 : 1)); }
  expenseAccounts() { return this.engine.store.all('accounts').filter((a) => a.active && a.tag === 'expense').map((a) => ({ value: a.code, label: a.name })); }
  // The open (unpaid) items of one party, oldest first: what a payment is applied to.
  openItems(partyId, kind) {
    const E = this.engine; const out = [];
    if (kind === 'supplier') { for (const it of E.suppliers.openItems(partyId)) if (it.open > 0) { const t = it.type === 'purchase' ? E.txn(it.id) : null; out.push({ type: it.type, id: it.id, ref: it.ref || it.number, open: it.open, date: t ? t.delivery_date || t.effective_date : (E.invoice(it.id) || {}).date || '' }); } }
    else for (const t of E.store.all('source_txns')) { if (t.status !== 'posted') continue; const o = t.detail && t.detail.open; if (!o || o.party !== partyId || o.kind !== 'customer') continue; const open = E.openAmount(t.root_id); if (open > 0) out.push({ type: 'sale', id: t.root_id, ref: t.ref, open, date: t.effective_date || t.date || '' }); }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ref < b.ref ? -1 : 1));
  }
  // Everything a customer still owes, or a supplier is still owed, as the screens list it: the balance brought forward from the opening position first (it is the oldest),
  // then the open sales (or purchases and invoices) by date. The balance brought forward is what the ledger holds that no open item explains, so the items always add up to the
  // balance. Money received beyond what is owed is shown apart as a credit not yet applied, never mixed into the items. The ledger and the engine's own open items are not changed.
  // A bad-debt write-off (R07) lowers the customer's balance but names no sale, so the engine's own open items do not move. The write-off is allocated here to the oldest open items first,
  // exactly as a payment would be, so that a sale written off in part shows what is left of it and the items still add up to the balance (0.7.1, C04). A write-off is never shown as money received
  // and never as credit not yet applied. Nothing is posted and the engine is not changed; cancelling the write-off simply removes its share.
  writtenOffTotal(partyId) { return this.engine.store.filter('source_txns', (t) => t.status === 'posted' && t.rule === 'R07' && t.input.customer === partyId).reduce((n, t) => n + t.input.amount, 0); }
  _plan(partyId, kind) {
    const E = this.engine; const control = E.partyControl(partyId, kind); const raw = E.partyBalance(partyId, control); const balance = (kind === 'supplier' ? -raw : raw) || 0; const W = kind === 'customer' ? this.writtenOffTotal(partyId) : 0;
    const real = this.openItems(partyId, kind); const itemised = real.reduce((n, i) => n + i.open, 0); const rest0 = (balance + W) - itemised; const items0 = real.map((i) => ({ ...i })); let unapplied0 = 0;
    if (rest0 > 0) { const opening = this.hasOpening(partyId, control); items0.unshift({ type: opening ? 'opening' : 'other', id: opening ? 'opening' : 'other', ref: opening ? 'Balance brought forward' : 'Other balance (not itemised)', open: rest0, date: opening ? E.settings.cutoff || '' : '', derived: true }); } else unapplied0 = -rest0 || 0;
    let left = W; const items = []; const shares = new Map(); for (const it of items0) { const take = Math.min(left, it.open); left -= take; if (take) shares.set(it.id, take); items.push({ ...it, open: it.open - take, written_off: take }); }
    return { balance, written_off: W, items, shares, unapplied: unapplied0 + left };
  }
  // How much of each open item the write-offs settled: item id (a sale's root, or 'opening') to cents.
  writeOffShares(partyId) { return this._plan(partyId, 'customer').shares; }
  accountItems(partyId, kind) {
    const pl = this._plan(partyId, kind); const balance = pl.balance; const items = pl.items.filter((i) => i.open > 0); const unapplied = pl.unapplied; const carried = items.filter((i) => i.derived).reduce((n, i) => n + i.open, 0);
    return { balance, items, carried_forward: carried, unapplied_credit: unapplied, reconciles: items.reduce((n, i) => n + i.open, 0) - unapplied === balance };
  }
  // Does this party have an opening position (the migration's opening entry or a later opening amendment) on this control account?
  hasOpening(partyId, control) {
    const E = this.engine; for (const t of E.store.all('source_txns')) { if (t.status !== 'posted' || (t.rule !== 'R42' && t.rule !== 'R43')) continue; for (const jid of t.journal_ids) for (const l of E.linesOf(jid)) if (l.party === partyId && l.account === String(control)) return true; }
    return false;
  }
  // A payment is applied to the oldest item first. The balance brought forward is the oldest, and it has no entry of its own in the engine, so what is applied to it is simply
  // not allocated to any sale (the engine keeps it as received but not yet allocated). A particular item can be chosen instead; whatever is left over then goes oldest first.
  allocateOldest(partyId, amount, kind, applyTo = null) {
    let left = amount; const out = []; const all = this.accountItems(partyId, kind).items; const pick = applyTo && applyTo !== 'opening' ? all.find((i) => i.id === applyTo && !i.derived) : null;
    const order = pick ? [pick, ...all.filter((i) => i !== pick)] : all;
    for (const it of order) {
      if (left <= 0) break; const a = Math.min(left, it.open);
      if (it.derived) { if (it.type === 'opening') left -= a; continue; }   // applied to the balance brought forward: nothing to link
      out.push(kind === 'supplier' ? (it.type === 'invoice' ? { invoice: it.id, amount: a } : { purchase: it.id, amount: a }) : { sale: it.id, amount: a }); left -= a;
    }
    if (applyTo && applyTo !== 'opening' && !pick) out.pickMissing = true;   // the item the owner chose is no longer open: the caller says so
    return out;
  }
  // ---- offals owed on half carcasses ----
  // Each half carcass entered "without offals" creates ONE entitlement, worked out from the tariff and (unless deferred) deducted from the supplier at once. A credit note that
  // arrives later is only the supplier's confirmation of that entitlement: it must never deduct the same offals again. Entitlements not yet confirmed are listed here.
  offalsPending(supplier) {
    const E = this.engine; const done = this.lists ? this.lists.offalsConfirmed() : {};
    return E.store.filter('offals_entitlements', (e) => e.supplier === supplier && e.kind === 'owed' && ['deducted', 'open'].includes(e.status) && !done[e.id]).map((e) => { const t = E.store.get('source_txns', e.purchase_txn); const now = E.entitlementNow(e); return { id: e.id, status: e.status, value: now.value, grams: e.weight_g, date: t ? t.delivery_date : '', ref: t ? t.ref : '' }; }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0));
  }
  offalsState(entId) { const E = this.engine; const e = E.store.get('offals_entitlements', entId); if (!e) return null; const c = this.lists ? this.lists.offalsConfirmed()[entId] : null; return { id: e.id, kind: e.kind, status: e.status, value: e.kind === 'owed' ? E.entitlementNow(e).value : e.value, confirmed: c || null }; }
  async offalsCreditNote(v, { intent, confirm = [] } = {}) {
    if (!v.entitlement) return null;   // not tied to a carcass: an ordinary credit note, saved by the form's normal path
    const E = this.engine; const ent = E.store.get('offals_entitlements', v.entitlement);
    if (!ent || ent.supplier !== v.supplier || ent.kind !== 'owed' || !['deducted', 'open'].includes(ent.status)) return { status: 'invalid', errors: { entitlement: 'Choose a carcass from the list' } };
    if (!this.lists) throw new AppError('NO_LISTS', 'The confirmation cannot be recorded here.');
    const had = this.lists.offalsConfirmed()[ent.id]; const value = E.entitlementNow(ent).value; const amount = cents(v.amount);
    if (had) return { status: 'saved', results: [], replayed: true, warnings: [], info: [`This carcass was already confirmed by credit note ${had.ref || 'on ' + had.date}. Nothing was deducted again.`], txns: [], unchanged: [{ label: 'Offals credit note', amount: had.amount }], nothing_changed: true, summary: [] };
    let results = []; const info = [];
    if (ent.status === 'open') {   // deferred at purchase: the credit note is what settles it, by one deduction
      const step = { kind: 'post', rule: 'R12', input: { date: v.date, entitlement: ent.id, method: 'deduction' }, label: 'Offals owed: deducted', action: 'add', to: value, idx: 0 };
      try { results = await this._runSteps([step], intent, confirm); } catch (e) { const r = this._refusal(e, 1); if (r) return r; throw e; }
      info.push(`The offals (${rs(value)}) were deducted from the supplier now, once, on this credit note.`);
    } else info.push(`The offals (${rs(value)}) were already deducted when the carcass was entered. This credit note confirms them; nothing was deducted a second time.`);
    if (amount !== value) info.push(`The credit note is ${rs(amount)} but the tariff value is ${rs(value)}. The difference of ${rs(amount - value, { sign: true })} is not posted. If the supplier really owes it, enter it as a separate credit note.`);
    await this.lists.confirmOffals(ent.id, { ref: has(v.ref) ? String(v.ref).trim() : '', amount, value, date: v.date, at: this.clock(), settled_by: results[0] ? results[0].txn.id : null });
    return { status: 'saved', results, replayed: false, warnings: [], info, txns: results.map((r) => r.txn.id), unchanged: [], summary: [{ label: 'Offals credit note confirmed', action: 'add', to: amount }] };
  }
  // ---- supplier invoices: gross and net kept apart ----
  // Gross = the full amount before any credit note. The engine nets credit notes recorded against a delivery once, when it works out what is still owed on the invoice.
  // If the printed amount is ALREADY net of such a credit note, adding the credit back first is what stops it being taken off twice.
  creditsOn(root) { return this.engine.store.filter('source_txns', (x) => x.status === 'posted' && x.detail && x.detail.credit && x.detail.against === root).reduce((n, x) => n + x.detail.credit.amount, 0); }
  waiting(supplier) { if (!supplier) return []; const E = this.engine; return E.suppliers.waitingForInvoice().filter((w) => w.supplier === supplier).map((w) => ({ ...w, credits: this.creditsOn(E.txn(w.txn).root_id) })).sort((a, b) => (a.delivery_date < b.delivery_date ? -1 : a.delivery_date > b.delivery_date ? 1 : a.ref < b.ref ? -1 : 1)); }
  selectedCredits(v) { const sel = new Set(Array.isArray(v.purchases) ? v.purchases : []); return this.waiting(v.supplier).filter((w) => sel.has(w.txn)).reduce((n, w) => n + w.credits, 0); }
  invoiceAmounts(v) { const net = v.net_choice === 'net'; const typed = v.inv_amt || {}; return (v.purchases || []).map((id) => { const w = this.waiting(v.supplier).find((x) => x.txn === id); const t = typed[id]; return { purchase: id, amount: t !== undefined && t !== '' ? parseMoney(t).cents + (net ? w.credits : 0) : w.amount }; }); }
  invoiceList(supplier) {
    const E = this.engine; return E.store.filter('supplier_invoices', (i) => i.supplier === supplier && i.status === 'active').sort((a, b) => (a.entered < b.entered ? -1 : a.entered > b.entered ? 1 : a.number < b.number ? -1 : 1)).map((inv) => {
      const credits = E.store.filter('purchase_links', (l) => l.invoice === inv.id && l.status === 'active').reduce((n, l) => n + this.creditsOn(l.purchase_root), 0); const d = E.suppliers.discrepancies(inv.id);
      return { id: inv.id, number: inv.number, entered: inv.entered, invoice_date: inv.invoice_date, gross: inv.total, credits, balance: E.invoiceOpen(inv.id), differences: d.per_purchase, unmatched: d.unmatched };
    });
  }
  // ---- closing a financial year (the calendar year): moves the year's profit into retained earnings; trading figures are not changed ----
  yearsToClose(today) {
    const E = this.engine; const out = []; const yrs = new Set(); for (const l of E.store.all('lines')) yrs.add(l.date.slice(0, 4)); const cur = String(today).slice(0, 4);
    for (const y of [...yrs].sort()) { const done = E.store.all('source_txns').find((t) => t.rule === 'R44' && t.status === 'posted' && String(t.detail.year) === y); const profit = -(E.sum({ cls: 'R', from: `${y}-01-01`, to: `${y}-12-31`, perf: true }) + E.sum({ cls: 'C', from: `${y}-01-01`, to: `${y}-12-31`, perf: true }) + E.sum({ cls: 'X', from: `${y}-01-01`, to: `${y}-12-31`, perf: true }) + E.sum({ cls: 'O', from: `${y}-01-01`, to: `${y}-12-31`, perf: true })); out.push({ year: y, profit, closed: !!done, closing_txn: done ? done.id : null, ended: y < cur }); }
    return out;
  }
  async closeYear(year, { intent, today = todayMU() } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const y = String(year); const row = this.yearsToClose(today).find((x) => x.year === y); if (!row) throw new AppError('NOTHING_TO_CLOSE', `There is nothing recorded in ${y}.`); if (row.closed) throw new AppError('YEAR_ALREADY_CLOSED', `${y} is already closed.`); if (!row.ended) throw new AppError('YEAR_NOT_ENDED', `${y} has not ended yet. A year can be closed after 31 December.`);
    const r = await this.engine.yearEnd.close(y, `${y}-12-31`, { key: `yearclose:${y}`, actor: this.actor }); return { status: 'saved', txn: r.txn ? r.txn.id : null, year: y, profit: row.profit };
  }
  // The owner's approval is an explicit tap on the screen; it is recorded with the entry.
  async acceptDifference({ invoice, purchase_root, date }) { const E = this.engine; const root = E.store.get('purchase_links', `${invoice}:${purchase_root}`); if (!root) throw new AppError('NOT_LINKED', 'That delivery is not on this invoice.'); const t = E.store.find('source_txns', (x) => x.root_id === purchase_root && x.status === 'posted' && x.rule === 'R10'); return E.suppliers.accept({ date: date || todayMU(), invoice, purchase: t.id }, { approval: { by: this.actor }, actor: this.actor }); }
  // ---- validation: plain messages, nothing posted ----
  validate(formId, v) {
    const form = FORMS[formId]; if (!form) throw new AppError('UNKNOWN_FORM', 'Unknown form'); const errors = {};
    for (const fd of form.fields) {
      const val = v[fd.id]; const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && !val.length);
      if (fd.showIf) { const [k, want] = fd.showIf.split('='); if (want ? v[k] !== want : !v[k]) continue; }
      if (fd.when && !fd.when(v, this)) continue;
      if (empty) { if (fd.required && !(form.anyOf && form.anyOf.includes(fd.id))) errors[fd.id] = fd.requiredMessage || (fd.type === 'approve' ? 'Tick to approve' : 'Required'); continue; }
      if (fd.type === 'money') { const r = parseMoney(val); if (!r.ok) errors[fd.id] = r.error || 'Enter an amount'; else if (r.cents <= 0 && !fd.allowZero && !['fee'].includes(fd.id)) errors[fd.id] = 'Must be more than zero'; else if (r.cents < 0) errors[fd.id] = 'Cannot be negative'; }
      else if (fd.type === 'kg') { const r = parseKg(val); if (!r.ok) errors[fd.id] = r.error || 'Enter kilograms'; else if (r.grams <= 0) errors[fd.id] = 'Must be more than zero'; }
      else if (fd.type === 'month') { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(val)) errors[fd.id] = 'Choose a month'; }
      else if (fd.type === 'cheque') { if (!this.awaitingCheques().some((x) => x.id === val)) errors[fd.id] = 'Choose a cheque that is waiting to clear'; }
      else if (fd.type === 'loan' || fd.type === 'asset') { if (!(fd.type === 'loan' ? this.loans() : this.assets()).some((x) => x.id === val)) errors[fd.id] = 'Choose from the list'; }
      else if (fd.id === 'life' && fd.type === 'text') { if (!/^[1-9]\d{0,3}$/.test(String(val).trim())) errors[fd.id] = 'Enter a whole number of months'; }
      else if (fd.type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(val) || Number.isNaN(Date.parse(val))) errors[fd.id] = 'Choose a date'; }
      else if (fd.type === 'approve' && val !== true) errors[fd.id] = 'Tick to approve';
      else if (fd.type === 'invoice_deliveries') { const known = new Set(this.waiting(v.supplier).map((w) => w.txn)); const sel = Array.isArray(val) ? val : []; if (sel.some((id) => !known.has(id))) errors[fd.id] = 'One of these deliveries is no longer waiting for an invoice'; else if (sel.some((id) => { const a = (v.inv_amt || {})[id]; if (a === undefined || a === '') return false; const r = parseMoney(a); return !r.ok || r.cents <= 0; })) errors[fd.id] = 'Enter the invoice amount for each ticked delivery, or leave it empty to use the recorded amount'; }
      else if (fd.type === 'lines') { const arr = Array.isArray(val) ? val : []; const bad = arr.map((l) => lineProblem(l, formId === 'purchase', formId === 'held_placement' || (formId === 'credit_sale' && v.delivery === 'stock' && this.holdsStock(v.customer)))).find(Boolean); if (bad) errors[fd.id] = bad; }
    }
    if (form.anyOf && !form.anyOf.some((k) => v[k] !== undefined && v[k] !== '' && !(Array.isArray(v[k]) && !v[k].length))) errors[form.anyOf[0]] = 'Enter at least one figure';
    return { ok: !Object.keys(errors).length, errors };
  }
  // ---- daily takings: only what changed is saved ----
  // Cash and Juice are one total per day. If the day is already saved, an unchanged figure is left alone, a different figure corrects the saved one (the old figure stays in its history), and nothing is ever added twice.
  activeTotal(rule, date) { return this.engine.store.find('source_txns', (t) => t.rule === rule && t.status === 'posted' && t.date === date) || null; }
  takingsSteps(v) {
    const steps = []; const one = (rule, key, label) => {
      if (!has(v[key])) return; const amount = cents(v[key]); const old = this.activeTotal(rule, v.date); const input = { date: v.date, amount };
      if (!old) steps.push({ kind: 'post', rule, input, label, action: 'add', to: amount });
      else if (old.input.amount === amount) steps.push({ kind: 'same', rule, label, action: 'same', from: amount, to: amount, txn: old.id });
      else steps.push({ kind: 'edit', rule, txn: old.id, input, reason: `Daily ${label.toLowerCase()} total corrected`, label, action: 'change', from: old.input.amount, to: amount });
    };
    one('R01', 'cash', 'Cash sales'); one('R02', 'juice', 'Juice sales');
    if (has(v.cheque)) steps.push({ kind: 'post', rule: 'R03', input: { date: v.date, amount: cents(v.cheque), ...(has(v.cheque_ref) ? { ref: v.cheque_ref } : {}) }, label: 'Cheque sales', action: 'add', to: cents(v.cheque) });
    return steps;
  }
  // What Save would do, in plain words, before anything is saved.
  preview(formId, values) {
    const form = FORMS[formId]; if (!form || !form.steps) return null; const val = this.validate(formId, values); if (!val.ok) return null;
    return form.steps(values, { ops: this }).map((s) => ({ label: s.label, action: s.action, from: s.from, to: s.to }));
  }
  isDadaiSupplier(id) { return !!id && this.engine.partyControl(id, 'supplier') === '2130'; }

  // ---- running steps: one Save is all or nothing ----
  _stepOpts(s, i, intent, confirm) { const o = { key: `${intent}:${s.idx !== undefined ? s.idx : i}:${s.kind}:${s.rule || ''}`, actor: this.actor }; if (confirm && confirm.length) o.confirm_negative_funds = confirm; if (s.opts && s.opts.approval) o.approval = { by: this.actor }; if (s.release) o.release_allocations = true; return o; }
  // Several steps run inside ONE engine transaction: if any step is refused, none of them is kept. (The engine's own code is unchanged; this only groups its own steps.)
  async _runSteps(steps, intent, confirm) {
    const E = this.engine; const one = (s, i, sync) => {
      const o = this._stepOpts(s, i, intent, confirm); const input = typeof s.lazy === 'function' ? s.lazy() : s.input;
      if (s.kind === 'void') return sync ? E._void(s.txn, { ...o, reason: s.reason }) : E.void(s.txn, { ...o, reason: s.reason });
      if (s.kind === 'edit') return sync ? E._edit(s.txn, input, { ...o, reason: s.reason }) : E.edit(s.txn, input, { ...o, reason: s.reason });
      return sync ? E._post(s.rule, input, o) : E.post(s.rule, input, o);
    };
    if (steps.length === 1) return [await one(steps[0], 0, false)];
    // DEPENDENCY ON THE ENGINE'S INTERNAL ENTRY POINTS (owner decision D-G, accepted for this development stage): to make a save of several steps all-or-nothing, the steps run
    // inside the engine's own transaction through its synchronous internals (_tx, _post, _edit, _void). The engine is unchanged; a public batch function would be the clean
    // replacement. Test ST-09 pins exactly which internals are used and where; CR-03, CR-04 and the mutant N05 prove the behaviour.
    return E._tx('save', () => steps.map((s, i) => one(s, i, true)));
  }
  _refusal(e, count) {
    const NEG_WHO = { '1000': 'The till', '1100': 'The bank', '1150': 'Juice funds' };
    if (e && e.code && e.code in NEG) { const acct = e.details && e.details.account; const bal = e.details && e.details.balance; const who = NEG_WHO[acct] || 'This balance'; return { status: 'needs_confirmation', code: e.code, account: acct, balance: bal, message: Number.isInteger(bal) ? `${who} would go to ${rs(bal)}, which is below zero. Check the amount. Record it only if you are sure.` : e.message, posted: 0, of: count }; }
    if (e && e.name === 'EngineError') return { status: 'refused', code: e.code, message: e.message, details: e.details, posted: 0, of: count };
    return null;
  }
  // ---- save: one intent, one key per step, all or nothing ----
  // values: strings as typed. intent: the id of this Save press. confirm: account codes the owner agreed may go below zero.
  async submit(formId, values, { intent, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const val = this.validate(formId, values); if (!val.ok) return { status: 'invalid', errors: val.errors };
    const form = FORMS[formId]; if (form.special) { const sp = await form.special(this, values, { intent, confirm }); if (sp) return sp; }
    const planned = form.steps ? form.steps(values, { ops: this }) : form.build(values, { ops: this }).map((p) => ({ kind: 'post', ...p }));
    if (!planned.length) return { status: 'invalid', errors: { _: 'Nothing to save' } };
    planned.forEach((s, n) => { s.idx = n; });   // a step keeps its place in the plan, so pressing Save again after a success repeats nothing
    const steps = planned.filter((s) => s.kind !== 'same'); const unchanged = planned.filter((s) => s.kind === 'same').map((s) => ({ label: s.label, amount: s.to }));
    if (!steps.length) return { status: 'saved', results: [], replayed: false, warnings: [], info: [], txns: [], unchanged, nothing_changed: true, summary: planned.map((s) => ({ label: s.label, action: s.action, to: s.to })) };
    if (formId === 'bad_debt') { const bal = this.engine.partyBalance(values.customer, this.engine.partyControl(values.customer, 'customer')); if (cents(values.amount) > bal) return { status: 'invalid', errors: { amount: `More than the ${rs(bal)} this customer owes` } }; }
    // An account the books keep switched off until it is first needed (bad debts) is switched on, with the reason recorded, at the first save that needs it.
    for (const code of NEEDS_ACCOUNT[formId] || []) { if (!this.engine.account(code).active) await this.engine.activateAccount(code, { reason: `First needed by: ${form.title}`, actor: this.actor }); }
    let results; try { results = await this._runSteps(steps, intent, confirm); } catch (e) { const r = this._refusal(e, steps.length); if (r) return r; throw e; }
    const warnings = []; for (const r of results) if (r.warnings) warnings.push(...r.warnings);
    // Supplier invoices: say plainly what was recorded, gross and net apart, instead of the engine's generic double-deduction warning (the choice was made on the form).
    const info = []; let shown = warnings;
    if (formId === 'supplier_invoice' && results[0]) {
      shown = warnings.filter((w) => w.code !== 'PURCHASE_HAS_CREDIT_NOTE'); const row = this.invoiceList(values.supplier).find((x) => x.id === results[0].txn.detail.invoice);
      if (row) { info.push(`Invoice ${row.number}: recorded at ${rs(row.gross)} before credit notes${row.credits ? `; credit notes already recorded ${rs(row.credits)} (taken off once)` : ''}; still to pay ${rs(row.balance)}.`); for (const d of row.differences) info.push(`${d.purchase_ref}: the invoice differs from the recorded delivery by ${rs(d.difference, { sign: true })}. Accept the difference from the supplier's page, or correct the delivery.`); }
    }
    const summary = planned.map((s) => ({ label: s.label, action: s.action || 'add', from: s.from, to: s.to }));
    return { status: 'saved', results, replayed: results.every((r) => r.replayed), warnings: shown, info, txns: results.map((r) => r.txn.id), unchanged, summary };
  }

  // ---- correcting and cancelling saved entries ----
  // Nothing saved is ever deleted. A correction cancels the old figures with an exact mirror and saves the new ones; the old version stays in the entry's history with the reason.
  describe(txnId) { return describe(this.engine, this.engine.txn(txnId)); }
  history(txnId) { return history(this.engine, txnId); }
  valuesOf(txnId) { const t = this.engine.txn(txnId); if (t.status !== 'posted') throw new AppError('NOT_CURRENT', 'That entry has already been changed or cancelled. Open the newest version.'); const r = valuesOf(this.engine, t); if (!r) throw new AppError('NOT_EDITABLE', 'This kind of entry is corrected from its own screen.'); return r; }
  latestOf(txnId) { const t = this.engine.txn(txnId); return this.engine.store.filter('source_txns', (x) => x.root_id === t.root_id && x.status === 'posted')[0] || null; }
  _editSteps(old, formId, values) {
    const form = FORMS[formId]; const built = (form.steps ? form.steps(values, { ops: this }).filter((s) => s.kind !== 'same') : form.build(values, { ops: this }).map((p) => ({ kind: 'post', ...p })));
    const reason = String(values.edit_reason || '').trim() || 'Corrected by the owner';
    const needsRelease = ['R05', 'R14'].includes(old.rule); const single = built.length === 1 && built[0].rule === old.rule && !needsRelease;
    if (single) { const b = built[0]; const input = b.kind === 'edit' ? b.input : b.input; return [{ kind: 'edit', rule: old.rule, txn: old.id, input, reason }]; }
    // A change of kind (for example an ordinary customer becoming Dadai), or a payment: cancel the old entry first, then save the new one against the corrected position.
    return [{ kind: 'void', rule: old.rule, txn: old.id, reason, release: needsRelease }, ...built.filter((b) => b.kind === 'post' || b.kind === 'edit').map((b) => (b.kind === 'edit' ? { kind: 'edit', rule: b.rule, txn: b.txn, input: b.input, reason } : { kind: 'post', rule: b.rule, opts: b.opts, ...(['R05', 'R14'].includes(b.rule) ? { lazy: () => this._relinkPayment(b) } : { input: b.input }) }))];
  }
  _relinkPayment(b) { const i = { ...b.input }; const kind = b.rule === 'R05' ? 'customer' : 'supplier'; const who = i.customer || i.supplier; i.allocations = this.allocateOldest(who, i.amount, kind, i.apply_to || null); if (i.allocations.pickMissing) { (this._editNotes || []).push('The item this payment was applied to is no longer open, so the payment was applied oldest first. Check where it went.'); delete i.apply_to; } return i; }
  async edit(txnId, formId, values, { intent, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const old = this.engine.txn(txnId);
    if (old.status !== 'posted') return { status: 'refused', code: 'NOT_CURRENT', message: 'That entry has already been changed or cancelled. Open the newest version.', posted: 0, of: 0 };
    if (formFor(old) !== formId) throw new AppError('WRONG_FORM', 'That entry belongs to a different screen.'); const val = this.validate(formId, values); if (!val.ok) return { status: 'invalid', errors: val.errors };
    let steps; try { steps = this._editSteps(old, formId, values); } catch (e) { const r = this._refusal(e, 1); if (r) return r; throw e; }
    if (steps.length === 1 && steps[0].kind === 'edit' && JSON.stringify(steps[0].input) === JSON.stringify(old.input)) return { status: 'saved', results: [], replayed: false, warnings: [], info: [], txns: [], unchanged: [{ label: describe(this.engine, old).label, amount: describe(this.engine, old).amount }], nothing_changed: true, summary: [] };
    const notes = []; this._editNotes = notes; let results; try { results = await this._runSteps(steps, intent, confirm); } catch (e) { const r = this._refusal(e, steps.length); if (r) return r; throw e; } finally { this._editNotes = null; }
    const warnings = []; for (const r of results) if (r.warnings) warnings.push(...r.warnings);
    return { status: 'saved', results, replayed: results.every((r) => r.replayed), warnings, info: ['The earlier version is kept in the entry\'s history.', ...notes], txns: results.map((r) => r.txn.id), unchanged: [], summary: [] };
  }
  async cancel(txnId, { reason, intent, confirm = [], release = false } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const old = this.engine.txn(txnId);
    if (old.status !== 'posted') return { status: 'saved', results: [], replayed: true, warnings: [], info: ['It was already cancelled.'], txns: [], unchanged: [] };
    // a delivery that was taken from several placements is one delivery: cancelling it cancels every part, all or nothing
    const ids = old.rule === 'R09' ? deliveryParts(this.engine, old.id) : [old.id]; const why = String(reason || '').trim() || 'Cancelled by the owner';
    const steps = ids.map((id) => ({ kind: 'void', rule: old.rule, txn: id, reason: why, release: release || ['R05', 'R14'].includes(old.rule) }));
    let results; try { results = await this._runSteps(steps, intent, confirm); } catch (e) { const r = this._refusal(e, 1); if (r) return r; throw e; }
    return { status: 'saved', results, replayed: results.every((r) => r.replayed), warnings: [], info: ['The entry is cancelled. It stays in the history with your reason.'], txns: results.map((r) => r.txn.id), unchanged: [] };
  }
  // Entries to find and correct: newest first, a page at a time, with simple filters. Cancelled and replaced versions are hidden unless asked for.
  entries({ from = null, to = null, forms = null, party = null, text = '', includeOld = false, offset = 0, limit = 40 } = {}) {
    const E = this.engine; const q = String(text || '').trim().toLowerCase(); const all = [];
    for (const t of E.store.all('source_txns')) {
      if (!includeOld && t.status !== 'posted') continue; if (!FORM_OF[t.rule] && !includeOld) continue; const d = describe(E, t); if (from && d.date < from) continue; if (to && d.date > to) continue;
      if (forms && !forms.includes(d.form)) continue; if (party && d.party !== party) continue; if (q && !`${d.label} ${d.party_name} ${d.ref}`.toLowerCase().includes(q)) continue; all.push(d);
    }
    all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.entered_at < b.entered_at ? 1 : -1));
    return { total: all.length, offset, rows: all.slice(offset, offset + limit), more: offset + limit < all.length };
  }
}

__exports.isHalfCut = isHalfCut;
__exports.FORMS = FORMS;
__exports.Ops = Ops;
};
__defs["app/migration/recovery.mjs"] = function (__exports) {
// Reading the files the owner picks. Nothing is uploaded; nothing is written to the old app. Two kinds of source exist:
//  * the recovery file written by recover.html (format "chebel-recovery", version 3): primary source, strictly verified;
//  * the old app's standard backup ("Chebel Meat Shop" export): comparison source only, never imported on its own (spec 10.1).
const { sha256Text } = __r("engine/hash.mjs");

const FORMAT = 'chebel-recovery';
const FORMAT_VERSION = 3;
const EXPECTED = ['chebel:data', 'chebel:lists', 'chebel:step', 'chebel:weeks', 'chebel:customers', 'chebel:payments', 'chebel:invoices', 'chebel:monthly_expenses', 'chebel:expense_categories', 'chebel:cash_flow', 'chebel:credit_ledger', 'chebel:supplier_ledger', 'chebel:cash_register'];
const CRITICAL = ['chebel:weeks', 'chebel:data', 'chebel:customers', 'chebel:payments', 'chebel:cash_register', 'chebel:credit_ledger'];
const BACKUP_MAP = { 'chebel:data': 'weeklyData', 'chebel:lists': 'lists', 'chebel:step': 'step', 'chebel:weeks': 'weeks', 'chebel:monthly_expenses': 'monthlyExpenses', 'chebel:expense_categories': 'expenseCategories', 'chebel:customers': 'customers', 'chebel:payments': 'payments', 'chebel:invoices': 'invoices', 'chebel:cash_flow': 'cashFlow' };
const TOP_FIELDS = ['format', 'formatVersion', 'tool', 'exportedAt', 'origin', 'href', 'standalone', 'userAgent', 'keyCount', 'totalBytes', 'recordsSha256', 'contentSha256', 'readErrors', 'expectedKeysAbsent', 'criticalKeysAbsent', 'criticalKeysNullOrInvalid', 'note', 'summary', 'entries'];
const enc = new TextEncoder();
const isHex = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const isCount = (n) => typeof n === 'number' && Number.isFinite(n) && Math.floor(n) === n && n >= 0;
const isStrArr = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');

// Strict structure check (a port of the checker in recover.html, so the two always agree).
function validateStructure(d) {
  const E = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['The top level of the file is not an object.'];
  if (d.format !== FORMAT) E.push(`format is not "${FORMAT}".`);
  if (d.formatVersion !== FORMAT_VERSION) E.push(`formatVersion is ${JSON.stringify(d.formatVersion)}, expected ${FORMAT_VERSION}.`);
  Object.keys(d).forEach((k) => { if (!TOP_FIELDS.includes(k)) E.push(`Unexpected field "${k}".`); });
  TOP_FIELDS.forEach((k) => { if (!(k in d)) E.push(`Missing field "${k}".`); });
  if (typeof d.tool !== 'string' || !d.tool.startsWith('recover.html')) E.push('tool field is missing or not recover.html.');
  const t = typeof d.exportedAt === 'string' ? Date.parse(d.exportedAt) : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString() !== d.exportedAt) E.push('exportedAt is not a valid ISO timestamp.');
  ['origin', 'href', 'userAgent', 'note'].forEach((k) => { if (typeof d[k] !== 'string') E.push(`${k} must be text.`); });
  if (typeof d.standalone !== 'boolean') E.push('standalone must be true or false.');
  if (!isHex(d.recordsSha256)) E.push('recordsSha256 is not a 64-character hex checksum.');
  if (!isHex(d.contentSha256)) E.push('contentSha256 is not a 64-character hex checksum.');
  if (!Array.isArray(d.readErrors) || !d.readErrors.every((x) => x && typeof x === 'object' && !Array.isArray(x) && typeof x.error === 'string')) E.push('readErrors is not a list of error records.');
  ['expectedKeysAbsent', 'criticalKeysAbsent', 'criticalKeysNullOrInvalid'].forEach((k) => { if (!isStrArr(d[k])) E.push(`${k} is not a list of text.`); });
  if (!Array.isArray(d.entries)) { E.push('entries is not a list.'); return E; }
  const seen = {}; let total = 0; const order = []; const have = {};
  d.entries.forEach((e, n) => {
    let w = `entry #${n + 1}`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { E.push(`${w} is not an object.`); return; }
    if (Object.keys(e).sort().join(',') !== 'backupField,bytes,jsonValid,key,parseNote,raw,sha256,value') E.push(`${w} has the wrong set of fields.`);
    if (typeof e.key !== 'string' || !e.key) { E.push(`${w} has no key.`); return; }
    w = `entry "${e.key}"`; if (seen[e.key]) E.push(`${w} appears more than once.`); seen[e.key] = true; order.push(e.key);
    if (typeof e.raw !== 'string') { E.push(`${w}: raw is not text.`); return; }
    if (!isCount(e.bytes)) E.push(`${w}: bytes is not a whole number.`); else { total += e.bytes; if (enc.encode(e.raw).length !== e.bytes) E.push(`${w}: bytes does not equal the size of raw.`); }
    if (!isHex(e.sha256)) E.push(`${w}: sha256 is not a 64-character hex checksum.`);
    let parsed; let ok = false; try { parsed = JSON.parse(e.raw); ok = true; } catch { /* not json */ }
    if (typeof e.jsonValid === 'boolean' && e.jsonValid !== ok) E.push(`${w}: jsonValid disagrees with raw.`);
    else if (ok && JSON.stringify(e.value) !== JSON.stringify(parsed)) E.push(`${w}: value does not match raw.`);
    else if (!ok && e.value !== null) E.push(`${w}: value must be null when raw is not valid JSON.`);
    have[e.key] = { jsonValid: ok, value: parsed };
  });
  if (d.keyCount !== d.entries.length) E.push('keyCount does not equal the number of entries.');
  if (d.totalBytes !== total) E.push('totalBytes does not equal the sum of entry sizes.');
  if (order.join('\u0000') !== order.slice().sort().join('\u0000')) E.push('entries are not in sorted key order.');
  const same = (a, b) => Array.isArray(a) && a.join('\u0000') === b.join('\u0000');
  if (!same(d.expectedKeysAbsent, EXPECTED.filter((k) => !have[k]))) E.push('expectedKeysAbsent does not match the entries.');
  if (!same(d.criticalKeysAbsent, CRITICAL.filter((k) => !have[k]))) E.push('criticalKeysAbsent does not match the entries.');
  if (!same(d.criticalKeysNullOrInvalid, CRITICAL.filter((k) => have[k] && (!have[k].jsonValid || have[k].value === null)))) E.push('criticalKeysNullOrInvalid does not match the entries.');
  return E;
}

// Full verification of the text of a recovery file. Returns the parsed file only if every check passed (a file that fails is rejected before any parsing for import, MG-01).
function verifyRecovery(text) {
  const out = { ok: false, kind: 'recovery', errors: [], warnings: [], infos: [], fileHash: sha256Text(text), bytes: enc.encode(text).length, file: null };
  let d; try { d = JSON.parse(text); } catch { out.errors.push('Not valid JSON. The file is damaged or incomplete.'); return out; }
  if (d && d.app === 'Chebel Meat Shop' && d.data) { out.kind = 'backup'; out.errors.push('This is a standard backup of the old app, not a recovery file. It can be used only as a comparison source.'); return out; }
  const se = validateStructure(d); if (se.length) { out.errors.push(...se.slice(0, 12).map((x) => `STRUCTURE: ${x}`)); if (se.length > 12) out.errors.push(`${se.length - 12} more structure problem(s).`); return out; }
  let bad = 0; for (const e of d.entries) if (sha256Text(e.raw) !== e.sha256 || enc.encode(e.raw).length !== e.bytes) bad++;
  if (bad) out.errors.push(`INTEGRITY: ${bad} key(s) do not match their own checksum. The file is corrupted.`);
  if (sha256Text(d.entries.map((e) => `${e.key}\t${e.bytes}\t${e.sha256}`).join('\n')) !== d.recordsSha256) out.errors.push('INTEGRITY: the records checksum does not match.');
  const copy = JSON.parse(text); delete copy.contentSha256; if (sha256Text(JSON.stringify(copy)) !== d.contentSha256) out.errors.push('INTEGRITY: the whole-file checksum does not match. Some part of the file was changed after it was made.');
  if (d.readErrors.length) out.errors.push(`The file records ${d.readErrors.length} storage item(s) that could not be read when it was made.`);
  if (d.criticalKeysAbsent.length || d.criticalKeysNullOrInvalid.length) out.warnings.push(`The file lacks critical records. Missing: ${d.criticalKeysAbsent.join(', ') || 'none'}. Empty or unreadable: ${d.criticalKeysNullOrInvalid.join(', ') || 'none'}.`);
  out.infos.push(`Recovery file v${d.formatVersion}: ${d.entries.length} keys, exported ${d.exportedAt}.`);
  if (!out.errors.length) { out.ok = true; out.file = d; }
  return out;
}

// The old app's own standard backup. Only used to compare against the primary file, record by record.
function readOldBackup(text) {
  const out = { ok: false, kind: 'backup', errors: [], fileHash: sha256Text(text), bytes: enc.encode(text).length, raw: {}, exportedAt: null };
  let d; try { d = JSON.parse(text); } catch { out.errors.push('Not valid JSON.'); return out; }
  if (!d || d.app !== 'Chebel Meat Shop' || !d.data || typeof d.data !== 'object') { out.errors.push('Not a standard backup of the old app.'); return out; }
  out.exportedAt = d.exported_at || null;
  for (const [key, field] of Object.entries(BACKUP_MAP)) if (d.data[field] !== undefined && d.data[field] !== null) out.raw[key] = JSON.stringify(d.data[field]);
  out.ok = true; return out;
}

// key -> raw text, from a verified recovery file or a backup read.
function rawMapOfRecovery(file) { const m = {}; for (const e of file.entries) m[e.key] = e.raw; return m; }

__exports.FORMAT = FORMAT;
__exports.FORMAT_VERSION = FORMAT_VERSION;
__exports.EXPECTED = EXPECTED;
__exports.CRITICAL = CRITICAL;
__exports.BACKUP_MAP = BACKUP_MAP;
__exports.validateStructure = validateStructure;
__exports.verifyRecovery = verifyRecovery;
__exports.readOldBackup = readOldBackup;
__exports.rawMapOfRecovery = rawMapOfRecovery;
};
__defs["app/migration/centre.mjs"] = function (__exports) {
// The Migration Centre: builds the opening position of the new ledger from owner-confirmed items. The legacy file is evidence only.
// It reads one file the owner picks and writes only to the app's own database until activation, when the single opening entry (R42) is posted.
const { hashOf, sha256Text } = __r("engine/hash.mjs");
const { AppError, afail } = __r("app/errors.mjs");
const { verifyRecovery, readOldBackup, rawMapOfRecovery } = __r("app/migration/recovery.mjs");
const { parseLegacy, legacyTotals, irregularities, normName, DAYS } = __r("app/migration/legacy.mjs");
const { rs, niceDate } = __r("app/fmt.mjs");
const { controlFor } = __r("app/parties.mjs");

const CATEGORIES = { 1: 'Cash in hand', 2: 'Bank accounts', 3: 'Juice funds and cheques in transit', 4: 'Customer receivables', 5: 'Azad receivable and payable', 6: 'Dadai', 7: 'Supplier payables', 8: 'Inventory', 9: 'Customer-owned stock (register only)', 10: 'Deposits and prepayments', 11: 'Fixed assets', 12: 'Loans', 13: "Director's current account", 14: 'Capital and retained earnings' };
const SOURCES = { counted: 'Counted', statement: 'From a statement', agreed: 'Agreed with the party', legacy_formula: 'Accepted from the old-app formula', owner: 'Entered by the owner' };
const RECONFIRM_CATS = new Set([1, 2, 3, 8, 9]);
// FN-02: money in hand, in the bank or in transit, and stock, are counted or read from a statement; they are never accepted from a formula over old figures, and never "agreed with a party".
const COUNTED_CATS = new Set([1, 2, 3, 8, 9]); const COUNTED_SOURCES = ['counted', 'statement', 'owner'];
const AUTO_NOTE = { counted: 'Counted by the owner', statement: 'Read from a statement', agreed: 'Agreed with the party', owner: 'Entered by the owner' };
// 0.6.1: a note stays optional for a routine confirmation (the source is the evidence), but a figure that is NOT the old-app figure, or that is confirmed again after the old-app figure changed, must say why.
const GENERIC_NOTES = new Set([...Object.values(AUTO_NOTE), ...Object.keys(AUTO_NOTE), 'Confirmed nil on purpose', 'Nil on purpose', 'nil', 'zero', 'confirmed', 'entered'].map((x) => x.toLowerCase()));
const realNote = (n) => { const t = String(n == null ? '' : n).trim(); return t.length >= 5 && !GENERIC_NOTES.has(t.toLowerCase()) ? t : null; };
const cents = (c) => `Rs ${(c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
function exceptionsOf(it, amount, side) {
  const r = [];
  if (it.proposal && (amount !== it.proposal.amount || (amount !== 0 && side !== it.proposal.side))) r.push(`the figure is not the old-app figure (${cents(it.proposal.amount)}${it.proposal.side === 'C' ? ' credit' : ''})`);
  if (it.reconfirm && it.reconfirm_reason && it.reconfirm_reason.kind === 'proposal_changed') r.push('the old-app figure changed after you confirmed this item');
  return r;
}
// Items that can be confirmed nil together: an amount-type item with no old-app proposal, no stored evidence amount, and not a counted/statement item.
const NIL_NEVER = new Set(['cash', 'bank:1100', 'juice', 'inv:1300']);
const NORMAL = { 1000: 'D', 1100: 'D', 1150: 'D', 1160: 'D', 1200: 'D', 1210: 'D', 1220: 'D', 1300: 'D', 1310: 'D', 1320: 'D', 1330: 'D', 1400: 'D', 1500: 'D', 1590: 'C', 2100: 'C', 2110: 'C', 2120: 'C', 2130: 'C', 2500: 'C', 2600: 'C', 3000: 'C', 3100: 'C' };
const RUN = 'run-1';
const isIso = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();   // 1 = Monday
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
const special = (name) => { const n = normName(name); return n.includes('azad') ? 'azad' : n.includes('dadai') ? 'dadai' : n.includes('socovia') ? 'socovia' : null; };

class MigrationCentre {
  constructor({ db, engine, clock = () => new Date().toISOString() }) { this.db = db; this.engine = engine; this.clock = clock; this._m = null; this._mid = null; }

  // ---------- snapshots (append-only; the legacy data is never changed or completed) ----------
  async importPrimary(text) {
    const v = verifyRecovery(text); if (!v.ok) return { status: 'rejected', errors: v.errors, kind: v.kind, fileHash: v.fileHash };
    const existing = this.db.find('legacy_snapshots', (s) => s.file_hash === v.fileHash);
    if (existing) return { status: 'already_imported', snapshot: existing };
    const f = v.file; const id = `snap-${v.fileHash.slice(0, 12)}`; const cur = this.currentSnapshot();
    const snap = { id, role: 'primary', file_hash: v.fileHash, exported_at: f.exportedAt, imported_at: this.clock(), bytes: v.bytes, keys: f.entries.length, records_sha256: f.recordsSha256, content_sha256: f.contentSha256, tool: f.tool, warnings: v.warnings };
    const ops = [{ store: 'legacy_snapshots', key: id, value: snap }, ...f.entries.map((e) => ({ store: 'legacy_records', key: `${id}/${e.key}`, value: { snapshot: id, key: e.key, raw: e.raw, sha256: e.sha256, bytes: e.bytes } }))];
    const run = this.run(); let adopted = false; let comparison = null;
    if (!cur) { adopted = true; } else { comparison = this.compare(this.rawOf(cur.id), rawMapOfRecovery(f)); }
    if (adopted) { if (run) ops.push({ store: 'mig_runs', key: RUN, value: { ...run, snapshot_id: id } }); else ops.push({ store: 'settings', key: 'primary_snapshot', value: { id } }); }
    ops.push({ store: 'mig_log', key: `log-${this.clock()}-${id}`, value: { at: this.clock(), event: 'primary_imported', snapshot: id, adopted } });
    await this.db.commit(ops); this._m = null;
    return { status: 'imported', snapshot: snap, adopted, comparison, warnings: v.warnings };
  }
  snapshots() { return this.db.all('legacy_snapshots').sort((a, b) => (a.imported_at < b.imported_at ? -1 : 1)); }
  currentSnapshot() { const run = this.run(); const id = run?.snapshot_id || this.db.get('settings', 'primary_snapshot')?.id; return id ? this.db.get('legacy_snapshots', id) : null; }
  rawOf(snapId) { const m = {}; for (const r of this.db.filter('legacy_records', (x) => x.snapshot === snapId)) m[r.key] = r.raw; return m; }
  // A newer export is stored but becomes current only when the owner decides so after seeing the comparison (spec 10.1, 10.4).
  async adoptSnapshot(id) {
    const run = this.run(); if (run && run.status !== 'draft') afail('RUN_LOCKED', 'The migration has been activated; the legacy snapshot can no longer change.');
    if (!this.db.get('legacy_snapshots', id)) afail('UNKNOWN_SNAPSHOT', 'That legacy file has not been imported.');
    if (!run) { await this.db.commit([{ store: 'settings', key: 'primary_snapshot', value: { id } }]); this._m = null; return; }
    await this.db.commit([{ store: 'mig_runs', key: RUN, value: { ...run, snapshot_id: id, last_edit_at: this.clock() } }, { store: 'mig_log', key: `log-${this.clock()}-adopt`, value: { at: this.clock(), event: 'snapshot_adopted', snapshot: id } }]); this._m = null;
    await this.buildItems();
  }
  // Record-by-record comparison by the old app's own ids: identical / only in A / only in B / different. Nothing is merged.
  compare(rawA, rawB) {
    const pick = (raw, key, fn) => { try { const v = JSON.parse(raw[key] ?? 'null'); return fn(v) || {}; } catch { return {}; } };
    const byId = (list, id = (x) => String(x.id)) => Object.fromEntries((Array.isArray(list) ? list : []).map((x) => [id(x), hashOf(x)]));
    const parts = {
      weeks: (r) => pick(r, 'chebel:weeks', (v) => byId(v)), customers: (r) => pick(r, 'chebel:customers', (v) => byId(v)), payments: (r) => pick(r, 'chebel:payments', (v) => byId(v)),
      credit_ledger: (r) => pick(r, 'chebel:credit_ledger', (v) => byId(v)), register_entries: (r) => pick(r, 'chebel:cash_register', (v) => byId(v && v.entries)),
    };
    const out = {};
    for (const [k, fn] of Object.entries(parts)) { const a = fn(rawA); const b = fn(rawB); const ids = new Set([...Object.keys(a), ...Object.keys(b)]); const r = { identical: 0, only_primary: [], only_secondary: [], different: [] }; for (const i of ids) { if (a[i] === undefined) r.only_secondary.push(i); else if (b[i] === undefined) r.only_primary.push(i); else if (a[i] === b[i]) r.identical++; else r.different.push(i); } out[k] = r; }
    out.needs_owner_decision = Object.values(out).some((r) => r.only_primary.length || r.only_secondary.length || r.different.length);
    return out;
  }
  // The 29 November style standard backup: comparison only, never imported by itself.
  compareSecondary(text) {
    const cur = this.currentSnapshot(); if (!cur) afail('NO_PRIMARY', 'Import the primary recovery file first.');
    const b = readOldBackup(text); if (!b.ok) return { status: 'rejected', errors: b.errors };
    return { status: 'compared', file_hash: b.fileHash, exported_at: b.exportedAt, comparison: this.compare(this.rawOf(cur.id), b.raw), note: 'Comparison only. Nothing was imported or merged.' };
  }
  model() { const s = this.currentSnapshot(); if (!s) return null; if (this._m && this._m.id === s.id) return this._m.model; const model = parseLegacy(this.rawOf(s.id)); this._m = { id: s.id, model }; return model; }

  // ---------- the run ----------
  run() { return this.db.get('mig_runs', RUN) || null; }
  async startRun() {
    if (this.run()) return this.run();
    const snap = this.db.get('settings', 'primary_snapshot')?.id || null;
    const run = { id: RUN, status: 'draft', created_at: this.clock(), cutoff: null, cutoff_set_at: null, snapshot_id: snap, switches: { dadai_purchase_leg: true }, midweek: null, last_edit_at: this.clock(), report: null, activation: null };
    await this.db.commit([{ store: 'mig_runs', key: RUN, value: run }]); return run;
  }
  _need() { const r = this.run(); if (!r) afail('NO_RUN', 'Start the migration first.'); return r; }
  _draft() { const r = this._need(); if (r.status !== 'draft') afail('RUN_LOCKED', r.status === 'activated' ? 'The migration is activated. Changes are made as opening amendments.' : 'Activation is in progress.'); return r; }
  // Suggests the Monday after the latest closed (archived) week. Never fills it in.
  suggestCutoff() { const m = this.model(); if (!m || !m.weeks.length) return null; const last = m.weeks.reduce((a, w) => (w.end > a ? w.end : a), ''); let d = addDays(last, 1); while (dow(d) !== 1) d = addDays(d, 1); return d; }
  async setCutoff(date) {
    const run = this._draft(); if (!isIso(date)) afail('BAD_DATE', 'Choose a valid date.');
    const items = this.items(); const ops = [];
    if (run.cutoff && run.cutoff !== date) for (const it of items) if (RECONFIRM_CATS.has(it.category) && it.state === 'confirmed' && !it.reconfirm) ops.push({ store: 'mig_items', key: `${RUN}/${it.key}`, value: { ...it, reconfirm: true } });
    ops.push({ store: 'mig_runs', key: RUN, value: { ...run, cutoff: date, cutoff_set_at: this.clock(), midweek: null, last_edit_at: this.clock(), report: null } }, { store: 'mig_log', key: `log-${this.clock()}-cutoff`, value: { at: this.clock(), event: 'cutoff_set', date } });
    await this.db.commit(ops);
    return { monday: dow(date) === 1, straddling: this.straddling(date).map((w) => w.id) };
  }
  async setSwitch(name, on) { const run = this._draft(); if (!['dadai_purchase_leg'].includes(name)) afail('UNKNOWN_SWITCH', 'Unknown setting'); await this.db.commit([{ store: 'mig_runs', key: RUN, value: { ...run, switches: { ...run.switches, [name]: !!on }, last_edit_at: this.clock(), report: null } }]); }
  straddling(date) { const m = this.model(); if (!m || !date) return []; return [...m.weeks, ...(m.draft && (m.draft.credit.length || m.draft.purchases.length) ? [m.draft] : [])].filter((w) => w.start && w.end && w.start < date && date <= w.end); }
  async confirmSplit(note) { const run = this._draft(); if (!run.cutoff) afail('NO_CUTOFF', 'Choose the cut-off first.'); if (!note || !String(note).trim()) afail('NOTE_REQUIRED', 'Say how the straddling week is split (legacy part and new part).'); await this.db.commit([{ store: 'mig_runs', key: RUN, value: { ...run, midweek: { split_confirmed_at: this.clock(), note: String(note).trim() }, last_edit_at: this.clock(), report: null } }]); }

  // ---------- names and aliases (approved only; similarity never merges) ----------
  names() {
    const m = this.model(); if (!m) return []; const profiles = new Map(m.customers.map((c) => [c.id, c])); const byNorm = new Map(m.customers.map((c) => [normName(c.name), c])); const seen = new Map();
    const add = (key, display, kind, amount) => { const r = seen.get(key) || { key, spellings: new Set(), credit_lines: 0, credit_total: 0, settlements: 0, settled_total: 0 }; r.spellings.add(String(display).trim().replace(/\s+/g, ' ')); if (kind === 'credit') { r.credit_lines++; r.credit_total += amount; } else { r.settlements++; r.settled_total += amount; } seen.set(key, r); };
    for (const w of [...m.weeks, ...(m.draft ? [m.draft] : [])]) for (const e of w.credit) { if (e.customerId && profiles.has(e.customerId)) continue; if (e.customerId) add(`id:${e.customerId}`, `${e.client || 'unnamed'} (id ${e.customerId}, no profile)`, 'credit', e.amount); else if (normName(e.client)) add(normName(e.client), e.client, 'credit', e.amount); }
    for (const s of m.creditLedger) if (normName(s.client)) add(normName(s.client), s.client, 'settle', s.amount);
    return Array.from(seen.values()).map((r) => { const dec = this.db.get('aliases', r.key); const guess = byNorm.get(r.key); return { ...r, spellings: Array.from(r.spellings).sort(), decision: dec ? dec.target : null, decided_at: dec ? dec.decided_at : null, proposed: !dec && guess ? { type: 'customer', legacy_id: guess.id, name: guess.name } : null }; }).sort((a, b) => (a.key < b.key ? -1 : 1));
  }
  async decideName(key, target) {
    const run = this._draft(); const n = this.names().find((x) => x.key === key); if (!n) afail('UNKNOWN_NAME', 'That name is not in the list.');
    const t = target || {}; if (!['customer', 'new_customer', 'legacy_only'].includes(t.type)) afail('BAD_DECISION', 'Choose a customer, a new customer or legacy only.');
    if (t.type === 'customer' && !this.model().customers.some((c) => c.id === t.legacy_id)) afail('UNKNOWN_CUSTOMER', 'That customer profile does not exist.');
    if (t.type === 'new_customer' && !String(t.name || '').trim()) afail('NAME_REQUIRED', 'Give the customer name to create.');
    await this.db.commit([{ store: 'aliases', key, value: { key, spellings: n.spellings, target: t.type === 'new_customer' ? { type: 'new_customer', name: String(t.name).trim() } : t, decided_at: this.clock() } }, { store: 'mig_runs', key: RUN, value: { ...run, last_edit_at: this.clock(), report: null } }, { store: 'mig_log', key: `log-${this.clock()}-alias-${key}`, value: { at: this.clock(), event: 'alias_decided', key, target: t.type } }]);
    await this.buildItems();
  }
  _resolve(m) { // normalised name (or id: key) -> { type, legacy_id? | name? }
    const out = new Map(); for (const a of this.db.all('aliases')) out.set(a.key, a.target); return out;
  }

  // ---------- items ----------
  items() { return this.db.filter('mig_items', (i) => i.run === RUN).sort((a, b) => (a.category - b.category) || (a.key < b.key ? -1 : 1)); }
  item(key) { return this.db.get('mig_items', `${RUN}/${key}`); }
  _customerProposal(m, resolve, legacyId, aliasKey) {
    const prof = legacyId ? m.customers.find((c) => c.id === legacyId) : null; let sales = 0, salesN = 0, onStock = 0, paid = 0, paidN = 0, settled = 0, settledN = 0;
    const mine = (e) => (legacyId && e.customerId === legacyId) || (!e.customerId && !!aliasKey && normName(e.client) === aliasKey) || (!e.customerId && legacyId && ((resolve.get(normName(e.client)) || {}).legacy_id === legacyId));
    const viaNew = (e) => !e.customerId && aliasKey && normName(e.client) === aliasKey;
    for (const w of [...m.weeks, ...(m.draft ? [m.draft] : [])]) for (const e of w.credit) if (aliasKey ? viaNew(e) : mine(e)) { if (e.delivery === 'on_stock') onStock++; else { sales += e.amount; salesN++; } }
    if (legacyId) for (const p of m.payments) if (p.customerId === legacyId) { paid += p.amount; paidN++; }
    for (const s of m.creditLedger) { const k = normName(s.client); const t = resolve.get(k); if ((aliasKey && k === aliasKey) || (legacyId && t && t.type === 'customer' && t.legacy_id === legacyId)) { settled += s.amount; settledN++; } }
    const opening = prof ? prof.opening : 0; const amount = opening + sales - paid - settled;
    return { amount: Math.abs(amount), side: amount >= 0 ? 'D' : 'C', formula: `opening balance ${rs(opening)} + credit sales ${rs(sales)} (${salesN} lines) - payments ${rs(paid)} (${paidN}) - ledger settlements ${rs(settled)} (${settledN})${onStock ? `; ${onStock} on-stock line(s) not counted` : ''}`, inputs: { opening, sales, paid, settled, onStock } };
  }
  _specs() {
    const m = this.model(); const run = this._need(); const resolve = this._resolve(m); const S = []; const add = (s) => S.push({ unit: 'cents', ...s });
    const last = m.weeks.reduce((a, w) => (!a || w.end > a.end ? w : a), null);
    add({ key: 'cash', category: 1, label: 'Cash in hand (counted at the cut-off)', account: '1000', evidence: { note: 'The old register has no usable cash figure.' } });
    const rb = m.register.bankOpening; add({ key: 'bank:1100', category: 2, label: 'Main bank account (statement balance)', account: '1100', evidence: rb === null ? { note: 'No bank opening stored.' } : { stored_bank_opening: rb, note: 'Stored in the old app. Evidence only: it is never used as the opening balance. Confirm the actual balance against the bank statement.' } });
    add({ key: 'juice', category: 3, label: 'Juice funds (balance at the cut-off)', account: '1150', evidence: { note: 'No Juice balance exists in the old app.' } }); add({ key: 'cheques', category: 3, label: 'Cheques received, not yet cleared', account: '1160', evidence: { note: 'None recorded in the old app.' } });
    const profiles = m.customers; const spec = (c) => special(c.name);
    for (const c of profiles) { if (spec(c) === 'azad') continue; if (spec(c) === 'dadai') continue; add({ key: `cust:${c.id}`, category: 4, label: c.name, account: '1200', party: { kind: 'customer', name: c.name, legacy_id: c.id }, proposal: this._customerProposal(m, resolve, c.id, null), evidence: { code: c.code, terms: c.terms } }); }
    for (const [k, t] of resolve) if (t.type === 'new_customer') add({ key: `cust:new:${k}`, category: 4, label: t.name, account: '1200', party: { kind: 'customer', name: t.name, legacy_id: null }, proposal: this._customerProposal(m, resolve, null, k), evidence: { alias_key: k } });
    const az = profiles.find((c) => spec(c) === 'azad'); const azName = az ? az.name : 'Azad';
    add({ key: 'azad:receivable', category: 5, label: 'Azad: beef supplied to him (receivable)', account: '1210', party: { kind: 'customer', name: azName, legacy_id: az ? az.id : null, both: true }, proposal: az ? this._customerProposal(m, resolve, az.id, null) : null });
    let azBuy = 0, azLines = 0; for (const w of m.weeks) for (const p of w.purchases) if (special(p.supplier) === 'azad') { azBuy += p.amount; azLines++; }
    add({ key: 'azad:payable', category: 5, label: 'Azad: chicken supplied by him (payable)', account: '2120', party: { kind: 'supplier', name: azName, both: true }, evidence: { purchases_total: azBuy, lines: azLines, note: 'Purchase lines, not a balance. Nothing is assumed unpaid.' } });
    const dd = profiles.find((c) => spec(c) === 'dadai'); add({ key: 'dadai:receivable', category: 6, label: 'Dadai: sales awaiting Socovia confirmation', account: '1220', party: { kind: 'customer', name: dd ? dd.name : 'Dadai', legacy_id: dd ? dd.id : null }, proposal: dd ? this._customerProposal(m, resolve, dd.id, null) : null });
    let ddBuy = 0, ddLines = 0; for (const w of m.weeks) for (const p of w.purchases) if (special(p.supplier) === 'dadai') { ddBuy += p.amount; ddLines++; }
    add({ key: 'dadai:payable', category: 6, label: 'Dadai: purchases settled through Socovia', account: '2130', party: { kind: 'supplier', name: 'Dadai' }, applies: !!run.switches.dadai_purchase_leg, evidence: { purchases_total: ddBuy, lines: ddLines, note: run.switches.dadai_purchase_leg ? 'Purchase leg is switched on.' : 'The purchase leg through Socovia is off unless you switch it on.' } });
    const sup = new Map(); for (const w of m.weeks) for (const p of w.purchases) { const n = normName(p.supplier); if (!n || special(p.supplier) === 'azad' || special(p.supplier) === 'dadai') continue; const r = sup.get(n) || { spellings: new Set(), lines: 0, net: 0, credits: 0 }; r.spellings.add(String(p.supplier).trim().replace(/\s+/g, ' ')); r.lines++; r.net += p.amount; if (p.amount < 0) r.credits += -p.amount; sup.set(n, r); }
    for (const l of (m.lists.suppliers || [])) { const n = normName(l); if (n && !sup.has(n) && !['azad', 'dadai'].includes(special(l))) sup.set(n, { spellings: new Set([String(l).trim()]), lines: 0, net: 0, credits: 0 }); }
    for (const [n, r] of Array.from(sup.entries()).sort()) { const sp = Array.from(r.spellings).sort(); const soc = n.includes('socovia'); add({ key: `supp:${n}`, category: 7, label: sp[0], account: soc ? '2110' : '2100', party: { kind: 'supplier', name: soc ? 'Socovia' : sp[0] }, evidence: { purchases_total: r.net, lines: r.lines, credit_lines_value: r.credits, spellings: sp, note: 'Purchase lines only. A supplier balance is never inferred from purchases; enter the supplier statement balance.' } }); }
    const closing = last ? last.closing : []; const evInv = { last_archived_week: last ? last.id : null, closing_lines: closing.length, closing_value: closing.reduce((s, x) => s + x.amount, 0), draft_opening_lines: m.draft ? m.draft.opening.length : 0, note: 'The old stock list is evidence of what was counted then. Count and value at the cut-off.' };
    for (const [a, l] of [['1300', 'Inventory, beef'], ['1310', 'Inventory, lamb'], ['1320', 'Inventory, chicken'], ['1330', 'Inventory, other']]) add({ key: `inv:${a}`, category: 8, label: l, account: a, evidence: a === '1300' ? evInv : { note: 'See the beef item for the old stock list.' } });
    const holders = new Set(profiles.filter((c) => c.holding).map((c) => c.id)); for (const w of m.weeks) { for (const e of w.credit) if (e.delivery === 'on_stock' && e.customerId) holders.add(e.customerId); for (const d of w.deliveries) if (d.customerId) holders.add(d.customerId); }
    for (const id of Array.from(holders).sort()) { const c = profiles.find((x) => x.id === id); let onS = 0, del = 0; for (const w of m.weeks) { for (const e of w.credit) if (e.delivery === 'on_stock' && e.customerId === id) onS += e.qty; for (const d of w.deliveries) if (d.customerId === id) del += d.qty; } add({ key: `custody:${id}`, category: 9, label: `${c ? c.name : id}: kilograms held for the customer`, account: null, unit: 'register', party: { kind: 'customer', name: c ? c.name : id, legacy_id: id }, evidence: { on_stock_grams: onS, delivered_grams: del, note: 'Quantities only (no value, no journal). Enter the kilograms physically held, by cut.' } }); }
    add({ key: 'deposits', category: 10, label: 'Deposits and prepayments', account: '1400', evidence: { note: 'None in the old app.' } });
    add({ key: 'fixed:cost', category: 11, label: 'Equipment and fixtures, at cost', account: '1500', evidence: { note: 'None in the old app.' } }); add({ key: 'fixed:depr', category: 11, label: 'Accumulated depreciation', account: '1590', evidence: { note: 'None in the old app.' } });
    add({ key: 'loan', category: 12, label: 'Loan principal outstanding', account: '2500', evidence: { note: 'None in the old app.' } });
    add({ key: 'director', category: 13, label: "Director's current account (credit: the business owes him; debit: he owes the business)", account: '2600', evidence: { note: 'No personal-expense entry exists in the old app.' } });
    add({ key: 'capital', category: 14, label: 'Share capital', account: '3000', evidence: { note: 'None in the old app.' } }); add({ key: 'retained', category: 14, label: 'Retained earnings brought forward (credit profit, debit loss)', account: '3100', evidence: { note: 'None in the old app.' } });
    return S;
  }
  // Creates items that do not exist yet and refreshes evidence and proposals. Confirmed values are never touched; a proposal that changed under an accepted value flags it for re-confirmation.
  async buildItems() {
    const run = this._draft(); if (!this.model()) afail('NO_PRIMARY', 'Import the recovery file first.'); const ops = [];
    for (const s of this._specs()) {
      const key = `${RUN}/${s.key}`; const cur = this.db.get('mig_items', key); const applies = s.applies === undefined ? true : s.applies;
      if (!cur) { ops.push({ store: 'mig_items', key, value: { run: RUN, key: s.key, category: s.category, label: s.label, account: s.account, party: s.party || null, unit: s.unit, state: 'missing', side: s.account ? NORMAL[s.account] : null, amount: null, source: null, note: '', confirmed_at: null, version: 0, reconfirm: false, applies, evidence: s.evidence || null, proposal: s.proposal || null, lots: [] } }); continue; }
      let reconfirm = cur.reconfirm; let reason = cur.reconfirm_reason || null; if (cur.state === 'confirmed' && cur.source === 'legacy_formula' && s.proposal && (s.proposal.amount !== cur.amount || s.proposal.side !== cur.side)) { reconfirm = true; reason = { kind: 'proposal_changed', was: { amount: cur.amount, side: cur.side }, now: { amount: s.proposal.amount, side: s.proposal.side } }; }
      const next = { ...cur, label: s.label, party: s.party || cur.party, applies, evidence: s.evidence || null, proposal: s.proposal || null, reconfirm, reconfirm_reason: reconfirm ? reason : null };
      if (JSON.stringify(next) !== JSON.stringify(cur)) ops.push({ store: 'mig_items', key, value: next });
    }
    if (ops.length) await this.db.commit(ops); return ops.length;
  }
  // change: { state:'zero'|'confirmed'|'accept_proposal', amount (cents), side:'D'|'C', source, note, lots:[{cut,grams}], lender }
  async setItem(key, change) {
    const run = this._draft(); const it = this.item(key); if (!it) afail('UNKNOWN_ITEM', 'That item does not exist.'); if (!it.applies) afail('ITEM_NOT_APPLICABLE', 'That item is switched off.');
    const at = this.clock(); let next;
    if (change.state === 'zero') { const ex = exceptionsOf(it, 0, it.side); if (ex.length && !realNote(change.note)) afail('NOTE_REQUIRED', `Say why this is nil: ${ex.join('; ')}.`); next = { ...it, state: 'zero', amount: 0, source: 'owner', note: String(change.note || 'Confirmed nil on purpose').trim(), confirmed_at: at, reconfirm: false, lots: [], exceptional: ex.length ? ex : null }; }
    else if (change.state === 'accept_proposal') { if (!it.proposal) afail('NO_PROPOSAL', 'There is no proposal for this item.'); if (COUNTED_CATS.has(it.category)) afail('PROPOSAL_NOT_ALLOWED', 'Cash, bank, Juice and stock are counted or read from a statement; a figure from the old-app formula cannot be accepted here.'); next = { ...it, state: 'confirmed', amount: it.proposal.amount, side: it.proposal.side, source: 'legacy_formula', note: `Accepted from the old-app formula: ${it.proposal.formula}`, confirmed_at: at, reconfirm: false, accepted_proposal: it.proposal, exceptional: null }; if (next.amount === 0) next.state = 'zero'; }
    else if (change.state === 'confirmed') {
      if (!SOURCES[change.source]) afail('SOURCE_REQUIRED', 'Say where the figure comes from (counted, statement, agreed with the party or entered).'); if (change.source === 'legacy_formula') afail('SOURCE_NOT_ALLOWED', 'A figure from the old-app formula is accepted from the proposal, never typed in as a source.'); if (COUNTED_CATS.has(it.category) && !COUNTED_SOURCES.includes(change.source)) afail('SOURCE_NOT_ALLOWED', 'For cash, bank, Juice and stock the source is counted, a statement, or entered by the owner.'); change = { ...change, note: String(change.note == null ? '' : change.note).trim() || AUTO_NOTE[change.source] };
      if (it.unit === 'register') { const lots = Array.isArray(change.lots) ? change.lots : []; if (!lots.length || !lots.every((l) => String(l.cut || '').trim() && Number.isInteger(l.grams) && l.grams > 0)) afail('LOTS_REQUIRED', 'Enter at least one cut with a weight above zero, or mark the item as zero.'); next = { ...it, state: 'confirmed', lots: lots.map((l) => ({ cut: String(l.cut).trim(), grams: l.grams })), source: change.source, note: String(change.note).trim(), confirmed_at: at, reconfirm: false }; }
      else { if (!Number.isInteger(change.amount) || change.amount < 0) afail('BAD_AMOUNT', 'Enter an amount of zero or more.'); const side = change.side || NORMAL[it.account]; if (!['D', 'C'].includes(side)) afail('BAD_SIDE', 'Side must be debit or credit.'); const amt = change.amount; if (side !== NORMAL[it.account] && !['cust', 'supp', 'azad', 'dadai', 'director', 'retained'].some((p) => it.key.startsWith(p))) afail('SIDE_NOT_ALLOWED', 'This item cannot be on the other side.');
        const ex = exceptionsOf(it, amt, side); if (ex.length && !realNote(change.note)) afail('NOTE_REQUIRED', `Say why: ${ex.join('; ')}. A routine figure needs no note, but a difference from the old records must be explained.`);
        next = { ...it, state: amt === 0 ? 'zero' : 'confirmed', amount: amt, side, source: change.source, note: String(change.note).trim(), confirmed_at: at, reconfirm: false, reconfirm_reason: null, lots: [], exceptional: ex.length ? ex : null }; if (it.key === 'loan') next.lender = String(change.lender || '').trim() || null; if (it.key === 'loan' && amt > 0 && !next.lender) afail('LENDER_REQUIRED', 'Name the lender.'); }
    } else afail('BAD_STATE', 'Choose zero, confirmed or accept the proposal.');
    next.version = it.version + 1;
    await this.db.commit([{ store: 'mig_items', key: `${RUN}/${key}`, value: next }, { store: 'mig_versions', key: `${RUN}/${key}@${next.version}`, value: { item: key, version: next.version, at, state: next.state, amount: next.amount, side: next.side, source: next.source, note: next.note, lots: next.lots, via: change.state, exceptional: next.exceptional || null } }, { store: 'mig_runs', key: RUN, value: { ...run, last_edit_at: at, report: null } }]);
    return next;
  }
  versions(key) { return this.db.filter('mig_versions', (v) => v.item === key).sort((a, b) => a.version - b.version); }
  // ---------- lighter confirming (UI-10): nil items together, the next outstanding item, progress ----------
  // Eligible: still missing (or waiting to be re-confirmed), an amount item (not a register), no old-app proposal, no stored amount in the evidence, not cash/bank/Juice/stock.
  nilEligible(it) {
    if (!it || !it.applies || it.unit === 'register') return false; if (NIL_NEVER.has(it.key) || COUNTED_CATS.has(it.category)) return false;
    if (it.proposal && it.proposal.amount > 0) return false; const ev = it.evidence || {}; if (['stored_bank_opening', 'closing_value', 'on_stock_grams'].some((k) => ev[k])) return false;
    if (it.category === 7 || it.category === 5 && it.key === 'azad:payable') return false;   // a supplier balance is read from the supplier's statement, never assumed nil
    return it.state === 'missing' || !!it.reconfirm;
  }
  async setNilMany(keys, { note } = {}) {
    const run = this._draft(); const list = Array.from(new Set(keys || [])); if (!list.length) afail('NOTHING_CHOSEN', 'Choose at least one item.');
    const items = list.map((k) => this.item(k)); if (items.some((i) => !i)) afail('UNKNOWN_ITEM', 'One of those items does not exist.');
    if (items.some((i) => !this.nilEligible(i) && !(i.state === 'zero' && i.applies))) afail('NOT_NIL_ELIGIBLE', 'Cash, bank, Juice, stock, receivables and supplier balances need a counted or stated figure; they cannot be confirmed nil together.');
    const todo = items.filter((i) => this.nilEligible(i)); if (!todo.length) afail('NOTHING_CHOSEN', 'Those items are already confirmed.');
    const at = this.clock(); const text = String(note || '').trim() || 'Confirmed nil on purpose'; const ops = []; const out = [];
    for (const it of todo) { const next = { ...it, state: 'zero', amount: 0, source: 'owner', note: text, confirmed_at: at, reconfirm: false, lots: [], version: it.version + 1 }; out.push(next); ops.push({ store: 'mig_items', key: `${RUN}/${it.key}`, value: next }, { store: 'mig_versions', key: `${RUN}/${it.key}@${next.version}`, value: { item: it.key, version: next.version, at, state: 'zero', amount: 0, side: next.side, source: 'owner', note: text, lots: [], via: 'zero_many' } }); }
    ops.push({ store: 'mig_runs', key: RUN, value: { ...run, last_edit_at: at, report: null } }); await this.db.commit(ops); return out;
  }
  _outstanding() { return this.items().filter((i) => i.applies && (i.state === 'missing' || i.reconfirm)); }
  nextOutstanding(after = null) { const o = this._outstanding(); if (!o.length) return null; if (after) { const i = o.findIndex((x) => x.key === after); if (i >= 0) return o[i + 1] || null; const here = this.item(after); const later = here ? o.find((x) => x.category > here.category || (x.category === here.category && x.key > here.key)) : null; if (later) return later; } return o[0]; }
  progress() { const all = this.items().filter((i) => i.applies); const open = all.filter((i) => i.state === 'missing' || i.reconfirm); return { total: all.length, done: all.length - open.length, open: open.length, reconfirm: open.filter((i) => i.reconfirm).length }; }
  // FN-16: the opening difference, where it sits and which report supports it.
  equityStatus() { const ol = this.openingLines(); const run = this.run(); return { unresolved: ol.residual, debit: ol.debit, credit: ol.credit, account: '3200', label: 'Unallocated opening equity', report_hash: run && run.report ? run.report.hash : null, reported: !!(run && run.report) }; }

  // ---------- opening journal lines (also used for the preview) ----------
  openingLines() {
    const lines = []; for (const it of this.items()) { if (!it.applies || it.unit === 'register' || it.state !== 'confirmed' || !it.amount) continue; lines.push({ account: it.account, amount: it.amount, side: it.side, party: it.party ? it.party.name : undefined, item: it.key }); }
    let d = 0, c = 0; for (const l of lines) (l.side === 'D' ? (d += l.amount) : (c += l.amount)); return { lines, debit: d, credit: c, residual: d - c };
  }

  // ---------- the eight activation checks ----------
  newestLegacyStamp() { const m = this.model(); let newest = ''; if (!m) return newest; for (const w of [...m.weeks]) { if (w.savedAt && w.savedAt > newest) newest = w.savedAt; for (const e of w.credit) if (e.date && `${e.date}T00:00:00.000Z` > newest) newest = `${e.date}T00:00:00.000Z`; for (const p of w.purchases) if (p.date && `${p.date}T00:00:00.000Z` > newest) newest = `${p.date}T00:00:00.000Z`; } return newest; }
  gates() {
    const run = this._need(); const m = this.model(); const items = this.items(); const G = []; const g = (n, ok, text, detail = []) => G.push({ n, ok, text, detail });
    g(0, !!run.cutoff && !!m, 'A cut-off date has been chosen (nothing is preset)', run.cutoff ? [] : ['Choose the cut-off date.']);
    const open = items.filter((i) => i.applies && i.unit !== undefined && (i.state === 'missing' || i.reconfirm)); g(1, items.length > 0 && !open.length, 'No item is Missing or waiting to be re-confirmed', open.map((i) => `${i.label}${i.reconfirm ? ' (re-confirm)' : ''}`));
    const ol = this.openingLines(); const noReason = ol.lines.some((l) => l.account === '9990'); g(2, !noReason, 'The opening entry balances (the difference goes to unallocated equity 3200, never forced to zero)', noReason ? ['An amount in 9990 needs a reason.'] : [`Difference to unallocated equity: ${rs(ol.residual)}`]);
    const unmapped = this.names().filter((n) => !n.decision); g(3, !unmapped.length, 'Every credit-entry name is mapped or marked legacy only', unmapped.slice(0, 20).map((n) => n.spellings[0]));
    const st = run.cutoff ? this.straddling(run.cutoff) : []; const splitOk = !st.length || !!(run.midweek && run.midweek.split_confirmed_at && items.filter((i) => RECONFIRM_CATS.has(i.category) && i.category === 8).every((i) => !i.applies || (i.state !== 'missing' && !i.reconfirm && (i.state === 'zero' || i.source === 'counted'))));
    g(4, splitOk, 'No week straddles the cut-off (a mid-week date needs a stock count and a recorded split)', st.map((w) => `Week ${w.start} to ${w.end} straddles ${run.cutoff}`));
    const snap = this.currentSnapshot(); const exp = snap ? snap.exported_at : ''; const newest = this.newestLegacyStamp(); const lastConf = items.reduce((a, i) => (i.confirmed_at && i.confirmed_at > a ? i.confirmed_at : a), ''); const detail5 = [];
    if (!snap) detail5.push('No legacy export recorded.'); if (snap && newest && exp < newest) detail5.push('The export is older than the newest legacy entry. Take a fresh export.'); if (snap && lastConf && exp < lastConf) detail5.push('The export is older than the last confirmed balance. Take a fresh export after confirming balances.');
    if (m && m.draft && (m.draft.credit.length || m.draft.purchases.length || DAYS.some((d) => m.draft.days[d].cash !== null || m.draft.days[d].juice !== null))) detail5.push('A draft week with entries is still open in the old app. Archive or discard it there, then take a fresh export.');
    g(5, !detail5.length && !!snap, 'A fresh legacy export is recorded and is not older than the newest legacy entry or the confirmed balances', snap ? [`Export hash ${snap.file_hash.slice(0, 16)}`, ...detail5] : detail5);
    const bk = this.db.all('backups').filter((b) => b.status === 'verified' && b.exported_at >= run.last_edit_at); g(6, bk.length > 0, 'A backup exported after the last edit is marked verified', bk.length ? [] : ['Make a backup now, and verify it.']);
    const rp = run.report && run.report.generated_at >= run.last_edit_at; g(7, !!rp, 'The reconciliation report is generated and its hash stored', rp ? [`Report hash ${run.report.hash.slice(0, 16)}`] : ['Generate the reconciliation report.']);
    return G;
  }
  readiness() { const G = this.gates(); const first = G.find((x) => !x.ok); return { gates: G, ready: !first, first }; }

  // ---------- reconciliation report (hash stored; it describes, it does not change anything) ----------
  async buildReport() {
    const run = this._need(); const m = this.model(); if (!m) afail('NO_PRIMARY', 'Import the recovery file first.'); const snap = this.currentSnapshot(); const T = legacyTotals(m);
    const stored = { weeks: m.weeks.length, revenue_stored: m.weeks.reduce((s, w) => s + (w.stored && w.stored.revenue !== undefined ? Math.round(Number(w.stored.revenue) * 100) : 0), 0) };
    const after = { weeks: m.weeks.filter((w) => run.cutoff && w.start >= run.cutoff).length, credit_entries: 0, purchase_lines: 0 }; if (run.cutoff) for (const w of m.weeks) { for (const e of w.credit) if (e.date >= run.cutoff) after.credit_entries++; for (const p of w.purchases) if (p.date >= run.cutoff) after.purchase_lines++; }
    const items = this.items().map((i) => ({ key: i.key, category: i.category, state: i.state, amount: i.amount, side: i.side, source: i.source, version: i.version, reconfirm: i.reconfirm, applies: i.applies, lots: i.lots, proposal: i.proposal ? { amount: i.proposal.amount, side: i.proposal.side } : null, proposal_difference: i.proposal && i.state === 'confirmed' && i.source !== 'legacy_formula' ? { proposed: i.proposal.amount, confirmed: i.amount } : null }));
    const body = { snapshot: { id: snap.id, file_hash: snap.file_hash, exported_at: snap.exported_at }, cutoff: run.cutoff, totals: { weeks: T.weeks, first_week: T.firstWeek, last_week: T.lastWeek, cash: T.cash, juice: T.juice, cheque: T.cheque, credit: T.credit, revenue: T.revenue, revenue_as_stored_by_old_app: stored.revenue_stored, purchases_net: T.purchasesNet, purchase_credits: T.purchaseCredits, negative_lines: T.negativeLines, credit_entries: T.creditEntries, purchase_lines: T.purchaseLines, stored_mismatch_weeks: T.storedMismatch, ledger_settlements: T.creditLedger, expenses: T.expenses, payments: T.payments }, legacy_after_cutoff_not_imported: after, irregularities: irregularities(m).map((x) => ({ code: x.code, count: x.count })), names: this.names().map((n) => ({ key: n.key, decision: n.decision && n.decision.type })), items, opening: (({ debit, credit, residual }) => ({ debit, credit, residual, goes_to: '3200', label: 'Unallocated opening equity (a difference that is explained later, never retained earnings or profit)' }))(this.openingLines()) };
    const hash = hashOf(body); const id = `rep-${hash.slice(0, 16)}`; const generated_at = this.clock();
    await this.db.commit([{ store: 'mig_reports', key: id, value: { id, hash, body } }, { store: 'mig_runs', key: RUN, value: { ...run, report: { id, hash, generated_at } } }]);
    return { id, hash, body };
  }

  // ---------- activation: one opening entry, crash-safe ----------
  _typedOk(typed, cutoff) { const t = String(typed || '').trim().toLowerCase().replace(/\s+/g, ' '); return t === `activate ${cutoff}` || t === `activate ${niceDate(cutoff).toLowerCase()}`; }
  async _ensureParty(spec, run) {
    let p = this.engine.parties.byName(spec.name); const kinds = spec.both ? ['customer', 'supplier'] : [spec.kind]; if (p) return p.id;
    const control = {}; if (spec.both && spec.name) { control.customer = '1210'; control.supplier = '2120'; } else if (spec.kind === 'customer') control.customer = this._customerControl(spec); else control.supplier = this._supplierControl(spec);
    p = await this.engine.parties.create({ name: spec.name, kinds, control }); return p.id;
  }
  _customerControl(spec) { return special(spec.name) === 'dadai' ? '1220' : special(spec.name) === 'azad' ? '1210' : '1200'; }
  _supplierControl(spec) { const s = special(spec.name); return s === 'socovia' ? '2110' : s === 'dadai' ? '2130' : s === 'azad' ? '2120' : '2100'; }
  async _ensureParties() {
    const ids = {}; const done = new Map(); const run = this.run();
    for (const it of this.items()) { if (!it.applies || !it.party || (it.state !== 'confirmed')) continue; const k = `${it.party.kind}:${normName(it.party.name)}`; if (it.account === '1210' || it.account === '2120') { if (!done.has('azad')) done.set('azad', await this._ensureParty({ name: it.party.name, both: true, kind: 'customer' }, run)); ids[it.key] = done.get('azad'); continue; }
      if (!done.has(k)) { let p = this.engine.parties.byName(it.party.name); if (!p) p = await this.engine.parties.create({ name: it.party.name, kinds: [it.party.kind], control: { [it.party.kind]: it.party.kind === 'customer' ? this._customerControl(it.party) : this._supplierControl(it.party) } }); done.set(k, p.id); } ids[it.key] = done.get(k); }
    return ids;
  }
  async _perform(run) { // every step is repeatable: the opening entry carries an idempotency key, and loan and custody registrations check before writing
    const E = this.engine; const plan = run.activation; if (E.settings.cutoff !== run.cutoff) await E.setSetting('cutoff', run.cutoff);
    const ids = await this._ensureParties(); const ol = this.openingLines();
    const lines = ol.lines.map((l) => ({ account: l.account, amount: l.amount, side: l.side, ...(ids[l.item] ? { party: ids[l.item] } : {}) }));
    let opening = null; if (lines.length) { const r = await E.post('R42', { date: run.cutoff, lines, memo: 'Opening balances (confirmed items)' }, { key: plan.key }); opening = r.txn.id; }
    const loan = this.item('loan'); if (opening && loan && loan.applies && loan.state === 'confirmed' && loan.amount) { const have = E.store.find('loans', (x) => x.txn_id === opening && x.opening); if (!have) await E.loans.registerOpening({ opening_txn: opening, lender: loan.lender, principal: loan.amount }); }
    for (const it of this.items()) if (it.unit === 'register' && it.state === 'confirmed') { const party = ids[it.key] || (await this._ensureParty({ ...it.party, kind: 'customer' }, run)); await E.post('R08', { date: run.cutoff, customer: party, lines: it.lots.map((l) => ({ cut: l.cut, grams: l.grams, rate: '0.01', placeholder: true })) }, { key: `${plan.key}:custody:${it.key}` }); }
    return { opening_txn: opening, lines: lines.length };
  }
  async activate({ typed, by = 'owner' } = {}) {
    const run = this._need(); if (run.status === 'activated') afail('ALREADY_ACTIVATED', 'The migration is already activated. Changes are made as opening amendments.'); if (run.status === 'activating') afail('ACTIVATION_IN_PROGRESS', 'Activation was interrupted. Open the Migration Centre to finish it.');
    const rd = this.readiness(); if (!rd.ready) afail('GATE_FAILED', `Activation is blocked: ${rd.first.text}`, { gate: rd.first });
    if (!this._typedOk(typed, run.cutoff)) afail('CONFIRMATION_MISMATCH', `Type: ACTIVATE ${run.cutoff}`);
    const ol = this.openingLines(); const planHash = hashOf({ cutoff: run.cutoff, lines: ol.lines, custody: this.items().filter((i) => i.unit === 'register' && i.state === 'confirmed').map((i) => [i.key, i.lots]) });
    const plan = { key: `activation:${RUN}:${planHash.slice(0, 24)}`, plan_hash: planHash, started_at: this.clock(), by };
    const started = { ...run, status: 'activating', activation: plan };
    await this.db.commit([{ store: 'mig_runs', key: RUN, value: started }, { store: 'mig_log', key: `log-${plan.started_at}-activating`, value: { at: plan.started_at, event: 'activation_started', key: plan.key } }]);
    return this._finish(started);
  }
  async _finish(run) {
    const done = await this._perform(run); const at = this.clock();
    const items = Object.fromEntries(this.items().filter((i) => i.state === 'confirmed' || i.state === 'zero').map((i) => [i.key, { amount: i.amount, side: i.side, lots: i.lots }]));
    const fin = { ...run, status: 'activated', activation: { ...run.activation, completed_at: at, opening_txn: done.opening_txn, items } };
    await this.db.commit([{ store: 'mig_runs', key: RUN, value: fin }, { store: 'mig_log', key: `log-${at}-activated`, value: { at, event: 'activated', opening_txn: done.opening_txn, report_hash: run.report && run.report.hash } }]);
    return { status: 'activated', opening_txn: done.opening_txn, lines: done.lines, report_hash: run.report && run.report.hash };
  }
  // Called whenever the app opens. If the app stopped between "activation started" and "marked activated", finish the same plan (same key: nothing is posted twice).
  async recover() { const run = this.run(); if (!run || run.status !== 'activating') return { recovered: false }; const r = await this._finish(run); return { recovered: true, ...r }; }

  // ---------- amendments after activation (R43): difference only, dated on the cut-off, original figure kept ----------
  async amend(key, { amount, side, reason, by, lots }) {
    const run = this._need(); if (run.status !== 'activated') afail('NOT_ACTIVATED', 'Change items directly until activation.'); const it = this.item(key); if (!it) afail('UNKNOWN_ITEM', 'That item does not exist.'); if (!String(reason || '').trim()) afail('REASON_REQUIRED', 'A reason is required.'); if (!by) afail('APPROVAL_REQUIRED', 'Name who approved.');
    if (it.unit === 'register') afail('USE_STOCK_ENTRY', 'Held-stock quantities are corrected with a stock movement, not an opening amendment.');
    const before = run.activation.items[key] || { amount: 0, side: NORMAL[it.account] }; const norm = NORMAL[it.account]; const sgn = (a, s) => (s === norm ? a : -a);
    const delta = sgn(amount, side || norm) - sgn(before.amount || 0, before.side || norm); if (delta === 0) afail('NO_CHANGE', 'The value is the same as before.');
    const pid = it.party ? (this.engine.parties.byName(it.party.name) || {}).id : undefined; const at = this.clock();
    const res = await this.engine.post('R43', { date: run.cutoff, account: it.account, amount: Math.abs(delta), side: delta > 0 ? norm : (norm === 'D' ? 'C' : 'D'), party: pid, reason: String(reason).trim() }, { approval: { by }, key: `amend:${key}:${hashOf({ amount, side, reason, v: it.version }).slice(0, 16)}`, reason: String(reason).trim() });
    const next = { ...it, state: amount === 0 ? 'zero' : 'confirmed', amount, side: side || norm, version: it.version + 1, note: `${it.note} | amended: ${String(reason).trim()}`, confirmed_at: at };
    await this.db.commit([{ store: 'mig_items', key: `${RUN}/${key}`, value: next }, { store: 'mig_versions', key: `${RUN}/${key}@${next.version}`, value: { item: key, version: next.version, at, state: next.state, amount, side: next.side, source: 'amendment', note: String(reason).trim(), lots: [], via: 'amend', original: { amount: before.amount, side: before.side }, txn: res.txn.id } }, { store: 'mig_runs', key: RUN, value: { ...run, activation: { ...run.activation, items: { ...run.activation.items, [key]: { amount, side: next.side, lots: [] } } } } }]);
    return { txn: res.txn.id, delta };
  }
}


__exports.CATEGORIES = CATEGORIES;
__exports.SOURCES = SOURCES;
__exports.exceptionsOf = exceptionsOf;
__exports.MigrationCentre = MigrationCentre;
__exports.sha256Text = sha256Text;
};
__defs["app/backup.mjs"] = function (__exports) {
// Backup and staged restore. One JSON file holds every engine store and every app store. Wording is exact and modest:
//   Generated = the file was built; Export started = the phone was asked to save it; Verified = the owner brought the file back and every check passed.
// Nothing here ever says "saved safely". A restore never overwrites the current ledger: it builds a NEW ledger database from the file, checks it,
// and only then switches the pointer; the previous database stays for one-tap roll-back. Nothing is deleted.
const { COLLECTIONS, MemoryPersistence } = __r("engine/store.mjs");
const { Engine } = __r("engine/engine.mjs");
const { sha256Text, hashOf } = __r("engine/hash.mjs");
const { APP_STORES, APPEND_ONLY } = __r("app/appdb.mjs");
const { AppError, afail } = __r("app/errors.mjs");
const { ledgerDbName } = __r("app/open.mjs");

const BACKUP_FORMAT = 'dsbeef-backup';
const BACKUP_VERSION = 1;
const STATE_STORES = ['mig_runs', 'mig_items', 'aliases', 'mig_decisions', 'drafts'];      // replaced by the backup's version so they agree with the restored ledger
const EVIDENCE_STORES = ['legacy_snapshots', 'legacy_records', 'mig_versions', 'mig_reports', 'mig_log'];   // only ever added to
const pad = (n) => String(n).padStart(2, '0');
const backupName = (iso, prefix = 'DSBeef-TEST') => { const d = new Date(new Date(iso).getTime() + 4 * 3600 * 1000); return `${prefix}_BACKUP_${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}_${pad(d.getUTCHours())}-${pad(d.getUTCMinutes())}-${pad(d.getUTCSeconds())}.json`; };

function controlTotals(E) {
  const tb = E.trialBalance(); const rows = tb.rows || []; let seq = 0; for (const j of E.allJournals()) if (j.seq > seq) seq = j.seq;
  return { journals: E.store.count('journals'), lines: E.store.count('lines'), source_txns: E.store.count('source_txns'), debit: tb.debit, credit: tb.credit, trial_balance_hash: hashOf(rows), invoices_issued: E.store.count('invoices'), highest_journal_seq: seq, parties: E.store.count('parties'), rev: (E.store.get('meta', 'rev') || { n: 0 }).n };
}

// ---------- the state fingerprint (0.6.1, A02) ----------
// A backup is current only while it holds everything that would be lost if the phone were lost now. That is the whole ledger, the business details, the pick-lists, the stock-holder
// settings, the offals confirmations, the Migration Centre decisions and the imported migration records. Only records ABOUT checking and backing up are left out: the backup
// list itself, the reminder acknowledgement, integrity-check runs, the generated reconciliation report, and the counters that those bump. The fingerprint also carries the
// ledger's identity, so a restored or different ledger with the same revision and journal count can never pass as the same state.
const VOLATILE_COLLECTIONS = new Set(['integrity_runs', 'backup_log']);
const VOLATILE_META = new Set(['rev', 'seq:audit', 'seq:integrity']);
const VOLATILE_SETTINGS = new Set(['backup_reminder_shown']);
const MIG_STATE = ['mig_runs', 'mig_items', 'aliases', 'mig_decisions'], MIG_EVIDENCE = ['legacy_snapshots', 'legacy_records', 'mig_versions', 'mig_log'];
const STATE_LABELS = { ledger: 'entries in the books', ledger_id: 'a different ledger', 'settings.business': 'business details', 'settings.lists': 'pick-lists', 'settings.stock_holders': 'stock-holder settings', 'settings.customer_caps': 'customer settings', 'settings.fund_checks': 'money account checks', 'settings.commitments': 'regular bills', 'settings.offals_confirmed': 'offals confirmations', 'settings.primary_snapshot': 'the imported recovery data', migration: 'Migration Centre decisions', evidence: 'imported migration records' };
const labelState = (key) => STATE_LABELS[key] || (key.startsWith('settings.') ? `setting ${key.slice(9)}` : key);
const sortedPairs = (pairs) => pairs.slice().sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
const ledgerCache = new WeakMap();
// One rule for both: the live books and the books inside a backup file are hashed the same way, record by record, so "the same books" means the same records and not the same counts (0.7.1, C01).
function hashBooks(pairsOf) {
  const o = {}; for (const coll of COLLECTIONS) { if (VOLATILE_COLLECTIONS.has(coll)) continue; const recs = sortedPairs(pairsOf(coll).filter(([k]) => !(coll === 'meta' && VOLATILE_META.has(k))).filter(([, v]) => !(coll === 'audit_log' && v && v.entity === 'integrity_run'))); o[coll] = sha256Text(JSON.stringify(recs)); }
  return sha256Text(JSON.stringify(o));
}
function ledgerHash(E) {
  const key = `${(E.store.get('meta', 'rev') || { n: 0 }).n}:${E.store.count('journals')}:${E.store.count('source_txns')}:${E.store.count('audit_log')}`; const c = ledgerCache.get(E); if (c && c.key === key) return c.hash;
  const hash = hashBooks((coll) => E.store.keys(coll).map((k) => [k, E.store.get(coll, k)])); ledgerCache.set(E, { key, hash }); return hash;
}
// The books a backup file really holds, read from its own records (never from what it says about itself).
const fileLedgerHash = (file) => hashBooks((coll) => ((file.stores.engine[coll] || { records: [] }).records));
// Does the file hold every record the phone holds now, unchanged? (Counters in the meta collection and records about checking and backing up are not part of the books.) If so the phone is simply BEHIND the file.
function fileContainsLive(E, file) {
  for (const coll of COLLECTIONS) { if (VOLATILE_COLLECTIONS.has(coll) || coll === 'meta') continue; const have = new Map(((file.stores.engine[coll] || { records: [] }).records));
    for (const k of E.store.keys(coll)) { const v = E.store.get(coll, k); if (coll === 'audit_log' && v && v.entity === 'integrity_run') continue; if (!have.has(k) || JSON.stringify(have.get(k)) !== JSON.stringify(v)) return false; } }
  return true;
}
// The part of the fingerprint that does not depend on the ledger engine: settings, Migration Centre state and imported-record evidence. `read(storeName)` yields [key, value] pairs.
// It works the same on the live database and on the stores inside a backup file, so a backup is judged by what it actually contains, whatever version of the app made it (0.7.0, B03).
function appParts(parts, read) {
  const settings = sortedPairs(Array.from(read('settings'))); for (const [k, v] of settings) if (!VOLATILE_SETTINGS.has(k)) parts[`settings.${k}`] = sha256Text(JSON.stringify(v));
  const mig = {}; for (const st of MIG_STATE) mig[st] = sortedPairs(Array.from(read(st)).map(([k, v]) => [k, st === 'mig_runs' && v ? { ...v, report: null } : v])); parts.migration = sha256Text(JSON.stringify(mig));
  const ev = {}; for (const st of MIG_EVIDENCE) { const keys = Array.from(read(st)).map(([k]) => k).sort(); ev[st] = [keys.length, sha256Text(keys.join('\n'))]; } parts.evidence = sha256Text(JSON.stringify(ev));
  return parts;
}
const fileReader = (file) => (name) => (file.stores && file.stores.app && file.stores.app[name] ? file.stores.app[name].records : []);
function stateFingerprint(E, db) { const parts = appParts({ ledger_id: E.ledgerInfo.id, ledger: ledgerHash(E) }, (name) => storeEntries(db, name)); return { v: 1, hash: sha256Text(JSON.stringify(parts)), parts }; }
// The names of the parts that differ between two fingerprints (an empty list means the same state).
const stateDiff = (a, b) => { const keys = new Set([...Object.keys(a.parts), ...Object.keys(b.parts)]); return [...keys].filter((k) => a.parts[k] !== b.parts[k]); };
const recordsOf = (pairs) => pairs.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
function buildBackup({ engine, db, config, clock, device = 'iPhone (this device)' }) {
  const at = clock(); const eng = {}; for (const c of COLLECTIONS) { const recs = recordsOf(engine.store.keys(c).map((k) => [k, engine.store.get(c, k)])); eng[c] = { count: recs.length, sha256: sha256Text(JSON.stringify(recs)), records: recs }; }
  const app = {}; for (const s of APP_STORES) { if (s === 'backups') continue; const recs = recordsOf(Array.from(storeEntries(db, s))); app[s] = { count: recs.length, sha256: sha256Text(JSON.stringify(recs)), records: recs }; }
  const reg = db.get('registry', 'active'); const info = engine.ledgerInfo;
  const body = { format: BACKUP_FORMAT, formatVersion: BACKUP_VERSION, build: { app: config.version, engine: info.engine_version, environment: config.env }, schema: { engine_db: 2, app_db: 1, collections: COLLECTIONS.length, app_stores: APP_STORES.length - 1 }, database: { ledger_id: info.id, ledger_db: reg ? reg.ledger_db : null, created_at: info.created_at, mode: info.mode }, exported_at: at, exported_at_mu: new Date(new Date(at).getTime() + 4 * 3600 * 1000).toISOString().replace('Z', '+04:00'), device, control: { ...controlTotals(engine), state: stateFingerprint(engine, db) }, stores: { engine: eng, app } };
  const file_sha256 = sha256Text(JSON.stringify(body)); const text = JSON.stringify({ ...body, file_sha256 });
  return { name: backupName(at, config.backupPrefix), text, file_sha256, exported_at: at, bytes: new TextEncoder().encode(text).length, control: body.control };
}
function* storeEntries(db, s) { for (const [k, v] of db._s(s)) yield [k, v]; }

// Every check that can be made on the file alone. Returns { ok, errors, header } and never throws.
function inspectBackup(text) {
  const out = { ok: false, errors: [], header: null }; let d; try { d = JSON.parse(text); } catch { out.errors.push('The file is not valid JSON. It may be cut short.'); return out; }
  if (!d || d.format !== BACKUP_FORMAT) { out.errors.push('This is not a backup made by this app.'); return out; } if (d.formatVersion !== BACKUP_VERSION) { out.errors.push(`Backup format ${d.formatVersion} is not understood by this build.`); return out; }
  const { file_sha256, ...body } = d; if (sha256Text(JSON.stringify(body)) !== file_sha256) out.errors.push('The whole-file checksum does not match: the file was changed or damaged.');
  for (const [grp, stores] of Object.entries(d.stores || {})) for (const [name, s] of Object.entries(stores)) { if (!Array.isArray(s.records) || s.records.length !== s.count) out.errors.push(`${grp}/${name}: record count does not match.`); else if (sha256Text(JSON.stringify(s.records)) !== s.sha256) out.errors.push(`${grp}/${name}: checksum does not match.`); }
  for (const c of COLLECTIONS) if (!d.stores || !d.stores.engine || !d.stores.engine[c]) out.errors.push(`The engine store ${c} is missing from the file.`);
  out.header = { exported_at: d.exported_at, exported_at_mu: d.exported_at_mu, device: d.device, build: d.build, database: d.database, control: d.control, file_sha256 }; out.ok = !out.errors.length; out.file = d; return out;
}

// Does the file really hold what it says? The books are rebuilt in a scratch copy in memory, checked by the same integrity test the app uses, and the rebuilt totals and the state of the settings,
// Migration Centre decisions and records are compared with what the file declares. This reads the actual recoverable contents, not just their counts. Nothing on the phone is touched.
async function recoverCheck(file, clock) {
  const errors = []; const p = new MemoryPersistence(); await seedPersistence(p, file.stores.engine); let engine;
  try { engine = await Engine.open({ persistence: p, clock, expectLedgerId: file.database.ledger_id }); } catch (e) { return [`The books in the file could not be opened (${e.message}).`]; }
  const chk = engine.integrity.check(); if (!chk.ok) errors.push(`The books in the file fail the integrity check (${chk.checks.filter((c) => !c.ok).map((c) => c.id).join(', ')}).`);
  const t = controlTotals(engine), b = file.control || {}; for (const k of ['journals', 'lines', 'source_txns', 'debit', 'credit', 'trial_balance_hash', 'highest_journal_seq', 'parties', 'invoices_issued']) if (b[k] !== undefined && t[k] !== b[k]) errors.push(`Rebuilding the books gives ${k} ${t[k]}, but the file declares ${b[k]}.`);
  if (b.state && b.state.parts) { const got = appParts({}, fileReader(file)); for (const k of Object.keys(got)) if (got[k] !== b.state.parts[k]) errors.push(`What the file holds for "${labelState(k)}" is not what it declares.`); for (const k of Object.keys(b.state.parts)) if (k !== 'ledger' && k !== 'ledger_id' && !(k in got)) errors.push(`"${labelState(k)}" is declared but missing from the file.`); if (b.state.parts.ledger !== ledgerHash(engine)) errors.push('The rebuilt books are not the books the file declares.'); }
  return errors;
}

class BackupManager {
  // newPersistence(name) -> an empty, opened persistence. Memory in tests, IndexedDB in the browser.
  constructor({ getEngine, setEngine, db, config, clock, newPersistence, seed, device }) { this.getEngine = getEngine; this.setEngine = setEngine; this.db = db; this.config = config; this.clock = clock; this.newPersistence = newPersistence; this.seed = seed; this.device = device; }
  list() { return this.db.all('backups').filter((b) => b.kind !== 'internal').sort((a, b) => (a.exported_at < b.exported_at ? 1 : -1)); }
  async generate() {
    const b = buildBackup({ engine: this.getEngine(), db: this.db, config: this.config, clock: this.clock, device: this.device }); const rec = { id: `bk-${b.file_sha256.slice(0, 16)}`, kind: 'manual', status: 'generated', name: b.name, exported_at: b.exported_at, file_sha256: b.file_sha256, bytes: b.bytes, control: b.control };
    await this.db.commit([{ store: 'backups', key: rec.id, value: rec }]); return { ...b, record: rec };
  }
  async markExportStarted(id) { const r = this.db.get('backups', id); if (!r) afail('UNKNOWN_BACKUP', 'Unknown backup.'); if (r.status === 'verified') return r; const n = { ...r, status: 'export_started', export_started_at: this.clock() }; await this.db.commit([{ store: 'backups', key: id, value: n }]); return n; }
  // The owner picked the file again. Verified only if the file is intact AND is exactly a backup this device generated.
  async verify(text) {
    const r = inspectBackup(text); if (!r.ok) return { status: 'failed', errors: r.errors };
    const rec = this.db.find('backups', (b) => b.kind !== 'internal' && b.file_sha256 === r.header.file_sha256); if (!rec) return { status: 'not_recognised', header: r.header, message: 'The file is intact, but this device did not generate it. It cannot be marked verified here.' };
    const rec2 = await recoverCheck(r.file, this.clock); if (rec2.length) return { status: 'failed', errors: ['The file is intact but what it holds cannot be recovered as promised:', ...rec2] };
    const n = { ...rec, status: 'verified', verified_at: this.clock() }; await this.db.commit([{ store: 'backups', key: rec.id, value: n }]); return { status: 'verified', record: n, header: r.header };
  }
  // Is a backup still current? A backup is current while the ledger holds exactly what it held when the backup was made. Anything that does not touch the ledger (making the
  // reconciliation report, changing a pick-list, saving or checking a backup) cannot make a backup out of date; one new entry does. The state says which step comes next.
  currency() {
    const cur = controlTotals(this.getEngine()); cur.state = stateFingerprint(this.getEngine(), this.db); const all = this.list();
    const judge = (b) => { if (!b) return null; const st = b.control && b.control.state; const changed = st ? stateDiff(st, cur.state) : null;
      return { id: b.id, name: b.name, status: b.status, exported_at: b.exported_at, current: !!st && changed.length === 0, legacy: !st, changed, changed_labels: changed ? changed.map(labelState) : [], changes_since: Math.max(0, cur.rev - (b.control ? b.control.rev : 0)), entries_since: Math.max(0, cur.source_txns - (b.control ? b.control.source_txns : 0)) }; };
    const latest = judge(all[0]); const verified = judge(all.find((b) => b.status === 'verified')); const rank = { verified: 3, export_started: 2, generated: 1 }; const currentOne = all.map(judge).filter((j) => j.current).sort((x, y) => (rank[y.status] || 0) - (rank[x.status] || 0))[0] || null;
    const state = currentOne && currentOne.status === 'verified' ? 'verified_current' : currentOne ? (currentOne.status === 'export_started' ? 'check_it' : 'save_it') : (verified || latest) ? 'outdated' : 'none';
    return { state, latest, verified, current: currentOne, ledger_rev: cur.rev };
  }
  // Plain words for what a backup is missing, for the screen and the Home reminder.
  describeOutdated(j) { if (!j) return ''; if (j.legacy) return 'It was made before backups recorded everything they hold, so it cannot be shown to be complete.'; const bits = []; if (j.entries_since) bits.push(`${j.entries_since} ${j.entries_since === 1 ? 'entry was' : 'entries were'} made after it`); const rest = j.changed_labels.filter((x) => x !== 'entries in the books'); if (rest.length) bits.push(`${rest.join(', ')} changed after it`); else if (!bits.length && j.changed_labels.length) bits.push('the books changed after it'); return bits.join('; ') + '.'; }
  reminderDue(today) { const last = this.list().find((b) => b.status === 'verified'); const lastGen = this.list()[0]; const shown = this.db.get('settings', 'backup_reminder_shown'); if (shown && shown.date === today) return null; const age = (iso) => (iso ? Math.floor((Date.parse(today) - Date.parse(iso.slice(0, 10))) / 86400000) : null); return { due: true, last_verified_days: last ? age(last.verified_at || last.exported_at) : null, last_generated_days: lastGen ? age(lastGen.exported_at) : null }; }
  async reminderShown(today) { await this.db.commit([{ store: 'settings', key: 'backup_reminder_shown', value: { date: today } }]); }

  // ---------- staged restore ----------
  // stage() reads the file and says what a restore would do RIGHT NOW. restore() never trusts that preview: it looks again at the current data and at the file immediately before
  // it switches anything, and refuses (changing nothing) if the data moved on after the preview (0.7.0, B02).
  stage(text) { const r = inspectBackup(text); if (!r.ok) return { ok: false, errors: r.errors }; return this._evaluate(r.file, r.header); }
  restage(st) { return st && st.file ? this.stage(JSON.stringify(st.file)) : { ok: false, errors: ['Nothing to review.'] }; }
  _evaluate(file, header) {
    const E = this.getEngine(); const cur = controlTotals(E); const bk = header.control; const sameLedger = header.database.ledger_id === E.ledgerInfo.id; const curState = stateFingerprint(E, this.db);
    // What the file holds is read from the file's own stores, never from its summary: a file written by an older version has no summary of the settings at all (B03).
    const bkParts = appParts({}, fileReader(file)); const otherDiffs = [...new Set([...Object.keys(bkParts), ...Object.keys(curState.parts)])].filter((k) => k !== 'ledger' && k !== 'ledger_id' && bkParts[k] !== curState.parts[k]);
    // The books are compared record by record, not by counting entries (0.7.1, C01): two different books can have the same identity, the same number of entries and the same number of revisions.
    const fileHash = fileLedgerHash(file); const declared = bk && bk.state && bk.state.parts ? bk.state.parts.ledger : null;
    const tampered = !!declared && declared !== fileHash;   // the file holds other books than it says it holds: restore() refuses it after rebuilding, with the reason
    const contentDiffers = fileHash !== curState.parts.ledger; const behind = sameLedger && contentDiffers && bk.rev >= cur.rev && bk.journals >= cur.journals && fileContainsLive(E, file);
    const diverged = sameLedger && contentDiffers && !behind; if (diverged) otherDiffs.push('ledger');
    const settingsChanges = this._settingsChanges(file); const older = bk.rev < cur.rev || bk.journals < cur.journals || (sameLedger && otherDiffs.some((k) => k !== 'ledger'));
    return { ok: true, header, same_ledger: sameLedger, current: cur, backup: bk, older, diverged, content_differs: contentDiffers, tampered, legacy_format: !bk.state, settings_changes: settingsChanges, requires_typed_choice: older || diverged || !sameLedger || settingsChanges.length > 0, also_differs: otherDiffs.map(labelState), higher_in_current: { journals: Math.max(0, cur.journals - bk.journals), source_txns: Math.max(0, cur.source_txns - bk.source_txns), revisions: Math.max(0, cur.rev - bk.rev) }, live_fingerprint: curState.hash, file };
  }
  _settingsChanges(file) {
    const have = new Map(this._settingsNow()); const want = new Map(((file.stores.app.settings || { records: [] }).records).filter(([k]) => !VOLATILE_SETTINGS.has(k))); const out = [];
    for (const [k, v] of want) { if (!have.has(k)) out.push({ key: k, label: labelState(`settings.${k}`), change: 'added' }); else if (JSON.stringify(have.get(k)) !== JSON.stringify(v)) out.push({ key: k, label: labelState(`settings.${k}`), change: 'replaced' }); }
    for (const k of have.keys()) if (!want.has(k)) out.push({ key: k, label: labelState(`settings.${k}`), change: 'removed' }); return out;
  }
  _nextLedgerNumber(reg) { const num = (n) => Number(((n || '').match(/-(\d+)$/) || [0, 0])[1]) || 0; return Math.max(num(reg.ledger_db), num(reg.previous_ledger_db), ((this.db.get('registry', 'reservation') || {}).n || 0)) + 1; }
  async restore(stagedOrText, { typed = '' } = {}) {
    const given = typeof stagedOrText === 'string' ? this.stage(stagedOrText) : stagedOrText; if (!given || !given.ok) afail('BACKUP_INVALID', ((given && given.errors) || ['Nothing to restore.']).join(' '));
    // The file is checked again, in the form it is about to be used, and the preview is rebuilt from the data as it is now.
    const again = inspectBackup(JSON.stringify(given.file)); if (!again.ok) afail('BACKUP_INVALID', again.errors.join(' ')); const d = again.file; const st = this._evaluate(d, again.header);
    if (typeof stagedOrText !== 'string' && given.live_fingerprint && given.live_fingerprint !== st.live_fingerprint) afail('STAGE_STALE', 'The data changed after you looked at this restore (an entry or a setting was changed). Nothing was changed. Choose the file again to see what the restore would do now.', { fresh: st });
    if (st.requires_typed_choice && String(typed).trim().toUpperCase() !== 'RESTORE OLDER') { const bits = []; if (st.older) bits.push('holds less than the current data'); if (st.diverged) bits.push('holds different entries from the books on the phone (not the same entries, even if their number is the same)'); if (!st.same_ledger) bits.push('belongs to another ledger'); if (st.settings_changes.length) bits.push(`would change: ${st.settings_changes.map((c) => `${c.label} (${c.change})`).join(', ')}`); afail('TYPED_CHOICE_REQUIRED', `This backup ${bits.join('; ')}. Type RESTORE OLDER to continue. Nothing has been changed.`, { settings_changes: st.settings_changes }); }
    const E = this.getEngine(); const reg = this.db.get('registry', 'active'); const fp0 = st.live_fingerprint;
    // 1. internal snapshot of the current state first (the last five are kept); a ledger number is reserved so an interrupted restore never leaves a half-built database that a later restore could reuse
    const snap = buildBackup({ engine: E, db: this.db, config: this.config, clock: this.clock, device: this.device }); const sid = `snap-${snap.file_sha256.slice(0, 16)}`;
    const old = this.db.filter('backups', (b) => b.kind === 'internal' && b.id !== sid).sort((a, b) => (a.exported_at < b.exported_at ? -1 : 1)); const n = this._nextLedgerNumber(reg); const ops = [{ store: 'backups', key: sid, value: { id: sid, kind: 'internal', status: 'generated', name: snap.name, exported_at: snap.exported_at, file_sha256: snap.file_sha256, bytes: snap.bytes, control: snap.control, payload: snap.text } }, { store: 'registry', key: 'reservation', value: { n, at: this.clock() } }];
    for (const o of old.slice(0, Math.max(0, old.length + 1 - 5))) if (o.id !== reg.previous_snapshot) ops.push({ store: 'backups', key: o.id, value: null }); await this.db.commit(ops);
    // 2. build a NEW ledger database from the file, then check it before anything points at it
    const name = ledgerDbName(this.config, n); const p = await this.newPersistence(name);
    await this.seed(p, d.stores.engine); let engine;
    try { engine = await Engine.open({ persistence: p, clock: this.clock, expectLedgerId: d.database.ledger_id }); const chk = engine.integrity.check(); if (!chk.ok) afail('RESTORE_INTEGRITY', 'The restored data failed the integrity check. The current data was not changed.', { failed: chk.checks.filter((c) => !c.ok).map((c) => c.id) }); const t = controlTotals(engine); const b = d.control;
      for (const k of ['journals', 'lines', 'source_txns', 'debit', 'credit', 'trial_balance_hash', 'highest_journal_seq']) if (t[k] !== b[k]) afail('RESTORE_TOTALS', `After restoring, ${k} is ${t[k]} but the backup says ${b[k]}. The current data was not changed.`);
      if (st.tampered) afail('RESTORE_CONTENT', 'What the file holds for "entries in the books" is not what it declares: it was changed after it was made. The current data was not changed.'); if (ledgerHash(engine) !== fileLedgerHash(d)) afail('RESTORE_CONTENT', 'After restoring, the books are not the books that were in the file. The current data was not changed.'); }
    catch (e) { throw e instanceof AppError ? e : new AppError('RESTORE_FAILED', `The backup could not be restored (${e.message}). The current data was not changed.`); }
    // 3. the last look: building the copy took time, during which the phone may have been used. If anything changed, nothing is switched.
    const fp1 = stateFingerprint(this.getEngine(), this.db).hash; if (fp1 !== fp0) afail('STAGE_STALE', 'The data changed while the restore was being prepared. Nothing was switched and nothing was lost. Choose the file again to see what the restore would do now.');
    // 4. app stores: state stores take the backup's version, evidence stores only gain records
    // 'drafts' (figures typed on Cash or Juice and not yet saved) belong to the screen of the moment, not to the books: a restore never brings them back.
    const aops = []; for (const [sName, st2] of Object.entries(d.stores.app)) { if (!APP_STORES.includes(sName) || sName === 'backups' || sName === 'registry' || sName === 'drafts') continue; const have = new Map(Array.from(storeEntries(this.db, sName)));
      if (EVIDENCE_STORES.includes(sName)) { for (const [k, v] of st2.records) if (!have.has(k)) aops.push({ store: sName, key: k, value: v }); }
      else if (STATE_STORES.includes(sName)) replaceOps(aops, sName, have, new Map(st2.records));
      else if (sName === 'settings') replaceOps(aops, sName, have, new Map(st2.records.filter(([k]) => !VOLATILE_SETTINGS.has(k))), VOLATILE_SETTINGS);
      else for (const [k, v] of st2.records) if (!have.has(k)) aops.push({ store: sName, key: k, value: v }); }
    // 5. switch the pointer (previous database kept for roll-back), in the same write as the app stores
    const reg2 = this.db.get('registry', 'active'); aops.push({ store: 'registry', key: 'active', value: { ...reg2, ledger_db: name, ledger_id: engine.ledgerInfo.id, previous_ledger_db: reg.ledger_db, previous_ledger_id: reg.ledger_id, previous_settings: this._settingsNow(), previous_snapshot: sid, restored_from: d.file_sha256 || null, restored_at: this.clock(), db_version: reg.db_version } });
    await this.db.commit(aops); this.setEngine(engine); return { status: 'restored', ledger_db: name, previous: reg.ledger_db, control: { ...controlTotals(engine), state: stateFingerprint(engine, this.db) }, snapshot: sid };
  }
  _settingsNow() { return Array.from(storeEntries(this.db, 'settings')).filter(([k]) => !VOLATILE_SETTINGS.has(k)).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]); }
  _snapshotFor(reg) {
    if (reg.previous_snapshot) { const r = this.db.get('backups', reg.previous_snapshot); if (r && r.payload) return r; }
    // a database restored by 0.6.1 or earlier does not name its snapshot: the newest internal snapshot of that ledger is the one taken just before that restore
    const c = this.db.filter('backups', (b) => b.kind === 'internal' && b.payload && b.control).sort((a, b) => (a.exported_at < b.exported_at ? 1 : -1)); for (const r of c) { try { if (JSON.parse(r.payload).database.ledger_id === reg.previous_ledger_id) return r; } catch { /* skip */ } } return null;
  }
  // One tap back to the database that was active before the last restore. The restored one is kept too. The business details, pick-lists, other settings AND the Migration Centre
  // decisions go back with the ledger (a restore replaced all of them with the backup's), in the same single write that moves the pointer (0.7.0, B01).
  async rollback(openPrevious) {
    const reg = this.db.get('registry', 'active'); if (!reg.previous_ledger_db) afail('NOTHING_TO_ROLL_BACK', 'There is no earlier database to go back to.');
    const engine = await openPrevious(reg.previous_ledger_db, reg.previous_ledger_id); const rec = this._snapshotFor(reg); let want = null; if (rec) { try { want = JSON.parse(rec.payload).stores.app; } catch { want = null; } }
    // the state being left is kept as a snapshot too, so that going back can itself be undone
    const E = this.getEngine(); const snap = buildBackup({ engine: E, db: this.db, config: this.config, clock: this.clock, device: this.device }); const sid = `snap-${snap.file_sha256.slice(0, 16)}`;
    const old = this.db.filter('backups', (b) => b.kind === 'internal' && b.id !== sid).sort((a, b) => (a.exported_at < b.exported_at ? -1 : 1));
    const ops = [{ store: 'backups', key: sid, value: { id: sid, kind: 'internal', status: 'generated', name: snap.name, exported_at: snap.exported_at, file_sha256: snap.file_sha256, bytes: snap.bytes, control: snap.control, payload: snap.text } },
      { store: 'registry', key: 'active', value: { ...reg, ledger_db: reg.previous_ledger_db, ledger_id: reg.previous_ledger_id, previous_ledger_db: reg.ledger_db, previous_ledger_id: reg.ledger_id, previous_settings: this._settingsNow(), previous_snapshot: sid, rolled_back_at: this.clock() } }];
    for (const o of old.slice(0, Math.max(0, old.length + 1 - 5))) ops.push({ store: 'backups', key: o.id, value: null });
    const result = { status: 'rolled_back', ledger_db: reg.previous_ledger_db, settings_restored: false, migration_restored: false };
    if (want) { const sset = (want.settings || { records: [] }).records.filter(([k]) => !VOLATILE_SETTINGS.has(k)); replaceOps(ops, 'settings', new Map(storeEntries(this.db, 'settings')), new Map(sset), VOLATILE_SETTINGS); result.settings_restored = true;
      for (const sName of STATE_STORES) { if (sName === 'drafts') continue; replaceOps(ops, sName, new Map(storeEntries(this.db, sName)), new Map((want[sName] || { records: [] }).records)); } result.migration_restored = true; }
    else if (Array.isArray(reg.previous_settings)) { replaceOps(ops, 'settings', new Map(storeEntries(this.db, 'settings')), new Map(reg.previous_settings), VOLATILE_SETTINGS); result.settings_restored = true; result.note = 'The earlier Migration Centre decisions were not kept by the version that made that restore, so they could not be put back.'; }
    await this.db.commit(ops); this.setEngine(engine); return result;
  }
}
// Make the store hold exactly `want`: write what differs, delete what is not wanted. Keys in `keep` are never touched.
function replaceOps(ops, store, have, want, keep = new Set()) { for (const [k, v] of want) if (JSON.stringify(have.get(k)) !== JSON.stringify(v)) ops.push({ store, key: k, value: v }); for (const k of have.keys()) if (!want.has(k) && !keep.has(k)) ops.push({ store, key: k, value: null }); }
// Write a backup's engine records into a brand-new, empty database. The database is not in use until verified and switched to.
async function seedPersistence(p, engineStores) {
  if (p.disk) { for (const [c, s] of Object.entries(engineStores)) { const m = p.disk.get(c); for (const [k, v] of s.records) m.set(k, JSON.parse(JSON.stringify(v))); } return; }
  const names = Object.keys(engineStores); await new Promise((resolve, reject) => { const tx = p.db.transaction(names, 'readwrite'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('aborted')); for (const c of names) { const os = tx.objectStore(c); for (const [k, v] of engineStores[c].records) os.put(v, k); } });
}

__exports.BACKUP_FORMAT = BACKUP_FORMAT;
__exports.BACKUP_VERSION = BACKUP_VERSION;
__exports.backupName = backupName;
__exports.STATE_LABELS = STATE_LABELS;
__exports.labelState = labelState;
__exports.stateDiff = stateDiff;
__exports.controlTotals = controlTotals;
__exports.stateFingerprint = stateFingerprint;
__exports.buildBackup = buildBackup;
__exports.inspectBackup = inspectBackup;
__exports.recoverCheck = recoverCheck;
__exports.BackupManager = BackupManager;
__exports.seedPersistence = seedPersistence;
};
__defs["app/funds.mjs"] = function (__exports) {
// Money accounts for the owner: the till, the business bank account, Juice funds and cheques not yet cleared, each with its own statement.
// Everything is read from the books. Nothing here posts anything. A balance here is the BOOK balance (what the entries say); a counted or externally checked balance is a separate, labelled record (see recordCount).
const { addDays } = __r("engine/dates.mjs");

const RULE_WORDS = { R01: 'Cash takings', R02: 'Juice takings', R03: 'Cheque takings', R05: 'Payment received', R14: 'Payment to supplier', R18: 'Cash deposited to the bank', R19: 'Cash taken out of the bank', R22: 'Juice transferred to the bank', R45: 'Moved between till and Juice', R42: 'Opening balance' };
const fundsAccounts = (E) => [
  { id: 'cash', code: '1000', name: 'Cash in the till', short: 'Till', kind: 'cash' },
  ...E.store.all('accounts').filter((a) => a.tag === 'bank' && a.active !== false).sort((a, b) => (a.code < b.code ? -1 : 1)).map((a) => ({ id: `bank-${a.code}`, code: a.code, name: 'Business bank account', short: 'Bank', kind: 'bank' })),
  { id: 'juice', code: '1150', name: 'Juice funds', short: 'Juice', kind: 'juice' },
  { id: 'cheques', code: '1160', name: 'Cheques not yet cleared', short: 'Cheques', kind: 'cheques' },
];
const fundsById = (E, id) => fundsAccounts(E).find((a) => a.id === id) || null;

// The statement of one money account for a range of dates. A corrected entry is shown once, at its corrected amount (the original and its cancellation, which cancel exactly on the same day,
// stay in History). opening + received - paid = closing always, for any dates. `today` marks entries dated in the future so they are never mistaken for money already moved.
function accountStatement(E, code, { from = null, to = null, today = null } = {}) {
  const jr = new Map(); const J = (id) => { if (!jr.has(id)) jr.set(id, E.journal(id)); return jr.get(id); };
  const hidden = new Set(); for (const j of E.allJournals()) if (j.reversed_by) { const r = J(j.reversed_by); if (r && r.date === j.date) { hidden.add(j.id); hidden.add(r.id); } }
  const all = E.store.all('lines').filter((l) => l.account === code && (!to || l.date <= to)); const lines = all.filter((l) => !from || l.date >= from);
  const opening = from ? E.balance(code, { asOf: addDays(from, -1) }) : 0; const nameOf = (id) => (E.party(id) || {}).name || '';
  const rows = []; for (const l of lines) {
    const j = J(l.journal_id); if (!j || hidden.has(j.id)) continue; const t = E.store.get('source_txns', j.txn_id); const others = E.linesOf(j.id).filter((x) => x.account !== code); const party = (E.linesOf(j.id).find((x) => x.party) || {}).party || null;
    const inc = l.debit, out = l.credit; const rule = t ? t.rule : ''; const reversal = j.kind === 'reversal';
    rows.push({ date: l.date, seq: j.seq, journal: j.id, ref: j.ref, txn: t ? t.id : null, txn_ref: t ? t.ref : '', rule, desc: `${j.memo || RULE_WORDS[rule] || 'Entry'}${party && !String(j.memo || '').includes(nameOf(party)) ? ` - ${nameOf(party)}` : ''}`, party, party_name: party ? nameOf(party) : '', in: inc, out, corrected: !!(t && t.version > 1), reversal, other: others.map((x) => x.account), entered_at: j.entered_at || '', future: !!(today && l.date > today), method: t && t.input ? (t.input.method || null) : null, reference: t && t.input ? (t.input.reference || t.input.cheque_ref || t.input.ref || '') : '' });
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq)); let run = opening; for (const r of rows) { run += r.in - r.out; r.running = run; }
  const received = rows.reduce((s, r) => s + r.in, 0), paid = rows.reduce((s, r) => s + r.out, 0);
  return { code, from, to, opening, rows, received, paid, closing: opening + received - paid, book_closing: to ? E.balance(code, { asOf: to }) : E.balance(code), future_total: rows.filter((r) => r.future).reduce((s, r) => s + r.in - r.out, 0) };
}
// What the owner has counted or checked outside the app is kept as a separate record: it never replaces the book balance. A difference is shown, and only an explicit adjustment entry changes the books.
const countDifference = (bookBalance, counted) => ({ book: bookBalance, counted, difference: counted - bookBalance });

// A check of one money account on a date: what the books say it should be, what was found, and the difference. Reads only.
function checkFund(E, fund, { date, counted }) {
  const code = fund.code; const book = E.balance(code, { asOf: date }); const d = countDifference(book, counted);
  return { ...d, date, fund: fund.id, later_entries: E.balance(code) - book };
}
const FUND_WORDS = {
  cash: { counted: 'Cash counted in the till', source: 'counted', hint: 'Count the notes and coins, then enter the total.' },
  bank: { counted: 'Balance on the bank statement', source: 'bank statement', hint: 'Enter the balance printed on your bank statement or shown by your bank. This app is not connected to any bank.' },
  juice: { counted: 'Balance shown in Juice', source: 'Juice records', hint: 'Enter the balance Juice shows. This app is not connected to Juice.' },
};

__exports.fundsAccounts = fundsAccounts;
__exports.fundsById = fundsById;
__exports.countDifference = countDifference;
__exports.FUND_WORDS = FUND_WORDS;
__exports.accountStatement = accountStatement;
__exports.checkFund = checkFund;
};
__defs["app/supplier.mjs"] = function (__exports) {
// A supplier's account in the owner's own terms (0.7.0, H). Read-only: nothing here posts anything.
//
// The statement lists what happened with a supplier, once each: a purchase that was later corrected appears once at its corrected amount (the originals and cancellations stay in History).
// The balance brought forward at the start of a period is what the account stood at on the day BEFORE that period, as the entries were known then. An invoice difference that is accepted later belongs to the
// purchase it is about (it is linked to it and shown with it), but it is entered on the day it is accepted, so it appears in the period it was accepted in and never alters a balance brought forward that
// was already reported. Accepting a difference moves nothing before its own entry date.
const { LABEL } = __r("app/entries.mjs");

const BOUGHT = new Set(['R10', 'R17', 'R47', 'R49']);

class SupplierDesk {
  constructor({ engine, ops }) { this.E = engine; this.ops = ops; }

  // The date an entry takes its place in a statement: the day it was entered for most entries; for an accepted invoice difference, the day it was accepted (the ledger dates it on the delivery).
  _stmtDate(t, j) { return t.rule === 'R47' ? (t.input && t.input.date) || j.date : j.date; }

  _rows(id) {
    const E = this.E; const ctl = E.partyControl(id, 'supplier'); const out = [];
    for (const t of E.store.all('source_txns')) {
      if (t.status !== 'posted') continue;
      let net = 0; let date = null; let ref = t.ref || '';
      for (const jid of t.journal_ids || []) { const j = E.journal(jid); if (!j || j.kind === 'reversal' || j.reversed_by || j.status === 'void') continue; for (const l of E.linesOf(jid)) { if (l.account === String(ctl) && l.party === id) { net += l.credit - l.debit; date = date || this._stmtDate(t, j); } } }
      if (!net || !date) continue;
      const v = (t.version || 1) > 1;
      let label = LABEL[t.rule] || 'Entry'; if (t.rule === 'R10' || t.rule === 'R17') label = `Purchase${ref ? ` ${ref}` : ''}`; else if (t.rule === 'R47') label = `Invoice difference accepted, delivery ${(t.detail && t.detail.purchase_ref) || ''}`.trim(); else if (t.rule === 'R13') label = `Credit note${t.input && t.input.ref ? ` ${t.input.ref}` : ''}`; else if (t.rule === 'R14') label = 'Payment';
      out.push({ date, txn: t.id, root: t.root_id, rule: t.rule, ref, label, corrected: v, net, bought: net > 0 ? net : 0, paid: net < 0 ? -net : 0 });
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ref < b.ref ? -1 : a.txn < b.txn ? -1 : 1));
  }

  statement(id, { from = null, to = null } = {}) {
    const all = this._rows(id); const opening = from ? all.filter((r) => r.date < from).reduce((s, r) => s + r.net, 0) : 0; const rows = all.filter((r) => (!from || r.date >= from) && (!to || r.date <= to));
    let run = opening; for (const r of rows) { run += r.net; r.owed = run; }
    const bought = rows.reduce((s, r) => s + r.bought, 0), paid = rows.reduce((s, r) => s + r.paid, 0);
    return { from, to, opening, rows, bought, paid, closing: opening + bought - paid, ledger_now: -this.E.partyBalance(id, this.E.partyControl(id, 'supplier')) };
  }

  // One invoice, said plainly: what was recorded for each delivery, what the invoice printed, what is waiting for the owner to accept, what has been accepted, what was taken off, what was paid, what is left.
  invoice(invoiceId) {
    const E = this.E; const inv = E.invoice(invoiceId); const lines = []; let recorded = 0, printed = 0, waiting = 0, accepted = 0; const diffs = new Map(E.suppliers.discrepancies(inv.id).per_purchase.map((d) => [d.purchase_root, d]));
    for (const l of inv.links) {
      const link = E.store.get('purchase_links', `${inv.id}:${l.purchase_root}`); const rec = diffs.has(l.purchase_root) ? diffs.get(l.purchase_root).recorded : link.invoice_amount;
      const acc = E.store.filter('source_txns', (x) => x.rule === 'R47' && x.status === 'posted' && x.detail.invoice === inv.id && x.detail.purchase_root === l.purchase_root).reduce((s, x) => s + (x.detail.diff || 0), 0);
      const original = rec - acc; const awaiting = link.invoice_amount - rec;
      lines.push({ purchase_root: l.purchase_root, ref: l.purchase_ref, recorded: original, printed: link.invoice_amount, awaiting, accepted: acc, credits: this.ops.creditsOn(l.purchase_root), net_payable: link.invoice_amount - this.ops.creditsOn(l.purchase_root) });
      recorded += original; printed += link.invoice_amount; waiting += awaiting; accepted += acc;
    }
    const credits = lines.reduce((s, x) => s + x.credits, 0); const open = E.invoiceOpen(inv.id);
    return { id: inv.id, number: inv.number, entered: inv.entered, invoice_date: inv.invoice_date, lines, recorded, printed, awaiting: waiting, accepted, credits, paid: Math.max(0, printed - credits - open), still_to_pay: open, net_payable: printed - credits };
  }

  // The supplier's account on one screen: what is owed, what has been delivered but not yet invoiced, and what has been bought and paid over the whole life of the account.
  account(id) {
    const E = this.E; const owed = -E.partyBalance(id, E.partyControl(id, 'supplier')); const waiting = this.ops.waiting(id); const st = this.statement(id, {});
    return { owed, deliveries_waiting: waiting.length, waiting_amount: waiting.reduce((a, w) => a + w.amount, 0), bought: st.bought, paid: st.paid, invoices: this.ops.invoiceList(id).length };
  }
}

__exports.SupplierDesk = SupplierDesk;
};
__defs["app/docs.mjs"] = function (__exports) {
// What goes on each printed document, worked out from the ledger and written as plain data for pdf.mjs. No figure is calculated here that the ledger did not already give.
const { plain, niceDate, kg: kgText } = __r("app/fmt.mjs");

const money = (c) => plain(c); const neg = (c) => (c ? `-${plain(Math.abs(c))}` : plain(0));
const kgPlain = (g) => (g ? (g / 1000).toFixed(3) : '');
const pc = (t) => (t === null || t === undefined ? '-' : `${Math.trunc(Math.abs(t) / 10)}.${Math.abs(t) % 10}%`);
const shortDate = (d) => niceDate(d).replace(/ \d{4}$/, '');
const slug = (s) => String(s || '').normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'document';
const fileName = (spec, ext = 'pdf') => `TEST_${slug(spec.file_stem || spec.title)}.${ext}`;   // a TEST document says so in its name as well

// ---- the customer's weekly invoice, with the account statement and (when the customer holds stock with us) the stock section ----
const METHOD_WORDS = { cash: 'Cash', bank: 'Bank transfer', juice: 'Juice', cheque: 'Cheque' };
const paren = (c) => `(${money(Math.abs(c))})`;
const day2 = (d) => niceDate(d).replace(/ \d{4}$/, '');
// One delivery is one line: movements that came from the same Save (the same intent) are added together, whatever number of placements they were taken from.
const mergeEvents = (events, groupOf) => { const out = []; const idx = new Map(); for (const e of events) { const key = `${e.date}|${e.cut}|${e.kind}|${groupOf ? groupOf(e) : e.txn}`; if (idx.has(key)) { idx.get(key).grams += e.grams; idx.get(key).parts += 1; } else { const o = { ...e, parts: 1 }; idx.set(key, o); out.push(o); } } return out; };
function stockSection(stock, groupOf) {
  const kgp = (g) => (g ? kgPlain(g) : '-'); const kgs = (g) => (g ? (g < 0 ? '-' : '') + kgPlain(Math.abs(g)) : '-'); const blocks = [];
  blocks.push({ t: 'heading', text: 'Meat held for you' });
  blocks.push({ t: 'table', keep: true, cols: [{ label: 'Cut', w: 0.25 }, { label: 'Opening kg', w: 0.13, align: 'r' }, { label: 'Placed kg', w: 0.13, align: 'r' }, { label: 'Delivered kg', w: 0.14, align: 'r' }, { label: 'Other kg', w: 0.1, align: 'r' }, { label: 'Held kg', w: 0.12, align: 'r' }, { label: 'Value Rs', w: 0.13, align: 'r' }],
    rows: stock.cuts.map((c) => ({ cells: [c.cut, kgp(c.opening), kgp(c.placed), kgp(c.delivered), kgs(c.other), kgp(c.closing), c.unvalued_grams ? (c.value ? `${money(c.value)}*` : 'n/a*') : (c.closing ? money(c.value) : '-')] })),
    foot: [{ cells: ['Total', kgp(stock.opening), kgp(stock.placed), kgp(stock.delivered), kgs(stock.other), kgp(stock.closing), money(stock.value)] }], empty: 'No meat was held for you in this period.' });
  const ev = mergeEvents(stock.events, groupOf); if (ev.length) blocks.push({ t: 'table', title: 'Placements and deliveries in this period', keep: true, cols: [{ label: 'Date', w: 0.2 }, { label: 'Cut', w: 0.38 }, { label: 'What', w: 0.22 }, { label: 'Kg', w: 0.2, align: 'r' }], rows: ev.map((e) => ({ cells: [day2(e.date), e.cut, e.kind === 'placed' ? 'Placed' : e.kind === 'delivered' ? 'Delivered' : 'Adjusted', kgs(e.kind === 'adjusted' ? e.grams : Math.abs(e.grams))] })) });
  blocks.push({ t: 'note', text: `Meat that was invoiced when it was placed and is held for you is not invoiced again when it is delivered. The values above are for information only: they are not part of the invoice total or of your balance.${stock.unvalued_grams ? ` * ${kgPlain(stock.unvalued_grams)} kg brought from the old records has no recorded price, so no value is shown for it.` : ''}` });
  return blocks;
}
function invoiceDoc(inv, business, opts = {}) {
  const rows = inv.items.map((x) => ({ cells: [day2(x.date), x.item, x.grams ? kgPlain(x.grams) : '-', x.rate ? money(x.rate) : '-', money(x.amount)], badge: x.stock ? 'STOCK' : null, sub: x.description && !x.grams ? x.description : null }));
  const stmt = [['Balance brought forward', money(inv.balance_bf)]];
  const pays = (inv.payments_list || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (pays.length) for (const p of pays) stmt.push([`Less: Payment ${day2(p.date)} (${METHOD_WORDS[p.method] || p.method || 'Payment'}${p.reference ? ` - ${p.reference}` : ''})`, paren(p.amount)]);
  else if (inv.payments) stmt.push(['Less: Payments received', paren(inv.payments)]);
  if (inv.credit_notes) stmt.push(['Less: Credit notes', paren(inv.credit_notes)]);
  stmt.push(['Net balance b/f', money(inv.net_bf), { bold: true, shade: true }], [`Current Invoice ${inv.reference}`, money(inv.current_invoice)]);
  for (const a of inv.adjustments) stmt.push([`${a.amount < 0 ? 'Less' : 'Add'}: ${a.label}`, a.amount < 0 ? paren(a.amount) : money(a.amount)]);
  stmt.push(['TOTAL DUE', `Rs ${money(inv.total_due)}`, { total: true }]);
  const blocks = [
    { t: 'heading', text: 'Items Supplied' },
    { t: 'table', keep: true, cols: [{ label: 'Date', w: 0.13 }, { label: 'Item', w: 0.37, badge: true }, { label: 'Qty (kg)', w: 0.16, align: 'r' }, { label: 'Rate (Rs)', w: 0.15, align: 'r' }, { label: 'Amount (Rs)', w: 0.19, align: 'r' }], rows, foot: [{ merge: 4, cells: ['Subtotal', '', '', '', `Rs ${money(inv.subtotal)}`] }], empty: 'Nothing was supplied this week.' },
    { t: 'heading', text: 'Account Statement' }, { t: 'kv', head: ['Description', 'Amount (Rs)'], rows: stmt },
  ];
  if (inv.opening_amendments) blocks.push({ t: 'note', text: `The balance brought forward includes an opening balance amendment of Rs ${money(inv.opening_amendments)}.` });
  if (inv.items.some((x) => x.stock)) blocks.push({ t: 'note', text: 'Items marked STOCK were placed in your held stock and invoiced once, when they were placed. Later deliveries from that stock are not invoiced again.' });
  const b = business || {}; const terms = b.terms_days ? `Payment terms: Due within ${b.terms_days} days` : ''; if (terms) blocks.push({ t: 'note', text: terms }); if (b.bank) blocks.push({ t: 'note', text: `Payment instructions: ${b.bank}` });
  if (opts.stock && (opts.stock.cuts.length || opts.stock.events.length)) blocks.push(...stockSection(opts.stock, opts.groupOf));
  return { kind: 'Invoice', file_stem: `Invoice_${inv.reference}_${slug(inv.customer.name)}`, title: 'INVOICE', subtitle: `Invoice ${inv.reference} - ${inv.customer.name}`, page: opts.page || undefined, as_of: inv.sunday, business: b, meta: [['Invoice No', inv.reference], ['Bill To', inv.customer.name], ['Period', `${niceDate(inv.monday)} - ${niceDate(inv.sunday)}`], ['Date', niceDate(inv.sunday)]], blocks };
}

// ---- the customer's or supplier's statement (every entry in the dates asked for, with the running balance) ----
function statementDoc({ name, kind, ledger, balance, from, to, asOf, opening = null }, business) {
  const inRange = ledger.slice().reverse().filter((l) => (!from || l.date >= from) && (!to || l.date <= to));
  const rows = inRange.map((l) => { const mv = kind === 'customer' ? l.debit - l.credit : l.credit - l.debit; return { cells: [day2(l.date), l.label || l.ref, mv < 0 ? paren(mv) : money(mv), money(l.running)] }; });
  if (opening !== null && opening !== undefined) rows.unshift({ cells: ['', 'Balance brought forward', '', money(opening)], bold: true, shade: true });
  return { kind: 'Statement', file_stem: `Statement_${slug(name)}_${asOf}`, title: 'STATEMENT', subtitle: `${kind === 'customer' ? 'Account statement' : 'Supplier statement'} - ${name}`, as_of: asOf, business: business || {}, meta: [[kind === 'customer' ? 'Customer' : 'Supplier', name], ['Period', `${from ? niceDate(from)  : 'First entry'} to ${to ? niceDate(to) : niceDate(asOf)}`], ['Date', niceDate(asOf)]],
    blocks: [{ t: 'table', cols: [{ label: 'Date', w: 0.14 }, { label: 'Entry', w: 0.46 }, { label: kind === 'customer' ? 'Charged / paid (Rs)' : 'Bought / paid (Rs)', w: 0.2, align: 'r' }, { label: 'Balance (Rs)', w: 0.2, align: 'r' }], rows, empty: 'No entries in these dates.' },
      { t: 'kv', rows: [[kind === 'customer' ? 'CURRENT BALANCE (owed to us)' : 'CURRENT BALANCE (owed by us)', `Rs ${money(balance)}`, { total: true }]] }] };
}

// ---- meat held for a customer, by cut, and what has been delivered ----
function stockDoc({ name, stock, asOf }, business) {
  const rows = stock.cuts.map((c) => ({ cells: [c.cut, kgPlain(c.placed), kgPlain(c.delivered + c.lost), kgPlain(c.held), c.unvalued_grams ? `${money(c.value)} (+${kgPlain(c.unvalued_grams)} kg: n/a)` : money(c.value)] }));
  const label = (m) => (m.kind === 'placement' ? 'Placed' : m.kind === 'delivery' ? 'Delivered' : m.kind === 'loss' ? 'Loss' : 'Adjustment');
  return { kind: 'Stock statement', file_stem: `Stock_${slug(name)}_${asOf}`, title: 'STOCK STATEMENT', subtitle: `Stock statement - ${name}`, as_of: asOf, business: business || {}, meta: [['Customer', name], ['As at', niceDate(asOf)]],
    blocks: [{ t: 'heading', text: 'Meat held for you' }, { t: 'table', keep: true, cols: [{ label: 'Cut', w: 0.28 }, { label: 'Placed kg', w: 0.17, align: 'r' }, { label: 'Delivered kg', w: 0.18, align: 'r' }, { label: 'Held kg', w: 0.15, align: 'r' }, { label: 'Value Rs', w: 0.22, align: 'r' }], rows, foot: [{ cells: ['Total', '', '', kgPlain(stock.total_held), money(stock.total_value)] }], empty: 'No meat is held for this customer.' },
      { t: 'heading', text: 'Placements and deliveries' }, { t: 'table', cols: [{ label: 'Date', w: 0.2 }, { label: 'Cut', w: 0.36 }, { label: 'What', w: 0.24 }, { label: 'Kg', w: 0.2, align: 'r' }], rows: mergeEvents(stock.moves.slice().reverse().map((m) => ({ date: m.date, cut: m.cut, kind: label(m), grams: Math.abs(m.grams), txn: m.txn, group: m.group })), (e) => e.group).map((e) => ({ cells: [day2(e.date), e.cut, e.kind, kgPlain(e.grams)] })), empty: 'Nothing yet.' },
      { t: 'note', text: `Meat held for you was invoiced when it was placed. A delivery from it is not invoiced again.${stock.value_unavailable_grams ? ` ${kgPlain(stock.value_unavailable_grams)} kg brought from the old app has no price recorded, so no value is shown for it.` : ''}` }] };
}

// ---- a money account (till, bank, Juice, uncleared cheques): the statement of the book balance ----
function accountDoc({ name, statement, today, counted = null }, business) {
  const st = statement; const rows = [{ cells: [st.from ? day2(st.from) : '', 'Opening balance', '', '', money(st.opening)], bold: true, shade: true }, ...st.rows.map((r) => ({ cells: [day2(r.date), `${r.desc}${r.corrected ? ' (corrected)' : ''}${r.future ? ' - dated after today' : ''}`, r.in ? money(r.in) : '', r.out ? money(r.out) : '', money(r.running)] }))];
  const blocks = [{ t: 'hero', kicker: 'Book balance', title: name, tiles: [{ label: 'Opening', value: `Rs ${money(st.opening)}` }, { label: 'Received', value: `Rs ${money(st.received)}` }, { label: 'Paid', value: `Rs ${money(st.paid)}` }, { label: 'Closing', value: `Rs ${money(st.closing)}` }] },
    { t: 'table', cols: [{ label: 'Date', w: 0.12 }, { label: 'Description', w: 0.37 }, { label: 'Received', w: 0.16, align: 'r' }, { label: 'Paid', w: 0.16, align: 'r' }, { label: 'Balance', w: 0.19, align: 'r' }], rows, foot: [{ cells: ['', 'Closing balance', money(st.received), money(st.paid), money(st.closing)] }], empty: 'No entries.' }];
  if (counted) blocks.push({ t: 'kv', rows: [['Counted or checked outside the app', money(counted.counted)], ['Difference from the books', money(counted.difference), { bold: true }]] });
  blocks.push({ t: 'note', text: 'This is the balance the entries in the app give. It is not a bank statement and the app is not connected to any bank. Compare it with the actual cash, bank statement or Juice records.' });
  return { kind: 'Account statement', file_stem: `Account_${slug(name)}_${st.from || 'start'}_to_${st.to || today}`, title: 'ACCOUNT STATEMENT', subtitle: `${name} - account statement`, as_of: today, business: business || {}, meta: [['Account', name], ['Period', `${st.from ? niceDate(st.from)  : 'First entry'} to ${st.to ? niceDate(st.to) : niceDate(today)}`]], blocks };
}

// ---- a supplier's account, ordinary business entries: a corrected purchase is shown once at its effective amount ----
function supplierDoc({ name, rows, balance, from, to, asOf, opening = 0, waiting = null, bought = null, paid = null }, business) {
  const tr = [{ cells: [from ? day2(from) : '', 'Balance brought forward', '', '', money(opening)], bold: true, shade: true }, ...rows.map((r) => ({ cells: [day2(r.date), `${r.label}${r.corrected ? ' (corrected)' : ''}`, r.bought ? money(r.bought) : '', r.paid ? money(r.paid) : '', money(r.running)] }))];
  const b = bought === null ? rows.reduce((a, r) => a + (r.bought || 0), 0) : bought; const p = paid === null ? rows.reduce((a, r) => a + (r.paid || 0), 0) : paid;
  const blocks = [{ t: 'hero', kicker: 'Supplier account', title: name, tiles: [{ label: 'Brought forward', value: `Rs ${money(opening)}` }, { label: 'Bought', value: `Rs ${money(b)}` }, { label: 'Paid', value: `Rs ${money(p)}` }, { label: 'Owed', value: `Rs ${money(balance)}` }] },
    { t: 'table', cols: [{ label: 'Date', w: 0.12 }, { label: 'Entry', w: 0.38 }, { label: 'Bought (Rs)', w: 0.16, align: 'r' }, { label: 'Paid (Rs)', w: 0.16, align: 'r' }, { label: 'Owed (Rs)', w: 0.18, align: 'r' }], rows: tr, empty: 'No entries.', foot: [{ cells: ['', 'Closing balance', money(b), money(p), money(balance)], bold: true, shade: true }] },
    { t: 'kv', rows: [['AMOUNT OWED TO THE SUPPLIER', `Rs ${money(balance)}`, { total: true }]] }];
  if (waiting && waiting.count) blocks.push({ t: 'note', text: `${waiting.count} delivery(ies) worth Rs ${money(waiting.amount)} are recorded but the supplier's invoice has not been entered yet, so their cost may change. This amount is already included above.` });
  blocks.push({ t: 'note', text: 'A corrected entry is shown once, at its corrected amount. The original entry and its cancellation are kept in the app history. An invoice difference accepted later appears on the day it was accepted.' });
  return { kind: 'Supplier statement', file_stem: `Supplier_${slug(name)}_${asOf}`, title: 'SUPPLIER STATEMENT', subtitle: `Supplier statement - ${name}`, as_of: asOf, business: business || {}, meta: [['Supplier', name], ['Period', `${from ? niceDate(from)  : 'First entry'} to ${to ? niceDate(to) : niceDate(asOf)}`]], blocks };
}

// ---- the weekly report: the sections of the old weekly report, from the ledger ----
function weeklyDoc(s, business) {
  const c = s.cost; const blocks = []; const note = s.provisional ? (s.closing.state === 'not_counted' ? 'Provisional: closing stock has not been counted.' : 'Provisional: a supplier invoice is still awaited, so the cost of sales may change.') : (s.revised_after_archive ? 'Revised after the week was archived.' : '');
  blocks.push({ t: 'hero', kicker: 'Weekly Performance', title: `${niceDate(s.monday)} - ${niceDate(s.sunday)}`, tiles: [{ label: 'Revenue', value: `Rs ${money(s.revenue)}` }, { label: 'Cost of sales', value: `Rs ${money(c.cost_of_sales)}` }, { label: 'Gross profit', value: `Rs ${money(s.gross_profit)}` }, { label: 'Margin', value: pc(s.margin_tenths) }], note });
  if (s.revenue) blocks.push({ t: 'heading', text: 'Revenue Channels' }, { t: 'table', keep: true, cols: [{ label: 'Channel', w: 0.5 }, { label: 'Amount (Rs)', w: 0.3, align: 'r' }, { label: '%', w: 0.2, align: 'r' }], rows: s.channels.map((x) => ({ cells: [x.label, money(x.amount), pc(x.pct_tenths)] })), foot: [{ cells: ['TOTAL REVENUE', money(s.revenue), '100.0%'] }] }, ...(s.pct_rounding_tenths ? [{ t: 'note', text: `Shares are rounded to one decimal; rounding difference ${pc(s.pct_rounding_tenths)}.` }] : []), { t: 'note', text: 'Customers\' payments of earlier credit sales are not revenue and are not in this table.' });
  blocks.push({ t: 'heading', text: 'Daily Cash and Juice' }, { t: 'table', keep: true, cols: [{ label: 'Day', w: 0.16 }, { label: 'Cash (Rs)', w: 0.17, align: 'r' }, { label: 'Juice (Rs)', w: 0.17, align: 'r' }, { label: 'Cheque (Rs)', w: 0.16, align: 'r' }, { label: 'Credit (Rs)', w: 0.17, align: 'r' }, { label: 'Total (Rs)', w: 0.17, align: 'r' }],
    rows: s.days.map((d) => { const cash = d.cash ? d.cash.amount : 0, juice = d.juice ? d.juice.amount : 0, ch = d.cheques.reduce((a, x) => a + x.amount, 0), cr = d.credit.reduce((a, x) => a + x.amount, 0); return { cells: [`${d.dow} ${d.date.slice(8)}`, money(cash), money(juice), money(ch), money(cr), money(cash + juice + ch + cr)] }; }), foot: [{ cells: ['Week', money(s.cash), money(s.juice), money(s.cheque), money(s.credit), money(s.revenue)] }] });
  const crRows = []; for (const cl of s.credit_by_client) { crRows.push({ group: true, cells: [cl.name] }); for (const d of s.days) for (const e of d.credit.filter((x) => x.customer === cl.customer)) for (const l of e.lines) crRows.push({ cells: [day2(d.date), l.cut || l.category, l.grams ? kgPlain(l.grams) : '-', l.rate ? money(l.rate) : '-', money(l.amount)], badge: e.on_stock ? 'STOCK' : null }); crRows.push({ merge: 4, cells: [`${cl.name} - subtotal`, '', '', '', money(cl.amount)], shade: true }); }
  if (crRows.length) blocks.push({ t: 'heading', text: 'Credit Sales by Customer' }, { t: 'table', cols: [{ label: 'Date', w: 0.13 }, { label: 'Item', w: 0.37, badge: true }, { label: 'Qty (kg)', w: 0.16, align: 'r' }, { label: 'Rate (Rs)', w: 0.15, align: 'r' }, { label: 'Amount (Rs)', w: 0.19, align: 'r' }], rows: crRows, foot: [{ merge: 4, cells: ['TOTAL CREDIT SALES', '', '', '', `Rs ${money(s.credit)}`] }] });
  const pRows = []; for (const sp of s.purchases_by_supplier) { pRows.push({ group: true, cells: [sp.name] }); for (const p of sp.entries) { for (const l of p.lines) pRows.push({ cells: [day2(p.date), `${l.cut || l.category}${p.invoice_number ? ` (${p.invoice_number})` : ''}`, l.grams ? kgPlain(l.grams) : '-', l.rate ? money(l.rate) : '-', money(l.amount)] }); for (const o of p.offals) pRows.push({ cells: [day2(p.date), `Offals ${o.kind === 'supplied' ? 'supplied (tariff)' : 'owed (tariff)'}`, '-', '-', o.kind === 'supplied' ? money(o.value) : paren(o.value)] }); }
    for (const x of s.credits.filter((q) => q.supplier === sp.supplier)) pRows.push({ cells: [day2(x.date), `${x.offals_owed ? 'Offals Owed (Credit Note)' : 'Credit note'}${x.item ? ` ${x.item}` : ''}`, x.kg || '-', '-', paren(x.amount)] }); }
  if (pRows.length) blocks.push({ t: 'heading', text: 'Purchases by Supplier' }, { t: 'table', cols: [{ label: 'Date', w: 0.13 }, { label: 'Description', w: 0.37 }, { label: 'Qty (kg)', w: 0.16, align: 'r' }, { label: 'Rate (Rs)', w: 0.15, align: 'r' }, { label: 'Amount (Rs)', w: 0.19, align: 'r' }], rows: pRows, foot: [{ merge: 4, cells: ['Net purchases', '', '', '', `Rs ${money(c.net_purchases)}`] }] });
  const stk = (items, total) => items.length ? items.map((x) => ({ cells: [x.name, x.kg || '-', x.rate || '-', x.amount !== null ? money(x.amount) : ''] })) : [{ cells: ['None / zero', '-', '-', money(total)] }];
  blocks.push({ t: 'heading', text: 'Stock Adjustment' }, { t: 'table', keep: true, title: 'Opening stock', cols: [{ label: 'Item', w: 0.46 }, { label: 'Qty (kg)', w: 0.16, align: 'r' }, { label: 'Rate (Rs/kg)', w: 0.16, align: 'r' }, { label: 'Value (Rs)', w: 0.22, align: 'r' }], rows: stk(s.opening.items, s.opening.total), foot: [{ merge: 3, cells: ['Opening stock', '', '', money(s.opening.total)] }] },
    { t: 'table', keep: true, title: s.closing.state === 'not_counted' ? 'Closing stock (not counted yet)' : 'Closing stock', cols: [{ label: 'Item', w: 0.46 }, { label: 'Qty (kg)', w: 0.16, align: 'r' }, { label: 'Rate (Rs/kg)', w: 0.16, align: 'r' }, { label: 'Value (Rs)', w: 0.22, align: 'r' }], rows: s.closing.state === 'not_counted' ? [] : stk(s.closing.items, s.closing.total), empty: 'Not counted yet.', foot: [{ merge: 3, cells: ['Closing stock', '', '', money(s.closing.state === 'not_counted' ? 0 : s.closing.total)] }] },
    { t: 'note', text: 'Meat held for customers is not part of this stock: it was sold when it was placed.' });
  blocks.push({ t: 'heading', text: 'Profit and Loss Summary' }, { t: 'kv', rows: [['Total Revenue', money(s.revenue)], ['Purchases (Gross)', money(c.gross_purchases)], ...(c.offals_supplied ? [['+ Offals supplied', money(c.offals_supplied)]] : []), ...(c.offals_owed ? [['- Offals Owed', paren(c.offals_owed)]] : []), ...(c.credit_notes ? [['- Credit notes', paren(c.credit_notes)]] : []), ['Net Purchases', money(c.net_purchases), { bold: true }], ['+ Opening Stock', money(c.opening_stock)], ['- Closing Stock', paren(c.closing_stock)], ...(c.other ? [['Other cost adjustments', money(c.other)]] : []), ['Real COS', money(c.cost_of_sales), { bold: true }], ['Gross Profit', money(s.gross_profit), { total: true }], ['Gross margin', pc(s.margin_tenths), { bold: true }]] }, { t: 'note', text: 'Weekly trading gross profit does not include the shop\'s monthly expenses; those are in the monthly report.' });
  const f = s.cash_flow; const r = f.recon;
  blocks.push({ t: 'heading', text: 'Cash and Juice Reconciliation' });
  blocks.push({ t: 'note', text: `Whole-week takings, for information: cash sales ${money(f.cash_collected)}${f.paid_to_suppliers_from_till ? `, less paid to suppliers from the till ${money(f.paid_to_suppliers_from_till)}, cash left from the week ${money(f.cash_remaining)}` : ''}; Juice received ${money(f.juice)}; money from this week ${money(f.money_from_week)}.` });
  if (r.in_progress && r.future_dated.total) blocks.push({ t: 'note', warn: true, text: `The week is still in progress. Takings dated after ${niceDate(r.as_of)} (Rs ${money(r.future_dated.total)}) are in the week's sales but are not in the balances below.` });
  blocks.push({ t: 'table', keep: true, title: `From ${niceDate(r.from)} to ${niceDate(r.as_of)}`, cols: [{ label: 'Movement', w: 0.43 }, { label: 'Till (Rs)', w: 0.19, align: 'r' }, { label: 'Juice (Rs)', w: 0.19, align: 'r' }, { label: 'Total (Rs)', w: 0.19, align: 'r' }],
    rows: [{ cells: [`Held at the start (${niceDate(addDaysIso(r.from, -1))})`, money(r.start.till), money(r.start.juice), money(r.start.total)], bold: true, shade: true }, ...r.rows.map((x) => ({ cells: [x.label, x.till < 0 ? paren(x.till) : money(x.till), x.juice < 0 ? paren(x.juice) : money(x.juice), x.total < 0 ? paren(x.total) : money(x.total)] }))], foot: [{ cells: [`Remaining on ${niceDate(r.as_of)}`, money(r.end.till), money(r.end.juice), money(r.end.total)] }] });
  blocks.push({ t: 'kv', rows: [['Cash in the till available for deposit', money(r.available.for_deposit)], ['Juice funds available for transfer', money(r.available.for_transfer)], ['Total available in the till and Juice', money(r.available.for_deposit + r.available.for_transfer), { bold: true }], ['Business bank account', money(f.bank_now)]] }, { t: 'note', text: 'These are the balances the entries give. You may keep money in the till or in Juice if you wish: nothing here says it must be deposited. Moving money between your own accounts is never income or expense.' });
  for (const n of f.negative) blocks.push({ t: 'note', warn: true, text: `The ${n.what === 'till' ? 'till' : 'Juice account'} shows ${money(n.amount)}, below zero. It is not counted as money available.` });
  const ind = s.indicators; if (ind.kg_grams) blocks.push({ t: 'heading', text: 'Weekly statistics' }, { t: 'note', text: ind.basis }, { t: 'kv', rows: [['Gross purchases', money(ind.gross_purchases)], ['Net purchases (after offals and credit notes)', money(ind.net_purchases)], ['Beef bought (kg)', kgPlain(ind.kg_grams)], ['Cost per kg bought (gross)', ind.cost_per_kg_gross !== null ? money(ind.cost_per_kg_gross) : '-'], ['Cost per kg bought (net)', ind.cost_per_kg_net !== null ? money(ind.cost_per_kg_net) : '-'], ['Sales per kg bought', ind.revenue_per_kg !== null ? money(ind.revenue_per_kg) : '-'], ['Gross profit per kg bought', ind.gross_profit_per_kg !== null ? money(ind.gross_profit_per_kg) : '-'], ['Gross purchases as a share of sales', pc(ind.purchases_pct_tenths)], ...(ind.net_purchases_pct_tenths !== undefined ? [['Net purchases as a share of sales', pc(ind.net_purchases_pct_tenths)]] : [])] });
  return { kind: 'Weekly report', file_stem: `Weekly_Report_${s.monday}_to_${s.sunday}`, title: 'WEEKLY REPORT', subtitle: `Weekly Report - ${niceDate(s.monday)} to ${niceDate(s.sunday)}`, as_of: s.sunday, business: business || {}, meta: [['Week', `${niceDate(s.monday)} - ${niceDate(s.sunday)}`], ['Status', `${s.archived ? 'Archived' : 'Open'}${s.provisional ? ' - provisional' : ''}`]], blocks };
}
const addDaysIso = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// ---- monthly and annual reports (calendar months or trading weeks, as the owner chooses; part months are labelled and never compared) ----
function monthlyDoc({ month, view, expenses = [], director = 0, owed = 0, owing = 0, asOf }, business) {
  const v = view; const ym = niceDate(`${month}-01`).replace(/^1 /, '');
  const blocks = [{ t: 'hero', kicker: 'Monthly performance', title: ym, tiles: [{ label: 'Turnover', value: `Rs ${money(v.revenue)}` }, { label: 'Gross profit', value: `Rs ${money(v.gross_profit)}` }, { label: 'Expenses', value: `Rs ${money(v.expenses)}` }, { label: 'Profit after expenses', value: `Rs ${money(v.net_profit)}` }], note: v.coverage === 'part' ? 'Part month: not comparable with a full month.' : (v.estimate ? 'Estimate: no stock count at the month end.' : '') },
    { t: 'note', text: v.label }, ...(v.coverage_note ? [{ t: 'note', warn: true, text: v.coverage_note }] : []),
    { t: 'heading', text: 'Profit and loss' }, { t: 'kv', rows: [['Turnover', money(v.revenue)], ['Cost of sales', paren(v.cost_of_sales)], ['Gross profit', money(v.gross_profit), { bold: true, shade: true }], ['Expenses', paren(v.expenses)], ['Profit after expenses', money(v.net_profit), { total: true }]] }];
  if (expenses.length) blocks.push({ t: 'heading', text: 'Expenses by category' }, { t: 'table', keep: true, cols: [{ label: 'Category', w: 0.7 }, { label: 'Amount (Rs)', w: 0.3, align: 'r' }], rows: expenses.map((e) => ({ cells: [e.label, money(e.amount)] })), foot: [{ cells: ['Total expenses', money(expenses.reduce((a, e) => a + e.amount, 0))] }] });
  blocks.push({ t: 'heading', text: 'Owed' }, { t: 'kv', rows: [['Customers owe you', money(owed)], ['You owe suppliers', money(owing)], ['Director withdrawals this month (not an expense)', money(director)]] }, { t: 'note', text: 'Director withdrawals and personal spending are not business expenses and do not reduce profit.' });
  return { kind: 'Monthly report', file_stem: `Monthly_Report_${month}`, title: 'MONTHLY REPORT', subtitle: `Monthly report - ${ym}`, as_of: asOf, business: business || {}, meta: [['Month', ym], ['Basis', v.basis === 'trading' ? 'Trading weeks' : 'Calendar month'], ...(v.period ? [['Dates covered', `${niceDate(v.period.from)} - ${niceDate(v.period.to)}`]] : [])], blocks };
}
function annualDoc({ year, rows, asOf, period = null }, business) {
  const tr = rows.map((r) => ({ cells: [niceDate(`${r.month}-01`).replace(/^1 /, ''), r.coverage === 'none' ? '-' : money(r.revenue), r.coverage === 'none' ? '-' : money(r.gross_profit), r.margin_tenths === null ? '-' : pc(r.margin_tenths), r.coverage === 'none' ? '-' : money(r.expenses), r.coverage === 'none' ? '-' : money(r.net_profit), r.coverage === 'part' ? 'Part' : r.coverage === 'none' ? 'Old app' : 'Full'] }));
  const full = rows.filter((r) => r.coverage === 'full'); const sum = (k) => full.reduce((a, r) => a + r[k], 0);
  return { kind: 'Annual report', file_stem: `Annual_Report_${year}`, title: 'ANNUAL REPORT', subtitle: `Annual report - ${year}`, as_of: asOf, business: business || {}, meta: [['Year', String(year)], ...(period ? [['Basis', period.basis === 'trading' ? 'Trading weeks' : 'Calendar month'], ['Dates covered', `${niceDate(period.from)} - ${niceDate(period.to)}`]] : [])],
    blocks: [{ t: 'hero', kicker: 'Full months only', title: String(year), tiles: [{ label: 'Turnover', value: `Rs ${money(sum('revenue'))}` }, { label: 'Gross profit', value: `Rs ${money(sum('gross_profit'))}` }, { label: 'Expenses', value: `Rs ${money(sum('expenses'))}` }, { label: 'Profit after expenses', value: `Rs ${money(sum('net_profit'))}` }], note: `${full.length} full month${full.length === 1 ? '' : 's'} counted. Part months and months in the old app are shown but not added or compared.` },
      { t: 'heading', text: 'Month by month' }, { t: 'table', cols: [{ label: 'Month', w: 0.2 }, { label: 'Turnover', w: 0.15, align: 'r' }, { label: 'Gross profit', w: 0.15, align: 'r' }, { label: 'Margin', w: 0.1, align: 'r' }, { label: 'Expenses', w: 0.14, align: 'r' }, { label: 'Net profit', w: 0.14, align: 'r' }, { label: 'Held', w: 0.12 }], rows: tr, empty: 'No months.' }] };
}
// ---- profit and cash: why the money differs from the profit ----
function profitCashDoc({ bridge, opening, closing, asOf }, business) {
  const b = bridge; const rows = [['Money held at the start', money(opening), { bold: true, shade: true }], ...(b.brought_in && b.brought_in.total_funds ? [['   of which brought from the old app (the starting position)', money(b.brought_in.total_funds)]] : []), ['Profit for the period', b.profit < 0 ? paren(b.profit) : money(b.profit)], ...b.items.map((x) => [x.label, x.amount < 0 ? paren(x.amount) : money(x.amount)]), ...(b.other ? [['Other (not itemised)', b.other < 0 ? paren(b.other) : money(b.other)]] : []), ['Money held at the end', money(closing), { total: true }]];
  return { kind: 'Profit and cash', file_stem: `Profit_and_Cash_${b.from}_to_${b.to}`, title: 'PROFIT AND CASH', subtitle: `Profit and cash - ${niceDate(b.from)} to ${niceDate(b.to)}`, as_of: asOf, business: business || {}, meta: [['Period', `${niceDate(b.from)} - ${niceDate(b.to)}`]], blocks: [{ t: 'kv', head: ['What changed the money', 'Amount (Rs)'], rows }, { t: 'note', text: 'Money brought in by borrowing, capital or the opening balances is not profit. This table shows each cause separately.' }] };
}

// ---- the weekly financial monitor (0.7.1): where the money from the week's business is. A second reading of the same entries as the weekly report; it does not replace it. ----
function monitorDoc({ monitor: m, accounts: a }, business) {
  const blocks = []; const sgn = (c) => (c < 0 ? paren(c) : money(c));
  blocks.push({ t: 'note', text: `This page follows the money of ${niceDate(m.monday)} to ${niceDate(m.sunday)}${m.in_progress ? ` (still in progress: figures to ${niceDate(m.as_of)})` : ''}. It uses the same entries as the weekly report. No profit is shared out by how a sale was paid, and collecting old credit is not a new sale.` });
  blocks.push({ t: 'heading', text: 'Sales by how they were paid' }, { t: 'kv', rows: [['Cash sales', money(m.sales.cash)], ['Juice sales', money(m.sales.juice)], ...(m.sales.cheque ? [['Cheque / transfer sales', money(m.sales.cheque)]] : []), ['Credit sales (not paid when sold)', money(m.sales.credit)], ['Total sales (as in the weekly report)', money(m.sales.total), { bold: true }]] });
  const cr = m.credit; blocks.push({ t: 'heading', text: 'Credit sold this week' });
  if (cr.customers.length) blocks.push({ t: 'table', keep: true, cols: [{ label: 'Customer', w: 0.34 }, { label: 'Sold (Rs)', w: 0.17, align: 'r' }, { label: 'Collected (Rs)', w: 0.17, align: 'r' }, { label: 'Written off (Rs)', w: 0.16, align: 'r' }, { label: 'Outstanding (Rs)', w: 0.16, align: 'r' }],
    rows: [...cr.customers.map((x) => ({ cells: [x.name, money(x.sold), money(x.collected), x.reduced ? money(x.reduced) : '-', money(x.outstanding)] })), { cells: ['Total', money(cr.sold), money(cr.collected_in_week + cr.collected_later), cr.written_off + cr.credit_notes ? money(cr.written_off + cr.credit_notes) : '-', money(cr.outstanding)], bold: true, shade: true }] });
  else blocks.push({ t: 'note', text: 'No credit sales this week.' });
  blocks.push({ t: 'kv', rows: [['Collected during the week', money(cr.collected_in_week)], ['Collected after the week', money(cr.collected_later)], ...(cr.written_off ? [['Written off as bad debt (not money received)', money(cr.written_off)]] : []), ...(cr.credit_notes ? [['Reduced by credit notes (not money received)', money(cr.credit_notes)]] : []), ['Still outstanding from this week\'s credit', money(cr.outstanding), { bold: true }]] });
  const k = m.collected; blocks.push({ t: 'heading', text: 'Money collected from customers this week' }, { t: 'kv', rows: [['Settling this week\'s credit sales', money(k.this_week)], ['Settling credit sold in earlier weeks', money(k.earlier_weeks)], ...(k.later_sales ? [['Settling credit sold later', money(k.later_sales)]] : []), ['Balance from the old app, or paid in advance', money(k.not_itemised)], ['Total collected', money(k.total), { bold: true }], ...Object.entries(k.by_method).filter(([, v]) => v).map(([mm, v]) => [`   received by ${(METHOD_WORDS[mm] || mm).toLowerCase()}`, money(v)])] }, { t: 'note', text: 'Money collected for credit sold earlier is not a new sale: it was counted as a sale in the week it was made.' });
  const sp = m.suppliers; blocks.push({ t: 'heading', text: 'Suppliers' });
  if (sp.rows.length) blocks.push({ t: 'table', keep: true, cols: [{ label: 'Supplier', w: 0.34 }, { label: 'Bought (Rs)', w: 0.17, align: 'r' }, { label: 'Paid this week (Rs)', w: 0.17, align: 'r' }, { label: 'Owed now (Rs)', w: 0.16, align: 'r' }], rows: [...sp.rows.map((x) => ({ cells: [x.name, money(x.bought - x.credits), money(x.paid), money(x.owed_now)] })), { cells: ['Total', money(sp.bought - sp.credits), money(sp.paid), money(sp.owed_now)], bold: true, shade: true }] });
  else blocks.push({ t: 'note', text: 'No supplier purchases or payments this week.' });
  blocks.push({ t: 'note', text: 'Paying a supplier moves money. The cost of the meat is already in the cost of sales of the weekly report, so a payment is not an extra cost.' });
  const accts = a.accounts.filter((x) => x.kind !== 'cheques'); const chq = a.accounts.find((x) => x.kind === 'cheques'); const KEYS = [['opening', 'Opening balances entered'], ['sales', 'Sales received (cash and Juice)'], ['customers', 'Customer payments received'], ['suppliers', 'Paid to suppliers'], ['expenses', 'Expenses paid'], ['personal', 'Director withdrawals and personal use'], ['deposit', 'Cash deposited to the bank'], ['withdraw', 'Cash taken out of the bank'], ['juice_bank', 'Juice moved to the bank'], ['till_juice', 'Moved between the till and Juice'], ['cleared', 'Cheques that cleared into the bank'], ['other', 'Other movements']];
  const amt = (x, key) => (x.rows.find((r) => r.key === key) || { amount: 0 }).amount; const cell = (c) => (c ? sgn(c) : '-');
  const mvRows = KEYS.map(([key, label]) => ({ key, label, v: accts.map((x) => amt(x, key)) })).filter((r) => r.v.some((c) => c));
  blocks.push({ t: 'heading', text: 'Money accounts: what moved them' }, { t: 'table', keep: true, cols: [{ label: 'Movement', w: 0.36 }, { label: 'Till (Rs)', w: 0.16, align: 'r' }, { label: 'Bank (Rs)', w: 0.16, align: 'r' }, { label: 'Juice (Rs)', w: 0.16, align: 'r' }, { label: 'Together (Rs)', w: 0.16, align: 'r' }],
    rows: [{ cells: ['Held at the start', ...accts.map((x) => sgn(x.start)), sgn(a.total.start)], bold: true, shade: true }, ...mvRows.map((r) => ({ cells: [r.label, ...r.v.map(cell), cell(r.v.reduce((n, c) => n + c, 0))] })), { cells: ['Held at the end', ...accts.map((x) => sgn(x.end)), sgn(a.total.end)], bold: true, shade: true }] },
    { t: 'kv', rows: [...(chq && (chq.start || chq.end) ? [['Cheques not yet cleared (start, then end of the week)', `${money(chq.start)}  then  ${money(chq.end)}`]] : []), ['Customers owe you at the end of the week', money(a.debtors.end)], ['You owe suppliers at the end of the week', money(a.creditors.end)]] },
    { t: 'note', text: 'Moving money between the till, the bank and Juice is shown on both sides and cancels out in the last column. It is not a sale or an expense.' });
  blocks.push({ t: 'note', text: 'These are the balances your entries give. The app is not connected to any bank or to Juice.' });
  return { kind: 'Weekly financial monitor', file_stem: `Weekly_Financial_Monitor_${m.monday}_to_${m.sunday}`, title: 'MONEY MONITOR', subtitle: `Weekly financial monitor - ${niceDate(m.monday)} to ${niceDate(m.sunday)}`, as_of: m.as_of, business: business || {}, meta: [['Week', `${niceDate(m.monday)} - ${niceDate(m.sunday)}`]], blocks };
}

// ---- what is still outstanding, by the week it came from (as it stands on the date shown) ----
function outstandingDoc({ outstanding: o, asOf }, business) {
  const blocks = []; const part = (title, g, who) => {
    blocks.push({ t: 'heading', text: title }, { t: 'kv', rows: [[`Total ${who}`, money(g.total), { bold: true }]] });
    if (g.other.length) blocks.push({ t: 'table', keep: true, title: 'Balance brought from the old app or not itemised', cols: [{ label: 'Name', w: 0.7 }, { label: 'Amount (Rs)', w: 0.3, align: 'r' }], rows: g.other.map((r) => ({ cells: [r.name, money(r.open)] })) });
    for (const w of g.weeks) blocks.push({ t: 'table', keep: true, title: `Week of ${niceDate(w.monday)}`, cols: [{ label: 'Name', w: 0.56 }, { label: who.includes('suppliers') ? 'Purchases' : 'Sales', w: 0.14, align: 'r' }, { label: 'Unpaid (Rs)', w: 0.3, align: 'r' }], rows: [...w.parties.map((r) => ({ cells: [r.name, String(r.count), money(r.open)] })), { cells: ['Week total', '', money(w.total)], bold: true, shade: true }] });
  };
  part('Customers owe you', o.customers, 'owed by customers'); part('You owe suppliers', o.suppliers, 'owed to suppliers');
  blocks.push({ t: 'note', text: 'Each line adds up the unpaid sales (or purchases) of one customer (or supplier) from one week, after payments, credit notes and write-offs. The single entries are on the screens of that week. The figures are as they stand on the date of this report.' });
  return { kind: 'Outstanding by week', file_stem: `Outstanding_by_week_${asOf}`, title: 'OUTSTANDING', subtitle: `Outstanding credit and supplier balances - as at ${niceDate(asOf)}`, as_of: asOf, business: business || {}, meta: [['As at', niceDate(asOf)]], blocks };
}

__exports.fileName = fileName;
__exports.stockSection = stockSection;
__exports.invoiceDoc = invoiceDoc;
__exports.statementDoc = statementDoc;
__exports.stockDoc = stockDoc;
__exports.accountDoc = accountDoc;
__exports.supplierDoc = supplierDoc;
__exports.weeklyDoc = weeklyDoc;
__exports.monthlyDoc = monthlyDoc;
__exports.annualDoc = annualDoc;
__exports.profitCashDoc = profitCashDoc;
__exports.monitorDoc = monitorDoc;
__exports.outstandingDoc = outstandingDoc;
};
__defs["app/views.mjs"] = function (__exports) {
// What the screens show, read from the engine (journals) and, for old weeks, from the read-only legacy snapshot. Nothing here stores a balance.
// Sign convention of the engine: debit positive. Revenue is therefore negative in the ledger and is turned round here for display.
const { addDays, weekday } = __r("engine/dates.mjs");
const { weekTotals } = __r("app/migration/legacy.mjs");

const mondayOf = (d) => addDays(d, -weekday(d));
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const REV_SALES = ['4010', '4020', '4030', '4090', '4900'];
const STOCK = ['1300', '1310', '1320', '1330']; const CUST = ['1200', '1210', '1220']; const SUPP = ['2100', '2110', '2120', '2130'];
const perf = (E, o) => E.sum({ ...o, perf: true });
const live = (E, rule, from, to) => E.store.all('source_txns').filter((t) => t.status === 'posted' && t.rule === rule && t.effective_date >= from && t.effective_date <= to);
const pct10 = (n, d) => (d ? Math.round((n * 1000) / d) : null);   // tenths of a percent

function homeView(E, today) {
  const funds = E.reports.funds(today); const monday = mondayOf(today); const wk = E.reports.weeklyTrading(monday);
  const owed = CUST.reduce((s, a) => s + E.balance(a), 0); const owing = -SUPP.reduce((s, a) => s + E.balance(a), 0);
  const warns = []; const waiting = E.suppliers.waitingForInvoice(today); if (waiting.length) warns.push({ code: 'WAITING_FOR_INVOICE', text: `${waiting.length} purchase(s) waiting for the supplier's invoice` });
  if (funds.cash < 0) warns.push({ code: 'CASH_NEGATIVE', text: 'Cash in the till is below zero' }); if (funds.juice < 0) warns.push({ code: 'JUICE_NEGATIVE', text: 'Juice funds are below zero' }); for (const b of funds.banks) if (b.balance < 0) warns.push({ code: 'BANK_NEGATIVE', text: `Bank account ${b.account} is below zero` });
  return { today, monday, funds, week: { revenue: wk.revenue, cost_of_sales: wk.cost_of_sales, gross_profit: wk.gross_profit, provisional: wk.provisional, to_date: today }, owed_by_customers: owed, owed_to_suppliers: owing, stock: E.sum({ accounts: STOCK, asOf: today }), warnings: [...warns, ...wk.warnings.map((w) => ({ code: w.code, text: w.message }))] };
}

// One trading week, Monday to Sunday: sales by day and channel, purchases by supplier, stock, cost of sales, gross profit. Every figure is read from the engine.
function weekView(E, monday) {
  const to = addDays(monday, 6); const w = E.reports.weeklyTrading(monday); const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i); const retail = -perf(E, { account: '4095', from: d, to: d }); const credit = -perf(E, { accounts: REV_SALES, from: d, to: d });
    const ch = { cash: 0, juice: 0, cheque: 0 }; for (const [rule, k] of [['R01', 'cash'], ['R02', 'juice'], ['R03', 'cheque']]) for (const t of live(E, rule, d, d)) ch[k] += t.input.amount !== undefined ? Number(t.input.amount) : 0;
    days.push({ date: d, dow: DOW[i], cash: ch.cash, juice: ch.juice, cheque: ch.cheque, retail, credit, total: retail + credit });
  }
  const bySupplier = new Map(); for (const rule of ['R10', 'R17']) for (const t of E.store.all('source_txns')) { if (t.status !== 'posted' || t.rule !== rule || !(t.delivery_date >= monday && t.delivery_date <= to)) continue; const s = t.detail.supplier; const r = bySupplier.get(s) || { supplier: s, name: (E.party(s) || {}).name || s, amount: 0, grams: 0 }; r.amount += t.detail.total; for (const x of t.detail.items || []) if (x.grams) r.grams += x.grams; bySupplier.set(s, r); }
  const expenses = E.store.all('accounts').filter((a) => a.tag === 'expense' || a.tag === 'finance').map((a) => ({ account: a.code, name: a.name, amount: perf(E, { account: a.code, from: monday, to }) })).filter((x) => x.amount);
  const stats = E.reports.purchaseStats(monday, to); const arch = E.weeks.view(monday);
  const retailTotal = days.reduce((s, d) => s + d.retail, 0); const creditTotal = days.reduce((s, d) => s + d.credit, 0);
  return { monday, sunday: to, days, retail_total: retailTotal, credit_total: creditTotal, revenue: w.revenue, opening_stock: w.opening_stock, closing_stock: w.closing_stock, purchases: w.gross_purchases, cost_of_sales: w.cost_of_sales, gross_profit: w.gross_profit, margin_tenths: pct10(w.gross_profit, w.revenue), purchase_pct_tenths: pct10(w.gross_purchases, w.revenue), purchase_kg_grams: w.purchase_kg_grams, purchases_by_supplier: Array.from(bySupplier.values()).sort((a, b) => b.amount - a.amount), expenses, expenses_total: expenses.reduce((s, x) => s + x.amount, 0), stats, warnings: w.warnings, provisional: w.provisional, awaiting_invoice: w.awaiting_invoice, archived: arch.archived ? { n: arch.archived.n, at: arch.archived.archived_at, hash: arch.archived.hash, provisional: arch.archived.provisional, gross_profit: arch.archived.snapshot.gross_profit } : null, revised_after_archive: arch.revised_after_archive, gross_profit_change: arch.gross_profit_change, corrections: arch.corrections };
}

// The weeks of the new ledger (from the week that holds the cut-off up to the week of `today`), newest first.
function weekList(E, cutoff, today) {
  if (!cutoff) return []; const m = mondayOf(cutoff); const out = [];   // the week that holds the cut-off is listed as a part week, never hidden
   const last = mondayOf(today);
  for (let d = m; d <= last; d = addDays(d, 7)) { const w = E.reports.weeklyTrading(d); const a = E.weeks.view(d); out.push({ monday: d, revenue: w.revenue, gross_profit: w.gross_profit, provisional: w.provisional, archived: !!a.archived, revised: a.revised_after_archive !== 0 || a.gross_profit_change !== 0 }); }
  return out.reverse();
}
// Legacy weeks, from the snapshot: labelled as old-app figures, computed as the old app did, never mixed into ledger weeks.
function legacyWeekList(model) {
  if (!model) return []; return model.weeks.map((w) => { const t = weekTotals(w); return { id: w.id, start: w.start, end: w.end, revenue: t.revenue, cos: t.cos, gross: t.gross, legacy: true }; }).sort((a, b) => (a.start < b.start ? 1 : -1));
}

// ---- customers and suppliers ----
function partyList(E, kind) {
  return E.parties.list().filter((p) => p.active && p.kinds.includes(kind)).map((p) => { const ctl = E.partyControl(p.id, kind); const bal = E.partyBalance(p.id, ctl); return { id: p.id, name: p.name, code: p.code, control: ctl, balance: kind === 'supplier' ? -bal : bal, both: p.kinds.length > 1 }; }).sort((a, b) => a.name.localeCompare(b.name));
}
function partyDetail(E, id, kind) {
  const p = E.party(id); const ctl = E.partyControl(id, kind); const sign = kind === 'supplier' ? -1 : 1; let run = 0;
  const rows = E.store.filter('lines', (l) => l.party === id && l.account === String(ctl)).map((l) => ({ l, j: E.journal(l.journal_id) })).sort((a, b) => (a.l.date < b.l.date ? -1 : a.l.date > b.l.date ? 1 : a.j.seq - b.j.seq || (a.l.id < b.l.id ? -1 : 1))).map(({ l, j }) => { run += l.debit - l.credit; const t = E.store.get('source_txns', j.txn_id); return { line: l.id, date: l.date, journal: j.ref, txn: j.txn_id, ref: t ? t.ref : j.ref, rule: t ? t.rule : null, memo: j.memo || '', debit: l.debit, credit: l.credit, running: sign * run }; });
  return { id, name: p.name, kinds: p.kinds, control: ctl, balance: sign * E.partyBalance(id, ctl), ledger: rows.reverse(), net: p.kinds.length > 1 ? E.parties.net(id) : null };
}
// A party that is both customer and supplier (Azad): the two records stay separate in the ledger; this is the net position, shown on both of its pages. Anyone else gives null.
function partyNet(E, id) { const p = E.party(id); if (!p || p.kinds.length < 2) return null; const n = E.parties.net(id); const direction = n.net > 0 ? 'owes_us' : n.net < 0 ? 'we_owe' : 'even'; return { name: p.name, receivable: n.receivable, payable: n.payable, net: n.net, abs: Math.abs(n.net), direction }; }
// What is owed to suppliers: every supplier once. The Socovia expectation (Socovia's own balance plus Dadai's purchases and sales still waiting for Socovia to confirm) is a different
// way of looking at some of the same money, so it is reported beside the total and never added to it. Dadai's purchases are in Dadai's row; Dadai's sales are a customer balance.
function supplierSummary(E) {
  const list = partyList(E, 'supplier'); const total = list.reduce((s, p) => s + p.balance, 0); const soc = E.parties.list().find((p) => /socovia/i.test(p.name)); const dad = E.parties.list().find((p) => /dadai/i.test(p.name));
  const special = soc ? E.suppliers.combinedPayable(soc.id, dad ? dad.id : undefined) : null; const dadaiRow = dad ? list.find((p) => p.id === dad.id) : null; const socRow = soc ? list.find((p) => p.id === soc.id) : null;
  return { list_total: total, special, socovia_id: soc ? soc.id : null, dadai_id: dad ? dad.id : null, dadai_in_list: dadaiRow ? dadaiRow.balance : 0, socovia_in_list: socRow ? socRow.balance : 0, other_suppliers: total - (dadaiRow ? dadaiRow.balance : 0) - (socRow ? socRow.balance : 0),
    consistent: !special || (special.socovia_payable === (socRow ? socRow.balance : 0) && special.combined === special.socovia_payable + special.dadai_purchases_pending - special.dadai_sales_pending && (!dadaiRow || special.dadai_purchases_pending === dadaiRow.balance)) };
}
function azadView(E, id) { if (!id) return null; const n = E.parties.net(id); return { receivable: n.receivable, payable: n.payable, net: n.net, direction: n.net > 0 ? 'azad_owes' : n.net < 0 ? 'we_owe' : 'even' }; }
function soconiaView(E, socovia, dadai) { if (!socovia) return null; return E.suppliers.combinedPayable(socovia, dadai || undefined); }

// ---- months (two bases, never mixed in one table) and growth ----
// How much of a month the new app holds. Earlier days are in the old app's records, so a figure built from the part held here must say so; it is never presented as the whole month.
function coverage(E, from, to, noWeeks) {
  const cut = E.settings.cutoff || null; if (!cut) return { coverage: 'none', coverage_note: 'The new app has no records yet.' };
  if (noWeeks) return to < cut ? { coverage: 'none', coverage_note: 'This month is in the old app\'s records.' } : { coverage: 'full', coverage_note: null };
  if (to < cut) return { coverage: 'none', coverage_note: 'This month is in the old app\'s records. Nothing is held here.' };
  if (from < cut) return { coverage: 'part', coverage_note: `Part month: the new app starts on ${cut}. Earlier days are in the old app, so these figures are not the whole month and must not be compared with a full month.` };
  return { coverage: 'full', coverage_note: null };
}
function monthView(E, ym, basis = 'trading') {
  const [y, m] = ym.split('-').map(Number); const first = `${ym}-01`; const last = addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, -1); const rows = [];
  if (basis === 'trading') {   // a trading week belongs to the month in which it ends
    let d = mondayOf(first); for (; d <= addDays(last, 7); d = addDays(d, 7)) { const end = addDays(d, 6); if (end >= first && end <= last) rows.push(d); }
    const tot = { revenue: 0, cost_of_sales: 0, gross_profit: 0, expenses: 0 }; let provisional = 0; for (const mon of rows) { const w = E.reports.weeklyTrading(mon); if (w.provisional) provisional++; tot.revenue += w.revenue; tot.cost_of_sales += w.cost_of_sales; tot.gross_profit += w.gross_profit; tot.expenses += perf(E, { cls: 'X', from: mon, to: addDays(mon, 6) }) + perf(E, { cls: 'O', from: mon, to: addDays(mon, 6) }); }
    return { month: ym, basis, label: 'Trading-week basis: a week belongs to the month in which it ends', weeks: rows, ...tot, net_profit: tot.gross_profit - tot.expenses, estimate: false, provisional_weeks: provisional, ...coverage(E, rows.length ? rows[0] : first, last, rows.length === 0) };
  }
  const revenue = -perf(E, { cls: 'R', from: first, to: last }) || 0; const cos = perf(E, { cls: 'C', from: first, to: last }); const exp = perf(E, { cls: 'X', from: first, to: last }) + perf(E, { cls: 'O', from: first, to: last });
  const counted = E.store.all('source_txns').some((t) => t.status === 'posted' && t.rule === 'R36' && t.effective_date >= addDays(last, -2) && t.effective_date <= last);
  return { month: ym, basis, label: counted ? 'Calendar-month basis' : 'Calendar-month basis (estimate: no stock count at the month end)', weeks: [], revenue, cost_of_sales: cos, gross_profit: revenue - cos, expenses: exp, net_profit: revenue - cos - exp, estimate: !counted, ...coverage(E, first, last, false) };
}
function growth(E, months, basis = 'trading') { const rows = months.map((m) => monthView(E, m, basis)); return rows.map((r, i) => { const comparable = r.coverage === 'full' && i > 0 && rows[i - 1].coverage === 'full'; return { ...r, revenue_change: comparable ? r.revenue - rows[i - 1].revenue : null, gross_profit_change: comparable ? r.gross_profit - rows[i - 1].gross_profit : null, comparable, margin_tenths: r.coverage === 'none' ? null : pct10(r.gross_profit, r.revenue) }; }); }

// ---- profit to cash: why money in the till and bank differs from profit (spec: profit and cash apart) ----
function bridge(E, from, to) {
  const before = addDays(from, -1); const d = (accts) => E.sum({ accounts: accts, asOf: to }) - E.sum({ accounts: accts, asOf: before });
  const fundsAccts = ['1000', ...E.store.all('accounts').filter((a) => a.tag === 'bank').map((a) => a.code), '1150', '1160']; const fundsChange = d(fundsAccts);
  const profit = -perf(E, { cls: 'R', from, to }) - perf(E, { cls: 'C', from, to }) - perf(E, { cls: 'X', from, to }) - perf(E, { cls: 'O', from, to }) - perf(E, { cls: 'S', from, to });
  const items = [['Customers owe you more', -d(CUST)], ['Stock rose', -d(STOCK)], ['Suppliers are owed more', -d(SUPP)], ["Director's account", -d(['2600'])], ['Loans', -d(['2500', '2550'])], ['Equipment', -d(['1500', '1510', '1590'])], ['VAT and other bills', -d(['1410', '2400', '2200', '2210', '2220', '2410', '1400', '2310', '1350'])], ['Capital and equity', -d(['3000', '3100', '3200', '3300'])]];
  const known = items.reduce((s, [, v]) => s + v, 0); const other = fundsChange - profit - known;
  return { from, to, profit, funds_change: fundsChange, items: items.map(([label, amount]) => ({ label, amount })).filter((x) => x.amount), other, explained: other === 0 };
}

function trace(E, lineId) { return E.reports.trace(lineId); }

__exports.mondayOf = mondayOf;
__exports.homeView = homeView;
__exports.weekView = weekView;
__exports.weekList = weekList;
__exports.legacyWeekList = legacyWeekList;
__exports.partyList = partyList;
__exports.partyDetail = partyDetail;
__exports.partyNet = partyNet;
__exports.supplierSummary = supplierSummary;
__exports.azadView = azadView;
__exports.soconiaView = soconiaView;
__exports.monthView = monthView;
__exports.growth = growth;
__exports.bridge = bridge;
__exports.trace = trace;
};
__defs["app/week.mjs"] = function (__exports) {
// The weekly workspace, in the order and words of the old app: Cash sales, Juice and bank, Credit sales, Purchases / COS, Stock, Review, then Archive.
// Every figure is read from the engine. Every save goes through Ops, so it is all-or-nothing, replay-safe and correctable. Nothing here keeps a second set of figures.
const { addDays, weekday } = __r("engine/dates.mjs");
const { lineAmount } = __r("engine/money.mjs");
const { parseMoney, parseKg } = __r("app/fmt.mjs");
const { AppError } = __r("app/errors.mjs");
const { describe } = __r("app/entries.mjs");

const mondayOf = (d) => addDays(d, -weekday(d));
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STOCK_ACCT = { beef: '1300', lamb: '1310', chicken: '1320', other: '1330' };
const pct10 = (n, d) => (d ? Math.round((n * 1000) / d) : null);
const has = (x) => x !== undefined && x !== null && String(x).trim() !== '';
const eff = (t) => t.effective_date || t.date;
const cmpDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.entered_at < b.entered_at ? -1 : 1);

// How the till and the Juice funds are grouped for the weekly walk: which entry types fall under which heading, in the order they are shown.
const SUPPLY = { R10: 'suppliers', R17: 'suppliers', R14: 'suppliers' }, PERSONAL = { R29: 'personal', R28: 'personal' }, SPEND = { R24: 'expenses', R26: 'expenses' }, OPENING = { R42: 'opening', R43: 'opening' };
const TILL_ROWS = { by: { ...SUPPLY, ...PERSONAL, ...SPEND, ...OPENING, R01: 'sales', R05: 'customers', R18: 'deposits', R19: 'from_bank', R45: 'juice' }, order: ['opening', 'sales', 'customers', 'suppliers', 'personal', 'expenses', 'deposits', 'from_bank', 'juice', 'other'],
  label: { opening: 'Opening balance entered', sales: 'Cash sales', customers: 'Customer payments in cash', suppliers: 'Paid to suppliers', personal: 'Personal withdrawals and director pay', expenses: 'Expenses paid', deposits: 'Deposited to the bank', from_bank: 'Taken out of the bank for the shop', juice: 'Moved in from Juice', other: 'Other movements' } };
const JUICE_ROWS = { by: { ...SUPPLY, ...PERSONAL, ...SPEND, ...OPENING, R02: 'sales', R05: 'customers', R22: 'deposits', R45: 'juice' }, order: ['opening', 'sales', 'customers', 'suppliers', 'personal', 'expenses', 'deposits', 'juice', 'other'],
  label: { opening: 'Opening balance entered', sales: 'Juice sales', customers: 'Customer payments by Juice', suppliers: 'Paid to suppliers', personal: 'Personal withdrawals and director pay', expenses: 'Expenses paid', deposits: 'Transferred to the bank', juice: 'Moved out to the till', other: 'Other movements' } };
class WeekDesk {
  constructor({ engine, ops, lists, today }) { this.E = engine; this.ops = ops; this.lists = lists; this.today = today || (() => ops.today()); this._draftMem = new Map(); this._gridChain = Promise.resolve(); }
  cutoff() { return this.E.settings.cutoff || null; }

  // ---------- weeks ----------
  // Every Monday from the week that holds the cut-off up to this week. A cut-off in the middle of a week does NOT hide that week: it is listed as a part week.
  // The week being worked on. It is read from the ledger, never remembered: the real current week, or the week after the latest archived one if that is later.
  // Archiving Sunday's week on Sunday therefore opens next Monday's week at once, and it stays open after the app is closed and opened again.
  activeMonday() { const t = mondayOf(this.today()); let latest = null; for (const a of this.E.store.all('week_archives')) if (!latest || a.week > latest) latest = a.week; const next = latest ? addDays(latest, 7) : null; return next && next > t ? next : t; }
  mondays() { const cut = this.cutoff(); if (!cut) return []; const out = []; const last = this.activeMonday(); for (let d = mondayOf(cut); d <= last; d = addDays(d, 7)) out.push(d); return out.reverse(); }
  weekRow(monday) {
    const E = this.E; const w = E.reports.weeklyTrading(monday); const a = E.weeks.view(monday); const cut = this.cutoff();
    return { monday, sunday: addDays(monday, 6), revenue: w.revenue, gross_profit: w.gross_profit, provisional: w.provisional, archived: !!a.archived, revised: a.revised_after_archive !== 0 || a.gross_profit_change !== 0, part_from: cut && cut > monday && cut <= addDays(monday, 6) ? cut : null };
  }
  years() { const ys = new Set(this.mondays().map((m) => m.slice(0, 4))); return [...ys].sort().reverse(); }
  weekPage({ year = null, offset = 0, limit = 20 } = {}) {
    const all = this.mondays().filter((m) => !year || m.startsWith(year)); return { total: all.length, offset, rows: all.slice(offset, offset + limit).map((m) => this.weekRow(m)), more: offset + limit < all.length };
  }

  // ---------- the sheet of one week ----------
  sheet(anyDate) {
    const E = this.E; const monday = mondayOf(anyDate); const sunday = addDays(monday, 6); const cut = this.cutoff(); const today = this.today();
    const w = E.reports.weeklyTrading(monday); const arch = E.weeks.view(monday); const stats = E.reports.purchaseStats(monday, sunday);
    const days = []; for (let i = 0; i < 7; i++) { const date = addDays(monday, i); days.push({ date, dow: DOW[i], before_cutoff: !!(cut && date < cut), future: date > today, cash: null, juice: null, cheques: [], credit: [] }); }
    const idx = new Map(days.map((d) => [d.date, d])); const purchases = []; const credits = []; const payments = { suppliers_cash: 0, customers: 0, deposits: 0, juice_to_bank: 0 }; let counts = [];
    for (const t of E.store.all('source_txns')) {
      if (t.status !== 'posted') continue; const dt = t.rule === 'R36' ? eff(t) : t.date;
      if (t.rule === 'R10' || t.rule === 'R17') { if (t.delivery_date >= monday && t.delivery_date <= sunday) purchases.push(this._purchase(t)); continue; }
      if (dt < monday || dt > sunday) continue;
      const d = idx.get(dt);
      if (t.rule === 'R01') d.cash = { txn: t.id, amount: t.input.amount }; else if (t.rule === 'R02') d.juice = { txn: t.id, amount: t.input.amount };
      else if (t.rule === 'R03') d.cheques.push({ txn: t.id, amount: t.input.amount, ref: t.input.ref || '' });
      else if (t.rule === 'R04' || t.rule === 'R16' || t.rule === 'R08') d.credit.push(this._credit(t));
      else if (t.rule === 'R13') credits.push({ txn: t.id, date: dt, supplier: t.input.supplier, supplier_name: (E.party(t.input.supplier) || {}).name || '', amount: t.input.amount, ref: t.input.ref || '', item: t.input.item || '', kg: t.input.kg || '', offals_owed: t.input.kind === 'offals_owed' });
      else if (t.rule === 'R14' && t.input.method === 'cash') payments.suppliers_cash += t.input.amount; else if (t.rule === 'R05') payments.customers += t.input.amount; else if (t.rule === 'R18') payments.deposits += t.input.amount; else if (t.rule === 'R22') payments.juice_to_bank += t.input.amount;
      else if (t.rule === 'R36') counts.push(t);
    }
    for (const d of days) { d.cheques.sort((a, b) => (a.txn < b.txn ? -1 : 1)); d.credit.sort((a, b) => (a.ref < b.ref ? -1 : 1)); }
    purchases.sort((a, b) => cmpDate(a, b)); credits.sort((a, b) => cmpDate(a, b));
    const cash = days.reduce((s, d) => s + (d.cash ? d.cash.amount : 0), 0), juice = days.reduce((s, d) => s + (d.juice ? d.juice.amount : 0), 0), cheque = days.reduce((s, d) => s + d.cheques.reduce((x, c) => x + c.amount, 0), 0);
    const retail = cash + juice + cheque; const creditTotal = w.revenue - retail;   // credit sales less credit notes to customers, so the channels add up to the ledger's revenue
    const channels = [['cash', 'Cash', cash], ['juice', 'Juice (MCB)', juice], ['cheque', 'Cheque / Transfer', cheque], ['credit', 'Credit', creditTotal]].filter(([k, , a]) => a || k === 'cash').map(([key, label, amount]) => ({ key, label, amount, pct_tenths: pct10(amount, w.revenue) }));
    const roundedSum = channels.reduce((s, c) => s + (c.pct_tenths || 0), 0);
    const byClient = new Map(); for (const d of days) for (const c of d.credit) { const r = byClient.get(c.customer) || { customer: c.customer, name: c.customer_name, amount: 0 }; r.amount += c.amount; byClient.set(c.customer, r); }
    const bySupplier = new Map(); for (const p of purchases) { const r = bySupplier.get(p.supplier) || { supplier: p.supplier, name: p.supplier_name, amount: 0, grams: 0, entries: [] }; r.amount += p.amount; r.grams += p.grams; r.entries.push(p); bySupplier.set(p.supplier, r); }
    for (const c of credits) { const r = bySupplier.get(c.supplier) || { supplier: c.supplier, name: c.supplier_name, amount: 0, grams: 0, entries: [] }; bySupplier.set(c.supplier, r); }
    const gross = w.gross_purchases; const net = gross + stats.offals_supplied - stats.offals_credits - stats.purchase_credits; const manualOwed = credits.filter((c) => c.offals_owed).reduce((a, c) => a + c.amount, 0); const otherCost = w.cost_of_sales - (w.opening_stock - w.closing_stock) - net;
    const kgG = w.purchase_kg_grams; const per = (c) => (kgG > 0 ? Number((BigInt(c) * 1000n + BigInt(Math.trunc(kgG / 2))) / BigInt(kgG)) : null);
    return {
      monday, sunday, partial_from: cut && cut > monday && cut <= sunday ? cut : null, days, today,
      cash, juice, cheque, retail, credit: creditTotal, revenue: w.revenue, channels, pct_rounding_tenths: w.revenue ? 1000 - roundedSum : 0,
      credit_by_client: [...byClient.values()].sort((a, b) => (a.name < b.name ? -1 : 1)),
      purchases, credits, purchases_by_supplier: [...bySupplier.values()].sort((a, b) => b.amount - a.amount),
      cost: { gross_purchases: gross, offals_supplied: stats.offals_supplied, offals_owed: stats.offals_credits + manualOwed, credit_notes: stats.purchase_credits - manualOwed, net_purchases: net, opening_stock: w.opening_stock, closing_stock: w.closing_stock, other: otherCost, cost_of_sales: w.cost_of_sales },
      gross_profit: w.gross_profit, margin_tenths: pct10(w.gross_profit, w.revenue), provisional: w.provisional, awaiting_invoice: w.awaiting_invoice, warnings: w.warnings,
      indicators: { basis: 'Purchase-based figures: they use the kilograms of beef bought this week. These are not kilograms sold.', kg_grams: kgG, gross_purchases: gross, net_purchases: net, cost_per_kg_gross: per(stats.beef_purchases), cost_per_kg_net: per(net), revenue_per_kg: per(w.revenue), gross_profit_per_kg: per(w.gross_profit), purchases_pct_tenths: pct10(gross, w.revenue), net_purchases_pct_tenths: pct10(net, w.revenue) },
      opening: this.opening(monday, w), closing: this._closing(monday, counts, w), cash_flow: this._cashFlow({ cash, juice, cheque, purchases, payments, monday, sunday }),
      archived: arch.archived ? { n: arch.archived.n, at: arch.archived.archived_at, gross_profit: arch.archived.snapshot.gross_profit, provisional: arch.archived.provisional } : null, revised_after_archive: arch.revised_after_archive, gross_profit_change: arch.gross_profit_change, previous: this._previous(monday),
    };
  }
  // The week's cash, in the order the money moves. Cash taken this week, less what was paid to suppliers from the till, is the cash left from the week; Juice is money held at
  // MCB, not in the till. Cash already deposited and Juice already moved to the bank this week are taken off, so money that has been transferred is never shown as still waiting.
  // "In the till now" and the Juice and bank balances are the real balances in the books (to the end of the week, or to today for the week in progress), whatever the week's own figures say.
  _cashFlow({ cash, juice, cheque, purchases, payments, monday, sunday }) {
    const E = this.E; const paidAtOnce = purchases.filter((p) => p.paid_method === 'cash').reduce((a, p) => a + p.amount, 0); const paid = paidAtOnce + payments.suppliers_cash;
    const left = cash - paid; const fromWeek = left + juice; const moved = payments.deposits + payments.juice_to_bank; const asOf = sunday < this.today() ? sunday : this.today(); const f = E.reports.funds(asOf);
    // What the week's trading produced (sales less what was paid out of the till for supplies) is one thing; what is actually there to deposit is another (0.6.1, A01). The second is
    // read from the till and Juice balances in the books, so personal withdrawals, expenses, customer and supplier payments, transfers and opening balances are all counted once and
    // a transfer between the till, Juice and the bank can never be counted twice.
    const till = this._walk('1000', monday, asOf, TILL_ROWS), jf = this._walk('1150', monday, asOf, JUICE_ROWS); const avail = { cash: Math.max(0, till.now), juice: Math.max(0, jf.now) }; avail.total = avail.cash + avail.juice;
    const tradingLeft = Math.max(0, fromWeek - moved);
    return { cash_collected: cash, paid_to_suppliers_from_till: paid, cash_remaining: left, juice, money_from_week: fromWeek, cash_deposited: payments.deposits, juice_transferred: payments.juice_to_bank, already_moved: moved,
      to_deposit: avail.total, trading_left: tradingLeft, other_changes: avail.total - (fromWeek - moved), available: avail, till, juice_account: jf, negative: [...(till.now < 0 ? [{ what: 'till', amount: till.now }] : []), ...(jf.now < 0 ? [{ what: 'Juice', amount: jf.now }] : [])],
      recon: this._recon(till, jf, asOf, monday, sunday), over_moved: Math.max(0, moved - fromWeek), cheque, deposited_this_week: payments.deposits, customer_payments: payments.customers, till_now: f.cash, juice_funds_now: f.juice, bank_now: f.banks.reduce((n, b) => n + b.balance, 0), funds_as_of: asOf };
  }
  // The transparent reconciliation of the till and the Juice account over the same dates (0.7.0, I1): where each stood before the period, every kind of movement from the books for exactly
  // those dates, and where each stands now. There is no balancing figure: start + movements = remaining, line by line, because every row is read from the ledger lines. Takings dated AFTER
  // the end date (a week still in progress) are named apart and are not in the balances. Nothing in it says money must be deposited: it says what is available.
  _recon(till, jf, asOf, monday, sunday) {
    const E = this.E; const keys = []; for (const k of [...TILL_ROWS.order, ...JUICE_ROWS.order]) if (!keys.includes(k)) keys.push(k);
    const REC = { opening: 'Opening balances entered', sales: 'Retail receipts (cash and Juice sales)', customers: 'Customer payments received', from_bank: 'Taken out of the bank for the shop', suppliers: 'Supplier payments', expenses: 'Expenses paid', personal: 'Director withdrawals and personal use', deposits: 'Deposited or transferred to the bank', juice: 'Moved between the till and Juice', other: 'Other movements' };
    const order = ['opening', 'sales', 'customers', 'from_bank', 'suppliers', 'expenses', 'personal', 'deposits', 'juice', 'other'];
    const rows = order.map((key) => { const t = (till.rows.find((r) => r.key === key) || {}).amount || 0; const j = (jf.rows.find((r) => r.key === key) || {}).amount || 0; return { key, label: REC[key], till: t, juice: j, total: t + j }; }).filter((r) => r.till || r.juice);
    let futT = 0, futJ = 0; if (sunday > asOf) for (const l of E.store.all('lines')) { if (l.date <= asOf || l.date > sunday) continue; if (l.account === '1000') futT += l.debit - l.credit; else if (l.account === '1150') futJ += l.debit - l.credit; }
    const start = { till: till.start, juice: jf.start, total: till.start + jf.start }; const end = { till: till.now, juice: jf.now, total: till.now + jf.now };
    return { from: monday, as_of: asOf, week_end: sunday, start, rows, end, ties: start.till + rows.reduce((a, r) => a + r.till, 0) === end.till && start.juice + rows.reduce((a, r) => a + r.juice, 0) === end.juice,
      available: { for_deposit: Math.max(0, till.now), for_transfer: Math.max(0, jf.now) }, future_dated: { till: futT, juice: futJ, total: futT + futJ }, in_progress: sunday > asOf };
  }
  // One money account (the till 1000 or the Juice funds 1150) for the week: where it stood the day before, every movement in the week grouped by what caused it, and where it stands now.
  // The rows are read from the ledger lines, anything not named falls into "Other movements", so start + rows always equals now.
  _walk(account, monday, asOf, ROWS) {
    const E = this.E; const start = E.balance(account, { asOf: addDays(monday, -1) }); const now = E.balance(account, { asOf }); const sum = {};
    for (const l of E.store.all('lines')) { if (l.account !== account || l.date < monday || l.date > asOf) continue; const j = E.journal(l.journal_id); const t = j && E.store.get('source_txns', j.txn_id); const key = (t && ROWS.by[t.rule]) || 'other'; sum[key] = (sum[key] || 0) + l.debit - l.credit; }
    const rows = ROWS.order.map((key) => ({ key, label: ROWS.label[key], amount: sum[key] || 0 })).filter((r) => r.amount !== 0);
    return { start, rows, now, from: monday, to: asOf };
  }
  _credit(t) { const E = this.E; const d = t.detail; const c = E.party(t.input.customer) || {}; return { txn: t.id, ref: t.ref, rule: t.rule, date: t.date, customer: t.input.customer, customer_name: c.name || '', amount: d.gross, on_stock: t.rule === 'R08', lines: (d.items || []).map((x) => ({ category: x.category, cut: x.cut || '', grams: x.grams, rate: x.rate, amount: x.net, description: x.description || '' })) }; }
  _purchase(t) { const E = this.E; const d = t.detail; return { txn: t.id, ref: t.ref, rule: t.rule, date: t.delivery_date, entered_at: t.entered_at, supplier: d.supplier, supplier_name: (E.party(d.supplier) || {}).name || '', amount: d.total, via_socovia: !!d.via_socovia, invoice_number: d.invoice_number || '', grams: (d.items || []).reduce((s, x) => s + (x.account === '5010' && x.grams ? x.grams : 0), 0), offals: (d.offals || []).map((o) => ({ kind: o.kind, value: o.value, grams: o.grams })), lines: (d.items || []).map((x) => ({ category: x.category, cut: x.cut || '', grams: x.grams, rate: x.rate, amount: x.net, description: x.description || '', carcass: x.carcass || null, offals: x.offals || null })), paid: !!d.paid, paid_method: d.paid ? d.paid.method : null, entitlements: E.store.filter('offals_entitlements', (e) => e.purchase_txn === t.id).map((e) => ({ id: e.id, kind: e.kind, status: e.status })) }; }
  _previous(monday) { const E = this.E; const cut = this.cutoff(); const prev = addDays(monday, -7); if (!cut || addDays(prev, 6) < cut) return null; const w = E.reports.weeklyTrading(prev); const four = []; for (let i = 1; i <= 4; i++) { const m = addDays(monday, -7 * i); if (addDays(m, 6) >= cut) four.push(E.reports.weeklyTrading(m).gross_profit); } return { monday: prev, revenue: w.revenue, gross_profit: w.gross_profit, four_week_avg_gross_profit: four.length ? Math.round(four.reduce((s, x) => s + x, 0) / four.length) : null, weeks_averaged: four.length }; }

  // ---------- stock: opening carries forward by itself; closing is what is left, or a confirmed "nothing left" ----------
  _weekCounts(monday) { const sunday = addDays(monday, 6); return this.E.store.filter('source_txns', (t) => t.rule === 'R36' && t.status === 'posted' && eff(t) >= monday && eff(t) <= sunday).sort(cmpDate); }
  _itemsOf(t) {
    if (Array.isArray(t.input.items)) return t.input.items.map((x) => ({ category: x.category || 'beef', name: x.name, kg: x.kg || '', rate: x.rate || '', amount: x.amount_cents !== undefined ? x.amount_cents : null }));
    return (t.detail.rows || []).filter((r) => r.counted > 0).map((r) => ({ category: Object.keys(STOCK_ACCT).find((k) => STOCK_ACCT[k] === r.account) || 'other', name: `${Object.keys(STOCK_ACCT).find((k) => STOCK_ACCT[k] === r.account) || 'other'} stock`.replace(/^./, (c) => c.toUpperCase()), kg: '', rate: '', amount: r.counted }));
  }
  _closing(monday, counts, w) {
    const list = counts || this._weekCounts(monday); const t = list.sort(cmpDate).at(-1); if (!t) return { state: 'not_counted', items: [], total: 0, txn: null, date: null };
    const total = (t.detail.rows || []).reduce((s, r) => s + r.counted, 0); const items = this._itemsOf(t);
    return { state: total === 0 ? 'none_left' : 'counted', items, total, txn: t.id, date: t.date, confirmed_none: !!t.input.confirmed_none };
  }
  opening(monday, w) {
    const E = this.E; const week = w || E.reports.weeklyTrading(monday); const prev = E.store.filter('source_txns', (t) => t.rule === 'R36' && t.status === 'posted' && eff(t) < monday).sort(cmpDate).at(-1);
    const items = prev ? this._itemsOf(prev) : []; const listed = items.reduce((s, x) => s + (x.amount || 0), 0); const total = week.opening_stock;
    return { total, items, carried_forward: true, from_count: prev ? prev.date : null, difference: items.length ? total - listed : 0, none: total === 0 };
  }
  _itemCents(x) { if (has(x.amount)) return parseMoney(x.amount).cents; return lineAmount(parseKg(x.kg).grams, parseMoney(x.rate).cents); }
  // The closing stock items typed on the screen, checked in plain words. An item needs a name, and either an amount or kilograms and a rate.
  checkItems(items) {
    const errors = {}; (items || []).forEach((x, i) => {
      if (!has(x.name)) { errors[i] = 'Choose the item'; return; } const a = has(x.amount), k = has(x.kg), r = has(x.rate);
      if (!(a || (k && r))) { errors[i] = 'Enter the amount, or the kilograms and the rate'; return; }
      if (k && !(parseKg(x.kg).ok && parseKg(x.kg).grams > 0)) { errors[i] = 'Kilograms must be a number more than zero'; return; } if (r && !(parseMoney(x.rate).ok && parseMoney(x.rate).cents > 0)) { errors[i] = 'The rate must be a number more than zero'; return; }
      if (a && !(parseMoney(x.amount).ok && parseMoney(x.amount).cents >= 0)) errors[i] = 'The amount must be a number';
    }); return errors;
  }
  // Save what is left at the end of the week. All four kinds of stock are counted together: a kind with no items is counted as none left.
  // Saving an empty list is only done when the owner confirms that no stock remained (noStock): an empty list alone means "not counted yet" and saves nothing.
  async saveClosing(anyDate, items, { intent, noStock = false, date = null, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const monday = mondayOf(anyDate); const sunday = addDays(monday, 6);
    const list = (items || []).filter((x) => has(x.name) || has(x.kg) || has(x.rate) || has(x.amount)); const errs = this.checkItems(list);
    if (Object.keys(errs).length) return { status: 'invalid', errors: errs };
    if (!list.length && !noStock) return { status: 'invalid', errors: { _: 'Nothing entered. If no stock was left at the end of the week, confirm that. If you have not counted yet, leave it for now.' } };
    const counts = { '1300': 0, '1310': 0, '1320': 0, '1330': 0 }; const keep = [];
    for (const x of list) { const c = this._itemCents(x); counts[STOCK_ACCT[x.category] || '1330'] += c; keep.push({ category: x.category || 'beef', name: String(x.name).trim(), ...(has(x.kg) ? { kg: String(x.kg).trim() } : {}), ...(has(x.rate) ? { rate: String(x.rate).trim() } : {}), amount_cents: c }); }
    const when = date || (sunday <= this.today() ? sunday : (this.today() < monday ? monday : this.today())); const existing = this._weekCounts(monday).at(-1);
    const input = { date: existing && !date ? existing.date : when, counts, items: keep, week: monday, ...(list.length ? {} : { confirmed_none: true }) };
    const label = 'Closing stock'; const step = existing ? { kind: 'edit', rule: 'R36', txn: existing.id, input, reason: 'Closing stock corrected', label, action: 'change' } : { kind: 'post', rule: 'R36', input, label, action: 'add', to: Object.values(counts).reduce((s, x) => s + x, 0) };
    const norm = (x) => JSON.stringify((x || []).map((i) => [i.category, i.name, i.kg || '', i.rate || '', i.amount_cents]));
    if (existing && JSON.stringify(existing.input.counts) === JSON.stringify(counts) && norm(existing.input.items) === norm(keep) && (!date || existing.date === date) && !!existing.input.confirmed_none === !list.length) return { status: 'saved', results: [], txns: [], warnings: [], info: [], unchanged: [{ label, amount: step.to }], nothing_changed: true };
    return this._run([step], intent, confirm);
  }
  async _run(steps, intent, confirm) {
    steps.forEach((s, n) => { if (s.idx === undefined) s.idx = n; }); let results; try { results = await this.ops._runSteps(steps, intent, confirm); } catch (e) { const r = this.ops._refusal(e, steps.length); if (r) return r; throw e; }
    const warnings = []; for (const r of results) if (r.warnings) warnings.push(...r.warnings);
    return { status: 'saved', results, txns: results.map((r) => r.txn.id), warnings, info: [], unchanged: [], summary: steps.map((s) => ({ label: s.label, action: s.action, from: s.from, to: s.to })) };
  }

  // ---------- Cash sales and Juice: the seven days of the week ----------
  // Each day is one total. A typed figure adds the day, corrects it, or leaves it as it is; a cleared figure cancels the saved day (only when the owner has agreed to that).
  gridSteps(kind, anyDate, values, { cancelEmpty = false } = {}) {
    const monday = mondayOf(anyDate); const rule = kind === 'cash' ? 'R01' : 'R02'; const label = kind === 'cash' ? 'Cash sales' : 'Juice sales'; const cut = this.cutoff(); const steps = []; const errors = {};
    for (let i = 0; i < 7; i++) {
      const date = addDays(monday, i); if (cut && date < cut) continue; const raw = values[date]; const old = this.ops.activeTotal(rule, date); const day = `${label} ${DOW[i]} ${date.slice(8)}/${date.slice(5, 7)}`;
      let cents = null; if (has(raw)) { const p = parseMoney(raw); if (!p.ok || p.cents < 0) { errors[date] = 'Enter an amount such as 1250 or 1250.50'; continue; } cents = p.cents; }
      if (cents === null || cents === 0) { if (old && cancelEmpty) steps.push({ kind: 'void', rule, txn: old.id, reason: `${label} for ${date} removed`, label: day, action: 'cancel', from: old.input.amount }); continue; }
      const input = { date, amount: cents };
      if (!old) steps.push({ kind: 'post', rule, input, label: day, action: 'add', to: cents }); else if (old.input.amount === cents) steps.push({ kind: 'same', rule, label: day, action: 'same', from: cents, to: cents, txn: old.id });
      else steps.push({ kind: 'edit', rule, txn: old.id, input, reason: `${label} corrected`, label: day, action: 'change', from: old.input.amount, to: cents });
    }
    return { steps, errors };
  }
  gridPreview(kind, anyDate, values, o) { const { steps, errors } = this.gridSteps(kind, anyDate, values, o); return { errors, changes: steps.filter((s) => s.kind !== 'same').map((s) => ({ label: s.label, action: s.action, from: s.from, to: s.to })), unchanged: steps.filter((s) => s.kind === 'same').length }; }
  // ---------- figures typed on a Cash or Juice grid but not yet saved (0.6.1) ----------
  // They are kept in memory and in the app database the moment they are typed, until the ledger holds them, so closing the app, leaving the screen or a failed save never loses a figure.
  _draftKey(kind, monday) { return `grid:${kind}:${monday}`; }
  _db() { return this.lists && this.lists.db ? this.lists.db : null; }
  gridDraft(kind, anyDate) { const k = this._draftKey(kind, mondayOf(anyDate)); if (this._draftMem.has(k)) return this._draftMem.get(k); const d = this._db(); return (d && d.get('drafts', k)) || null; }
  gridDrafts() {
    const out = new Map(); const d = this._db(); if (d) for (const r of d.all('drafts')) if (r && r.kind && r.monday && r.values) out.set(this._draftKey(r.kind, r.monday), r);
    for (const [k, r] of this._draftMem) { if (r) out.set(k, r); else out.delete(k); } return [...out.values()].filter((r) => r.values && Object.keys(r.values).length).sort((a, b) => (a.monday + a.kind < b.monday + b.kind ? -1 : 1));
  }
  // values: { date: typed text } for the days whose typed figure is not what the books hold. An empty object clears the record. Returns false if it could not be stored (it still stays in memory).
  async setGridDraft(kind, anyDate, values) {
    const monday = mondayOf(anyDate); const k = this._draftKey(kind, monday); const rec = Object.keys(values).length ? { kind, monday, values: { ...values } } : null; this._draftMem.set(k, rec); const d = this._db(); if (!d) return true;
    if (!rec && !d.get('drafts', k)) { this._draftMem.delete(k); return true; }
    try { await d.commit([{ store: 'drafts', key: k, value: rec }]); if (!rec) this._draftMem.delete(k); return true; } catch { return false; }
  }
  // One save at a time: a second save of the same kind waits for the first and then looks at the books as they are, so the same day can never be entered twice.
  saveGrid(kind, anyDate, values, opts = {}) { const run = () => this._saveGrid(kind, anyDate, values, opts); const p = this._gridChain.then(run, run); this._gridChain = p.catch(() => {}); return p; }
  async _saveGrid(kind, anyDate, values, { intent, cancelEmpty = false, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const { steps, errors } = this.gridSteps(kind, anyDate, values, { cancelEmpty });
    if (Object.keys(errors).length) return { status: 'invalid', errors }; const act = steps.filter((s) => s.kind !== 'same'); const unchanged = steps.filter((s) => s.kind === 'same').map((s) => ({ label: s.label, amount: s.to }));
    if (!act.length) return { status: 'saved', results: [], txns: [], warnings: [], info: [], unchanged, nothing_changed: true, summary: [] };
    steps.forEach((s, n) => { s.idx = n; }); const r = await this._run(act, intent, confirm); if (r.status !== 'saved') return r; return { ...r, unchanged, summary: steps.map((s) => ({ label: s.label, action: s.action, from: s.from, to: s.to })) };
  }

  // ---------- archiving ----------
  // What the owner should know before archiving. Warnings never block: the old app asked for fixes first, this one asks once and lets the owner decide.
  archiveChecks(anyDate) {
    const s = this.sheet(anyDate); const issues = [];
    if (s.revenue <= 0) issues.push({ code: 'NO_SALES', text: 'No sales are recorded for this week.', blocking: true });
    if (!s.purchases.length && !s.credits.length) issues.push({ code: 'NO_PURCHASES', text: 'No purchases are recorded for this week.' });
    if (s.closing.state === 'not_counted') issues.push({ code: 'CLOSING_NOT_COUNTED', text: 'Closing stock has not been counted or confirmed.', fix: 'closing' });
    if (s.awaiting_invoice.length) issues.push({ code: 'AWAITING_INVOICE', text: `${s.awaiting_invoice.length} purchase(s) are still waiting for the supplier's invoice, so the cost of sales may change.` });
    for (const w of s.warnings) issues.push({ code: w.code, text: w.message });
    return { issues, blocking: issues.some((i) => i.blocking), needs_stock_answer: s.closing.state === 'not_counted' };
  }
  // Archive the week. If closing stock was never entered, the owner says which it is: nothing was left (saved as a real zero count) or not counted yet (the week is archived as provisional).
  async archive(anyDate, { intent, stock = null, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); const monday = mondayOf(anyDate); const chk = this.archiveChecks(monday);
    if (chk.blocking) return { status: 'refused', code: 'NOTHING_TO_ARCHIVE', message: chk.issues.find((i) => i.blocking).text };
    if (chk.needs_stock_answer && !['none', 'not_counted'].includes(stock)) return { status: 'needs_stock_answer', message: 'Say whether any stock was left at the end of the week.' };
    let counted = null; if (chk.needs_stock_answer && stock === 'none') { counted = await this.saveClosing(monday, [], { intent: `${intent}:stock`, noStock: true, confirm }); if (counted.status !== 'saved') return counted; }
    const a = await this.E.weeks.archive(monday, { actor: this.ops.actor }); return { status: 'archived', archive: { n: a.n, provisional: a.provisional, hash: a.hash }, stock_recorded_as_zero: !!(counted && counted.txns && counted.txns.length), next_monday: addDays(monday, 7) };
  }
}

__exports.mondayOf = mondayOf;
__exports.WeekDesk = WeekDesk;
};
__defs["app/monitor.mjs"] = function (__exports) {
// The weekly financial monitor (0.7.1): "where is the money from this week's business?" It is a second reading of the SAME ledger entries the weekly trading P&L uses.
// Nothing here is entered separately, nothing is stored and nothing is posted. Its principles:
//   - Sales are the sales of the trading P&L, by how they were paid. No gross profit is allocated to a payment channel (profit is not earned by payment method).
//   - Collecting old credit is not a new sale, and paying a supplier is not an extra cost of sales. Collections that belong to earlier weeks are shown apart from collections of this week's credit.
//   - A bad-debt write-off and a credit note reduce what is owed; they are never counted as money collected.
//   - Money in the till, bank and Juice are read from the books, separately from what customers owe and what is owed to suppliers.
const { addDays, weekStart } = __r("engine/dates.mjs");

const SALE = new Set(['R04', 'R16', 'R08']);
const FUNDS_OF = (E) => ({ till: ['1000'], bank: E.store.all('accounts').filter((a) => a.tag === 'bank').map((a) => a.code), juice: ['1150'] });
const CUST = ['1200', '1210', '1220']; const SUPP = ['2100', '2110', '2120', '2130'];
const bal = (E, accounts, asOf) => E.sum({ accounts, asOf });

function weeklyMonitor({ E, ops, monday, today, sheet }) {
  const sunday = addDays(monday, 6); const asOf = sunday < today ? sunday : today; const before = addDays(monday, -1); const inWeek = (d) => d >= monday && d <= sunday;
  const txns = E.store.all('source_txns').filter((t) => t.status === 'posted');
  // the date of every sale (by its root), so a payment can be placed in "this week" or "an earlier week"
  const saleDate = new Map(); for (const t of txns) if (SALE.has(t.rule) && t.detail && t.detail.open) saleDate.set(t.root_id, t.date);
  const payDate = new Map(txns.filter((t) => t.rule === 'R05').map((t) => [t.id, t.date]));
  const shares = new Map(); const sharesOf = (c) => { if (!shares.has(c)) shares.set(c, ops.writeOffShares(c)); return shares.get(c); };
  const creditNotes = new Map(); for (const t of txns) if (t.detail && t.detail.credit && t.detail.against) creditNotes.set(t.detail.against, (creditNotes.get(t.detail.against) || 0) + t.detail.credit.amount);
  const allocs = E.store.filter('allocations', (a) => a.status === 'active' && a.target_type !== 'invoice'); const byTarget = new Map(); const byPayment = new Map();
  for (const a of allocs) { if (!byTarget.has(a.target_id)) byTarget.set(a.target_id, []); byTarget.get(a.target_id).push(a); if (!byPayment.has(a.payment_txn)) byPayment.set(a.payment_txn, []); byPayment.get(a.payment_txn).push(a); }

  // ---- 1. credit sales of the week: collected, reduced, still outstanding ----
  const per = new Map(); const tot = { sold: 0, collected_in_week: 0, collected_later: 0, credit_notes: 0, written_off: 0, outstanding: 0 };
  for (const t of txns) {
    if (!SALE.has(t.rule) || !inWeek(t.date) || !t.detail || !t.detail.open || !t.input.customer) continue; const c = t.input.customer; const root = t.root_id; const gross = t.detail.gross;
    let cin = 0, cafter = 0; for (const a of byTarget.get(root) || []) { const d = payDate.get(a.payment_txn); if (d !== undefined && d > sunday) cafter += a.amount; else cin += a.amount; }
    const cn = creditNotes.get(root) || 0; const wo = sharesOf(c).get(root) || 0; const out = gross - cin - cafter - cn - wo;
    const r = per.get(c) || { customer: c, name: (E.party(c) || {}).name || '', sold: 0, collected: 0, reduced: 0, outstanding: 0, sales: 0 }; r.sold += gross; r.collected += cin + cafter; r.reduced += cn + wo; r.outstanding += out; r.sales += 1; per.set(c, r);
    tot.sold += gross; tot.collected_in_week += cin; tot.collected_later += cafter; tot.credit_notes += cn; tot.written_off += wo; tot.outstanding += out;
  }
  const customers = [...per.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  // ---- 2. money collected from customers in the week, by what it settled ----
  const col = { total: 0, this_week: 0, earlier_weeks: 0, later_sales: 0, not_itemised: 0, by_method: { cash: 0, bank: 0, juice: 0, cheque: 0 }, payments: 0 };
  for (const t of txns) {
    if (t.rule !== 'R05' || !inWeek(t.date)) continue; const amt = t.input.amount; col.total += amt; col.payments += 1; const m = t.input.method; col.by_method[m] = (col.by_method[m] || 0) + amt; let used = 0;
    for (const a of byPayment.get(t.id) || []) { const sd = saleDate.get(a.target_id); used += a.amount; if (sd === undefined) col.not_itemised += a.amount; else if (inWeek(sd)) col.this_week += a.amount; else if (sd < monday) col.earlier_weeks += a.amount; else col.later_sales += a.amount; }
    col.not_itemised += amt - used;   // what no sale took: the balance brought forward from the old app, or money paid in advance
  }

  // ---- 3. suppliers: bought, paid, owed ----
  const sup = new Map(); const supRow = (id) => { if (!sup.has(id)) sup.set(id, { supplier: id, name: (E.party(id) || {}).name || '', bought: 0, credits: 0, paid: 0, owed_end: 0, owed_now: 0 }); return sup.get(id); };
  for (const p of sheet.purchases) supRow(p.supplier).bought += p.amount; for (const c of sheet.credits) supRow(c.supplier).credits += c.amount;
  const paidBy = { cash: 0, bank: 0, juice: 0 }; let paidTotal = 0; for (const t of txns) { if (t.rule !== 'R14' || !inWeek(t.date)) continue; supRow(t.input.supplier).paid += t.input.amount; paidTotal += t.input.amount; paidBy[t.input.method] = (paidBy[t.input.method] || 0) + t.input.amount; }
  for (const r of sup.values()) { const ctl = E.partyControl(r.supplier, 'supplier'); r.owed_end = -E.sum({ account: ctl, party: r.supplier, asOf }) || 0; r.owed_now = -E.sum({ account: ctl, party: r.supplier }) || 0; }
  const suppliers = [...sup.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const bought = suppliers.reduce((n, r) => n + r.bought, 0), credits = suppliers.reduce((n, r) => n + r.credits, 0);

  // ---- 4. the money itself, from the books ----
  const F = FUNDS_OF(E); const at = (accts, d) => bal(E, accts, d); const funds = {};
  for (const k of ['till', 'bank', 'juice']) funds[k] = { start: at(F[k], before), end: at(F[k], asOf) }; funds.cheques = { start: at(['1160'], before), end: at(['1160'], asOf) };
  const total = (k) => funds.till[k] + funds.bank[k] + funds.juice[k]; funds.total = { start: total('start'), end: total('end') };
  const owed = { customers: { start: bal(E, CUST, before), end: bal(E, CUST, asOf) }, suppliers: { start: -bal(E, SUPP, before), end: -bal(E, SUPP, asOf) } };

  return { monday, sunday, as_of: asOf, in_progress: asOf < sunday,
    sales: { cash: sheet.cash, juice: sheet.juice, cheque: sheet.cheque, credit: sheet.credit, total: sheet.revenue },
    credit: { ...tot, customers }, collected: col, suppliers: { rows: suppliers, bought, credits, paid: paidTotal, paid_by_method: paidBy, owed_end: suppliers.reduce((n, r) => n + r.owed_end, 0), owed_now: -bal(E, SUPP) }, funds, owed };
}

// What is outstanding today, by the week it came from, so a total can be followed back to the entries behind it. Customers: every unpaid sale (after payments, credit notes and write-offs) in the week it was
// made, and a balance brought forward from the old app on its own. Suppliers: every unpaid delivery in the week it was delivered, an unpaid supplier invoice in the week of its date.
function outstandingNow({ E, ops }) {
  const group = (kind) => {
    const weeks = new Map(); const other = []; let total = 0;
    for (const p of ops.parties(kind)) { const a = ops.accountItems(p.id, kind); for (const it of a.items) { total += it.open; const row = { party: p.id, name: p.name, ref: it.ref || it.type, open: it.open, date: it.date || '', type: it.type };
      if (it.derived || !it.date) other.push(row); else { const mon = weekStart(it.date); if (!weeks.has(mon)) weeks.set(mon, []); weeks.get(mon).push(row); } } }
    // one line per customer or supplier for each week (how many sales or purchases it holds, and what is still unpaid); the single entries stay in `rows` and on the week's own screens
    const byParty = (rows) => { const m = new Map(); for (const r of rows) { const x = m.get(r.party) || { party: r.party, name: r.name, count: 0, open: 0 }; x.count += 1; x.open += r.open; m.set(r.party, x); } return [...m.values()].sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0)); };
    const list = [...weeks.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1)).map(([monday, rows]) => ({ monday, total: rows.reduce((n, r) => n + r.open, 0), rows: rows.sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : x.date < y.date ? -1 : 1)), parties: byParty(rows) }));
    return { total, weeks: list, other: other.sort((x, y) => (x.name < y.name ? -1 : 1)), other_total: other.reduce((n, r) => n + r.open, 0) };
  };
  return { customers: group('customer'), suppliers: group('supplier') };
}

// The consolidated money accounts for one week: the till, the bank, Juice and cheques not yet cleared, each as start + every kind of movement (read from the ledger lines) = end.
// Transfers between accounts show on both sides, so they cancel in the total; expenses and withdrawals are their own lines. Nothing is posted or stored.
const KEY = { R42: 'opening', R43: 'opening', R01: 'sales', R02: 'sales', R03: 'sales', R05: 'customers', R10: 'suppliers', R17: 'suppliers', R14: 'suppliers', R24: 'expenses', R26: 'expenses', R29: 'personal', R28: 'personal', R18: 'deposit', R19: 'withdraw', R22: 'juice_bank', R45: 'till_juice', R21: 'cleared' };
const WORDS = {
  cash: { opening: 'Opening balance entered', sales: 'Cash sales', customers: 'Customer payments in cash', suppliers: 'Paid to suppliers', expenses: 'Expenses paid', personal: 'Director withdrawals and personal use', deposit: 'Deposited to the bank', withdraw: 'Taken out of the bank for the shop', till_juice: 'Moved between the till and Juice' },
  bank: { opening: 'Opening balance entered', customers: 'Customer payments into the bank', suppliers: 'Paid to suppliers from the bank', expenses: 'Expenses paid', personal: 'Director withdrawals and personal use', deposit: 'Cash deposited', withdraw: 'Cash taken out', juice_bank: 'Juice transferred in', cleared: 'Cheques that cleared' },
  juice: { opening: 'Opening balance entered', sales: 'Juice sales', customers: 'Customer payments by Juice', suppliers: 'Paid to suppliers by Juice', expenses: 'Expenses paid', personal: 'Director withdrawals and personal use', juice_bank: 'Transferred to the bank', till_juice: 'Moved between the till and Juice' },
  cheques: { opening: 'Opening balance entered', sales: 'Cheque and transfer sales', customers: 'Customer cheques received', cleared: 'Cheques that cleared into the bank' },
};
const ORDER = ['opening', 'sales', 'customers', 'suppliers', 'expenses', 'personal', 'deposit', 'withdraw', 'juice_bank', 'till_juice', 'cleared', 'other'];
function moneyAccountsWeek({ E, monday, today }) {
  const sunday = addDays(monday, 6); const asOf = sunday < today ? sunday : today; const before = addDays(monday, -1); const accounts = [];
  const defs = [{ id: 'cash', name: 'Cash in the till', codes: ['1000'], kind: 'cash' }, { id: 'bank', name: 'Business bank account', codes: FUNDS_OF(E).bank, kind: 'bank' }, { id: 'juice', name: 'Juice funds', codes: ['1150'], kind: 'juice' }, { id: 'cheques', name: 'Cheques not yet cleared', codes: ['1160'], kind: 'cheques' }];
  for (const d of defs) {
    const sums = {}; for (const l of E.store.all('lines')) { if (!d.codes.includes(l.account) || l.date < monday || l.date > asOf) continue; const j = E.journal(l.journal_id); const t = j && E.store.get('source_txns', j.txn_id); const key = (t && KEY[t.rule]) || 'other'; sums[key] = (sums[key] || 0) + l.debit - l.credit; }
    const rows = ORDER.map((key) => ({ key, label: (WORDS[d.kind][key]) || (key === 'other' ? 'Other movements' : `Moved ${sums[key] > 0 ? 'in' : 'out'} (${key.replace(/_/g, ' ')})`), amount: sums[key] || 0 })).filter((r) => r.amount !== 0);
    const start = bal(E, d.codes, before), end = bal(E, d.codes, asOf); accounts.push({ id: d.id, name: d.name, kind: d.kind, start, rows, end, ties: start + rows.reduce((n, r) => n + r.amount, 0) === end });
  }
  const spend = (kinds) => accounts.filter((a) => kinds.includes(a.kind)); const sumOf = (list, f) => list.reduce((n, a) => n + f(a), 0); const money3 = spend(['cash', 'bank', 'juice']);
  return { monday, sunday, as_of: asOf, in_progress: asOf < sunday, accounts, total: { start: sumOf(money3, (a) => a.start), end: sumOf(money3, (a) => a.end) }, debtors: { start: bal(E, CUST, before), end: bal(E, CUST, asOf) }, creditors: { start: -bal(E, SUPP, before), end: -bal(E, SUPP, asOf) } };
}

__exports.weeklyMonitor = weeklyMonitor;
__exports.outstandingNow = outstandingNow;
__exports.moneyAccountsWeek = moneyAccountsWeek;
};
__defs["app/pdf.mjs"] = function (__exports) {
// PDF documents, made on the phone with the bundled pdf-lib (a genuine PDF library, version and hash pinned, no network).
// A document is first described as plain data (title, lines, tables); this file turns that description into pages. The result depends only on the description:
// the same description always gives the same bytes (dates come from the description, not the clock; no random identifiers), so regenerating a document changes nothing.
// 0.7.0 design (after the owner's review of the original Chebel documents): readable 10 pt text, a serif business name, dark green table headings, shaded totals, a performance panel,
// A5 and A4 laid out independently, table headings repeated on every page, headings kept with what follows them, totals kept together, and no nearly empty last page.
// Rows never split across pages, every page carries a page number and a short code of the document's contents.
const { hashOf } = __r("engine/hash.mjs");
const { niceDate } = __r("app/fmt.mjs");

const PDFLIB_FILE = 'pdf-lib.min.js';
const PDFLIB_VERSION = '1.17.1';
const PDFLIB_SHA256 = '0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f';

// Every document this TEST build makes carries this on every page: a red band at the top, a diagonal mark across the page and the footer. It cannot be switched off from the screen; a production build is a separate, approved change.
const TEST_MARK = 'TEST — NOT VALID FOR PAYMENT';
// Page sizes are designed, not scaled: A5 has its own margins and column budgets, text stays the same size on both.
const PAGE_SIZES = { A4: { w: 595.28, h: 841.89, mx: 38, top: 34, bottom: 56, name: 22, head: 13.5, hero: 17, wide: true }, A5: { w: 419.53, h: 595.28, mx: 26, top: 32, bottom: 54, name: 18, head: 12.5, hero: 14.5, wide: false } };
const C = { green: [0.122, 0.239, 0.173], green2: [0.173, 0.384, 0.267], tile: [0.263, 0.42, 0.333], ivory: [1, 1, 1], ink: [0.1, 0.13, 0.115], muted: [0.38, 0.42, 0.4], line: [0.84, 0.85, 0.83], gold: [0.69, 0.553, 0.18], band: [0.945, 0.953, 0.94], zebra: [0.975, 0.97, 0.948], group: [0.925, 0.945, 0.925], total: [0.9, 0.925, 0.9], red: [0.651, 0.239, 0.184] };
const SPECIAL = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '→': 'to', '…': '...', '‹': '<', '›': '>', ' ': ' ', '•': '-', '€': 'EUR' };
// Text for the built-in fonts: letters with accents are kept, anything the font cannot draw becomes a plain stand-in, never a failure.
const winAnsi = (s) => String(s ?? '').replace(/[^\x20-\x7E¡-ÿ]/g, (ch) => (ch in SPECIAL ? SPECIAL[ch] : ch === '\n' ? ' ' : '?'));
const rgb = (PDFLib, c) => PDFLib.rgb(c[0], c[1], c[2]);

function wrap(font, size, text, maxW) {
  const words = winAnsi(text).split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w; if (font.widthOfTextAtSize(t, size) <= maxW || !cur) { cur = t; if (font.widthOfTextAtSize(cur, size) > maxW) { let a = cur; while (a.length > 1 && font.widthOfTextAtSize(`${a}-`, size) > maxW) a = a.slice(0, -1); lines.push(a.length < cur.length ? `${a}-` : a); cur = cur.slice(a.length); } } else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur); return lines.length ? lines : [''];
}

// spec: { kind, title, subtitle, page: 'A4'|'A5', as_of: 'YYYY-MM-DD', business: {...}, meta: [[label, value]], blocks: [...] }
// block: { t: 'heading', text } | { t: 'hero', kicker, title, tiles: [{ label, value }] } | { t: 'kv', head?: [left, right], rows: [[label, value, { bold, shade, total, top, color }]] }
//      | { t: 'table', title, cols: [{ label, w, align, badge }], rows: [{ cells, badge, bold, shade, group, total, merge, sub, color }], foot: [rows], keep } | { t: 'note', text, warn } | { t: 'space', h } | { t: 'pagebreak' }
async function renderPdf(spec, PDFLib) {
  const code = hashOf(spec).slice(0, 10); let best = await build(spec, PDFLib, 1, code);
  // A last page that holds only a line or two is avoided by tightening the SPACING (never the text size) a little, as long as that saves a page.
  if (best.pages > 1 && best.lastFill < 0.24) for (const dn of [0.88, 0.76, 0.64, 0.52]) { const t = await build(spec, PDFLib, dn, code); if (t.pages < best.pages) { best = t; break; } }
  return { bytes: best.bytes, pages: best.pages, code };
}

async function build(spec, PDFLib, dn, code) {
  const { PDFDocument, StandardFonts, degrees } = PDFLib; const P = PAGE_SIZES[spec.page === 'A5' ? 'A5' : 'A4']; const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold); const serif = await doc.embedFont(StandardFonts.TimesRomanBold);
  const when = new Date(`${spec.as_of}T00:00:00.000Z`); doc.setTitle(winAnsi(spec.title)); doc.setAuthor(winAnsi((spec.business && spec.business.name) || 'DS Beef')); doc.setSubject(winAnsi(`${spec.kind || 'document'} - TEST - NOT VALID FOR PAYMENT`)); doc.setProducer('DS Beef app (pdf-lib)'); doc.setCreator('DS Beef app'); doc.setCreationDate(when); doc.setModificationDate(when);
  const W = P.w - 2 * P.mx; const pages = []; let page = null; let y = 0; const BODY = 10; const lh = (size) => size * 1.27; const biz = spec.business || {}; const usable = P.h - P.top - P.bottom - 20;
  const text = (t, x, yy, size, f = font, color = C.ink) => page.drawText(winAnsi(t), { x, y: yy, size, font: f, color: rgb(PDFLib, color) });
  const width = (t, size, f = font) => f.widthOfTextAtSize(winAnsi(t), size);
  const right = (t, xr, yy, size, f = font, color = C.ink) => text(t, xr - width(t, size, f), yy, size, f, color);
  const rect = (x, yy, w, h, color) => page.drawRectangle({ x, y: yy, width: w, height: h, color: rgb(PDFLib, color) });
  const rrect = (x, yy, w, h, r, color) => page.drawSvgPath(`M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`, { x, y: yy + h, color: rgb(PDFLib, color) });
  const rule = (yy, color = C.line, x1 = P.mx, x2 = P.w - P.mx, th = 0.6) => page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: th, color: rgb(PDFLib, color) });
  const vline = (x, y1, y2, color = C.line) => page.drawLine({ start: { x, y: y1 }, end: { x, y: y2 }, thickness: 0.5, color: rgb(PDFLib, color) });
  const bizTitle = [biz.name, biz.company].filter(Boolean).join(' - ') || 'DS Beef';
  const sp = (v) => v * dn;

  const newPage = (first) => {
    page = doc.addPage([P.w, P.h]); pages.push(page); rect(0, 0, P.w, P.h, C.ivory); y = P.h - P.top - 16;
    if (first) {
      text(bizTitle, P.mx, y - P.name * 0.8, P.name, serif, C.green); right(spec.title, P.w - P.mx, y - P.name * 0.8 + 2, 10.5, bold, C.gold); y -= P.name * 1.35;
      if (spec.subtitle) { const ls = wrap(bold, 11, spec.subtitle, W); for (const ln of ls) { text(ln, P.mx, y - 9, 11, bold, C.ink); y -= 14; } y -= 2; }
      const contact = [biz.address, biz.phone && `Tel ${biz.phone}`, biz.brn && `BRN ${biz.brn}`, biz.vat && `VAT ${biz.vat}`].filter(Boolean).join('  |  '); if (contact) { for (const ln of wrap(font, 8.5, contact, W)) { text(ln, P.mx, y - 8, 8.5, font, C.muted); y -= 11; } }
      y -= sp(8);
      if (spec.meta && spec.meta.length) { const lw = Math.max(...spec.meta.map(([k]) => width(`${k}:`, BODY, bold))) + 6; for (const [k, v] of spec.meta) { text(`${k}:`, P.mx, y - 9, BODY, bold, C.green); const lines = wrap(font, BODY, v, W - lw); lines.forEach((ln, i) => text(ln, P.mx + lw, y - 9 - i * lh(BODY), BODY, font, C.ink)); y -= Math.max(1, lines.length) * lh(BODY) + sp(3.5); } y -= sp(6); }
    } else { text(`${bizTitle}  |  ${spec.title}`, P.mx, P.h - P.top - 20, 8.5, font, C.muted); rule(P.h - P.top - 26); y = P.h - P.top - 40; }
  };
  const need = (h) => { if (y - h < P.bottom) newPage(false); };
  newPage(true);

  const tableLayout = (cols) => { const tot = cols.reduce((s, c) => s + c.w, 0); const cw = cols.map((c) => (c.w / tot) * W); const xs = []; let acc = P.mx; for (const w of cw) { xs.push(acc); acc += w; } return { cw, xs }; };
  const kvH = (rows, size) => rows.reduce((h, [k, , o = {}]) => { const fs = o.total ? size + 1.5 : size; const n = wrap(o.bold || o.total ? bold : font, fs, k, W * 0.64 - 16).length; return h + n * lh(fs) + 2 * sp(o.total ? 6.5 : 5); }, 0);   // a long label wraps, so the row is as tall as its lines (0.7.0: a long payment reference was clipped)
  const drawKv = (b) => {
    const size = b.size || BODY + 0.4; const lw = W * 0.64; const rx = P.mx + lw; const head = b.head;
    const total = kvH(b.rows, size) + (head ? lh(9.5) + 2 * sp(5) : 0); if (b.keep !== false && total <= usable) need(total + 4); else need(60);
    if (head) { const h = lh(9.5) + 2 * sp(5); rect(P.mx, y - h, W, h, C.green); text(head[0], P.mx + 8, y - sp(5) - 9, 9.5, bold, [1, 1, 1]); right(head[1], P.w - P.mx - 8, y - sp(5) - 9, 9.5, bold, [1, 1, 1]); y -= h; }
    b.rows.forEach(([k, v, o = {}], i) => {
      const fs = o.total ? size + 1.5 : size; const pad = sp(o.total ? 6.5 : 5); const f = o.bold || o.total ? bold : font; const lines = wrap(f, fs, k, lw - 16); const h = lines.length * lh(fs) + 2 * pad; need(h);
      const fill = o.total ? C.total : o.shade ? C.band : (i % 2 === 1 && b.zebra) ? C.zebra : null; if (fill) rect(P.mx, y - h, W, h, fill);
      const base = y - pad - fs * 0.88;
      lines.forEach((ln, j) => text(ln, P.mx + 8, base - j * lh(fs), fs, f, o.color || C.ink)); right(v, P.w - P.mx - 8, base, fs, f, o.color || C.ink);
      vline(rx, y, y - h); rule(y - h); if (o.top || o.total) rule(y, C.green, P.mx, P.w - P.mx, 1.1); vline(P.mx, y, y - h); vline(P.w - P.mx, y, y - h); y -= h;
    });
    y -= sp(10);
  };
  const prepTable = (b) => {
    const cols = b.cols; const { cw, xs } = tableLayout(cols); const pad = 5; const fs = b.size || BODY; const rpad = sp(5);
    const wrapCell = (r, i) => { const f = r.bold || r.total || r.group ? bold : font; return wrap(f, fs, String((r.cells || [])[i] ?? ''), cw[i] - 2 * pad - (cols[i].badge && r.badge ? 40 : 0)); };
    const rowH = (r) => { if (r.group) return lh(fs) + 2 * rpad; if (r.merge) { const mw = cw.slice(0, r.merge).reduce((a, c) => a + c, 0); const n = wrap(bold, fs, String(r.cells[0] ?? ''), mw - 2 * pad).length; let m = n; for (let i = r.merge; i < cols.length; i++) m = Math.max(m, wrapCell(r, i).length); return m * lh(fs) + 2 * rpad; } let n = 1; cols.forEach((c, i) => { n = Math.max(n, wrapCell(r, i).length); }); return n * lh(fs) + 2 * rpad + (r.sub ? lh(8) : 0); };
    const hh = lh(9.6) + 2 * sp(5.5); const allRows = [...b.rows, ...(b.foot || []).map((r) => ({ ...r, total: r.total !== false, bold: true }))]; const rowsH = allRows.map(rowH); const whole = hh + (allRows.length ? rowsH.reduce((a, c) => a + c, 0) : 26); const titleH = b.title ? sp(4) + 18 : 0;
    const first = hh + (allRows.length ? (rowsH[0] || 0) + (allRows.length > 1 ? (rowsH[1] || 0) : 0) : 26);
    return { cols, cw, xs, pad, fs, rpad, wrapCell, rowH, hh, allRows, rowsH, whole, titleH, first, fits: whole <= usable };
  };
  const drawTable = (b) => {
    const T = prepTable(b); const { cols, cw, xs, pad, fs, rpad, wrapCell, hh, allRows, rowsH, whole, titleH } = T;
    const header = () => { rect(P.mx, y - hh, W, hh, C.green); cols.forEach((c, i) => { if (c.align === 'r') right(c.label, xs[i] + cw[i] - pad, y - sp(5.5) - 9, 9.6, bold, [1, 1, 1]); else text(c.label, xs[i] + pad, y - sp(5.5) - 9, 9.6, bold, [1, 1, 1]); }); y -= hh; };
    const drawRow = (r, zebra) => {
      const h = T.rowH(r); const f = r.bold || r.total || r.group || r.shade ? bold : font; const fill = r.total ? C.total : r.group ? C.group : r.shade ? C.band : zebra ? C.zebra : null; if (fill) rect(P.mx, y - h, W, h, fill); const base = y - rpad - fs * 0.88;
      if (r.group) { text(String(r.cells[0] ?? ''), P.mx + pad + 1, base, fs, bold, C.green); }
      else if (r.merge) { const mw = cw.slice(0, r.merge).reduce((a, c) => a + c, 0); wrap(bold, fs, String(r.cells[0] ?? ''), mw - 2 * pad).forEach((ln, k) => right(ln, P.mx + mw - pad, base - k * lh(fs), fs, bold, r.color || C.ink)); for (let i = r.merge; i < cols.length; i++) wrapCell(r, i).forEach((ln, k) => { if (cols[i].align === 'r') right(ln, xs[i] + cw[i] - pad, base - k * lh(fs), fs, bold, r.color || C.ink); else text(ln, xs[i] + pad, base - k * lh(fs), fs, bold, r.color || C.ink); }); for (let i = r.merge; i < cols.length; i++) vline(xs[i], y, y - h); }
      else { cols.forEach((c, i) => { const ls = wrapCell(r, i); ls.forEach((ln, k) => { if (c.align === 'r') right(ln, xs[i] + cw[i] - pad, base - k * lh(fs), fs, f, r.color || C.ink); else text(ln, xs[i] + pad, base - k * lh(fs), fs, f, r.color || C.ink); });
          if (c.badge && r.badge) { const bx = xs[i] + pad + width(ls[0], fs, f) + 5; rect(bx, base - 2.5, 34, 11.5, C.gold); text(r.badge, bx + 4, base, 7.4, bold, [1, 1, 1]); } if (i > 0) vline(xs[i], y, y - h); });
        if (r.sub) text(r.sub, xs[0] + pad, y - h + 4, 8, font, C.muted); }
      vline(P.mx, y, y - h); vline(P.w - P.mx, y, y - h); if (r.total) rule(y, C.green, P.mx, P.w - P.mx, 1.1); y -= h; rule(y);
    };
    // a table that fits on one page and is marked keep is never split; any other table starts only where its heading and first two rows fit
    // 0.7.0: keeping a table whole must not leave a nearly empty page. If it does not fit where we are, it is moved to a fresh page only when little room is lost by doing so (less than a third of a page); otherwise it starts here and continues on the next page with its heading repeated.
    if (b.keep && T.fits && (titleH + whole + 6 <= y - P.bottom || (y - P.bottom) < usable / 3)) need(titleH + whole + 6); else need(titleH + T.first + 4);
    if (b.title) { y -= sp(4); text(b.title, P.mx, y - 11, 11, bold, C.green); y -= 18; }
    header();
    if (!b.rows.length && !(b.foot || []).length) { rect(P.mx, y - 26, W, 26, C.zebra); text(b.empty || 'Nothing to show.', P.mx + pad, y - 17, BODY, font, C.muted); vline(P.mx, y, y - 26); vline(P.w - P.mx, y, y - 26); y -= 26; rule(y); }
    else if (!b.rows.length) { rect(P.mx, y - 26, W, 26, C.zebra); text(b.empty || 'Nothing to show.', P.mx + pad, y - 17, BODY, font, C.muted); vline(P.mx, y, y - 26); vline(P.w - P.mx, y, y - 26); y -= 26; rule(y); }
    const tailAt = Math.max(1, allRows.length - 3); const tailH = rowsH.slice(tailAt).reduce((a, c) => a + c, 0);   // the last three rows (the closing balance and totals with them) are never left alone on a page
    allRows.forEach((r, i) => { const h = rowsH[i]; const nextH = r.group ? (rowsH[i + 1] || 0) : 0; if (y - h - nextH < P.bottom || (i === tailAt && allRows.length > 4 && y - tailH < P.bottom)) { newPage(false); header(); } drawRow(r, i % 2 === 1 && !r.total); });
    y -= sp(12);
  };
  const drawHero = (b) => {
    const tiles = b.tiles || []; const gap = 8; const padH = 14; const VS4 = 13.5; const fitsAcross = (n) => tiles.length > 0 && tiles.every((t) => bold.widthOfTextAtSize(String(t.value), VS4) + 16 <= (W - 2 * padH - gap * (n - 1)) / n && font.widthOfTextAtSize(String(t.label).toUpperCase(), 7.6) + 16 <= (W - 2 * padH - gap * (n - 1)) / n); const per = P.wide && tiles.length === 4 && fitsAcross(4) ? 4 : 2; const vs = per === 4 ? VS4 : P.hero - 1;   // four figures sit in one row when they fit (A4): the summary takes less of the page
    const rows = Math.ceil(tiles.length / per); const tileH = sp(46); const headH = (b.kicker ? 14 : 0) + (b.title ? P.hero + 8 : 0); const H = padH * 2 + headH + rows * tileH + (rows - 1) * gap + (b.note ? 15 : 0);
    need(H + 6); rrect(P.mx, y - H, W, H, 10, C.green2); let yy = y - padH; if (b.kicker) { text(String(b.kicker).toUpperCase(), P.mx + padH, yy - 8, 8.5, bold, [0.78, 0.88, 0.82]); yy -= 14; }
    if (b.title) { text(b.title, P.mx + padH, yy - P.hero + 3, P.hero, serif, [1, 1, 1]); yy -= P.hero + 8; }
    const tw = (W - 2 * padH - gap * (per - 1)) / per; tiles.forEach((t, i) => { const tx = P.mx + padH + (i % per) * (tw + gap); const ty = yy - Math.floor(i / per) * (tileH + gap); rrect(tx, ty - tileH, tw, tileH, 6, C.tile); text(String(t.label).toUpperCase(), tx + 8, ty - 15, per === 4 ? 7.6 : 8, font, [0.82, 0.9, 0.85]); text(t.value, tx + 8, ty - 33, vs, bold, [1, 1, 1]); });
    if (b.note) text(b.note, P.mx + padH, y - H + 9, 8.5, font, [0.86, 0.93, 0.88]); y -= H + sp(14);
  };

  const minHeight = (nb, avail = Infinity) => { if (!nb) return 0; if (nb.t === 'table') { const T = prepTable(nb); const whole = T.titleH + T.whole + 6; return nb.keep && T.fits && (whole <= avail || avail < usable / 3) ? whole : T.titleH + T.first + 6; } if (nb.t === 'kv') { const h = kvH(nb.rows, nb.size || BODY + 0.4) + (nb.head ? 30 : 0); return nb.keep !== false && h <= usable ? h : 60; } if (nb.t === 'hero') return 150; return 40; };
  for (let bi = 0; bi < (spec.blocks || []).length; bi++) {
    const b = spec.blocks[bi];
    if (b.t === 'space') { y -= b.h || 10; continue; }
    if (b.t === 'pagebreak') { newPage(false); continue; }
    if (b.t === 'heading') { let extra = 0, k = bi + 1; while (spec.blocks[k] && spec.blocks[k].t === 'note') { extra += wrap(font, 9, spec.blocks[k].text, W).length * lh(9) + 6 + sp(7); k++; } need(P.head + 28 + extra + minHeight(spec.blocks[k], y - P.bottom - P.head - 28 - extra)); y -= sp(8); text(b.text, P.mx, y - P.head + 2, P.head, serif, C.green); y -= P.head + 4; rule(y, C.gold, P.mx, P.mx + 44, 1.4); y -= sp(10); continue; }
    if (b.t === 'note') { const lines = wrap(font, 9, b.text, W); need(lines.length * lh(9) + 6); lines.forEach((ln) => { text(ln, P.mx, y - 9, 9, font, b.warn ? C.red : C.muted); y -= lh(9); }); y -= sp(7); continue; }
    if (b.t === 'hero') { drawHero(b); continue; }
    if (b.t === 'kv') { drawKv(b); continue; }
    if (b.t === 'table') { drawTable(b); continue; }
  }
  const lastFill = Math.max(0, Math.min(1, (P.h - P.top - P.bottom - (y - P.bottom)) / (P.h - P.top - P.bottom - 40)));
  const n = pages.length; const gen = [biz.address, biz.phone && `Tel ${biz.phone}`].filter(Boolean).join(' - ');
  pages.forEach((p, i) => { page = p; rule(P.bottom - 8, C.line); text(`Generated ${niceDate(spec.as_of)}${gen ? `  -  ${gen}` : ''}`, P.mx, P.bottom - 21, 7.8, font, C.muted); right(`Page ${i + 1} of ${n}`, P.w - P.mx, P.bottom - 21, 8.5, bold, C.muted);
    const foot = `${biz.name || 'DS Beef'}  |  ${spec.kind || ''}  |  code ${code}  |  `; text(foot, P.mx, P.bottom - 33, 7.6, font, C.muted); page.drawText(TEST_MARK, { x: P.mx + width(foot, 7.6), y: P.bottom - 33, size: 7.6, font: bold, color: rgb(PDFLib, C.red) });
    page.drawRectangle({ x: 0, y: P.h - 16, width: P.w, height: 16, color: rgb(PDFLib, C.red) }); const mw = bold.widthOfTextAtSize(TEST_MARK, 9.5); page.drawText(TEST_MARK, { x: (P.w - mw) / 2, y: P.h - 12, size: 9.5, font: bold, color: rgb(PDFLib, [1, 1, 1]) });
    { const size = P.wide ? 34 : 26, th = 38 * Math.PI / 180, ww = bold.widthOfTextAtSize(TEST_MARK, size), hx = ww / 2, hy = size * 0.35; page.drawText(TEST_MARK, { x: P.w / 2 - (hx * Math.cos(th) - hy * Math.sin(th)), y: P.h / 2 - (hx * Math.sin(th) + hy * Math.cos(th)), size, font: bold, color: rgb(PDFLib, C.red), opacity: 0.16, rotate: degrees(38) }); } });
  const bytes = await doc.save({ useObjectStreams: false, addDefaultPage: false }); return { bytes, pages: n, lastFill };
}

__exports.PDFLIB_FILE = PDFLIB_FILE;
__exports.PDFLIB_VERSION = PDFLIB_VERSION;
__exports.PDFLIB_SHA256 = PDFLIB_SHA256;
__exports.TEST_MARK = TEST_MARK;
__exports.PAGE_SIZES = PAGE_SIZES;
__exports.winAnsi = winAnsi;
__exports.renderPdf = renderPdf;
};
__defs["ui/viewer.mjs"] = function (__exports) {
// The PDF viewer (0.7.0, E1-E3). Pressing any PDF button makes the real PDF and shows THAT file, page by page, drawn from the file's own bytes by the bundled PDF.js (no network, no web page standing in for it).
// From the viewer the owner can zoom, print, share the file itself through the phone's share sheet, save it to Files, or close it. Closing returns to exactly the screen, week and scroll position it was opened from:
// the viewer is drawn above the app, it never replaces or redraws the screen underneath.
// Nothing here posts or numbers anything: the viewer only holds bytes. Messages say only what the app can know ("the share sheet opened"), never that a message was sent or a page printed.
const { S, ACT, esc } = __r("ui/state.mjs");

const PDFJS_FILE = 'pdf.min.mjs';
const PDFJS_WORKER = 'pdf.worker.min.mjs';
const PDFJS_SHA256 = '9fab0c910bf1484835c5c2aeb68f7eb3dfce7f9eb435a004526c5af86d70890c';
const PDFJS_WORKER_SHA256 = 'bc0d1b88ea0b66196b1d36a58ac243c6d92adfe725624e2a9fdd381bdf8ef434';
const ZOOMS = [1, 1.5, 2, 3];
const sri = (hex) => `sha256-${btoa(String.fromCharCode(...hex.match(/../g).map((h) => parseInt(h, 16))))}`;
let loading = null;
function loadPdfJs() {
  if (globalThis.pdfjsLib) return Promise.resolve(globalThis.pdfjsLib); if (loading) return loading;
  loading = new Promise((resolve, reject) => { const s = document.createElement('script'); s.type = 'module'; s.src = `./${PDFJS_FILE}`; s.integrity = sri(PDFJS_SHA256);
    s.onload = () => { if (!globalThis.pdfjsLib) { loading = null; reject(new Error('The PDF viewer did not start.')); return; } globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = `./${PDFJS_WORKER}`; resolve(globalThis.pdfjsLib); };
    s.onerror = () => { loading = null; reject(new Error('The PDF viewer could not be loaded. Use More, Refresh app files, then try again.')); }; document.head.appendChild(s); });
  return loading;
}
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fileOf = (P) => new File([P.bytes], P.name, { type: 'application/pdf' });
const canShareFile = (P) => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [fileOf(P)] })); } catch { return false; } };
const $ = (id) => document.getElementById(id);
const say = (text, kind = '') => { const m = $('pvmsg'); if (m) { m.textContent = text; m.className = `pv-msg ${kind}`; } };

function viewerOpen() { return !!$('pdfview'); }
// Shows the PDF. `P` is { name, bytes, pages, title, size }. Resolves when the first page is on the screen.
async function openViewer(P) {
  closeViewer(); const lib = await loadPdfJs(); const doc = await lib.getDocument({ data: P.bytes.slice(), isEvalSupported: false, useWorkerFetch: false, disableAutoFetch: true, disableStream: true, verbosity: 0 }).promise;
  const V = S.viewer = { P, doc, zoom: 0, token: 0, shown: 0 };
  const kb = Math.max(1, Math.round(P.size / 1024)); const root = document.createElement('div'); root.id = 'pdfview'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', P.title || 'PDF');
  root.innerHTML = `<div class="pv-bar top"><button class="pv-btn" data-act="pvClose" aria-label="Close the PDF">‹ Close</button><div class="pv-title"><b>${esc(P.title || 'PDF')}</b><small id="pvinfo">${P.pages} page${P.pages === 1 ? '' : 's'} · ${kb} KB</small></div><div class="pv-zoom"><button class="pv-btn" data-act="pvZoom" data-d="-1" aria-label="Zoom out">−</button><button class="pv-btn" data-act="pvZoom" data-d="1" aria-label="Zoom in">+</button></div></div>`
    + `<div class="pv-scroll" id="pvscroll" tabindex="0"><div id="pvpages"><p class="pv-wait">Opening the PDF…</p></div></div><div id="pvmsg" class="pv-msg" role="status"></div>`
    + `<div class="pv-bar bottom"><button class="pv-btn main" data-act="pvPrint">Print</button><button class="pv-btn main" data-act="pvShare">Share</button><button class="pv-btn main" data-act="pvSave">Save to Files</button></div>`;
  document.body.appendChild(root); document.body.classList.add('pv-open'); await renderPages(); return V;
}
function closeViewer() {
  const r = $('pdfview'); if (r) r.remove(); document.body.classList.remove('pv-open', 'pv-printing'); if (S.viewer) { try { S.viewer.token++; S.viewer.doc.destroy(); } catch { /* already closed */ } S.viewer = null; }
}
async function renderPages() {
  const V = S.viewer; if (!V) return; const my = ++V.token; const box = $('pvpages'); const scroller = $('pvscroll'); const ratio = scroller && scroller.scrollHeight ? scroller.scrollTop / scroller.scrollHeight : 0;
  const avail = Math.max(240, (scroller ? scroller.clientWidth : 360) - 16); const zoom = ZOOMS[V.zoom]; const width = avail * zoom; const dpr = Math.min(window.devicePixelRatio || 1, 3); const frag = document.createDocumentFragment(); const canvases = [];
  for (let i = 1; i <= V.doc.numPages; i++) { const c = document.createElement('canvas'); c.className = 'pv-page'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i} of ${V.doc.numPages}`); frag.appendChild(c); canvases.push(c); }
  box.replaceChildren(frag);
  for (let i = 1; i <= V.doc.numPages; i++) {
    if (V.token !== my) return; const page = await V.doc.getPage(i); const v1 = page.getViewport({ scale: 1 }); const css = width / v1.width; let scale = css * dpr; const px = v1.width * scale * v1.height * scale; if (px > 12e6) scale *= Math.sqrt(12e6 / px);
    const vp = page.getViewport({ scale }); const c = canvases[i - 1]; c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = `${Math.floor(width)}px`; c.style.height = `${Math.floor(v1.height * css)}px`;
    await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, background: '#ffffff' }).promise; V.shown = i; if (i === 1) { const inf = $('pvinfo'); if (inf) inf.dataset.ready = '1'; }
  }
  if (V.token === my) { box.dataset.ready = String(V.doc.numPages); if (scroller && ratio && V.zoom) scroller.scrollTop = ratio * scroller.scrollHeight; }
}

// ---- the actions ----
const download = (P, msg) => { const url = URL.createObjectURL(new Blob([P.bytes], { type: 'application/pdf' })); const a = document.createElement('a'); a.href = url; a.download = P.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); S.lastDownload = P.name; say(msg, ''); };
async function viaShareSheet(P, ok) {
  try { await navigator.share({ files: [fileOf(P)], title: P.title }); say(ok, ''); return true; } catch (e) { if (e && e.name === 'AbortError') { say('The share sheet was closed. Nothing was sent or saved.', ''); return true; } return false; }
}
ACT.pvClose = () => { closeViewer(); };
ACT.pvZoom = (e) => { const V = S.viewer; if (!V) return; const n = Math.max(0, Math.min(ZOOMS.length - 1, V.zoom + Number(e.dataset.d))); if (n === V.zoom) return; V.zoom = n; say(n === 0 ? '' : `Zoom ${Math.round(ZOOMS[n] * 100)}%. Scroll sideways to see the whole page.`); renderPages(); };
ACT.pvShare = async () => { const V = S.viewer; if (!V) return; const P = V.P; if (canShareFile(P) && await viaShareSheet(P, 'The share sheet was opened with this PDF. The app cannot tell whether it was then sent: check in the app you chose.')) return; download(P, 'This phone cannot share files from here, so the PDF was downloaded instead. Find it in Files (Downloads), then share it from there.'); };
ACT.pvSave = async () => { const V = S.viewer; if (!V) return; const P = V.P; if (isIOS() && canShareFile(P) && await viaShareSheet(P, 'The share sheet was opened. Choose "Save to Files" in it, pick a folder and save. The app cannot see whether you saved it: open Files to check.')) return; download(P, 'Download started. On an iPhone it appears in Files under Downloads (or in the Safari download arrow). Open it from there to check it was saved.'); };
// Print: on an iPhone the dependable route is the phone's own share sheet, which has a Print action for a PDF file; elsewhere the browser's print dialog is used with only the PDF pages on it.
ACT.pvPrint = async () => {
  const V = S.viewer; if (!V) return; const P = V.P;
  if (isIOS() && canShareFile(P) && await viaShareSheet(P, 'The share sheet was opened. Choose "Print" in it to print this PDF. The app cannot tell whether anything was printed.')) return;
  if (typeof window.print === 'function') { say('Opening the print dialog. The app cannot tell whether anything was printed.'); const after = () => { document.body.classList.remove('pv-printing'); window.removeEventListener('afterprint', after); }; window.addEventListener('afterprint', after); document.body.classList.add('pv-printing'); try { window.print(); } catch { after(); download(P, 'Printing is not available here. The PDF was downloaded: open it and print from there.'); } return; }
  download(P, 'Printing is not available here. The PDF was downloaded: open it and print from there.');
};

__exports.PDFJS_FILE = PDFJS_FILE;
__exports.PDFJS_WORKER = PDFJS_WORKER;
__exports.PDFJS_SHA256 = PDFJS_SHA256;
__exports.PDFJS_WORKER_SHA256 = PDFJS_WORKER_SHA256;
__exports.loadPdfJs = loadPdfJs;
__exports.viewerOpen = viewerOpen;
__exports.openViewer = openViewer;
__exports.closeViewer = closeViewer;
};
__defs["ui/share.mjs"] = function (__exports) {
// Making a PDF on the phone and handing it over: the iPhone share sheet where the phone offers it, otherwise a plain download. Never a pop-up window, never the print dialog.
// The PDF library is a separate program file of the app. It is loaded on first use, with its fingerprint checked by the browser before it runs.
const { S, esc } = __r("ui/state.mjs");
const { renderPdf, PDFLIB_FILE, PDFLIB_SHA256 } = __r("app/pdf.mjs");
const { fileName } = __r("app/docs.mjs");
const { openViewer } = __r("ui/viewer.mjs");

const sri = (hex) => `sha256-${btoa(String.fromCharCode(...hex.match(/../g).map((h) => parseInt(h, 16))))}`;
let loading = null;
function loadPdfLib() {
  if (globalThis.PDFLib) return Promise.resolve(globalThis.PDFLib); if (loading) return loading;
  loading = new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = `./${PDFLIB_FILE}`; s.integrity = sri(PDFLIB_SHA256); s.onload = () => (globalThis.PDFLib ? resolve(globalThis.PDFLib) : reject(new Error('The PDF maker did not start.'))); s.onerror = () => { loading = null; reject(new Error('The PDF maker could not be loaded. Use More, Refresh app files, then try again.')); }; document.head.appendChild(s); });
  return loading;
}
// Make the PDF and show THAT file at once in the viewer (0.7.0, E1). If the viewer cannot start, the fallback card below appears right beside the button, with Share and Download that work from the bytes.
// `size`: 'auto' (A5 when the document fits one A5 page, otherwise A4), 'A4', 'A5' or null (the document's own).
async function preparePdf(spec, { size = null } = {}) {
  const L = await loadPdfLib(); let use = spec;
  if (size === 'A4' || size === 'A5') use = { ...spec, page: size };
  else if (size === 'auto') { const a5 = await renderPdf({ ...spec, page: 'A5' }, L); use = a5.pages === 1 ? { ...spec, page: 'A5' } : { ...spec, page: 'A4' }; }
  const { bytes, pages, code } = await renderPdf(use, L); const name = fileName(spec); S.pdfMsg = ''; S.pdf = { name, bytes, pages, code, title: spec.subtitle || spec.title, kind: spec.kind, size: bytes.length, page: use.page || 'A4' };
  try { await openViewer(S.pdf); S.pdf = null; } catch (e) { S.pdfMsg = `The in-app viewer could not open (${e && e.message ? e.message : 'unknown'}). The PDF is ready below.`; S.render(); }
}
function pdfCard() {
  const P = S.pdf; if (!P) return ''; const kb = Math.max(1, Math.round(P.size / 1024));
  return `<section class="card accent pdfcard"><h3>PDF ready</h3><p class="note wrapname">${esc(P.name)} · ${P.pages} page${P.pages > 1 ? 's' : ''} · ${kb} KB. Making it posted nothing and used no number. Every page is marked TEST \u2014 NOT VALID FOR PAYMENT.</p><button class="btn primary" data-act="pdfShare">Share or save</button> <button class="btn ghost" data-act="pdfDownload">Download</button> <button class="btn quiet" data-act="pdfClose">Close</button>${S.pdfMsg ? `<p class="note">${esc(S.pdfMsg)}</p>` : ''}</section>`;
}
const fileOf = (P) => new File([P.bytes], P.name, { type: 'application/pdf' });
async function sharePdf() {
  const P = S.pdf; if (!P) return; const f = fileOf(P);
  if (navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) { try { await navigator.share({ files: [f], title: P.title }); S.pdfMsg = 'Shared.'; S.render(); return; } catch (e) { if (e && e.name === 'AbortError') { S.pdfMsg = ''; S.render(); return; } } }
  downloadPdf();
}
function downloadPdf() {
  const P = S.pdf; if (!P) return; const url = URL.createObjectURL(new Blob([P.bytes], { type: 'application/pdf' })); const a = document.createElement('a'); a.href = url; a.download = P.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); S.pdfMsg = 'Saved to your downloads. On an iPhone, open it from the Files app or the download arrow in Safari.'; S.render();
}

__exports.loadPdfLib = loadPdfLib;
__exports.preparePdf = preparePdf;
__exports.pdfCard = pdfCard;
__exports.sharePdf = sharePdf;
__exports.downloadPdf = downloadPdf;
};
__defs["ui/screens_week.mjs"] = function (__exports) {
// The Weekly area, in the order and the words of the old app: Weekly Data Entry, then Cash Sales, Juice and Bank, Credit Sales, Purchases / COS, Stock and Review,
// then Archive & New Week. Every figure on these screens is read from the ledger by WeekDesk; every save goes through Ops (all or nothing, correctable, never twice).
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, back, toast, today, newId, niceDate, safe } = __r("ui/state.mjs");
const { legacyWeekList } = __r("app/views.mjs");
const { mondayOf } = __r("app/week.mjs");
const { kg: kgText, DAYS, parseMoney, parseKg } = __r("app/fmt.mjs");
const { FORMS } = __r("app/ops.mjs");
const { addDays } = __r("engine/dates.mjs");
const { weeklyDoc, monitorDoc } = __r("app/docs.mjs");
const { weeklyMonitor, moneyAccountsWeek } = __r("app/monitor.mjs");
const { preparePdf, pdfCard } = __r("ui/share.mjs");
const { lineAmount, centsToString } = __r("engine/money.mjs");

const num = (c) => rs(c, { dash: false }).replace('Rs ', '');
const minus = (c) => (c ? `<span class="num neg">−${esc(num(c))}</span>` : `<span class="num">${esc(num(0))}</span>`);   // never "−0.00"
const t10 = (t) => (t === null || t === undefined ? '-' : `${t < 0 ? '-' : ''}${Math.trunc(Math.abs(t) / 10)}.${Math.abs(t) % 10}%`);
const dayName = (d, i) => `${DAYS[i]} ${Number(d.slice(8))} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1]}`;
const short = (d) => { const [y, mo, da] = d.split('-').map(Number); return `${da} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mo - 1]}`; };
const rangeText = (mon) => `${short(mon)} to ${short(addDays(mon, 6))}`;
const STEPS = [['cash', 'Cash Sales'], ['juice', 'Juice and Bank (MCB)'], ['credit', 'Credit Sales'], ['purchases', 'Purchases / COS'], ['stock', 'Stock'], ['review', 'Review']];
const stepTitle = (id) => (STEPS.find(([k]) => k === id) || [0, ''])[1];
const here = () => ({ ...S.route });

// ---------- the Weekly list ----------
function weekly() {
  const r = S.route; if (r.screen === 'week') return hub(r.p.monday); if (r.screen === 'wstep') return step(r.p.monday, r.p.step); if (r.screen === 'legacy') return legacyDetail(r.p.id); if (r.screen === 'find') return findScreen();
  const wk = S.wk; const run = S.mc.run(); const cutoff = run && run.cutoff; let out = '<header class="top"><h1>Weekly Data Entry</h1></header>';
  if (!cutoff) return `${out}${empty('Weeks appear here once the opening position is set (Migration Centre).')}`;
  out += unsavedFigures();
  const cur = wk.activeMonday(); const open = wk.mondays().filter((mon) => !wk.weekRow(mon).archived).slice(0, 3);
  { const w0 = wk.weekRow(cur); const carried = wk.sheet(cur).cost.opening_stock; out += card('Draft in Progress', `${row(`<b>${esc(rangeText(cur))}</b>`, `Sales so far ${m(w0.revenue)}`)}${carried ? note(`Opening stock carried forward: ${rs(carried)}`) : ''}${btn(w0.revenue ? 'Continue this week' : 'Start this week', 'openWeek', { monday: cur }, 'primary')}`, 'accent'); }
  const older = open.filter((mon) => mon !== cur); if (older.length) out += card('Earlier weeks not yet archived', older.map((mon) => { const w = wk.weekRow(mon); return `<button class="item" data-act="openWeek" data-monday="${mon}"><div><b>Week of ${esc(niceDate(mon))}</b><small>${esc(rangeText(mon))} · Open${w.provisional ? ' · provisional' : ''}</small></div><div class="r">${m(w.revenue)}</div></button>`; }).join(''));
  out += `<div class="actions">${btn('Find an entry', 'findOpen', {}, 'ghost')} ${btn('Monthly Summary', 'go', { tab: 'reports' }, 'ghost')} ${btn('Manage Clients, Suppliers, Cuts', 'manage', {}, 'ghost')}</div>`;
  const years = wk.years(); const yr = S.weekYear && years.includes(S.weekYear) ? S.weekYear : null; const limit = S.weekLimit || 20; const page = wk.weekPage({ year: yr, limit });
  out += '<h2 class="sub">Saved Weeks</h2>';
  if (years.length > 1) out += `<div class="seg"><button class="${yr ? '' : 'on'}" data-act="weekYear" data-y="">All</button>${years.map((y) => `<button class="${yr === y ? 'on' : ''}" data-act="weekYear" data-y="${y}">${y}</button>`).join('')}</div>`;
  out += page.rows.length ? page.rows.map((w) => `<button class="item" data-act="openWeek" data-monday="${w.monday}"><div><b>Week of ${esc(niceDate(w.monday))}</b><small>${esc(rangeText(w.monday))} · ${w.archived ? 'Archived' : 'Open'}${w.provisional ? ' · provisional' : ''}${w.revised ? ' · revised since archived' : ''}${w.part_from ? ` · part week from ${esc(short(w.part_from))}` : ''}</small></div><div class="r">${m(w.revenue)}<small>Gross profit ${esc(rs(w.gross_profit))}</small></div></button>`).join('') : empty('No weeks yet.');
  if (page.more) out += `<div class="actions">${btn(`Show more (${page.total - page.rows.length} older)`, 'weekMore', {}, 'ghost')}</div>`;
  const lg = S.mc.model() ? legacyWeekList(S.mc.model()) : []; const lgLimit = S.legacyLimit || 20;
  if (lg.length) out += `<h2 class="sub">Old app weeks (read only)</h2>${lg.slice(0, lgLimit).map((w) => `<button class="item legacy" data-act="openLegacyWeek" data-id="${esc(w.id)}"><div><b>${esc(niceDate(w.start))} to ${esc(niceDate(w.end))}</b><small>Legacy</small></div><div class="r">${m(w.revenue)}<small>Gross ${esc(rs(w.gross))}</small></div></button>`).join('')}${lg.length > lgLimit ? `<div class="actions">${btn(`Show more (${lg.length - lgLimit} older)`, 'legacyMore', {}, 'ghost')}</div>` : ''}`;
  return out;
}
ACT.weekYear = (e) => { S.weekYear = e.dataset.y || null; S.weekLimit = 20; S.render(); };
ACT.weekMore = () => { S.weekLimit = (S.weekLimit || 20) + 40; S.render(); };
ACT.legacyMore = () => { S.legacyLimit = (S.legacyLimit || 20) + 40; S.render(); };
ACT.openWeek = (e) => { S.grid = null; S.closing = null; S.archive = null; go('weekly', 'week', { monday: e.dataset.monday }); };
ACT.openStep = (e) => { S.grid = null; S.closing = null; if (e.dataset.step === 'review') S.wkView = 'pl'; go('weekly', 'wstep', { monday: e.dataset.monday, step: e.dataset.step }); };
ACT.openLegacyWeek = (e) => go('weekly', 'legacy', { id: e.dataset.id });
function legacyDetail(id) {
  const model = S.mc.model(); const lw = model && legacyWeekList(model).find((x) => x.id === id); if (!lw) return empty('Not found.');
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Old app week</h1><small>${esc(niceDate(lw.start))} to ${esc(niceDate(lw.end))} · Legacy, read-only</small></header>${card('Figures as the old app worked them out', `${row('Sales', m(lw.revenue))}${row('Cost of sales', m(lw.cos))}${row('Gross profit', mSigned(lw.gross), 'total')}${note('Computed from the stored records: sales = cash + Juice + cheque + credit; cost of sales = purchases + opening stock - closing stock. Not part of the new records.')}`)}`;
}

// ---------- the week: the steps ----------
function status(s) { const a = []; if (s.archived) a.push('Archived'); else a.push('Open'); if (s.provisional) a.push('provisional'); return a.join(' · '); }
function hub(monday) {
  const s = S.wk.sheet(monday); const next = (id) => `data-act="openStep" data-monday="${monday}" data-step="${id}"`;
  const stock = s.closing.state === 'counted' ? `Closing ${num(s.closing.total)}` : s.closing.state === 'none_left' ? 'No stock remaining' : 'Closing not counted';
  const line = (id, sub, right) => `<button class="item big" ${next(id)}><div><b>${esc(stepTitle(id))}</b><small>${sub}</small></div><div class="r">${right}</div></button>`;
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Week of ${esc(niceDate(monday))}</h1><small>${esc(rangeText(monday))} · ${esc(status(s))}</small></header>`;
  if (s.partial_from) out += note(`Part week. The new app starts on ${short(s.partial_from)}; the days before it stay with the old app.`);
  if (s.archived) out += card('Archived', `${note(`Archived copy ${s.archived.n}: gross profit ${rs(s.archived.gross_profit)}. Corrections made now are recorded as a revision.`)}${s.revised_after_archive || s.gross_profit_change ? note(`Since archiving, cost of sales changed by ${rs(s.revised_after_archive, { sign: true })} and gross profit by ${rs(s.gross_profit_change, { sign: true })}.`, 'warn') : ''}`);
  out += `<div class="item static"><div><b>Week dates</b></div><div class="r">${esc(rangeText(monday))}</div></div>`;
  out += line('cash', `${s.days.filter((d) => d.cash).length} of 7 days entered`, m(s.cash));
  out += line('juice', `Juice ${m(s.juice)}${s.cheque ? ` · cheque / transfer ${m(s.cheque)}` : ''}`, m(s.juice + s.cheque));
  out += line('credit', `${s.days.reduce((a, d) => a + d.credit.length, 0)} entries · ${s.credit_by_client.length} customer(s)`, m(s.credit));
  out += line('purchases', `${s.purchases.length} purchase(s)${s.credits.length ? ` · ${s.credits.length} credit` : ''}`, m(s.cost.net_purchases));
  out += line('stock', esc(stock), s.closing.state === 'not_counted' ? '' : m(s.cost.closing_stock));
  out += line('review', `Gross profit${s.provisional ? ' (provisional)' : ''}`, mSigned(s.gross_profit));
  out += `<div class="actions">${btn('Archive & New Week', 'archiveStart', { monday }, 'primary')}</div>${archivePanel(monday)}`;
  return out;
}
function stepHeader(monday, id) { return `<header class="top"><button class="back" data-act="back">‹ ${esc(niceDate(monday))}</button><h1>${esc(stepTitle(id))}</h1><small>${esc(rangeText(monday))}</small></header>${panels()}`; }
function nav(monday, id) { const i = STEPS.findIndex(([k]) => k === id); const n = STEPS[i + 1]; return n ? `<div class="actions">${btn(`Next: ${esc(n[1])}`, 'openStep', { monday, step: n[0] }, 'ghost')}</div>` : ''; }
function step(monday, id) {
  const s = S.wk.sheet(monday); const f = { cash: cashStep, juice: juiceStep, credit: creditStep, purchases: purchasesStep, stock: stockStep, review: reviewStep }[id];
  return f ? stepHeader(monday, id) + f(s, monday) + nav(monday, id) : empty('Not found.');
}

// ---------- entry tools: Edit, Cancel, History on any saved entry ----------
const FORM_NAME = (d) => (d.form === 'closing' ? 'the Stock step' : (FORMS[d.form] || {}).title || 'the form');
function entryTools(id, { closing = false } = {}) { return `<div class="tools">${btn('Edit', 'editEntry', { id }, 'quiet small')}${btn('Cancel', 'cancelAsk', { id }, 'quiet small')}${btn('History', 'historyShow', { id }, 'quiet small')}</div>`; }
function panels() {
  let out = '';
  if (S.cancel) { const c = S.cancel; out += card('Cancel this entry?', `${row(esc(c.label), c.amount !== undefined ? m(c.amount) : '')}${note('It is not deleted. It is cancelled, the figures return to what they were, and the entry stays in the history with your reason.')}<label>Reason (optional)<input id="cancel-reason" data-in="cancelReason" value="${esc(c.reason || '')}" autocomplete="off"></label>${c.message ? note(esc(c.message), 'warn') : ''}${c.needs ? `${btn('Yes, cancel it anyway', 'cancelGo', { force: '1' }, 'primary')}` : btn(c.busy ? 'Cancelling…' : 'Yes, cancel it', 'cancelGo', {}, `primary ${c.busy ? 'disabled' : ''}`)} ${btn('No, keep it', 'cancelNo', {}, 'quiet')}`, 'accent'); }
  if (S.hist) { const h = S.hist; out += card('History', `${h.rows.map((v) => `<div class="row"><span><b>Version ${v.version}</b> · ${esc(niceDate((v.entered_at || '').slice(0, 10)))} · ${esc(v.status === 'posted' ? 'current' : v.status === 'voided' ? 'cancelled' : 'replaced')}<small>${esc(v.reason || 'Entered')}</small></span><b>${v.amount !== undefined ? m(v.amount) : ''}</b></div>`).join('')}${btn('Close', 'historyHide', {}, 'quiet')}`); }
  return out;
}
ACT.historyShow = (e) => { S.cancel = null; S.hist = { rows: S.ops.history(e.dataset.id) }; S.render(); };
ACT.historyHide = () => { S.hist = null; S.render(); };
ACT.cancelAsk = (e) => { const d = S.ops.describe(e.dataset.id); S.hist = null; S.cancel = { id: e.dataset.id, label: `${d.label}${d.party_name ? ` · ${d.party_name}` : ''} · ${niceDate(d.date)}`, amount: d.amount, reason: '', intent: newId() }; S.render(); window.scrollTo(0, 0); };
ACT.cancelNo = () => { S.cancel = null; S.render(); };
ACT.cancelReason = (el) => { if (S.cancel) S.cancel.reason = el.value; };
ACT.cancelGo = safe(async (e) => {
  const c = S.cancel; if (!c || c.busy) return; c.busy = true; c.message = ''; S.render(); let r;
  try { r = await S.ops.cancel(c.id, { intent: c.intent, reason: c.reason || 'Cancelled by the owner', confirm: e && e.dataset && e.dataset.force ? [String(c.needs)] : [] }); } catch (err) { c.busy = false; S.render(); throw err; }
  c.busy = false; if (r.status === 'saved') { S.cancel = null; toast('Cancelled. It stays in the history.'); S.render(); return; }
  if (r.status === 'needs_confirmation') { c.needs = r.account; c.message = r.message; c.intent = newId(); S.render(); return; } c.message = r.message || 'It could not be cancelled. Nothing was changed.'; c.intent = newId(); S.render();
});
ACT.editEntry = safe(async (e) => {
  const d = S.ops.describe(e.dataset.id); S.cancel = null; S.hist = null;
  if (d.form === 'closing') { S.closing = null; return go('weekly', 'wstep', { monday: mondayOf(d.date), step: 'stock' }); }
  const got = S.ops.valuesOf(e.dataset.id); S.form = { id: got.form, values: got.values, errors: {}, intent: newId(), status: 'idle', message: '', confirm: [], edit: e.dataset.id, returnTo: true };
  go(S.route.tab, 'form', { id: got.form });
});
// Open a blank form from a week step, with the date already filled in, and come back to the step after saving.
ACT.addEntry = (e) => { const id = e.dataset.form; const preset = e.dataset.preset ? JSON.parse(e.dataset.preset) : {}; ACT.openForm({ dataset: { form: id, preset: JSON.stringify(preset) } }); if (S.form) S.form.returnTo = true; };

// ---------- Cash Sales / Juice: seven days at once ----------
// Figures typed on Cash or Juice that the books do not hold (the app was closed, or a save failed). Shown on Home and the weekly list until they are saved.
function unsavedFigures() {
  if (!S.wk) return ''; const rows = []; for (const d of S.wk.gridDrafts()) for (const [date, text] of Object.entries(d.values)) { const p = parseMoney(String(text)); rows.push({ kind: d.kind, monday: d.monday, date, text: p.ok ? rs(p.cents) : String(text) }); }
  if (!rows.length) return '';
  return card('Figures not saved yet', `<ul class="warn">${rows.map((r) => `<li>${r.kind === 'cash' ? 'Cash' : 'Juice'}, ${esc(niceDate(r.date))}: <b>${esc(r.text)}</b> <button class="linkbtn" data-act="openStep" data-monday="${r.monday}" data-step="${r.kind}">Open and save</button></li>`).join('')}</ul>${note('You typed these, but they are not in the books yet. Opening the screen saves them again.')}`, 'accent');
}
const gridInit = (kind, monday, s) => {
  const G = { kind, monday, values: Object.fromEntries(s.days.map((d) => [d.date, d[kind] ? centsToString(d[kind].amount) : ''])), saved: Object.fromEntries(s.days.map((d) => [d.date, d[kind] ? d[kind].amount : null])), errors: {}, confirm: [], neg: null, timers: {}, active: 0, chain: Promise.resolve(), restored: new Set(), draftTimer: null };
  // Figures typed earlier that never reached the books (the app was closed, or a save failed) come back into their boxes and are saved again.
  const dr = S.wk.gridDraft(kind, monday); if (dr) { for (const [date, text] of Object.entries(dr.values)) { const day = s.days.find((x) => x.date === date); if (!day || day.before_cutoff) continue; const p = parseMoney(String(text)); const saved = G.saved[date]; if (p.ok && p.cents >= 0 && (saved === p.cents || (p.cents === 0 && saved === null))) continue; G.values[date] = text; G.restored.add(date); } if (Object.keys(unsavedOf(G)).length !== Object.keys(dr.values).length) S.wk.setGridDraft(kind, monday, unsavedOf(G)); }
  return G;
};
// The typed figures that the books do not hold yet, as { date: text }.
const unsavedOf = (G) => { const o = {}; for (const [d, v] of Object.entries(G.values)) { const t = String(v ?? '').trim(); if (!t) continue; const p = parseMoney(t); if (p.ok && p.cents >= 0) { const saved = G.saved[d]; if (saved === p.cents || (p.cents === 0 && saved === null)) continue; } o[d] = t; } return o; };
const draftSoon = (G, now = false) => { clearTimeout(G.draftTimer); const run = () => S.wk.setGridDraft(G.kind, G.monday, unsavedOf(G)); if (now) return run(); G.draftTimer = setTimeout(run, 250); return null; };
// The note beside a day is remembered with the grid, so a redraw of the screen (after any change in the books) never wipes a 'Not saved' warning.
const gridMark = (date, text, kind = '') => { if (S.grid) (S.grid.marks || (S.grid.marks = {}))[date] = [text, kind]; const n = document.getElementById(`gs-${date}`); if (n) { n.textContent = text; n.className = `gstate ${kind}`; } };
const gridTop = (text, kind = '') => { const n = document.getElementById('gridState'); if (n) { n.textContent = text; n.className = `gstate ${kind}`; } };
const markHtml = (G, date) => { const m = G.marks && G.marks[date]; const text = m ? m[0] : G.saved[date] !== null ? 'Saved' : ''; const kind = m ? m[1] : G.saved[date] !== null ? 'ok' : ''; return `<small id="gs-${date}" class="gstate ${kind}">${esc(text)}</small>`; };
function gridBlock(kind, s, monday, title) {
  if (!S.grid || S.grid.kind !== kind || S.grid.monday !== monday) S.grid = gridInit(kind, monday, s); const G = S.grid; let total = 0;
  const rows = s.days.map((d, i) => {
    const v = G.values[d.date] ?? ''; const p = parseMoney(v); if (p.ok) total += p.cents; const err = G.errors[d.date] ? `<span class="err">${esc(G.errors[d.date])}</span>` : '';
    if (d.before_cutoff) return `<div class="dayrow off"><span>${esc(dayName(d.date, i))}</span><small>old app</small></div>`;
    return `<div class="dayrow"><label for="g-${d.date}">${esc(dayName(d.date, i))}</label><div class="fld"><input id="g-${d.date}" data-in="gridIn" data-chg="gridBlur" data-date="${d.date}" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(v)}">${markHtml(G, d.date)}</div>${err}</div>`;
  }).join('');
  if (G.restored.size && !G.restoring) { G.restoring = true; const dates = [...G.restored]; G.restored = new Set(); G.restoredNote = true; setTimeout(() => { if (S.grid === G) for (const d of dates) { gridMark(d, 'Restoring…'); ACT.gridFlushDay(d, true); } }, 80); }
  const ask = G.neg ? card('Below zero', `${note(esc(G.neg.message))}${btn('Yes, record it anyway', 'gridForce', {}, 'primary')} ${btn('No, go back', 'gridNo', {}, 'quiet')}`, 'accent') : '';
  return `${card(`${esc(title)} <span id="gridState" class="gstate" role="status" aria-live="polite"></span>`, `${rows}<div class="row total"><span>Total for the week</span><b id="gridTotal" class="num">${esc(rs(total))}</b></div>${G.restoredNote ? note('Figures you typed earlier that were not saved have been brought back, and are being saved now.', 'warn') : ''}${note('Each figure saves by itself. Typing a new figure corrects the day; it is never added twice. Type 0 to remove a day.')}`)}${ask}`;
}
const gridSum = (G) => { let t = 0; for (const v of Object.values(G.values)) { const p = parseMoney(v); if (p.ok) t += p.cents; } return t; };
ACT.gridIn = (el) => {
  const G = S.grid; if (!G) return; const d = el.dataset.date; G.values[d] = el.value; delete G.errors[d]; const err = el.closest('.dayrow') && el.closest('.dayrow').querySelector('span.err'); if (err) err.remove();
  const n = document.getElementById('gridTotal'); if (n) n.textContent = rs(gridSum(G)); clearTimeout(G.timers[d]); const t = String(el.value).trim(); const p = parseMoney(t);
  if (!t) { gridMark(d, G.saved[d] !== null ? 'Saved' : '', G.saved[d] !== null ? 'ok' : ''); return; }
  if (p.ok && p.cents >= 0) { gridMark(d, 'Typing…'); G.timers[d] = setTimeout(() => ACT.gridFlushDay(d), 1400); } else gridMark(d, '');
  draftSoon(G, true);   // written at once: a figure is on disk before the next tap, not 250 ms later
};
ACT.gridBlur = (el) => ACT.gridFlushDay(el.dataset.date, true);
// Saves one day. Only that day is sent; an empty or half-typed field creates nothing; a changed day is corrected, never added again. Saves of one grid run one after the other,
// so quick typing across several days, or a blur arriving while a timer fires, can neither skip a day nor save it twice.
ACT.gridFlushDay = (date, blur = false) => { const G = S.grid; if (!G) return Promise.resolve(); clearTimeout(G.timers[date]); G.active++; G.chain = G.chain.then(() => gridSaveDay(G, date, blur)).catch(() => {}).then(() => { G.active--; }); return G.chain; };
async function gridSaveDay(G, date, blur) {
  const live = () => S.grid === G; const mark = (...a) => { if (live()) gridMark(...a); }; const top = (...a) => { if (live()) gridTop(...a); };
  const t = String(G.values[date] ?? '').trim(); const saved = G.saved[date];
  if (!t) { if (saved !== null && blur) mark(date, 'Saved figure kept (type 0 to remove)', 'warn'); return; }
  const p = parseMoney(t); if (!p.ok || p.cents < 0) { if (blur) { G.errors[date] = 'Enter an amount such as 1250 or 1250.50'; mark(date, 'Not saved', 'err'); const row = live() && document.getElementById(`g-${date}`); if (row && !row.parentElement.parentElement.querySelector('span.err')) row.parentElement.insertAdjacentHTML('afterend', `<span class="err">${esc(G.errors[date])}</span>`); } return; }
  if (saved === p.cents || (p.cents === 0 && saved === null)) { mark(date, saved !== null ? 'Saved' : '', saved !== null ? 'ok' : ''); return; }
  mark(date, 'Saving…'); top('Saving…'); let r;
  try { r = await S.wk.saveGrid(G.kind, G.monday, { [date]: t }, { intent: newId(), cancelEmpty: p.cents === 0, confirm: G.confirm }); } catch (e) { r = { status: 'error', message: e.message || String(e) }; }
  if (r.status === 'saved') { const st = (r.summary || [])[0]; G.saved[date] = p.cents === 0 ? null : p.cents; if (p.cents === 0 && String(G.values[date] ?? '').trim() === t) G.values[date] = ''; mark(date, p.cents === 0 ? 'Removed' : st && st.action === 'change' ? `Saved (was ${rs(st.from)})` : 'Saved', 'ok'); top('Saved ✓', 'ok'); setTimeout(() => { if (live()) gridTop(''); }, 2500); if (p.cents === 0 && live()) { const i = document.getElementById(`g-${date}`); if (i && !i.value.trim()) i.value = ''; } }
  else if (r.status === 'needs_confirmation') { G.neg = { ...r, date }; top(''); if (live()) S.render(); }
  else if (r.status === 'invalid') { G.errors[date] = (r.errors && r.errors[date]) || 'Not saved'; mark(date, 'Not saved', 'err'); top('Not saved', 'err'); }
  else { mark(date, 'Not saved', 'err'); top('Not saved', 'err'); toast(`${G.kind === 'cash' ? 'Cash' : 'Juice'} for ${niceDate(date)} was not saved. The figure is kept; open it again to save it.`, 'err'); }
  await draftSoon(G, true);
}
// Anything the owner was typing is saved before the screen changes or the app goes to the background.
S.flushGrid = () => {
  const G = S.grid; if (!G) return; const dates = Object.keys(unsavedOf(G)); if (!dates.length && !G.active) return;
  clearTimeout(G.draftTimer); S.wk.setGridDraft(G.kind, G.monday, unsavedOf(G)); for (const d of dates) ACT.gridFlushDay(d, true);
  return G.chain.then(() => !G.neg);   // false: a figure below zero is waiting for the owner's answer, so the screen stays where it is
};
ACT.gridNo = () => { const G = S.grid; if (!G || !G.neg) return; const d = G.neg.date; G.values[d] = G.saved[d] !== null ? centsToString(G.saved[d]) : ''; G.neg = null; draftSoon(G, true); S.render(); };
ACT.gridForce = () => { const G = S.grid; if (!G || !G.neg) return; const d = G.neg.date; G.confirm = [...G.confirm, String(G.neg.account)]; G.neg = null; S.render(); return ACT.gridFlushDay(d, true); };
const cashStep = (s, monday) => gridBlock('cash', s, monday, 'Cash sales');
function juiceStep(s, monday) {
  const ch = s.days.flatMap((d, i) => d.cheques.map((c) => ({ ...c, date: d.date, i })));
  const list = ch.length ? ch.map((c) => `<div class="entry"><div class="row"><span><b>${esc(dayName(c.date, c.i))}</b>${c.ref ? ` · ${esc(c.ref)}` : ''}</span><b>${m(c.amount)}</b></div>${entryTools(c.txn)}</div>`).join('') + row('Cheque / Bank Transfer total', m(s.cheque), 'total') : empty('No cheque or bank transfer sales this week.');
  return `${gridBlock('juice', s, monday, 'Juice (MCB)')}${card('Cheque / bank transfer', `${list}${btn('+ Add cheque / transfer', 'addEntry', { form: 'cheque_sale', preset: JSON.stringify({ date: defDate(s) }) }, 'ghost')}`)}`;
}
const defDate = (s) => { const t = s.today; const ok = s.days.filter((d) => !d.before_cutoff); return ok.find((d) => d.date === t) ? t : (ok.find((d) => !d.future) ? ok.filter((d) => !d.future).at(-1).date : ok[0].date); };

// ---------- Credit Sales ----------
function creditStep(s, monday) {
  const pick = S.creditDay && s.days.some((d) => d.date === S.creditDay) ? S.creditDay : defDate(s); const di = s.days.findIndex((d) => d.date === pick); const day = s.days[di];
  const tabs = `<div class="seg days">${s.days.map((d, i) => `<button class="${d.date === pick ? 'on' : ''}" data-act="creditDay" data-d="${d.date}" ${d.before_cutoff ? 'disabled' : ''}>${DAYS[i]}${d.credit.length ? ` <small>${d.credit.length}</small>` : ''}</button>`).join('')}</div>`;
  const sub = day.credit.reduce((a, c) => a + c.amount, 0);
  const detail = (ls) => (ls || []).map((l) => `${esc(l.cut || l.category)}${l.description && !l.grams ? ` ${esc(l.description)}` : ''}${l.grams ? ` · ${esc(kgText(l.grams))}` : ''}${l.rate ? ` @ Rs ${esc(num(l.rate))}` : ''}`).join('<br>');
  const rows = day.credit.map((c) => `<div class="erow"><div class="einfo"><div class="ename">${esc(c.customer_name)}${c.on_stock ? ' <span class="chip zero">ON STOCK</span>' : ''}${c.rule === 'R16' ? ' <span class="chip confirmed">Dadai</span>' : ''}</div><div class="edetail">${detail(c.lines)}</div></div><div class="eamt num">${esc(num(c.amount))}</div><div class="eact">${btn('Edit', 'editEntry', { id: c.txn }, 'quiet small')}${btn('×', 'cancelAsk', { id: c.txn }, 'quiet small x')}${btn('History', 'historyShow', { id: c.txn }, 'linkish')}</div></div>`).join('');
  const dayHead = `<div class="dayhead"><b>${esc(dayName(day.date, di))}</b>${day.credit.length ? `<span class="badge">${day.credit.length}</span>` : ''}</div>`;
  const body = day.credit.length ? `${rows}<div class="daytotal">Day total <b class="num">${esc(rs(sub))}</b></div>` : `<div class="empty">No credit sales on this day</div>`;
  const week = `<div class="row total"><span>Total credit (week)</span><b>${m(s.credit)}</b></div>`;
  const byClient = s.credit_by_client.length ? card('Credit by client', s.credit_by_client.map((c) => row(esc(c.name), m(c.amount))).join('') + week) : '';
  return `${tabs}${card(dayHead, `${body}${btn('+ Add credit sale', 'addEntry', { form: 'credit_sale', preset: JSON.stringify({ date: day.date }) }, 'primary')}`)}${byClient}`;
}
ACT.creditDay = (e) => { S.creditDay = e.dataset.d; S.render(); };
const linesTable = (ls) => (ls && ls.length ? `<table class="grid mini"><tr><th>Product / Cut</th><th>Qty kg</th><th>Rate</th><th>Amount</th></tr>${ls.map((l) => `<tr><td>${esc(l.cut || l.category)}${l.description && !l.grams ? ` <small>${esc(l.description)}</small>` : ''}</td><td>${l.grams ? kgText(l.grams).replace(' kg', '') : ''}</td><td>${l.rate ? num(l.rate) : ''}</td><td>${num(l.amount)}</td></tr>`).join('')}</table>` : '');

// ---------- Purchases / COS ----------
// Offals owed on a carcass: say whether it is already taken off the bill, and whether the supplier's credit note has been matched to it.
function offalsStatus(p, sp) {
  return (p.entitlements || []).filter((e) => e.kind === 'owed').map((e) => { const st = S.ops.offalsState(e.id); if (!st) return ''; const done = st.confirmed;
    const text = done ? `Offals confirmed by the supplier's credit note${done.ref ? ` ${esc(done.ref)}` : ''}. Not taken off twice.` : st.status === 'deducted' ? 'Offals already taken off the supplier bill. Credit note not received yet.' : st.status === 'open' ? 'Offals not yet taken off. The credit note will do it, once.' : esc(st.status);
    const act = !done && ['deducted', 'open'].includes(st.status) ? btn('Credit note received', 'addEntry', { form: 'offals_owed', preset: JSON.stringify({ supplier: sp.supplier, entitlement: e.id, amount: centsToString(st.value) }) }, 'quiet small') : '';
    return `<div class="row small"><span class="${done ? 'ok' : ''}">${text}</span></div>${act}`; }).join('');
}
function purchasesStep(s, monday) {
  const c = s.cost; const bySup = s.purchases_by_supplier;
  const blocks = bySup.length ? bySup.map((sp) => `<h3>${esc(sp.name)}${sp.entries.some((e) => e.via_socovia) ? ' <span class="chip confirmed">through Socovia</span>' : ''}</h3>${sp.entries.map((p) => `<div class="entry"><div class="row"><span><b>${esc(short(p.date))}</b>${p.invoice_number ? ` · ${esc(p.invoice_number)}` : ''}${p.paid_method ? ` · paid ${esc(p.paid_method)}` : ''}</span><b>${m(p.amount)}</b></div>${linesTable(p.lines)}${p.offals.length ? p.offals.map((o) => `<div class="row small"><span>Offals ${o.kind === 'supplied' ? 'supplied' : 'owed'} (tariff)</span><span>${esc(o.kind === 'supplied' ? '+' : '−')}${num(o.value)}</span></div>`).join('') : ''}${offalsStatus(p, sp)}${entryTools(p.txn)}</div>`).join('')}${s.credits.filter((x) => x.supplier === sp.supplier).map((x) => `<div class="entry"><div class="row"><span><b>${esc(short(x.date))}</b> · ${x.offals_owed ? 'Offals Owed (Credit Note)' : 'Credit note'}${x.item ? ` · ${esc(x.item)}` : ''}${x.kg ? ` · ${esc(x.kg)} kg` : ''}</span><b class="num neg">−${esc(num(x.amount))}</b></div>${entryTools(x.txn)}</div>`).join('')}`).join('') : empty('No purchases this week.');
  const totals = `${row('Purchases (Gross)', m(c.gross_purchases))}${c.offals_supplied ? row('Offals supplied (added)', m(c.offals_supplied)) : ''}${c.offals_owed ? row('Offals Owed (Credit Note)', `<span class="num neg">−${esc(num(c.offals_owed))}</span>`) : ''}${c.credit_notes ? row('Credit notes', `<span class="num neg">−${esc(num(c.credit_notes))}</span>`) : ''}${row('Net Purchases', m(c.net_purchases), 'total')}${s.indicators.kg_grams ? row('Beef bought', kgText(s.indicators.kg_grams)) : ''}`;
  return `${card('Purchases from suppliers', blocks)}<div class="actions">${btn('+ Add purchase', 'addEntry', { form: 'purchase', preset: JSON.stringify({ date: defDate(s) }) }, 'primary')} ${btn('+ Offals Owed (Credit Note)', 'addEntry', { form: 'offals_owed', preset: JSON.stringify({ date: defDate(s) }) }, 'ghost')} ${btn('+ Credit note from supplier', 'addEntry', { form: 'supplier_credit', preset: JSON.stringify({ date: defDate(s) }) }, 'quiet')}</div>${card('Totals', totals)}${s.awaiting_invoice.length ? note(`${s.awaiting_invoice.length} purchase(s) still waiting for the supplier's invoice, so the cost of sales may change.`, 'warn') : ''}`;
}

// ---------- Stock ----------
const closingInit = (s, monday) => ({ monday, items: s.closing.items.map((x) => ({ category: x.category, name: x.name, kg: x.kg || '', rate: x.rate || '', amount: x.kg && x.rate ? '' : (x.amount !== null ? centsToString(x.amount) : ''), other: false })), intent: newId(), status: 'idle', errors: {}, ask: false, result: null });
const itemCents = (x) => { if (String(x.amount ?? '').trim() !== '') { const p = parseMoney(x.amount); return p.ok ? p.cents : null; } const g = parseKg(x.kg), r = parseMoney(x.rate); return g.ok && r.ok ? lineAmount(g.grams, r.cents) : null; };
function stockStep(s, monday) {
  if (!S.closing || S.closing.monday !== monday) S.closing = closingInit(s, monday); const C = S.closing; const o = s.opening; const names = S.lists.get().stockItems;
  const openBody = o.none ? `<p class="ok">None / zero</p>${note('Nothing was left at the end of last week, so this week opens with no stock. You do not need to enter anything.')}` : `${o.items.length ? o.items.map((x) => `<div class="row"><span>${esc(x.name)}${x.kg ? ` <small>${esc(x.kg)} kg${x.rate ? ` at ${esc(x.rate)}` : ''}</small>` : ''}</span><b>${x.amount !== null ? m(x.amount) : ''}</b></div>`).join('') : ''}${row('Opening stock', m(o.total), 'total')}${note(o.from_count ? `Carried forward from the closing stock counted on ${niceDate(o.from_count)}. It cannot be typed over here.` : 'This is the opening balance of the new app. It was set up in the Migration Centre.')}${o.difference ? note(`Items listed come to ${rs(o.total - o.difference)}; the other ${rs(o.difference)} was recorded without a list.`) : ''}`;
  const chip = s.closing.state === 'counted' ? '<span class="chip confirmed">Counted</span>' : s.closing.state === 'none_left' ? '<span class="chip zero">No stock remaining</span>' : '<span class="chip missing">Not counted yet</span>';
  let total = 0; const rows = C.items.map((x, i) => { const c = itemCents(x); if (c) total += c; const e = C.errors[i] ? `<span class="err">${esc(C.errors[i])}</span>` : '';
    const opts = [...new Set([...names, ...(x.name && !names.includes(x.name) && !x.other ? [x.name] : [])])];
    return `<div class="line st"><select id="ci-${i}-name" data-chg="closingSel" data-i="${i}" data-k="name"><option value="">Choose item…</option>${opts.map((n) => `<option ${x.name === n && !x.other ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__other__" ${x.other ? 'selected' : ''}>Other (type the name)…</option></select><select id="ci-${i}-cat" data-chg="closingSel" data-i="${i}" data-k="category">${[['beef', 'Beef'], ['lamb', 'Lamb'], ['chicken', 'Chicken'], ['other', 'Other']].map(([v, l]) => `<option value="${v}" ${x.category === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${x.other ? `<input id="ci-${i}-newname" class="wide" data-in="closingIn" data-i="${i}" data-k="name" placeholder="Item name" value="${esc(x.name)}">` : ''}<input id="ci-${i}-kg" data-in="closingIn" data-i="${i}" data-k="kg" inputmode="decimal" placeholder="Qty kg" value="${esc(x.kg)}"><input id="ci-${i}-rate" data-in="closingIn" data-i="${i}" data-k="rate" inputmode="decimal" placeholder="Rate" value="${esc(x.rate)}"><input id="ci-${i}-amount" data-in="closingIn" data-i="${i}" data-k="amount" inputmode="decimal" placeholder="${c !== null && !String(x.amount ?? '').trim() ? esc(centsToString(c)) : 'Amount'}" value="${esc(x.amount)}"><button class="x" data-act="closingRemove" data-i="${i}" aria-label="Remove item">×</button>${e}</div>`; }).join('');
  const none = C.items.length === 0;
  let ask = ''; if (C.ask) ask = card('No stock remaining?', `${note(`Confirm that no stock was left at the end of the week. Closing stock will be recorded as zero${s.closing.state === 'counted' ? `, replacing the ${rs(s.closing.total)} saved before` : ''}.`)}${btn('Yes, no stock remained', 'closingNone', {}, 'primary')} ${btn('No, go back', 'closingNoAsk', {}, 'quiet')}`, 'accent');
  const res = C.result ? card('Saved', C.result.map((r) => `<p class="ok">${esc(r)}</p>`).join('')) : '';
  return `${res}${card(`Opening Stock <small>automatic</small>`, openBody)}${card(`Closing Stock ${chip}`, `${note('Enter what is left at the end of the week. If nothing is left, leave this empty and confirm below. Nothing is saved until you press Save.')}${rows}${C.errors._ ? `<span class="err">${esc(C.errors._)}</span>` : ''}<button class="btn quiet" data-act="closingAdd">+ Add item</button>${C.items.length ? `<p class="sum">Closing stock ${m(total)}</p>` : ''}`)}${ask}${C.ask ? '' : `<div class="actions sticky">${none ? btn('No stock remaining', 'closingNoAsk', {}, 'ghost') : btn(C.status === 'saving' ? 'Saving…' : 'Save closing stock', 'closingSave', {}, `primary ${C.status === 'saving' ? 'disabled' : ''}`)}</div>`}${none && s.closing.state === 'not_counted' ? note('Closing stock has not been counted. If you archive now, the week is archived as provisional and no stock is made up.') : ''}`;
}
const touchC = () => { const C = S.closing; if (!C) return; C.errors = {}; C.result = null; C.ask = false; if (C.status !== 'idle') { C.status = 'idle'; C.intent = newId(); } };
ACT.closingAdd = () => { touchC(); S.closing.items.push({ category: 'beef', name: '', kg: '', rate: '', amount: '', other: false }); S.render(); };
ACT.closingRemove = (e) => { touchC(); S.closing.items.splice(Number(e.dataset.i), 1); S.render(); };
ACT.closingSel = (el) => { touchC(); const x = S.closing.items[Number(el.dataset.i)]; if (!x) return; if (el.dataset.k === 'name') { if (el.value === '__other__') { x.other = true; x.name = ''; } else { x.other = false; x.name = el.value; } } else x[el.dataset.k] = el.value; S.render(); };
ACT.closingIn = (el) => { touchC(); const x = S.closing.items[Number(el.dataset.i)]; if (!x) return; x[el.dataset.k] = el.value; if (el.dataset.k !== 'name') { const c = itemCents(x); const a = document.getElementById(`ci-${el.dataset.i}-amount`); if (a && !String(x.amount).trim()) a.placeholder = c !== null ? centsToString(c) : 'Amount'; } };
ACT.closingNoAsk = () => { touchC(); S.closing.ask = !S.closing.ask; S.render(); };
const closingRun = safe(async (noStock) => {
  const C = S.closing; if (!C || C.status === 'saving') return; C.status = 'saving'; S.render(); let r;
  try { r = await S.wk.saveClosing(C.monday, noStock ? [] : C.items, { intent: C.intent, noStock }); } catch (e) { C.status = 'idle'; S.render(); throw e; }
  if (r.status === 'invalid') { C.errors = r.errors; C.status = 'idle'; C.ask = false; S.render(); return; } if (r.status !== 'saved') { C.status = 'idle'; C.intent = newId(); toast(r.message || 'Not saved. Nothing was changed.', 'err'); S.render(); return; }
  for (const x of C.items) if (x.other && x.name) await S.lists.add('stockItems', x.name);
  const mon = C.monday; S.closing = null; S.closing = closingInit(S.wk.sheet(mon), mon); S.closing.result = [r.nothing_changed ? 'Closing stock is already saved as shown.' : noStock ? 'Closing stock saved as zero: no stock remained.' : `Closing stock saved: ${rs(S.wk.sheet(mon).closing.total)}.`]; S.render();
});
ACT.closingSave = () => closingRun(false);
ACT.closingNone = () => closingRun(true);

// ---------- Review ----------
function reviewStep(s, monday) {
  const view = S.wkView || 'pl'; const seg = viewSwitch(view);
  if (view === 'money') return seg + monitorView(s, monday); if (view === 'accounts') return seg + accountsView(s, monday);
  const c = s.cost; const chk = S.wk.archiveChecks(monday);
  let out = seg + card('Week Summary', `${row('Status', esc(status(s)))}${s.provisional ? note(s.closing.state === 'not_counted' ? 'Provisional: closing stock has not been counted.' : 'Provisional: a supplier invoice is still awaited, so the cost of sales may change.', 'warn') : ''}`);
  out += card('Revenue', `${row('Cash', m(s.cash))}${row('Juice (MCB)', m(s.juice))}${row('Credit', m(s.credit))}${row('Cheque / Transfer', m(s.cheque))}${row('Total Revenue', m(s.revenue), 'total')}`);
  if (s.revenue) out += card('Revenue Channels', `<table class="grid"><tr><th>Channel</th><th>Amount</th><th>%</th></tr>${s.channels.map((x) => `<tr><td>${esc(x.label)}</td><td>${num(x.amount)}</td><td>${esc(t10(x.pct_tenths))}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${num(s.revenue)}</td><td>100.0%</td></tr></table>${s.pct_rounding_tenths ? note(`Rounding difference: ${t10(s.pct_rounding_tenths)}. The shares are rounded to one decimal.`) : ''}`);
  if (s.credit_by_client.length) out += card('Credit by Client', s.credit_by_client.map((x) => row(esc(x.name), m(x.amount))).join('') + row('Total', m(s.credit), 'total'));
  out += card('Cost of Sales', `${row('Purchases (Gross)', m(c.gross_purchases))}${c.offals_supplied ? row('+ Offals supplied', m(c.offals_supplied)) : ''}${c.offals_owed ? row('− Offals Owed', m(c.offals_owed)) : ''}${c.credit_notes ? row('− Credit notes', m(c.credit_notes)) : ''}${row('Net Purchases', m(c.net_purchases), 'total')}${row('+ Opening Stock', m(c.opening_stock))}${row(s.closing.state === 'not_counted' ? '− Closing Stock <small>(not counted yet)</small>' : '− Closing Stock', m(c.closing_stock))}${c.other ? row('Other cost adjustments', mSigned(c.other)) : ''}${row('Real COS', m(c.cost_of_sales), 'total')}`);
  out += card('Profit and Loss', `${row('Gross Profit', mSigned(s.gross_profit), 'total')}${row('GP Margin', esc(t10(s.margin_tenths)))}${s.previous ? row('Previous week', `${esc(rs(s.previous.gross_profit))} <small>on sales ${esc(rs(s.previous.revenue))}</small>`) : ''}${s.previous && s.previous.four_week_avg_gross_profit !== null ? row(`Average of the last ${s.previous.weeks_averaged} week(s)`, esc(rs(s.previous.four_week_avg_gross_profit))) : ''}${s.warnings.map((w) => note(esc(w.message), 'warn')).join('')}${note('Weekly gross profit only. Overheads, salaries, interest, depreciation and personal spending are not in it; see Reports for the whole business.')}`);
  const ind = s.indicators; if (ind.kg_grams) out += card('Purchase statistics', `${note(ind.basis)}${row('Gross purchases', m(ind.gross_purchases))}${row('Net purchases (after offals and credit notes)', m(ind.net_purchases))}${row('Beef bought', kgText(ind.kg_grams))}${row('Cost per kg bought (gross)', ind.cost_per_kg_gross !== null ? esc(rs(ind.cost_per_kg_gross)) : '-')}${row('Cost per kg bought (net)', ind.cost_per_kg_net !== null ? esc(rs(ind.cost_per_kg_net)) : '-')}${row('Sales per kg bought', ind.revenue_per_kg !== null ? esc(rs(ind.revenue_per_kg)) : '-')}${row('Gross profit per kg bought', ind.gross_profit_per_kg !== null ? esc(rs(ind.gross_profit_per_kg)) : '-')}${row('Gross purchases as a share of sales', esc(t10(ind.purchases_pct_tenths)))}${ind.net_purchases_pct_tenths !== undefined ? row('Net purchases as a share of sales', esc(t10(ind.net_purchases_pct_tenths))) : ''}`);
  const f = s.cash_flow; const rc = f.recon; const part = (r) => (r.till && r.juice ? `<small>till ${esc(num2(r.till))} · Juice ${esc(num2(r.juice))}</small>` : '');
  out += card('Cash Flow Summary', `${row(`In the till and Juice at the start of the week`, mSigned(rc.start.total))}${rc.rows.map((r) => `<div class="row"><span>${esc(r.label)} ${part(r)}</span><b>${mSigned(r.total)}</b></div>`).join('')}${row(`In the till and Juice ${rc.in_progress ? `on ${esc(niceDate(rc.as_of))}` : `at the end of the week`}`, mSigned(rc.end.total), 'total')}${rc.future_dated.total ? note(`Entries dated later this week (${rs(rc.future_dated.total, { sign: true })}) are not counted until their day.`) : ''}`
    + `<h4>Available</h4>${row('Cash in the till available for deposit', m(rc.available.for_deposit), 'total')}${row('Juice funds available for transfer', m(rc.available.for_transfer), 'total')}${note('These are the balances your entries give. You do not have to deposit or transfer all of it: keep what the shop needs.')}${f.negative.map((n) => note(`The ${n.what === 'till' ? 'till' : 'Juice account'} shows ${rs(n.amount)}, below zero. It is not counted as available. Check the cash entries.`, 'warn')).join('')}${f.cheque ? note(`Cheque and bank transfer sales of ${rs(f.cheque)} are not included.`) : ''}`) + card(`Money held on ${esc(niceDate(f.funds_as_of))}`, `${walkRows(f.till, 'In the till at the start of the week', 'Cash in the till')}${walkRows(f.juice_account, 'In the Juice account at the start of the week', 'Juice funds')}${row('Bank', mSigned(f.bank_now), 'total')}`);
  out += card(chk.issues.length ? `${chk.issues.length} Issue${chk.issues.length > 1 ? 's' : ''} Found` : 'No issues found', chk.issues.length ? `<ul class="warn">${chk.issues.map((i) => `<li>${esc(i.text)}${i.fix ? ` <button class="linkbtn" data-act="openStep" data-monday="${monday}" data-step="${i.fix}">Fix</button>` : ''}</li>`).join('')}</ul>${note('Issues do not stop you. They are shown so you can check before archiving.')}` : note('Everything needed to archive this week is in.', 'ok'), chk.issues.length ? 'accent' : '');
  out += `<div class="actions">${btn('Archive & New Week', 'archiveStart', { monday }, 'primary')} ${btn(S.busyPdf ? 'Making PDF…' : 'Weekly report PDF', 'pdfWeekly', { monday }, `ghost ${S.busyPdf ? 'disabled' : ''}`)} ${btn('Profit and cash', 'go', { tab: 'reports', screen: 'bridge', p: JSON.stringify({ from: monday, to: addDays(monday, 6) }) }, 'ghost')}</div>${S.busyPdf ? '<p class="inl-status" role="status">Making the PDF…</p>' : ''}${pdfCard()}${archivePanel(monday)}`;
  return out;
}

// ---------- the three weekly views (0.7.1): the same entries, read three ways. Nothing is entered twice and nothing here changes the books. ----------
const VIEWS = [['pl', 'Trading P&L'], ['money', 'Money monitor'], ['accounts', 'Money accounts']];
const viewSwitch = (view) => `<div class="seg three" role="group" aria-label="Weekly view">${VIEWS.map(([k, l]) => `<button class="${view === k ? 'on' : ''}" data-act="wkView" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;
ACT.wkView = (e) => { S.wkView = e.dataset.v; S.render(); };
ACT.openMonitor = (e) => { S.wkView = 'money'; go('weekly', 'wstep', { monday: e.dataset.monday, step: 'review' }); };
const viewNote = (view) => note(view === 'money'
  ? 'The Money monitor follows the money of this week\'s business. It uses the same entries as the Trading P&L. No profit is shared out by how a sale was paid, and collecting old credit is not a new sale.'
  : 'Money accounts shows where each account stood and what moved it this week, from the same entries. Moving money between accounts is not a sale or an expense.');
const sgn = (c) => (c < 0 ? `<span class="num neg">−${esc(num(Math.abs(c)))}</span>` : `<span class="num">${esc(num(c))}</span>`);
function monitorView(s, monday) {
  const mo = weeklyMonitor({ E: S.engine, ops: S.ops, monday, today: today(), sheet: s }); const a = moneyAccountsWeek({ E: S.engine, monday, today: today() }); const cr = mo.credit; const k = mo.collected; const sp = mo.suppliers;
  let out = viewNote('money');
  if (mo.in_progress) out += note(`This week is still in progress. Balances are shown to ${niceDate(mo.as_of)}.`, 'warn');
  out += card('Sales by how they were paid', `${row('Cash', m(mo.sales.cash))}${row('Juice (MCB)', m(mo.sales.juice))}${mo.sales.cheque ? row('Cheque / Transfer', m(mo.sales.cheque)) : ''}${row('Credit (not paid when sold)', m(mo.sales.credit))}${row('Total sales', m(mo.sales.total), 'total')}${note('The same total as the Trading P&L.')}`);
  out += card('Credit sold this week', cr.customers.length
    ? `<table class="grid"><tr><th>Customer</th><th>Sold</th><th>Collected</th><th>Outstanding</th></tr>${cr.customers.map((x) => `<tr><td>${esc(x.name)}${x.reduced ? `<br><small>${esc(rs(x.reduced))} written off or credited</small>` : ''}</td><td>${esc(num(x.sold))}</td><td>${esc(num(x.collected))}</td><td>${esc(num(x.outstanding))}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${esc(num(cr.sold))}</td><td>${esc(num(cr.collected_in_week + cr.collected_later))}</td><td>${esc(num(cr.outstanding))}</td></tr></table>`
      + `${row('Collected during the week', m(cr.collected_in_week))}${row('Collected after the week', m(cr.collected_later))}${cr.written_off ? row('Written off as bad debt', m(cr.written_off)) : ''}${cr.credit_notes ? row('Reduced by credit notes', m(cr.credit_notes)) : ''}${row('Still outstanding from this week\'s credit', m(cr.outstanding), 'total')}${note('A write-off or a credit note reduces what is owed. It is not money received.')}`
    : empty('No credit sales this week.'));
  out += card('Money collected from customers this week', `${k.payments ? `${row('Settling this week\'s credit sales', m(k.this_week))}${row('Settling credit sold in earlier weeks', m(k.earlier_weeks))}${k.later_sales ? row('Settling credit sold later', m(k.later_sales)) : ''}${row('Balance from the old app, or paid in advance', m(k.not_itemised))}${row('Total collected', m(k.total), 'total')}${Object.entries(k.by_method).filter(([, v]) => v).map(([mm, v]) => row(`<small>received by ${esc({ cash: 'cash', bank: 'bank transfer', juice: 'Juice', cheque: 'cheque' }[mm] || mm)}</small>`, m(v))).join('')}${note('Credit collected for an earlier week is not a new sale: it was counted as a sale in the week it was made.')}` : empty('No customer payments this week.')}`);
  out += card('Suppliers', sp.rows.length
    ? `<table class="grid"><tr><th>Supplier</th><th>Bought</th><th>Paid</th><th>Owed now</th></tr>${sp.rows.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(num(x.bought - x.credits))}</td><td>${esc(num(x.paid))}</td><td>${esc(num(x.owed_now))}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${esc(num(sp.bought - sp.credits))}</td><td>${esc(num(sp.paid))}</td><td>${esc(num(sp.owed_now))}</td></tr></table>${note('Paying a supplier moves money. The cost of the meat is already in the cost of sales, so a payment is not an extra cost.')}`
    : empty('No supplier purchases or payments this week.'));
  out += card('Money and balances', `${a.accounts.filter((x) => x.kind !== 'cheques').map((x) => row(esc(x.name), `<small>${esc(num(x.start))} →</small> ${m(x.end)}`)).join('')}${row('Till, bank and Juice together', mSigned(a.total.end), 'total')}${a.accounts.find((x) => x.kind === 'cheques').end ? row('Cheques not yet cleared', m(a.accounts.find((x) => x.kind === 'cheques').end)) : ''}${row('Customers owe you', m(a.debtors.end))}${row('You owe suppliers', m(a.creditors.end))}`);
  out += `<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Money monitor PDF', 'pdfMonitor', { monday }, `ghost ${S.busyPdf ? 'disabled' : ''}`)} ${btn('Outstanding by week', 'go', { tab: 'reports', screen: 'outstanding' }, 'ghost')}</div>${S.busyPdf ? '<p class="inl-status" role="status">Making the PDF…</p>' : ''}${pdfCard()}`;
  return out;
}
function accountsView(s, monday) {
  const a = moneyAccountsWeek({ E: S.engine, monday, today: today() }); let out = viewNote('accounts');
  if (a.in_progress) out += note(`This week is still in progress. Balances are shown to ${niceDate(a.as_of)}.`, 'warn');
  for (const x of a.accounts) { if (x.kind === 'cheques' && !x.start && !x.rows.length && !x.end) continue; out += card(esc(x.name), `${row('At the start of the week', mSigned(x.start))}${x.rows.map((r) => `<div class="row"><span>${esc(r.label)}</span><b>${mSigned(r.amount)}</b></div>`).join('')}${row(a.in_progress ? `On ${esc(niceDate(a.as_of))}` : 'At the end of the week', mSigned(x.end), 'total')}${x.ties ? '' : note('This account does not add up. Please tell the reviewer.', 'warn')}`); }
  out += card('Together', `${row('Till, bank and Juice at the start', mSigned(a.total.start))}${row('Till, bank and Juice at the end', mSigned(a.total.end), 'total')}${row('Customers owe you', `<small>${esc(num(a.debtors.start))} →</small> ${m(a.debtors.end)}`)}${row('You owe suppliers', `<small>${esc(num(a.creditors.start))} →</small> ${m(a.creditors.end)}`)}${note('Transfers between the till, bank and Juice are shown in each account and cancel out in the total.')}`);
  out += `<div class="actions">${btn('Running statements', 'openMoney', {}, 'ghost')} ${btn('Outstanding by week', 'go', { tab: 'reports', screen: 'outstanding' }, 'ghost')}</div>`;
  return out;
}
ACT.pdfMonitor = safe(async (e) => { const monday = e.dataset.monday; S.busyPdf = true; S.render(); try { const mo = weeklyMonitor({ E: S.engine, ops: S.ops, monday, today: today(), sheet: S.wk.sheet(monday) }); const a = moneyAccountsWeek({ E: S.engine, monday, today: today() }); await preparePdf(monitorDoc({ monitor: mo, accounts: a }, S.lists.business()), { size: 'A4' }); } finally { S.busyPdf = false; S.render(); } });

// One money account for the week: where it stood at the start, each kind of movement, and where it stands. Nothing is shown for a quiet account.
const num2 = (c) => rs(c, { dash: false }).replace('Rs ', '');
const walkRows = (a, startLabel, nowLabel) => (a.start === 0 && !a.rows.length ? '' : `${a.start !== 0 || a.rows.length ? row(startLabel, mSigned(a.start)) : ''}${a.rows.map((r) => row(r.label, mSigned(r.amount))).join('')}`) + row(nowLabel, mSigned(a.now), 'total');
ACT.pdfWeekly = safe(async (e) => { S.busyPdf = true; S.render(); try { await preparePdf(weeklyDoc(S.wk.sheet(e.dataset.monday), S.lists.business()), { size: 'A4' }); } finally { S.busyPdf = false; S.render(); } });

// ---------- Archive & New Week ----------
function archivePanel(monday) {
  const A = S.archive; if (!A || A.monday !== monday) return ''; const chk = S.wk.archiveChecks(monday);
  if (chk.blocking) return card('Cannot archive yet', `${chk.issues.filter((i) => i.blocking).map((i) => note(esc(i.text), 'warn')).join('')}${btn('OK', 'archiveNo', {}, 'quiet')}`, 'accent');
  const stock = chk.needs_stock_answer ? `<fieldset><legend>Was any stock left at the end of the week?</legend><label class="check"><input type="radio" name="stk" data-chg="archiveStock" value="none" ${A.stock === 'none' ? 'checked' : ''}> No stock remained (recorded as zero)</label><label class="check"><input type="radio" name="stk" data-chg="archiveStock" value="not_counted" ${A.stock === 'not_counted' ? 'checked' : ''}> I have not counted yet (archive as provisional)</label><label class="check"><input type="radio" name="stk" data-chg="archiveStock" value="enter"> There is stock: let me enter it</label></fieldset>` : '';
  return card('Archive this week?', `${chk.issues.length ? `<ul class="warn">${chk.issues.map((i) => `<li>${esc(i.text)}</li>`).join('')}</ul>` : note('Everything is in.', 'ok')}${stock}${note('Archiving keeps a copy of the figures as they are now. The week stays open for corrections, shown as a revision.')}${btn(A.busy ? 'Archiving…' : 'Archive & start next week', 'archiveGo', {}, `primary ${A.busy || (chk.needs_stock_answer && !A.stock) ? 'disabled' : ''}`)} ${btn('Not now', 'archiveNo', {}, 'quiet')}`, 'accent');
}
ACT.archiveStart = (e) => { S.archive = { monday: e.dataset.monday, stock: null, intent: newId() }; S.render(); };
ACT.archiveNo = () => { S.archive = null; S.render(); };
ACT.archiveStock = (el) => { if (el.value === 'enter') { const mon = S.archive.monday; S.archive = null; S.closing = null; return go('weekly', 'wstep', { monday: mon, step: 'stock' }); } S.archive.stock = el.value; S.render(); };
ACT.archiveGo = safe(async () => {
  const A = S.archive; if (!A || A.busy) return; A.busy = true; S.render(); let r;
  try { r = await S.wk.archive(A.monday, { intent: A.intent, stock: A.stock }); } catch (e) { A.busy = false; S.render(); throw e; }
  A.busy = false; if (r.status === 'archived') { const next = S.wk.activeMonday(); const carried = S.wk.sheet(next).cost.opening_stock; S.archive = null; S.grid = null; S.closing = null; toast(`Archived${r.archive.provisional ? ' as provisional' : ''}. ${rangeText(next)} is open${carried ? `, with ${rs(carried)} of stock carried forward` : ''}.`); S.back = []; S.route = { tab: 'weekly', screen: null, p: {} }; S.weekYear = null; S.render(); window.scrollTo(0, 0); return; }
  if (r.status === 'needs_stock_answer') { S.render(); return; } toast(r.message || 'Not archived. Nothing was changed.', 'err'); A.intent = newId(); S.render();
});

// ---------- Find an entry ----------
function findScreen() {
  const F = S.find || (S.find = { from: '', to: '', form: '', party: '', text: '', includeOld: false, limit: 20 });
  const forms = Object.entries(FORMS).map(([id, f]) => [id, f.title]); const parties = [...S.ops.parties('customer'), ...S.ops.parties('supplier')].filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i).sort((a, b) => (a.name < b.name ? -1 : 1));
  const res = S.ops.entries({ from: F.from || null, to: F.to || null, forms: F.form ? [F.form] : null, party: F.party || null, text: F.text, includeOld: F.includeOld, limit: F.limit });
  const rowsHtml = res.rows.map((d) => `<div class="entry"><div class="row"><span><b>${esc(d.label)}</b>${d.party_name ? ` · ${esc(d.party_name)}` : ''}<small>${esc(niceDate(d.date))} · ${esc(d.ref || '')}${d.version > 1 ? ` · version ${d.version}` : ''}${d.status !== 'posted' ? ` · ${d.status === 'voided' ? 'cancelled' : 'replaced'}` : ''}</small></span><b>${m(d.amount)}</b></div>${d.status === 'posted' && d.editable ? entryTools(d.id) : `<div class="tools">${btn('History', 'historyShow', { id: d.id }, 'quiet small')}</div>`}</div>`).join('');
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Find an entry</h1><small>Every saved entry, newest first</small></header>${panels()}${card('', `<label>From<input type="date" data-chg="findSet" data-k="from" value="${esc(F.from)}"></label><label>To<input type="date" data-chg="findSet" data-k="to" value="${esc(F.to)}"></label><label>Kind<select data-chg="findSet" data-k="form"><option value="">All</option>${forms.map(([id, t]) => `<option value="${id}" ${F.form === id ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label>Customer or supplier<select data-chg="findSet" data-k="party"><option value="">All</option>${parties.map((p) => `<option value="${p.id}" ${F.party === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>Words<input id="find-text" data-in="findText" autocomplete="off" value="${esc(F.text)}"></label><label class="check"><input type="checkbox" data-chg="findOld" ${F.includeOld ? 'checked' : ''}> Include cancelled and earlier versions</label>`)}<p class="note">${res.total} entr${res.total === 1 ? 'y' : 'ies'}</p>${rowsHtml || empty('Nothing matches.')}${res.more ? `<div class="actions">${btn(`Show more (${res.total - res.rows.length} more)`, 'findMore', {}, 'ghost')}</div>` : ''}`;
}
ACT.findOpen = () => { S.find = null; go('weekly', 'find', {}); };
ACT.findSet = (el) => { S.find = { ...(S.find || {}), [el.dataset.k]: el.value, limit: 20 }; S.render(); };
ACT.findOld = (el) => { S.find = { ...(S.find || {}), includeOld: el.checked, limit: 20 }; S.render(); };
ACT.findText = (el) => { S.find = { ...(S.find || {}), text: el.value, limit: 20 }; clearTimeout(ACT.findText.t); ACT.findText.t = setTimeout(S.render, 350); };
ACT.findMore = () => { S.find.limit += 40; S.render(); };
function entryPanels() { return panels(); }

__exports.linesTable = linesTable;
__exports.weekly = weekly;
__exports.entryTools = entryTools;
__exports.unsavedFigures = unsavedFigures;
__exports.entryPanels = entryPanels;
};
__defs["app/customer.mjs"] = function (__exports) {
// Customer pages: the weekly invoice, the quantities held for a customer by cut, deliveries from that stock, and payments received.
// Everything is read from the ledger. Nothing here posts a second sale: a delivery only moves meat out of the customer's held stock, because the meat was already sold and invoiced when it was placed.
const { addDays, isoWeek } = __r("engine/dates.mjs");
const { lineAmount } = __r("engine/money.mjs");
const { parseKg } = __r("app/fmt.mjs");
const { AppError } = __r("app/errors.mjs");
const { mondayOf } = __r("app/week.mjs");
const { groupOf, deliveryParts } = __r("app/groups.mjs");


const SALE = new Set(['R04', 'R16', 'R08']);
const ADJ_LABEL = { R15: 'set off against what we owe you (barter)', R50: 'Dadai items confirmed by Socovia', R07: 'written off as a bad debt' };
// "Oldest first" must mean the same on every phone. Two placements on the same day are told apart by the time each was entered, then by the line within the placement.
// (0.6.1 broke such a tie by the internal identifier, which is random on the phone, so the older placement could be skipped.)
const placedAt = (E, l) => { const t = E.store.get('source_txns', l.txn_root); return (t && (t.entered_at || '')) || ''; };
const lineNo = (id) => Number(String(id).split(':').pop()) || 0;
const cmp = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.entered_at || '') < (b.entered_at || '') ? -1 : 1);

// The movements of one customer's held stock as the owner thinks of them: a delivery that was taken from several placements is ONE line with its parts underneath.
function groupedMoves(moves) {
  const out = []; const at = new Map();
  for (const mv of moves) {
    if (mv.kind !== 'delivery') { out.push({ ...mv, parts: [{ grams: Math.abs(mv.grams), txn: mv.txn, ref: mv.ref, lot_date: mv.lot_date }], txns: [mv.txn] }); continue; }
    const key = `${mv.cut}|${mv.date}|${mv.group || mv.txn}`; if (at.has(key)) { const g = at.get(key); g.grams += mv.grams; g.parts.push({ grams: Math.abs(mv.grams), txn: mv.txn, ref: mv.ref, lot_date: mv.lot_date }); g.txns.push(mv.txn); continue; }
    const g = { ...mv, parts: [{ grams: Math.abs(mv.grams), txn: mv.txn, ref: mv.ref, lot_date: mv.lot_date }], txns: [mv.txn] }; at.set(key, g); out.push(g);
  }
  for (const g of out) g.parts.sort((a, b) => (a.lot_date < b.lot_date ? -1 : a.lot_date > b.lot_date ? 1 : 0));
  return out;
}
class CustomerDesk {
  constructor({ engine, ops }) { this.E = engine; this.ops = ops; }

  // ---------- quantities held, by cut ----------
  // A lot that came from the migration (a placeholder) is quantity only: its stored rate is a technical stand-in, never a price, so it adds no value anywhere.
  // Lots are taken oldest first, and a migrated lot is always older than anything placed since, even on the same day.
  stock(customer) {
    const E = this.E; const lots = E.custodyRegister(customer); const byCut = new Map(); const moves = [];
    for (const l of lots) {
      const key = l.cut || 'Stock'; const c = byCut.get(key) || { cut: key, placed: 0, delivered: 0, lost: 0, held: 0, value: 0, value_known: 0, valued_grams: 0, unvalued_grams: 0, lots: [] };
      for (const mv of l.moves) { if (mv.kind === 'placement') c.placed += mv.grams; else if (mv.kind === 'delivery') c.delivered += -mv.grams; else c.lost += -mv.grams; const t = E.store.get('source_txns', mv.txn_id); moves.push({ date: mv.date, cut: key, kind: mv.kind, grams: mv.grams, txn: mv.txn_id, group: groupOf(E, t, mv.txn_id), lot_date: l.placed_on, ref: t ? t.ref : '', reason: mv.reason || '', placeholder: !!l.placeholder }); }
      const ph = !!l.placeholder; c.held += l.held; if (ph) c.unvalued_grams += l.held; else { c.valued_grams += l.held; c.value_known += l.rate ? lineAmount(l.held, l.rate) : 0; }
      c.value = c.value_known; c.lots.push({ id: l.id, placed_on: l.placed_on, entered: placedAt(E, l), held: l.held, rate: ph ? 0 : l.rate, placeholder: ph }); byCut.set(key, c);
    }
    const cuts = [...byCut.values()].sort((a, b) => (a.cut < b.cut ? -1 : 1)); for (const c of cuts) c.lots.sort((a, b) => (a.placeholder !== b.placeholder ? (a.placeholder ? -1 : 1) : a.placed_on < b.placed_on ? -1 : a.placed_on > b.placed_on ? 1 : a.entered < b.entered ? -1 : a.entered > b.entered ? 1 : lineNo(a.id) - lineNo(b.id)));
    moves.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.txn < b.txn ? 1 : -1));
    return { cuts, moves, total_held: cuts.reduce((s, c) => s + c.held, 0), total_value: cuts.reduce((s, c) => s + c.value_known, 0), value_unavailable_grams: cuts.reduce((s, c) => s + c.unvalued_grams, 0) };
  }
  // Stock held for a customer over one reporting period (an invoice week), worked out from the same custody moves as stock(), so a historical report never shows a later placement or delivery (0.7.0, E6).
  // opening = held at the end of the day before `from`; closing = held at the end of `to`. Value only for lots with a real invoiced price; migrated quantities stay unvalued.
  stockPeriod(customer, from, to) {
    const E = this.E; const lots = E.custodyRegister(customer); const byCut = new Map(); const events = [];
    for (const l of lots) {
      const key = l.cut || 'Stock'; const c = byCut.get(key) || { cut: key, opening: 0, placed: 0, delivered: 0, other: 0, closing: 0, value: 0, unvalued_grams: 0 }; const ph = !!l.placeholder; let held = 0;
      for (const mv of l.moves) {
        if (mv.date > to) continue; const g = mv.grams; held += g;
        if (mv.date < from) c.opening += g;
        else if (mv.kind === 'placement') { c.placed += g; events.push({ date: mv.date, cut: key, kind: 'placed', grams: g, txn: mv.txn_id, group: mv.txn_id }); }
        else if (mv.kind === 'delivery') { c.delivered += -g; events.push({ date: mv.date, cut: key, kind: 'delivered', grams: -g, txn: mv.txn_id, group: groupOf(E, E.store.get('source_txns', mv.txn_id), mv.txn_id) }); }
        else { c.other += g; events.push({ date: mv.date, cut: key, kind: 'adjusted', grams: g, txn: mv.txn_id, group: mv.txn_id, reason: mv.reason || '' }); }
      }
      c.closing += held; if (ph) c.unvalued_grams += held; else if (l.rate) c.value += lineAmount(held, l.rate); byCut.set(key, c);
    }
    const cuts = [...byCut.values()].filter((c) => c.opening || c.placed || c.delivered || c.other || c.closing).sort((a, b) => (a.cut < b.cut ? -1 : 1)); events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.txn < b.txn ? -1 : 1));
    const sum = (k) => cuts.reduce((x, c) => x + c[k], 0);
    return { from, to, cuts, events, opening: sum('opening'), placed: sum('placed'), delivered: sum('delivered'), other: sum('other'), closing: sum('closing'), value: sum('value'), unvalued_grams: sum('unvalued_grams') };
  }
  // A delivery of one cut, taken from the oldest placement first. It may touch several lots, so it is several custody moves saved together (all or nothing).
  deliverySteps(customer, cut, kgText, date) {
    const g = parseKg(kgText); if (!g.ok || g.grams <= 0) throw new AppError('BAD_WEIGHT', 'Enter the kilograms delivered as a number more than zero');
    const c = this.stock(customer).cuts.find((x) => x.cut === cut); if (!c || c.held <= 0) throw new AppError('NOTHING_HELD', `No ${cut} is held for this customer`);
    if (g.grams > c.held) throw new AppError('DELIVERY_EXCEEDS_HELD', `Only ${(c.held / 1000).toFixed(3)} kg of ${cut} is held for this customer`);
    let left = g.grams; const steps = []; for (const l of c.lots) { if (left <= 0) break; if (l.held <= 0) continue; const take = Math.min(left, l.held); steps.push({ kind: 'post', rule: 'R09', input: { date, lot: l.id, grams: take }, label: `Delivery of ${cut}`, action: 'add', to: take }); left -= take; }
    steps.forEach((s, n) => { s.idx = n; }); return steps;
  }
  async deliver(customer, cut, kgText, date, { intent, confirm = [] } = {}) {
    if (!intent) throw new AppError('INTENT_REQUIRED', 'A save needs its own identifier'); let steps;
    const prior = this.E.store.filter('source_txns', (t) => t.rule === 'R09' && String(t.idempotency_key || '').startsWith(`${intent}:`)); if (prior.length) return { status: 'saved', results: [], replayed: true, txns: prior.map((t) => t.id).sort(), warnings: [], info: ['This delivery was already recorded. Nothing was recorded twice.'], summary: [] };
    try { steps = this.deliverySteps(customer, cut, kgText, date); } catch (e) { if (e instanceof AppError) return { status: 'invalid', errors: { _: e.message } }; throw e; }
    let results; try { results = await this.ops._runSteps(steps, intent, confirm); } catch (e) { const r = this.ops._refusal(e, steps.length); if (r) return r; throw e; }
    return { status: 'saved', results, txns: results.map((r) => r.txn.id), warnings: [], info: ['No second sale or invoice was made: this meat was sold and invoiced when it was placed.'], summary: [{ label: `Delivery of ${cut}`, action: 'add', to: steps.reduce((a, s) => a + s.input.grams, 0) }] };
  }

  // ---------- sales history (the ordinary customer's ledger) ----------
  // Every sale to this customer, newest first, with the amount still unpaid on it. A sale is read from the books; nothing here posts anything.
  sales(customer) {
    const E = this.E; const out = []; const shares = this.ops.writeOffShares(customer);   // what bad-debt write-offs settled on each sale (0.7.1, C04): shown as written off, never as paid
    for (const t of E.store.all('source_txns')) {
      if (t.status !== 'posted' || !SALE.has(t.rule) || t.input.customer !== customer) continue; const engineOpen = t.detail && t.detail.open ? E.openAmount(t.root_id) : 0; const written_off = shares.get(t.root_id) || 0; const open = engineOpen - written_off;
      out.push({ txn: t.id, root: t.root_id, ref: t.ref, date: t.date, rule: t.rule, on_stock: t.rule === 'R08', amount: t.detail.gross, open, written_off, paid: Math.max(0, t.detail.gross - engineOpen), entered_at: t.entered_at || '', lines: (t.detail.items || []).filter((x) => !x.placeholder).map((x) => ({ item: x.cut || x.category, grams: x.grams || 0, rate: x.rate || 0, amount: x.net + (x.vat || 0), description: x.description || '' })) });
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.entered_at < b.entered_at ? 1 : -1));
  }
  summary(customer) {
    const E = this.E; const ctl = E.partyControl(customer, 'customer'); let sales = 0, paid = 0; for (const t of E.store.all('source_txns')) { if (t.status !== 'posted' || t.input.customer !== customer) continue; if (SALE.has(t.rule)) sales += t.detail.gross; else if (t.rule === 'R05') paid += t.input.amount; }
    return { sales, payments: paid, written_off: this.ops.writtenOffTotal(customer), balance: E.partyBalance(customer, ctl) };
  }
  // The audit history of bad-debt write-offs for one customer: every one ever recorded, newest first, with whether it still stands. A cancelled write-off is kept in the history and no longer reduces anything.
  writeOffs(customer) {
    const E = this.E; const byRoot = new Map(); for (const t of E.store.all('source_txns')) { if (t.rule !== 'R07' || t.input.customer !== customer) continue; const cur = byRoot.get(t.root_id); if (!cur || t.status === 'posted' || (cur.status !== 'posted' && (t.entered_at || '') > (cur.entered_at || ''))) byRoot.set(t.root_id, t); }
    return [...byRoot.values()].map((t) => ({ txn: t.id, root: t.root_id, date: t.date, amount: t.input.amount, reason: t.input.reason || '', status: t.status === 'posted' ? 'posted' : 'cancelled', entered_at: t.entered_at || '' })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.entered_at < b.entered_at ? 1 : -1));
  }
  // ---------- payments received ----------
  payments(customer) { return this.E.store.filter('source_txns', (t) => t.status === 'posted' && t.rule === 'R05' && t.input.customer === customer).sort(cmp).reverse().map((t) => ({ txn: t.id, date: t.date, amount: t.input.amount, method: t.input.method, ref: t.ref, cheque_ref: t.input.cheque_ref || '' })); }

  // ---------- the weekly invoice ----------
  // A pure read of the ledger for one week: what was supplied, payments received, the balance carried forward and the total due. It is a document, not a posting:
  // viewing it, regenerating it or turning it into a PDF never creates a sale, a number, a lock or an accounting entry.
  invoice(customer, anyDate) {
    const E = this.E; const monday = mondayOf(anyDate); const sunday = addDays(monday, 6); const cust = E.party(customer); const ctl = E.partyControl(customer, 'customer'); const cut = E.settings.cutoff || null;
    const sales = [], credits = [], pays = [];
    for (const t of E.store.all('source_txns')) {
      if (t.status !== 'posted' || t.date < monday || t.date > sunday) continue;
      if (SALE.has(t.rule) && t.input.customer === customer) sales.push(t); else if (t.rule === 'R06' && t.input.customer === customer) credits.push(t); else if (t.rule === 'R05' && t.input.customer === customer) pays.push(t);
    }
    sales.sort(cmp); credits.sort(cmp); pays.sort(cmp);
    const items = []; for (const t of sales) for (const x of t.detail.items) if (!x.placeholder) items.push({ date: t.date, item: x.cut || x.category, category: x.category, grams: x.grams || 0, rate: x.rate || 0, amount: x.net + x.vat, stock: t.rule === 'R08', description: x.description || '', txn: t.id });
    const subtotal = items.reduce((s, x) => s + x.amount, 0); const creditTotal = credits.reduce((s, t) => s + t.detail.gross, 0); const paid = pays.reduce((s, t) => s + t.input.amount, 0);
    const amend = this.openingIn(customer, ctl, monday, sunday, ['R43']); const bf = E.partyBalance(customer, ctl, { asOf: addDays(monday, -1) }) + this.openingIn(customer, ctl, monday, sunday); const end = E.partyBalance(customer, ctl, { asOf: sunday }); const net_bf = bf - paid - creditTotal;
    // Every other movement on this customer's account in the week (a barter offset, a Dadai confirmation, a write-off...) is named, so the total due is always the sum of what is shown (0.6.1, A03).
    const adjustments = this.adjustmentsIn(customer, ctl, monday, sunday); const explained = adjustments.reduce((x, a) => x + a.amount, 0); const unexplained = end - (net_bf + subtotal + explained);
    if (unexplained !== 0) adjustments.push({ rule: 'other', label: 'other movements on the account (not itemised)', amount: unexplained, txns: [], unexplained: true });
    const code = cust.code || '';
    return {
      customer: { id: customer, name: cust.name, code, terms_days: cust.terms_days }, monday, sunday, items, subtotal, credit_notes: creditTotal, payments: paid, payments_list: pays.map((t) => ({ date: t.date, amount: t.input.amount, method: t.input.method, reference: t.input.reference || t.input.cheque_ref || '', ref: t.ref, txn: t.id })),
      balance_bf: bf, opening_amendments: amend, net_bf, current_invoice: subtotal, adjustments, adjustments_total: explained + unexplained, total_due: end, unexplained, ties: unexplained === 0, reference: invoiceRef(code, monday), part_week_from: cut && cut > monday && cut <= sunday ? cut : null,
      note: bf === 0 && !items.length && !paid && !adjustments.length ? 'Nothing was supplied or paid this week.' : '',
    };
  }
  // Opening-balance entries (the migration's opening entry R42 and later opening amendments R43) are dated on the first day the new app holds, which is inside the first week.
  // They are what the customer already owed, so they belong to the balance brought forward and are never that week's activity.
  openingIn(customer, control, from, to, rules = ['R42', 'R43']) {
    const E = this.E; let n = 0;
    for (const t of E.store.all('source_txns')) { if (t.status !== 'posted' || !rules.includes(t.rule)) continue; for (const jid of t.journal_ids) { const j = E.journal(jid); if (j.date < from || j.date > to) continue; for (const l of E.linesOf(jid)) if (l.party === customer && l.account === String(control)) n += l.debit - l.credit; } }
    return n;
  }
  // The movements on one customer's control account in the week that are not sales, payments, credit notes or opening balances, grouped by the kind of entry that caused them.
  // A positive amount adds to what the customer owes; a negative one reduces it. Entries cancelled in the same week net to nothing and are not listed.
  adjustmentsIn(customer, control, from, to) {
    const E = this.E; const by = new Map();
    for (const l of E.store.all('lines')) {
      if (l.party !== customer || l.account !== String(control) || l.date < from || l.date > to) continue; const j = E.journal(l.journal_id); const t = j && E.store.get('source_txns', j.txn_id); const rule = t ? t.rule : 'other';
      if (SALE.has(rule) || rule === 'R05' || rule === 'R06' || rule === 'R42' || rule === 'R43') continue;
      const r = by.get(rule) || { rule, label: ADJ_LABEL[rule] || 'other adjustment', amount: 0, txns: [] }; r.amount += l.debit - l.credit; if (t && !r.txns.includes(t.id)) r.txns.push(t.id); by.set(rule, r);
    }
    return [...by.values()].filter((r) => r.amount !== 0).sort((a, b) => (a.rule < b.rule ? -1 : 1));
  }
  // The customers who have something on an invoice that week (sales, credit notes or payments) or a balance still owing, for the week's invoice list.
  invoiceList(anyDate) {
    const E = this.E; const out = [];
    for (const p of E.parties.list()) { if (!p.active || !p.kinds.includes('customer')) continue; const inv = this.invoice(p.id, anyDate); if (inv.items.length || inv.payments || inv.credit_notes || inv.total_due || inv.adjustments.length) out.push({ id: p.id, name: p.name, current: inv.current_invoice, total_due: inv.total_due, items: inv.items.length }); }
    return out.sort((a, b) => (a.name < b.name ? -1 : 1));
  }
}
// Invoice reference: the customer's code, the last two digits of the ISO week-year, and the ISO week (for example 2601-2650), as the engine numbers issued invoices.
// Here it only names the document: it is not a counter, nothing is stored, and showing it consumes no number.
function invoiceRef(code, monday) { const w = isoWeek(monday); return `${code}-${String(w.year).slice(2)}${String(w.week).padStart(2, '0')}`; }

__exports.groupedMoves = groupedMoves;
__exports.CustomerDesk = CustomerDesk;
__exports.invoiceRef = invoiceRef;
__exports.groupOf = groupOf;
__exports.deliveryParts = deliveryParts;
};
__defs["ui/screens_customer.mjs"] = function (__exports) {
// A customer's page, as in the old app: Invoice, Statement, Stock and Payments, under the current balance. Also the places where the owner keeps the lists and the business details.
// Everything shown is read from the ledger. Making a PDF only reads; it never posts, numbers or locks anything.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, back, toast, today, newId, niceDate, safe } = __r("ui/state.mjs");
const V = __r("app/views.mjs");
const { CustomerDesk, groupedMoves } = __r("app/customer.mjs");
const { invoiceDoc, statementDoc, stockDoc } = __r("app/docs.mjs");
const { kg: kgText, parseKg } = __r("app/fmt.mjs");
const { mondayOf } = __r("app/week.mjs");
const { addDays } = __r("engine/dates.mjs");
const { entryTools, entryPanels, linesTable } = __r("ui/screens_week.mjs");
const { preparePdf, pdfCard, sharePdf, downloadPdf } = __r("ui/share.mjs");

const num = (c) => rs(c, { dash: false }).replace('Rs ', '');
const desk = () => S.cd || (S.cd = new CustomerDesk({ engine: S.engine, ops: S.ops }));
const short = (d) => niceDate(d).replace(/ \d{4}$/, '');

// A party who is both customer and supplier (Azad): the net position first, the two sides underneath, offset on request.
function netCard(n, withOffset = false) {
  if (!n) return '';
  const head = n.direction === 'owes_us' ? `${esc(n.name)} owes you` : n.direction === 'we_owe' ? `You owe ${esc(n.name)}` : 'Nothing owed either way';
  return card(`${esc(n.name)}: both ways`, `${row(head, m(n.abs), 'total')}${row('Owes you (sales to him)', m(n.receivable))}${row('You owe (his supplies)', m(n.payable))}${withOffset && n.receivable && n.payable ? btn('Offset', 'openForm', { form: 'azad_barter' }, 'ghost') : ''}`);
}
// Unpaid items, oldest first. A balance brought forward from the old app is an item like any other, and the items add up to the balance.
function unpaidCard(acct) {
  if (!acct.items.length && !acct.unapplied_credit) return '';
  return card('Unpaid items, oldest first', `${acct.items.map((i) => row(`${esc(i.ref || i.type)}${i.date ? ` <small>${esc(niceDate(i.date))}</small>` : ''}${i.written_off ? ` <small class="warn">${esc(rs(i.written_off))} of this was written off</small>` : ''}`, m(i.open))).join('')}${acct.unapplied_credit ? row('Paid in advance (not yet applied)', `<span class="num neg">−${esc(num(acct.unapplied_credit))}</span>`) : ''}${row('Total', m(acct.balance), 'total')}`);
}
function statementCard(d, id, kind) {
  const F = S.stmt && S.stmt.id === id ? S.stmt : (S.stmt = { id, from: '', to: '', limit: 40 }); const all = d.ledger.filter((l) => (!F.from || l.date >= F.from) && (!F.to || l.date <= F.to)); const shown = all.slice(0, F.limit);
  const filters = `<div class="two"><label>From<input type="date" data-chg="stmtSet" data-k="from" value="${esc(F.from)}"></label><label>To<input type="date" data-chg="stmtSet" data-k="to" value="${esc(F.to)}"></label></div>`;
  const rows = shown.map((l) => { const mv = kind === 'customer' ? l.debit - l.credit : l.credit - l.debit; const lab = l.txn ? S.ops.describe(l.txn).label : 'Entry'; return `<button class="item stm" data-act="showPosting" data-line="${l.line}"><div><b>${esc(lab)}</b><small>${esc(niceDate(l.date))}${l.ref ? ` · ${esc(l.ref)}` : ''}</small></div><div class="r"><span class="num ${mv < 0 ? 'neg' : ''}">${mv < 0 ? '−' : '+'}${esc(num(Math.abs(mv)))}</span><small>balance ${esc(num(l.running))}</small></div></button>`; }).join('');
  return card('Statement', `${d.ledger.length ? `${filters}<p class="note">${all.length} of ${d.ledger.length} entr${d.ledger.length === 1 ? 'y' : 'ies'}, newest first. Tap one to see it, correct it or cancel it.</p>${rows || empty('Nothing in these dates.')}${all.length > shown.length ? `<div class="actions">${btn(`Show more (${all.length - shown.length} older)`, 'stmtMore', {}, 'ghost')}</div>` : ''}` : empty('No entries yet.')}`);
}
ACT.stmtSet = (el) => { S.stmt = { ...S.stmt, [el.dataset.k]: el.value, limit: 40 }; S.render(); };
ACT.stmtMore = () => { S.stmt.limit += 60; S.render(); };

const hasStock = (id) => S.ops.holdsStock(id);
const tabsFor = (caps) => (caps.invoicing || caps.stock ? [...(caps.invoicing ? [['invoice', 'Invoice']] : []), ['statement', 'Statement'], ...(caps.stock ? [['stock', 'Stock']] : []), ['payments', 'Payments']] : [['sales', 'Sales'], ['payments', 'Payments'], ['statement', 'Statement']]);
function customerScreen(id) {
  const E = S.engine; const d = V.partyDetail(E, id, 'customer'); const caps = S.ops.customerCaps(id); const tabs = tabsFor(caps); const T = S.custTab && tabs.some(([k]) => k === S.custTab) ? S.custTab : tabs[0][0]; const sm = desk().summary(id);
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(d.name)}</h1><small>${caps.invoicing || caps.stock ? 'Business customer' : 'Credit customer'}</small></header>${entryPanels()}`;
  out += card('', `${row('Outstanding balance', mSigned(d.balance), 'total')}${row('Total sales', m(sm.sales))}${row('Total payments received', m(sm.payments))}${sm.written_off ? row('Written off as bad debt', m(sm.written_off)) : ''}<div class="actions">${btn('Log Payment', 'addEntry', { form: 'customer_payment', preset: JSON.stringify({ customer: id }) }, 'primary')}${d.balance > 0 ? btn('Write off a bad debt', 'addEntry', { form: 'bad_debt', preset: JSON.stringify({ customer: id }) }, 'quiet') : ''}</div>`); out += netCard(V.partyNet(E, id), false);
  const wo = desk().writeOffs(id); if (wo.length) out += card('Written off as a bad debt', `${wo.map((x) => row(`${esc(niceDate(x.date))}${x.reason ? ` <small>${esc(x.reason)}</small>` : ''}${x.status === 'cancelled' ? ' <small class="warn">cancelled</small>' : ''}`, m(x.amount))).join('')}${note('A write-off lowers what the customer owes and is an expense of the business. It is not money received. It is taken off the oldest unpaid sales first, and cancelling it puts them back.')}`);
  out += `<div class="seg">${tabs.map(([k, l]) => `<button class="${T === k ? 'on' : ''}" data-act="custTab" data-t="${k}">${l}</button>`).join('')}</div>`;
  if (T === 'invoice') out += invoiceTab(id); else if (T === 'stock') out += stockTab(id, d); else if (T === 'payments') out += paymentsTab(id); else if (T === 'sales') out += salesTab(id); else out += statementTab(id, d);
  out += settingsCard(id, caps); return out;
}
// What this customer is set up for. Switching anything here changes only which screens and documents are offered, never a record or a balance.
function settingsCard(id, caps) {
  const chk = (k, label, on, locked, hint) => `<label class="chk"><input type="checkbox" data-chg="capSet" data-id="${id}" data-k="${k}" ${on ? 'checked' : ''} ${locked ? 'disabled' : ''}> <span>${label}</span></label>${hint ? `<small class="note">${hint}</small>` : ''}`;
  return `<details class="card" ${S.capsOpen === id ? 'open' : ''}><summary>Customer settings</summary>${note('A new customer is an ordinary credit customer. Turn on what this customer needs. Nothing already recorded is changed or hidden for good.')}${chk('invoicing', 'Formal invoices and account statements', caps.invoicing, false, '')}${chk('stock', 'Meat held for this customer (dry-ageing stock)', caps.stock, caps.locked_stock, caps.locked_stock ? 'Meat is held for this customer now, so this stays on.' : '')}${chk('stock_section', 'Show the stock section on the invoice', caps.stock_section, !caps.stock && !caps.invoicing, '')}</details>`;
}
ACT.capSet = safe(async (el) => { const id = el.dataset.id; S.capsOpen = id; const k = el.dataset.k; const on = el.checked; const cur = S.ops.customerCaps(id); await S.lists.setCaps(id, { invoicing: cur.invoicing, stock: cur.stock, stock_section: cur.stock_section, [k]: on, ...(k === 'stock' && on && !cur.invoicing ? { invoicing: true } : {}) }); S.custTab = null; toast('Saved'); S.render(); });
// ---- Sales (ordinary customers): each sale on one line, tap to see what was in it ----
function salesTab(id) {
  const all = desk().sales(id); const lim = S.salesLimit || 20; const shown = all.slice(0, lim);
  const rows = shown.map((x) => `<details class="sale"><summary><span><b>${esc(short(x.date))}</b> <small>${esc(x.ref)}</small></span><span class="num">${esc(num(x.amount))}</span><small class="${x.open ? 'warn' : 'ok'}">${x.open ? `${esc(num(x.open))} unpaid` : x.written_off && !x.paid ? 'Written off' : 'Paid'}</small></summary>${x.written_off ? `<div class="dates"><small>${esc(num(x.written_off))} of this sale was written off as a bad debt${x.paid ? ` and ${esc(num(x.paid))} was paid` : ''}. A write-off is not a payment.</small></div>` : ''}<div class="dates"><small>Date of sale ${esc(niceDate(x.date))}${x.entered_at ? ` · entered ${esc(niceDate(x.entered_at.slice(0, 10)))}` : ''}</small></div>${x.lines.length ? `<table class="grid mini"><tr><th>Item</th><th>Kg</th><th>Rate</th><th>Amount</th></tr>${x.lines.map((l) => `<tr><td>${esc(l.item)}</td><td>${l.grams ? esc(kgText(l.grams).replace(' kg', '')) : ''}</td><td>${l.rate ? esc(num(l.rate)) : ''}</td><td>${esc(num(l.amount))}</td></tr>`).join('')}</table>` : ''}${entryTools(x.txn)}</details>`).join('');
  return card('Sales', `${all.length ? `${rows}${all.length > shown.length ? `<div class="actions">${btn(`Show more (${all.length - shown.length} older)`, 'salesMore', {}, 'ghost')}</div>` : ''}` : empty('No sales yet.')}`) + `<div class="actions">${btn('+ New credit sale', 'addEntry', { form: 'credit_sale', preset: JSON.stringify({ customer: id }) }, 'ghost')}</div>`;
}
ACT.salesMore = () => { S.salesLimit = (S.salesLimit || 20) + 40; S.render(); };
ACT.custTab = (e) => { S.custTab = e.dataset.t; S.render(); };
ACT.openParty = (e) => { if (e.dataset.kind === 'customer') { S.custTab = 'statement'; S.pdf = null; S.pdfMsg = ''; } go('accounts', 'party', { id: e.dataset.id, kind: e.dataset.kind }); };

// ---- Invoice ----
function invoiceTab(id) {
  const last = S.wk.activeMonday(); const wk = S.invWeek || last; const inv = desk().invoice(id, wk);
  let out = `<div class="monthbar"><button class="btn ghost" data-act="invWeek" data-d="-7">‹ Earlier</button><b>${esc(short(inv.monday))} to ${esc(short(inv.sunday))}</b><button class="btn ghost ${wk >= last ? 'disabled' : ''}" data-act="invWeek" data-d="7">Later ›</button></div>`;
  if (inv.part_week_from) out += note(`Part week: the new app starts on ${short(inv.part_week_from)}; earlier days are in the old app.`);
  const rows = inv.items.length ? `<table class="grid mini"><tr><th>Date</th><th>Item</th><th>Qty kg</th><th>Rate</th><th>Amount</th></tr>${inv.items.map((x) => `<tr><td>${esc(short(x.date))}</td><td>${esc(x.item)}${x.stock ? ' <span class="chip zero">STOCK</span>' : ''}</td><td>${x.grams ? esc(kgText(x.grams).replace(' kg', '')) : ''}</td><td>${x.rate ? num(x.rate) : ''}</td><td>${num(x.amount)}</td></tr>`).join('')}<tr class="tot"><td colspan="4">Subtotal</td><td>${num(inv.subtotal)}</td></tr></table>` : empty('Nothing was supplied this week.');
  out += card(`Invoice ${esc(inv.reference)}`, `${row('Bill To', esc(inv.customer.name))}${row('Period', `${esc(niceDate(inv.monday))} to ${esc(niceDate(inv.sunday))}`)}<h3>Items Supplied</h3>${rows}<h3>Account Statement</h3>${row('Balance brought forward', m(inv.balance_bf))}${row('Less: payments', inv.payments ? `<span class="num neg">−${esc(num(inv.payments))}</span>` : m(0))}${inv.credit_notes ? row('Less: Credit notes', `<span class="num">−${esc(num(inv.credit_notes))}</span>`) : ''}${row('Net balance b/f', m(inv.net_bf))}${row('Current Invoice', m(inv.current_invoice))}${inv.adjustments.map((a) => row(`${a.amount < 0 ? 'Less' : 'Add'}: ${esc(a.label)}`, a.amount < 0 ? `<span class="num neg">−${esc(num(-a.amount))}</span>` : m(a.amount))).join('')}${row('TOTAL DUE', m(inv.total_due), 'total')}${inv.opening_amendments ? note(`The balance brought forward includes an opening balance amendment of ${rs(inv.opening_amendments)}.`) : ''}${inv.unexplained ? note('Part of the movement on this account could not be itemised. Please check the customer\'s statement.', 'warn') : ''}${inv.items.some((x) => x.stock) ? note('STOCK: meat placed in this customer\'s held stock. It is invoiced once, when placed; later deliveries are not invoiced again.') : ''}`);
  const caps = S.ops.customerCaps(id); const sz = S.invSize || 'auto'; const sec = caps.stock_section;
  out += `<div class="seg small"><button class="${sz === 'auto' ? 'on' : ''}" data-act="invSize" data-s="auto">Auto size</button><button class="${sz === 'A5' ? 'on' : ''}" data-act="invSize" data-s="A5">A5</button><button class="${sz === 'A4' ? 'on' : ''}" data-act="invSize" data-s="A4">A4</button></div>${note(sz === 'auto' ? 'Auto: a short invoice is made on A5, a longer one on A4.' : `Always ${sz}.`)}`;
  if (caps.stock) out += `<label class="chk"><input type="checkbox" data-chg="invStockSec" data-id="${id}" ${sec ? 'checked' : ''}> <span>Include the stock held for this customer (information only, not added to the total)</span></label>`;
  out += `<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Invoice PDF', 'pdfInvoice', { id }, `primary ${S.busyPdf ? 'disabled' : ''}`)}</div>${S.busyPdf ? '<p class="inl-status" role="status">Making the PDF…</p>' : ''}${pdfCard()}${note('The reference is the customer code and the week. Viewing or making the PDF again records nothing and uses no number.')}`;
  return out;
}
ACT.invWeek = (e) => { const cur = S.invWeek || S.wk.activeMonday(); const next = addDays(cur, Number(e.dataset.d)); if (next > S.wk.activeMonday()) return; S.invWeek = next; S.pdf = null; S.render(); };
const business = () => S.lists.business();
ACT.invSize = (e) => { S.invSize = e.dataset.s; S.render(); };
ACT.invStockSec = safe(async (el) => { await S.lists.setCaps(el.dataset.id, { stock_section: el.checked }); S.render(); });
ACT.pdfInvoice = safe(async (e) => {
  S.busyPdf = true; S.render();
  try { const id = e.dataset.id; const inv = desk().invoice(id, S.invWeek || S.wk.activeMonday()); const caps = S.ops.customerCaps(id); const stock = caps.stock && caps.stock_section ? desk().stockPeriod(id, inv.monday, inv.sunday) : null;
    await preparePdf(invoiceDoc(inv, business(), { stock, groupOf: (x) => x.group }), { size: S.invSize || 'auto' }); } finally { S.busyPdf = false; S.render(); }
});
ACT.pdfStatement = safe(async (e) => { const id = e.dataset.id; const d = V.partyDetail(S.engine, id, 'customer'); const F = S.stmt && S.stmt.id === id ? S.stmt : { from: '', to: '' }; const ledger = d.ledger.map((l) => ({ ...l, label: l.txn ? S.ops.describe(l.txn).label : 'Entry' })); await preparePdf(statementDoc({ name: d.name, kind: 'customer', ledger, balance: d.balance, from: F.from || null, to: F.to || null, asOf: today() }, business()), { size: 'A4' }); });
ACT.pdfStock = safe(async (e) => { const d = V.partyDetail(S.engine, e.dataset.id, 'customer'); await preparePdf(stockDoc({ name: d.name, stock: desk().stock(e.dataset.id), asOf: today() }, business()), { size: 'A4' }); });
ACT.pdfShare = () => sharePdf(); ACT.pdfDownload = () => downloadPdf(); ACT.pdfClose = () => { S.pdf = null; S.pdfMsg = ''; S.render(); };

// ---- Statement ----
function statementTab(id, d) { return `${statementCard(d, id, 'customer')}<div class="actions">${btn('Statement PDF', 'pdfStatement', { id }, 'ghost')}</div>${pdfCard()}`; }

// ---- Payments ----
function paymentsTab(id) {
  const ps = desk().payments(id); const acct = S.ops.accountItems(id, 'customer');
  return `${card('Money received', ps.length ? ps.slice(0, S.payLimit || 20).map((p) => `<div class="entry"><div class="row"><span><b>${esc(niceDate(p.date))}</b> · ${esc(p.method)}${p.cheque_ref ? ` · ${esc(p.cheque_ref)}` : ''}<small>${esc(p.ref)}</small></span><b>${m(p.amount)}</b></div>${entryTools(p.txn)}</div>`).join('') + (ps.length > (S.payLimit || 20) ? `<div class="actions">${btn('Show more', 'payMore', {}, 'ghost')}</div>` : '') : empty('No payments yet.'))}${unpaidCard(acct)}<div class="actions">${btn('Money received', 'addEntry', { form: 'customer_payment', preset: JSON.stringify({ customer: id }) }, 'primary')}</div>`;
}
ACT.payMore = () => { S.payLimit = (S.payLimit || 20) + 40; S.render(); };

// ---- Stock (customer-owned, dry-ageing) ----
function stockTab(id, d) {
  const holds = hasStock(id); const st = desk().stock(id);
  if (!holds) return `${card('Stock', `${note('Some customers leave meat with you to dry-age. If this customer does, turn on "Meat held for this customer" under Customer settings below. Their credit sale form then offers "On Stock (Dry Aged)".')}`)}`;
  const D = S.deliv && S.deliv.customer === id ? S.deliv : (S.deliv = { customer: id, cut: '', kg: '', date: today(), intent: newId(), status: 'idle', error: '', done: '' });
  const held = st.cuts.filter((c) => c.held > 0);
  const unv = st.value_unavailable_grams;
  let out = card('Quantities held, by cut', st.cuts.length ? `${st.cuts.map((c) => `<div class="cutrow"><div class="cuthead"><b>${esc(c.cut)}</b><span class="held">${esc(kgText(c.held).replace(' kg', ''))} <small>kg held</small></span></div><div class="cutsub"><span>Placed ${esc(kgText(c.placed).replace(' kg', ''))}</span><span>Delivered ${esc(kgText(c.delivered + c.lost).replace(' kg', ''))}</span><span>Value ${num(c.value)}</span></div>${c.unvalued_grams ? `<small class="note">${esc(kgText(c.unvalued_grams))} from the old app: value not available</small>` : ''}</div>`).join('')}<div class="cutrow total"><div class="cuthead"><b>Total held</b><span class="held">${esc(kgText(st.total_held).replace(' kg', ''))} <small>kg</small></span></div><div class="cutsub"><span>Value ${num(st.total_value)}</span></div></div>${note(`Kilograms. Value is what each placement was invoiced at.${unv ? ` ${kgText(unv)} brought from the old app has no price recorded, so it is not valued here.` : ''} This meat belongs to the customer, not to your stock.`)}` : empty('Nothing has been placed yet.'));
  out += card('Delivered from stock', `${note('Takes meat out of the held stock, oldest first. It is not a new sale.')}<label>Date<input type="date" data-chg="delivSet" data-k="date" value="${esc(D.date)}"></label><label>Cut<select data-chg="delivSet" data-k="cut"><option value="">Choose…</option>${held.map((c) => `<option value="${esc(c.cut)}" ${D.cut === c.cut ? 'selected' : ''}>${esc(c.cut)} · ${esc(kgText(c.held))} held</option>`).join('')}</select></label><label>Kilograms delivered<input id="deliv-kg" data-in="delivKg" inputmode="decimal" autocomplete="off" placeholder="0.000" value="${esc(D.kg)}"></label>${D.error ? `<span class="err">${esc(D.error)}</span>` : ''}${D.done ? `<p class="ok">${esc(D.done)}</p>` : ''}${btn(D.status === 'saving' ? 'Saving…' : 'Record delivery', 'delivGo', {}, `primary ${D.status === 'saving' || !held.length ? 'disabled' : ''}`)}`);
  const gm = groupedMoves(st.moves); const lim = S.moveLimit || 25;
  out += card('Placements and deliveries', gm.length ? gm.slice(0, lim).map((mv) => { const label = mv.kind === 'placement' ? 'Placed' : mv.kind === 'delivery' ? 'Delivered' : mv.kind === 'loss' ? 'Loss' : 'Adjustment'; const multi = mv.parts.length > 1;
    const detail = multi ? `<div class="parts"><small>Taken oldest first from ${mv.parts.length} placements:</small>${mv.parts.map((p) => `<div class="row"><span>from ${esc(niceDate(p.lot_date))}</span><b>${esc(kgText(p.grams))}</b></div>`).join('')}</div>` : '';
    const tools = mv.kind === 'placement' ? entryTools(mv.txn) : `<div class="tools">${btn(multi ? 'Cancel whole delivery' : 'Cancel', 'cancelAsk', { id: mv.txn }, 'quiet small')}${btn('History', 'historyShow', { id: mv.txn }, 'quiet small')}</div>`;
    return `<div class="entry"><div class="row"><span><b>${esc(mv.cut)}</b> · ${label}<small>${esc(niceDate(mv.date))} · ${esc(mv.ref)}</small></span><b>${esc(kgText(Math.abs(mv.grams)))}</b></div>${detail}${tools}</div>`; }).join('') + (gm.length > lim ? `<div class="actions">${btn('Show more', 'moveMore', {}, 'ghost')}</div>` : '') + note('A delivery is one line, even when it came from several placements. To correct a delivery, cancel it and record it again: cancelling puts all of it back.') : empty('No movements yet.'));
  out += `<div class="actions">${btn('+ Place meat in stock', 'addEntry', { form: 'credit_sale', preset: JSON.stringify({ customer: id, delivery: 'stock' }) }, 'primary')} ${btn('Stock statement PDF', 'pdfStock', { id }, 'ghost')}</div>${pdfCard()}`;
  return out;
}
ACT.moveMore = () => { S.moveLimit = (S.moveLimit || 25) + 50; S.render(); };
ACT.holdOn = safe(async (e) => { await S.lists.setHolder(e.dataset.id, true); toast('Meat held for this customer is now switched on'); S.render(); });
ACT.delivSet = (el) => { const D = S.deliv; if (!D) return; D[el.dataset.k] = el.value; D.error = ''; D.done = ''; if (D.status !== 'idle') { D.status = 'idle'; D.intent = newId(); } S.render(); };
ACT.delivKg = (el) => { const D = S.deliv; if (!D) return; D.kg = el.value; D.error = ''; D.done = ''; if (D.status !== 'idle') { D.status = 'idle'; D.intent = newId(); } };
ACT.delivGo = safe(async () => {
  const D = S.deliv; if (!D || D.status === 'saving') return; if (!D.cut) { D.error = 'Choose the cut delivered'; S.render(); return; } D.status = 'saving'; S.render(); let r;
  try { r = await desk().deliver(D.customer, D.cut, D.kg, D.date, { intent: D.intent }); } catch (e) { D.status = 'idle'; S.render(); throw e; }
  D.status = 'idle'; if (r.status === 'saved') { D.done = `Delivered ${D.kg} kg of ${D.cut}. No new sale or invoice was made.`; D.kg = ''; D.cut = ''; D.intent = newId(); S.render(); return; }
  D.intent = newId(); D.error = r.errors ? r.errors._ : (r.message || 'Not saved. Nothing was changed.'); S.render();
});

// ---- the lists the owner keeps: cuts, stock items ----
function manageScreen() {
  const L = S.lists.get(); const G = [['beefCuts', 'Beef cuts'], ['lambCuts', 'Lamb cuts'], ['chickenCuts', 'Chicken cuts'], ['stockItems', 'Stock items (for the closing count)']];
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Manage Clients, Suppliers, Cuts</h1></header><div class="actions">${btn('Customers', 'go', { tab: 'accounts' }, 'ghost')} ${btn('Suppliers', 'go', { tab: 'accounts' }, 'ghost')}</div>${note('A new cut is also added automatically the first time you type it on a sale or a purchase. Taking a name off a list does not change anything already saved.')}`
    + G.map(([k, t]) => card(esc(t), `${L[k].map((n) => `<div class="row"><span>${esc(n)}</span><button class="x" data-act="listRemove" data-k="${k}" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">×</button></div>`).join('')}<label>Add<input id="add-${k}" data-in="listText" data-k="${k}" autocomplete="off" enterkeyhint="done" placeholder="New name"></label>${btn('Add', 'listAdd', { k }, 'ghost')}`)).join('');
}
ACT.manage = () => go('accounts', 'manage', {});
ACT.listText = () => {};
ACT.listAdd = safe(async (e) => { const inp = document.getElementById(`add-${e.dataset.k}`); const ok = await S.lists.add(e.dataset.k, inp ? inp.value : ''); toast(ok ? 'Added' : 'Nothing added (empty, or already there)', ok ? 'ok' : 'err'); S.render(); });
ACT.listRemove = safe(async (e) => { const ok = await S.lists.remove(e.dataset.k, e.dataset.n); toast(ok ? 'Taken off the list' : 'The last name on a list cannot be removed', ok ? 'ok' : 'err'); S.render(); });

// ---- business details, printed on documents; typed on the phone and kept only on the phone ----
function businessScreen() {
  const B = S.bizDraft || S.lists.business(); const f = (k, label, extra = '') => `<label>${label}<input id="biz-${k}" data-in="bizIn" data-k="${k}" autocomplete="off" ${extra} value="${esc(B[k] ?? '')}"></label>`;
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Business details</h1><small>Printed on invoices and reports</small></header>${note('These are typed here and kept on this phone (and in your backups). They are never part of the app files and are never sent anywhere.')}<section class="card">${f('name', 'Business name')}${f('company', 'Company')}${f('address', 'Address')}${f('phone', 'Telephone')}${f('bank', 'Bank details for payments')}${f('brn', 'Business registration number (optional)')}${f('vat', 'VAT number (optional)')}${f('terms_days', 'Payment terms, in days', 'inputmode="numeric"')}${btn('Save', 'bizSave', {}, 'primary')}${S.bizMsg ? `<p class="ok">${esc(S.bizMsg)}</p>` : ''}</section>`;
}
ACT.bizIn = (el) => { S.bizDraft = { ...(S.bizDraft || S.lists.business()), [el.dataset.k]: el.value }; S.bizMsg = ''; };
ACT.bizSave = safe(async () => { await S.lists.setBusiness(S.bizDraft || S.lists.business()); S.bizDraft = null; S.bizMsg = 'Saved.'; S.render(); });

__exports.netCard = netCard;
__exports.unpaidCard = unpaidCard;
__exports.statementCard = statementCard;
__exports.customerScreen = customerScreen;
__exports.manageScreen = manageScreen;
__exports.businessScreen = businessScreen;
};
__defs["ui/screens_supplier.mjs"] = function (__exports) {
// A supplier's page (0.7.0, H): what is owed, what was delivered but not invoiced, each invoice in plain words, and one simple statement. A corrected purchase appears once; History keeps every version.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, toast, today, niceDate, safe } = __r("ui/state.mjs");
const V = __r("app/views.mjs");
const { SupplierDesk } = __r("app/supplier.mjs");
const { supplierDoc } = __r("app/docs.mjs");
const { addDays } = __r("engine/dates.mjs");
const { entryTools, entryPanels } = __r("ui/screens_week.mjs");
const { preparePdf, pdfCard } = __r("ui/share.mjs");
const { statementCard, netCard, unpaidCard } = __r("ui/screens_customer.mjs");

const num = (c) => rs(c, { dash: false }).replace('Rs ', '');
const short = (d) => niceDate(d).replace(/ \d{4}$/, '');
const desk = () => S.sd || (S.sd = new SupplierDesk({ engine: S.engine, ops: S.ops }));
const business = () => S.lists.business();
const RANGES = [['all', 'Everything'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Dates']];
const rangeDates = (k, t) => { const y = t.slice(0, 4), mo = t.slice(5, 7); if (k === 'month') return { from: `${y}-${mo}-01`, to: '' }; if (k === 'last') { const first = `${y}-${mo}-01`; const prevEnd = addDays(first, -1); return { from: `${prevEnd.slice(0, 7)}-01`, to: prevEnd }; } return { from: '', to: '' }; };
const filterOf = (id) => { if (!S.supF || S.supF.id !== id) S.supF = { id, range: 'all', from: '', to: '', limit: 30 }; return S.supF; };
ACT.supRange = (e) => { const F = S.supF; F.range = e.dataset.k; if (F.range !== 'custom') Object.assign(F, rangeDates(F.range, today())); F.limit = 30; S.render(); };
ACT.supDate = (el) => { const F = S.supF; F[el.dataset.k] = el.value; F.range = 'custom'; F.limit = 30; S.render(); };
ACT.supMore = () => { S.supF.limit += 40; S.render(); };

function supplierScreen(id) {
  const E = S.engine; const d = V.partyDetail(E, id, 'supplier'); const acct = desk().account(id); const F = filterOf(id);
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(d.name)}</h1><small>Supplier</small></header>${entryPanels()}`;
  out += card('', `${row('You owe', mSigned(d.balance), 'total')}${acct.deliveries_waiting ? row('Delivered, invoice not entered yet', m(acct.waiting_amount)) : ''}<div class="actions">${btn('Pay', 'openForm', { form: 'supplier_payment', preset: JSON.stringify({ supplier: id }) }, 'primary')} ${btn('Enter an invoice', 'openForm', { form: 'supplier_invoice', preset: JSON.stringify({ supplier: id }) }, 'ghost')}</div>`);
  out += netCard(V.partyNet(E, id), false);
  const invs = S.ops.invoiceList(id); const wait = S.ops.waiting(id);
  out += card('Supplier invoices', `${invs.length ? invs.map((i) => invoiceBlock(desk().invoice(i.id), i)).join('') : empty('No invoices entered yet.')}${wait.length ? note(`${wait.length} delivery(ies) still waiting for the supplier invoice, so their cost may change.`) : ''}`);
  out += statement(id, d, F);
  out += `<details class="card"><summary>Everything entered, with cancellations</summary>${unpaidCard(S.ops.accountItems(id, 'supplier')) || ''}${statementCard(d, id, 'supplier')}</details>`;
  return out;
}
function invoiceBlock(x, i) {
  const diff = i.differences || []; const money = (label, v, cls = '') => (v === 0 && cls === 'skip' ? '' : row(label, m(v), cls === 'skip' ? '' : cls));
  return `<div class="inv"><div class="row"><span><b>${esc(x.number)}</b> <small>${esc(niceDate(x.entered))}</small></span><b>${m(x.still_to_pay)}<small> still to pay</small></b></div>
    ${row('Recorded when delivered', m(x.recorded))}${row('Printed on the invoice', m(x.printed))}${x.awaiting ? row('Difference waiting for you to accept', mSigned(x.awaiting)) : ''}${x.accepted ? row('Difference accepted', mSigned(x.accepted)) : ''}${x.credits ? row('Credit notes taken off', `−${num(x.credits)}`) : ''}${x.paid ? row('Paid', `−${num(x.paid)}`) : ''}
    ${diff.map((df) => `${note(`${esc(df.purchase_ref)}: the invoice says ${esc(rs(df.invoice_amount))}, the delivery was recorded as ${esc(rs(df.recorded))}. The balance you owe is unchanged until you accept this difference.`, 'warn')}${btn('Accept the difference', 'acceptDiff', { inv: i.id, root: df.purchase_root, amt: df.difference }, 'ghost')}`).join('')}</div>`;
}
function statement(id, d, F) {
  const st = desk().statement(id, { from: F.from || null, to: F.to || null }); const rows = st.rows.slice().reverse(); const shown = rows.slice(0, F.limit);
  const chips = `<div class="seg wrap">${RANGES.map(([k, l]) => `<button class="${F.range === k ? 'on' : ''}" data-act="supRange" data-k="${k}">${l}</button>`).join('')}</div>${F.range === 'custom' ? `<div class="two"><label>From<input type="date" data-chg="supDate" data-k="from" value="${esc(F.from)}"></label><label>To<input type="date" data-chg="supDate" data-k="to" value="${esc(F.to)}"></label></div>` : ''}`;
  const head = `${F.from || st.opening ? row(`Brought forward${F.from ? ` (${short(F.from)})` : ''}`, m(st.opening)) : ''}${row('Bought', m(st.bought))}${row('Paid and credited', m(st.paid))}${row('Owed', m(st.closing), 'total')}`;
  const list = shown.map((r) => `<details class="fund-row"><summary><span class="fd"><b>${esc(short(r.date))}</b><span class="fdesc">${esc(r.label)}${r.corrected ? ' <small>(corrected)</small>' : ''}</span></span><span class="fa ${r.bought ? 'out' : 'in'}">${r.bought ? '+' : '−'}${esc(num(r.bought || r.paid))}</span><small class="fbal">${esc(num(r.owed))}</small></summary><div class="fdet">${row('Date', esc(niceDate(r.date)))}${r.ref ? row('Reference', esc(r.ref)) : ''}${row('Owed after this', m(r.owed))}${r.rule === 'R47' ? `<div class="tools">${btn('History', 'historyShow', { id: r.txn }, 'quiet small')}</div>` : entryTools(r.txn)}</div></details>`).join('');
  return card('Statement', `${chips}${head}${rows.length ? `<div class="fund-list">${list}</div>${rows.length > shown.length ? `<div class="actions">${btn(`Show more (${rows.length - shown.length} older)`, 'supMore', {}, 'ghost')}</div>` : ''}` : empty('Nothing in this period.')}<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Statement PDF', 'pdfSupplier', { id }, 'ghost')}</div>${pdfCard()}`);
}
ACT.pdfSupplier = safe(async (e) => {
  const id = e.dataset.id; const F = S.supF; const d = V.partyDetail(S.engine, id, 'supplier'); const st = desk().statement(id, { from: F.from || null, to: F.to || null }); const acct = desk().account(id);
  await preparePdf(supplierDoc({ name: d.name, rows: st.rows.map((r) => ({ ...r, running: r.owed })), balance: st.closing, from: F.from || null, to: F.to || null, asOf: today(), opening: st.opening, waiting: { count: acct.deliveries_waiting, amount: acct.waiting_amount } }, business()), { size: 'A4' });
});

__exports.supplierScreen = supplierScreen;
};
__defs["ui/screens_funds.mjs"] = function (__exports) {
// Money accounts (0.7.0, C): the cash in the till, the business bank account, Juice funds and cheques not yet cleared.
// Each has its own statement, read from the books, and its own buttons for what can happen to that money. A transfer between two of them moves money; it is never a sale or an expense.
// What the owner counts or checks OUTSIDE the app (the till, a bank statement, Juice records) is kept as a separate, dated check beside the book balance. A check never changes a balance.
// The app is not connected to any bank or to Juice, and says so.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, toast, today, niceDate, safe } = __r("ui/state.mjs");
const { fundsAccounts, fundsById, accountStatement, checkFund, FUND_WORDS } = __r("app/funds.mjs");
const { accountDoc } = __r("app/docs.mjs");
const { addDays } = __r("engine/dates.mjs");
const { parseMoney } = __r("app/fmt.mjs");
const { entryTools, entryPanels } = __r("ui/screens_week.mjs");
const { preparePdf, pdfCard } = __r("ui/share.mjs");

const num = (c) => rs(c, { dash: false }).replace('Rs ', '');
const short = (d) => niceDate(d).replace(/ \d{4}$/, '');
const business = () => S.lists.business();
const bookBalance = (f) => S.engine.balance(f.code);

// What can be done with each account: [label, form, preset]. Every one of these opens the ordinary entry form and comes back to this screen.
const ACTIONS = {
  cash: [['Deposit cash to the bank', 'cash_to_bank', {}], ['Take cash from the bank', 'bank_to_cash', {}], ['Move Juice to cash', 'juice_to_cash', {}], ['Pay a supplier from the till', 'supplier_payment', { method: 'cash' }], ['Customer paid in cash', 'customer_payment', { method: 'cash' }], ['Expense paid in cash', 'expense', { method: 'cash' }]],
  bank: [['A cheque has cleared', 'cheque_cleared', {}], ['Deposit cash to the bank', 'cash_to_bank', {}], ['Take cash from the bank', 'bank_to_cash', {}], ['Move Juice to the bank', 'juice_to_bank', {}], ['Pay a supplier from the bank', 'supplier_payment', { method: 'bank' }], ['Customer paid into the bank', 'customer_payment', { method: 'bank' }], ['Bank charge or interest', 'bank_item', {}], ['Expense paid from the bank', 'expense', { method: 'bank' }]],
  juice: [['Move Juice to the bank', 'juice_to_bank', {}], ['Move Juice to cash', 'juice_to_cash', {}], ['Pay a supplier with Juice', 'supplier_payment', { method: 'juice' }], ['Customer paid by Juice', 'customer_payment', { method: 'juice' }]],
  cheques: [['A cheque has cleared', 'cheque_cleared', {}], ['Customer paid by cheque', 'customer_payment', { method: 'cheque' }]],
};
const KIND_NOTE = {
  cash: 'The notes and coins in the till, according to your entries. Depositing cash to the bank moves money; it is not a sale or an expense.',
  bank: 'The business bank account, according to your entries. The app is not connected to your bank, so compare it with your bank statement.',
  juice: 'Juice takings are kept apart until you move them. Moving Juice to the bank or to cash moves money; it is not a sale or an expense.',
  cheques: 'Cheques received but not yet paid by the bank. This money is not available in the bank until the cheque clears.',
};

// ---- the list on the Accounts tab ----
function moneyList() {
  const E = S.engine; const funds = fundsAccounts(E); const total = funds.filter((f) => f.kind !== 'cheques').reduce((s, f) => s + bookBalance(f), 0);
  const items = funds.map((f) => { const lastCheck = S.lists.fundChecks(f.id).slice(-1)[0]; return `<button class="item" data-act="openFund" data-id="${f.id}"><div><b>${esc(f.name)}</b><small>${esc(f.kind === 'cheques' ? 'not available until the bank pays them' : lastCheck ? `last checked ${short(lastCheck.date)}` : 'not checked yet')}</small></div><div class="r">${mSigned(bookBalance(f))}<small>in your books</small></div></button>`; }).join('');
  return `${items}${row('Money in the till, bank and Juice', mSigned(total), 'total')}${note('Cheques not yet cleared are not counted in that total.')}`;
}
// The rest of what the business owns and owes, one line each, without a chart of accounts.
function otherList() {
  const items = [['Loans, equipment and VAT', 'What is owed to lenders, what equipment is worth, the VAT position', 'more', 'loans'], ['Business details', 'Name and address printed on invoices and reports', 'more', 'business'], ['Cuts and lists', 'The cuts, expense names and other pick-lists', 'accounts', 'manage'], ['Advanced accounting', 'Trial balance, chart of accounts and journals, for the accountant', 'more', 'advanced']];
  return items.map(([t, d, tab, screen]) => `<button class="item" data-act="go" data-tab="${tab}" data-screen="${screen}"><div><b>${t}</b><small>${d}</small></div><div class="r">›</div></button>`).join('');
}
ACT.openFund = (e) => { S.fundF = null; go('accounts', 'fund', { id: e.dataset.id }); };
ACT.openFundHome = (e) => { S.acct = 'money'; S.fundF = null; go('accounts', 'fund', { id: e.dataset.id }); };

// ---- date filter ----
const RANGES = [['month', 'This month'], ['last', 'Last month'], ['all', 'Everything'], ['custom', 'Dates']];
const rangeDates = (k, t) => { const y = t.slice(0, 4), mo = t.slice(5, 7); if (k === 'month') return { from: `${y}-${mo}-01`, to: '' }; if (k === 'last') { const first = `${y}-${mo}-01`; const prevEnd = addDays(first, -1); return { from: `${prevEnd.slice(0, 7)}-01`, to: prevEnd }; } return { from: '', to: '' }; };
const filterOf = (id) => { if (!S.fundF || S.fundF.id !== id) S.fundF = { id, range: 'month', ...rangeDates('month', today()), limit: 40, check: { date: today(), counted: '' } }; return S.fundF; };
ACT.fundRange = (e) => { const F = S.fundF; F.range = e.dataset.k; if (F.range !== 'custom') Object.assign(F, rangeDates(F.range, today())); F.limit = 40; S.render(); };
ACT.fundDate = (el) => { const F = S.fundF; F[el.dataset.k] = el.value; F.range = 'custom'; F.limit = 40; S.render(); };
ACT.fundMore = () => { S.fundF.limit += 60; S.render(); };

// ---- one account ----
function fundScreen(id) {
  const E = S.engine; const f = fundsById(E, id); if (!f) return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Account</h1></header>${empty('This account is not available.')}`;
  const F = filterOf(id); const t = today(); const st = accountStatement(E, f.code, { from: F.from || null, to: F.to || null, today: t }); const book = bookBalance(f);
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(f.name)}</h1><small>Statement from your entries</small></header>${entryPanels()}`;
  out += card('', `${row('Balance in your books', mSigned(book), 'total')}${note(KIND_NOTE[f.kind])}${(() => { const fut = st.future_total; return fut ? note(`Includes ${num(Math.abs(fut))} dated after today (${fut > 0 ? 'to come in' : 'to go out'}). It has not happened yet.`, 'warn') : ''; })()}`);
  out += actionsCard(f);
  out += `<div class="seg wrap">${RANGES.map(([k, l]) => `<button class="${F.range === k ? 'on' : ''}" data-act="fundRange" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (F.range === 'custom') out += `<div class="two"><label>From<input type="date" data-chg="fundDate" data-k="from" value="${esc(F.from)}"></label><label>To<input type="date" data-chg="fundDate" data-k="to" value="${esc(F.to)}"></label></div>`;
  out += statementCard(f, st, F);
  if (f.kind !== 'cheques') out += checkCard(f, F, book);
  return out;
}
function actionsCard(f) {
  const list = ACTIONS[f.kind] || []; if (!list.length) return '';
  return `<details class="card" ${S.fundActs ? 'open' : ''}><summary>Record money in or out</summary><div class="stack">${list.map(([l, form, pre]) => btn(l, 'addEntry', { form, preset: JSON.stringify(pre) }, 'ghost')).join('')}</div></details>`;
}
function statementCard(f, st, F) {
  const rows = st.rows.slice().reverse(); const shown = rows.slice(0, F.limit);
  const head = `${row(`Opening balance${F.from ? ` (${short(F.from)})` : ''}`, mSigned(st.opening))}${row('Money in', m(st.received))}${row('Money out', m(st.paid))}${row(`Closing balance${F.to ? ` (${short(F.to)})` : ''}`, mSigned(st.closing), 'total')}`;
  const list = shown.map((r) => `<details class="fund-row ${r.future ? 'future' : ''}"><summary><span class="fd"><b>${esc(short(r.date))}</b>${r.future ? ' <small class="warn">not yet</small>' : ''}<span class="fdesc">${esc(r.desc)}${r.corrected ? ' <small>(corrected)</small>' : ''}</span></span><span class="fa ${r.in ? 'in' : 'out'}">${r.in ? '+' : '−'}${esc(num(r.in || r.out))}</span><small class="fbal">${esc(num(r.running))}</small></summary><div class="fdet">${row('Date', esc(niceDate(r.date)))}${r.ref ? row('Reference', esc(r.ref)) : ''}${row(r.in ? 'Received' : 'Paid', m(r.in || r.out))}${row('Balance after', mSigned(r.running))}${r.txn ? entryTools(r.txn) : ''}</div></details>`).join('');
  return card('Statement', `${head}${rows.length ? `<div class="fund-list">${list}</div>${rows.length > shown.length ? `<div class="actions">${btn(`Show more (${rows.length - shown.length} older)`, 'fundMore', {}, 'ghost')}</div>` : ''}` : empty('No money moved in this period.')}<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Statement PDF', 'pdfFund', { id: f.id }, 'ghost')}</div>${pdfCard()}`);
}
ACT.pdfFund = safe(async (e) => {
  const f = fundsById(S.engine, e.dataset.id); const F = S.fundF; const st = accountStatement(S.engine, f.code, { from: F.from || null, to: F.to || null, today: today() });
  const last = S.lists.fundChecks(f.id).slice(-1)[0]; await preparePdf(accountDoc({ name: f.name, statement: st, today: today(), counted: last ? { counted: last.counted, difference: last.difference } : null }, business()), { size: 'A4' });
});

// ---- counting or checking outside the app ----
function checkCard(f, F, book) {
  const W = FUND_WORDS[f.kind]; const C = F.check; const pm = parseMoney(C.counted); const counted = pm.ok ? pm.cents : null; const res = counted === null ? null : checkFund(S.engine, f, { date: C.date, counted });
  const past = S.lists.fundChecks(f.id).slice().reverse().slice(0, 5);
  let body = `${note(W.hint)}<div class="two"><label>Date<input type="date" data-chg="fundCheckSet" data-k="date" value="${esc(C.date)}"></label><label>${W.counted}<input inputmode="decimal" id="fund-counted" data-chg="fundCheckSet" data-k="counted" value="${esc(C.counted)}" placeholder="0.00" autocomplete="off"></label></div>`;
  if (res) {
    body += `${row('Your books say', mSigned(res.book))}${row(`${W.source[0].toUpperCase()}${W.source.slice(1)}`, mSigned(res.counted))}${row(res.difference === 0 ? 'They agree' : res.difference > 0 ? 'More than your books say' : 'Less than your books say', mSigned(res.difference), 'total')}`;
    if (res.later_entries) body += note(`Entries dated after ${short(C.date)} change the balance by ${num(Math.abs(res.later_entries))}. The comparison is as at ${short(C.date)}.`);
    body += `<div class="actions">${btn('Save this check', 'saveFundCheck', { id: f.id }, 'primary')}</div>`;
    if (res.difference !== 0) body += differenceHelp(f, res);
  }
  if (past.length) body += `<h4>Earlier checks</h4>${past.map((c) => `<div class="row"><span>${esc(short(c.date))} <small>${esc(c.source)}${c.note ? ` · ${esc(c.note)}` : ''}</small></span><b>${c.difference === 0 ? '<span class="ok">agreed</span>' : mSigned(c.difference)}</b></div>`).join('')}${note('A saved check is a record of what you found. It never changes the balance in your books.')}`;
  return card('Check against what you actually have', body);
}
// A difference is never hidden or smoothed over. Cash over or short is recorded through the approved cash count (it asks for your approval and stays in the history); for the bank and Juice the usual causes are
// listed as entries to make, because the app has no way to change a bank or Juice balance except by recording what really happened.
function differenceHelp(f, res) {
  if (f.kind === 'cash') return `${note('The difference is money that is in the till but not in the books (or the other way round). Recording it needs your approval and it stays visible in the history as cash over or short.', 'warn')}<div class="actions">${btn('Record the cash count', 'addEntry', { form: 'cash_count', preset: JSON.stringify({ date: res.date, counted: String((res.counted / 100).toFixed(2)) }) }, 'ghost')}</div>`;
  const causes = f.kind === 'bank' ? [['A deposit or payment not entered yet', 'cash_to_bank'], ['A bank charge or interest', 'bank_item'], ['A cheque that has now cleared', 'cheque_cleared']] : [['A transfer not entered yet', 'juice_to_bank'], ['A fee charged by Juice', 'juice_to_bank']];
  return `${note('Look for the usual causes first. Each one is entered as the real event it was, so the books keep a true record.', 'warn')}<div class="stack">${causes.filter(([, form]) => form).map(([l, form]) => btn(l, 'addEntry', { form, preset: '{}' }, 'quiet')).join('')}</div>${note('There is no way to change this balance just to make it match. If the difference stays after you have looked, save the check as it is and ask your accountant.')}`;
}
ACT.fundCheckSet = (el) => { const C = S.fundF.check; C[el.dataset.k] = el.value; S.render(); const f = document.getElementById('fund-counted'); if (f && el.dataset.k === 'counted') { f.focus(); const v = f.value; f.setSelectionRange(v.length, v.length); } };
ACT.saveFundCheck = safe(async (e) => {
  const f = fundsById(S.engine, e.dataset.id); const C = S.fundF.check; const pm = parseMoney(C.counted); if (!pm.ok) throw new Error('Enter the amount you found, such as 1250 or 1250.50.'); const counted = pm.cents; const res = checkFund(S.engine, f, { date: C.date, counted });
  await S.lists.addFundCheck(f.id, { date: C.date, counted, book: res.book, difference: res.difference, source: FUND_WORDS[f.kind].source, saved_at: new Date().toISOString() }); S.fundF.check = { date: today(), counted: '' }; toast('Check saved. Your books were not changed.'); S.render();
});

__exports.moneyList = moneyList;
__exports.otherList = otherList;
__exports.fundScreen = fundScreen;
};
__defs["ui/screens_main.mjs"] = function (__exports) {
// Home, weekly, accounts, reports and the New Transaction forms.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, back, toast, today, newId, niceDate, safe } = __r("ui/state.mjs");
const { FORMS } = __r("app/ops.mjs");
const { fundsAccounts } = __r("app/funds.mjs");
const { supplierScreen } = __r("ui/screens_supplier.mjs");
const { moneyList, otherList, fundScreen } = __r("ui/screens_funds.mjs");
const V = __r("app/views.mjs");
const { unsavedFigures } = __r("ui/screens_week.mjs");
const { parseMoney, parseKg, niceMonth, kg: kgText, pct } = __r("app/fmt.mjs");
const { lineAmount, centsToString } = __r("engine/money.mjs");
const { addDays } = __r("engine/dates.mjs");
const { entryTools, entryPanels, linesTable } = __r("ui/screens_week.mjs");
const { customerScreen, statementCard, manageScreen, netCard, unpaidCard } = __r("ui/screens_customer.mjs");

const tenths = (t) => (t === null || t === undefined ? '-' : `${t < 0 ? '-' : ''}${Math.trunc(Math.abs(t) / 10)}.${Math.abs(t) % 10}%`);
const activated = () => { const r = S.mc.run(); return !!r && r.status === 'activated'; };

function home() {
  const E = S.engine; const h = V.homeView(E, S.wk.activeMonday()); const run = S.mc.run(); let out = `<header class="top"><div><h1>${esc(S.lists.business().name || 'DS Beef')}</h1><small>${esc(S.lists.business().company || 'Accounts (test)')}</small></div></header>`;
  if (!run || run.status !== 'activated') out += card('Opening balances', `${note(run && run.status === 'activating' ? 'Activation was interrupted. Open the Migration Centre to finish it.' : 'The opening position has not been set up yet. This test version holds invented data only.')}${btn('Open the Migration Centre', 'go', { tab: 'more', screen: 'migration' }, 'ghost')}`, 'accent');
  out += unsavedFigures();
  const bk = S.bm.reminderDue(today()); const cur = S.bm.currency(); if (bk && bk.due && !S.reminderHidden && cur.state !== 'verified_current') out += card('Backup', `${note(cur.state === 'none' ? 'No backup has been made yet.' : cur.state === 'outdated' ? `Your last backup is out of date: ${esc(S.bm.describeOutdated(cur.verified || cur.latest))}` : cur.state === 'save_it' ? 'A backup was made but not saved yet.' : 'A backup was saved but not checked yet.')}${btn('Backup now', 'go', { tab: 'more', screen: 'backup' }, 'ghost')} ${btn('Later', 'hideReminder', {}, 'quiet')}`);
  { const fs = fundsAccounts(E); const bankIds = fs.filter((f) => f.kind === 'bank').map((f) => f.id); const target = { 'Cash in the till': 'cash', Bank: bankIds.length === 1 ? bankIds[0] : '', 'Juice funds': 'juice', 'Cheques not yet cleared': 'cheques' };
    out += `<div class="tiles">${[['Cash in the till', h.funds.cash], ['Bank', h.funds.banks.reduce((s, b) => s + b.balance, 0)], ['Juice funds', h.funds.juice], ['Cheques not yet cleared', h.funds.cheques_awaiting]].map(([l, v]) => target[l] ? `<button class="tile" data-act="openFundHome" data-id="${target[l]}" aria-label="${l}: open the statement"><span>${l}</span>${mSigned(v)}</button>` : `<button class="tile" data-act="openMoney" aria-label="${l}: open the money accounts"><span>${l}</span>${mSigned(v)}</button>`).join('')}</div>`; }
  out += row('Money in total', mSigned(h.funds.total), 'total');
  if (activated()) out += `<div class="actions">${btn('Weekly Data Entry', 'openWeek', { monday: h.monday }, 'primary')}</div>`;
  const w = h.week; out += card(`Profit this week so far${w.provisional ? ' (provisional)' : ''}`, `${row('Sales', m(w.revenue))}${row('Cost of sales', m(w.cost_of_sales))}${row('Gross profit', mSigned(w.gross_profit), 'total')}${note('Profit is not the same as cash. Money owed, stock and loans make the two differ.')}${btn('Review the week', 'openStep', { monday: h.monday, step: 'review' }, 'ghost')}`);
  out += card('Owed and stock', `${row('Customers owe you', m(h.owed_by_customers))}${row('You owe suppliers', m(h.owed_to_suppliers))}${row('Stock (counted)', m(h.stock))}`);
  if (h.warnings.length) out += card('Look at', `<ul class="warn">${h.warnings.map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul>`);
  if (!E.allJournals().length) out += empty('Nothing has been entered yet. Tap New transaction to start.');
  return out;
}
ACT.hideReminder = async () => { S.reminderHidden = true; await S.bm.reminderShown(today()); S.render(); };
ACT.go = (e) => go(e.dataset.tab, e.dataset.screen || null, e.dataset.p ? JSON.parse(e.dataset.p) : {});

// ---------- accounts ----------
function accounts() {
  const r = S.route; if (r.screen === 'party') return partyScreen(r.p.id, r.p.kind); if (r.screen === 'manage') return manageScreen(); if (r.screen === 'fund') return fundScreen(r.p.id); const E = S.engine; const kind = S.acct;
  const segs = `<div class="seg"><button class="${kind === 'money' ? 'on' : ''}" data-act="acctKind" data-kind="money">Money</button><button class="${kind === 'customer' ? 'on' : ''}" data-act="acctKind" data-kind="customer">Customers</button><button class="${kind === 'supplier' ? 'on' : ''}" data-act="acctKind" data-kind="supplier">Suppliers</button><button class="${kind === 'other' ? 'on' : ''}" data-act="acctKind" data-kind="other">Other</button></div>`;
  if (kind === 'money') return `<header class="top"><h1>Accounts</h1></header>${segs}${moneyList()}`;
  if (kind === 'other') return `<header class="top"><h1>Accounts</h1></header>${segs}${otherList()}`;
  const list = V.partyList(E, kind);
  let out = `<header class="top"><h1>Accounts</h1></header>${segs}`;
  const az = E.parties.list().find((p) => /azad/i.test(p.name) && p.kinds.length > 1); if (az) { out += netCard(V.partyNet(E, az.id), true); }
  const soc = E.parties.list().find((p) => /socovia/i.test(p.name)); if (soc && kind === 'supplier') { const dad = E.parties.list().find((p) => /dadai/i.test(p.name)); const s = V.soconiaView(E, soc.id, dad && dad.id); out += card('Socovia (with Dadai)', `${row('Owed to Socovia', m(s.socovia_payable))}${row('Dadai purchases not yet confirmed', m(s.dadai_purchases_pending))}${row('Dadai sales not yet confirmed', m(s.dadai_sales_pending))}${row('Expected to pay', m(s.combined), 'total')}${btn('Confirm from a statement', 'openForm', { form: 'socovia_confirm' }, 'ghost')}`); }
  if (kind === 'supplier' && list.length) { const ss = V.supplierSummary(E); out += `<div class="row total"><span>Total owed to suppliers</span><b>${m(ss.list_total)}</b></div>${ss.special ? note('The Socovia expectation above is a way of looking at some of these same amounts. It is not added to this total.') : ''}`; }
  out += list.length ? list.map((p) => `<button class="item" data-act="openParty" data-id="${p.id}" data-kind="${kind}"><div><b>${esc(p.name)}</b>${p.both ? '<small>customer and supplier</small>' : ''}</div><div class="r">${m(p.balance)}<small>${kind === 'customer' ? 'owes you' : 'you owe'}</small></div></button>`).join('') : empty(`No ${kind}s yet.`);
  out += `<div class="actions">${btn(`Add a ${kind}`, 'addParty', { kind }, 'ghost')} ${btn('Cuts and lists', 'manage', {}, 'quiet')}</div>`; return out;
}
ACT.acctKind = (e) => { S.acct = e.dataset.kind; S.render(); };
ACT.openMoney = () => { S.acct = 'money'; go('accounts'); };
ACT.addParty = (e) => go('accounts', 'addparty', { kind: e.dataset.kind });
function addPartyScreen() { const k = S.route.p.kind; return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Add a ${k}</h1></header><section class="card"><label>Name<input id="pname" type="text" autocomplete="off" enterkeyhint="done"></label>${k === 'customer' ? '' : ''}${note('Azad is set up as both customer and supplier automatically.')}${btn('Add', 'saveParty', { kind: k }, 'primary')}</section>`; }
ACT.saveParty = safe(async (e) => { const name = document.getElementById('pname').value; const p = await S.ops.createParty({ name, kinds: [e.dataset.kind] }); toast(`${p.name} added`); S.back.pop(); S.route = { tab: 'accounts', screen: null, p: {} }; S.render(); });
function partyScreen(id, kind) {
  if (kind === 'customer') return customerScreen(id);
  if (kind === 'supplier') return supplierScreen(id);
  const E = S.engine; const d = V.partyDetail(E, id, kind); const acct = S.ops.accountItems(id, kind); let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(d.name)}</h1><small>${kind === 'customer' ? 'Customer' : 'Supplier'}</small></header>`;
  out += card('', `${row(kind === 'customer' ? 'Owes you' : 'You owe', mSigned(d.balance), 'total')}${btn(kind === 'customer' ? 'Money received' : 'Pay', 'openForm', { form: kind === 'customer' ? 'customer_payment' : 'supplier_payment', preset: JSON.stringify({ [kind]: id }) }, 'primary')}`);
  if (kind === 'supplier') {
    const invs = S.ops.invoiceList(id); const wait = S.ops.waiting(id);
    out += card('Supplier invoices', `${invs.length ? invs.map((i) => `<div class="inv">${row(`<b>${esc(i.number)}</b> <small>${esc(niceDate(i.entered))}</small>`, m(i.balance))}<small>Recorded ${esc(rs(i.gross))} before credit notes${i.credits ? `; credit notes already recorded ${esc(rs(i.credits))}, taken off once` : ''}</small>${i.differences.map((d) => `<p class="note warn">${esc(d.purchase_ref)}: the invoice differs from the recorded delivery by ${esc(rs(d.difference, { sign: true }))}.</p>${btn('Accept the difference', 'acceptDiff', { inv: i.id, root: d.purchase_root, amt: d.difference }, 'ghost')}`).join('')}</div>`).join('') : empty('No invoices entered yet.')}${wait.length ? note(`${wait.length} delivery(ies) still waiting for the supplier invoice, so their cost may change.`) : ''}${btn('Enter an invoice', 'openForm', { form: 'supplier_invoice', preset: JSON.stringify({ supplier: id }) }, 'primary')}`);
  }
  out += netCard(V.partyNet(E, id), false); out += unpaidCard(acct);
  out += statementCard(d, id, kind);
  return out;
}
ACT.showPosting = (e) => go(S.route.tab, 'posting', { line: e.dataset.line });
const STATUS_TEXT = { posted: 'Current', voided: 'Cancelled', superseded: 'Replaced by a later version' };
function postingScreen() {
  const t = S.engine.reports.trace(S.route.p.line); const d = S.ops.describe(t.txn.id); const tx = S.engine.txn(t.txn.id); const js = S.engine.journalsOf(t.txn.id); const items = (tx.detail && tx.detail.items) || [];
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(d.label)}</h1><small>${esc(niceDate(d.date))}${d.party_name ? ` · ${esc(d.party_name)}` : ''}</small></header>${entryPanels()}`;
  out += card('', `${row('Amount', m(d.amount), 'total')}${row('Reference', esc(d.ref || ''))}${row('Status', esc(STATUS_TEXT[d.status] || d.status))}${d.version > 1 ? row('Version', String(d.version)) : ''}${items.length ? linesTable(items.map((x) => ({ category: x.category, cut: x.cut, grams: x.grams, rate: x.rate, amount: x.net, description: x.description }))) : ''}${d.status === 'posted' ? (d.editable ? entryTools(d.id) : `<div class="tools">${btn('History', 'historyShow', { id: d.id }, 'quiet small')}</div>`) : `<div class="tools">${btn('History', 'historyShow', { id: d.id }, 'quiet small')}</div>`}`);
  out += `<details class="card"><summary>Advanced: what was entered and the accounting postings</summary><pre class="json">${esc(JSON.stringify(t.txn.input, null, 1))}</pre>${js.map((j) => `<p class="note"><b>${esc(j.ref)}</b> ${niceDate(j.date)} ${esc(j.memo || '')}</p><table class="grid">${S.engine.linesOf(j.id).map((l) => `<tr><td>${esc(l.account)}</td><td>${l.debit ? rs(l.debit) : ''}</td><td>${l.credit ? rs(l.credit) : ''}</td></tr>`).join('')}</table>`).join('')}</details>`;
  return out;
}

// ---------- reports ----------
function chooser() {
  const groups = {}; for (const [id, f] of Object.entries(FORMS)) (groups[f.group] = groups[f.group] || []).push([id, f]);
  const order = ['Takings', 'Sales', 'Purchases', 'Cash and bank', 'Juice', 'Expenses', 'Stock', 'Azad', 'Socovia', 'Customer-owned stock', 'Director', 'Loans, equipment, VAT'];
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>New transaction</h1></header>${order.filter((g) => groups[g]).map((g) => `<h2 class="sub">${esc(g)}</h2>${groups[g].map(([id, f]) => `<button class="item big" data-act="openForm" data-form="${id}"><b>${esc(f.title)}</b></button>`).join('')}`).join('')}`;
}
ACT.newTx = () => go(S.route.tab, 'chooser', {});
ACT.openForm = (e) => { const id = e.dataset.form; const preset = e.dataset.preset ? JSON.parse(e.dataset.preset) : {}; const draft = S.drafts && S.drafts[id]; const values = { ...defaults(id), ...(draft && !e.dataset.preset ? draft : {}), ...preset }; S.form = { id, values, errors: {}, intent: newId(), status: 'idle', message: '', confirm: [] }; go(S.route.tab === 'home' || S.route.tab ? S.route.tab : 'home', 'form', { id }); };
function defaults(id) { const f = FORMS[id]; const v = {}; for (const fd of f.fields) { if (fd.default === 'today') v[fd.id] = today(); else if (fd.default === 'thisMonth') v[fd.id] = today().slice(0, 7); else if (fd.default !== undefined) v[fd.id] = fd.default; if (fd.type === 'lines') v[fd.id] = [{ category: 'beef', cut: '', kg: '', rate: '', amount: '' }]; } return v; }
// A date is a date of the transaction itself, never the week being looked at. A date outside the week being worked on, or after today, is allowed but is said out loud before it is saved.
const dateWarning = (val) => {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return ''; const t = today(); if (val > t) return note(`This date is after today (${niceDate(t)}). The entry is dated ${niceDate(val)} and counts from that day. Check it is not a typing slip.`, 'warn');
  const mon = S.wk && S.wk.activeMonday ? S.wk.activeMonday() : null; if (mon && (val < mon || val > addDays(mon, 6))) return note(`This date is outside the week you are working on (${niceDate(mon)} to ${niceDate(addDays(mon, 6))}). It will be recorded on ${niceDate(val)}, in the week that date belongs to.`, 'warn');
  return '';
};
// What an invoice amount means, shown under the box it is typed in. It is updated in place while typing: the screen is not redrawn, so the cursor, keyboard and scroll position stay where they are.
const invCalc = (w, typed, net) => { const t = typed === '' ? null : parseMoney(typed); if (!(t === null || t.ok)) return ''; const gross = t === null ? w.amount : (net ? t.cents + w.credits : t.cents); return `<p class="sum">Recorded as ${esc(rs(gross))} before credit notes${w.credits ? `; credit note ${esc(rs(w.credits))} taken off once; to pay ${esc(rs(gross - w.credits))}` : ''}</p>`; };
function refreshInvCalc(el) { const F = S.form; const v = F.values; const w = S.ops.waiting(v.supplier).find((x) => x.txn === el.dataset.map); if (!w) return; const html = invCalc(w, (v.inv_amt || {})[w.txn] ?? '', v.net_choice === 'net'); const nxt = el.nextElementSibling; if (nxt && nxt.classList && nxt.classList.contains('sum')) { if (html) nxt.outerHTML = html; else nxt.remove(); } else if (html) el.insertAdjacentHTML('afterend', html); }
function formScreen() {
  const F = S.form; if (!F) return empty('Choose a transaction.'); const def = FORMS[F.id]; const v = F.values; const e = F.errors;
  const visible = (fd) => { if (fd.when && !fd.when(v, S.ops)) return false; if (!fd.showIf) return true; const [k, want] = fd.showIf.split('='); return want ? v[k] === want : !!v[k]; };
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${F.edit ? 'Edit: ' : ''}${esc(def.title)}</h1></header>`; if (F.edit) out += note('You are correcting a saved entry. The figures change to match, and the earlier version stays in its history.', 'warn'); else if (def.help) out += note(def.help);
  out += '<form class="card form" data-form>';
  for (const fd of def.fields) { if (!visible(fd)) continue; const err = e[fd.id] ? `<span class="err">${esc(e[fd.id])}</span>` : ''; const val = v[fd.id] ?? '';
    if (fd.type === 'money' || fd.type === 'kg') out += `<label>${esc(fd.label)}${fd.required ? '' : ' <small>(optional)</small>'}<input data-f="${fd.id}" inputmode="decimal" autocomplete="off" value="${esc(val)}" placeholder="${fd.type === 'money' ? '0.00' : '0.000'}"></label>${err}`;
    else if (fd.type === 'date') out += `<label>${esc(fd.label)}<input data-f="${fd.id}" type="date" value="${esc(val)}"></label>${err}${F.edit ? '' : dateWarning(val)}`;
    else if (fd.type === 'text') out += `<label>${esc(fd.label)}${fd.required ? '' : ' <small>(optional)</small>'}<input data-f="${fd.id}" type="text" autocomplete="off" value="${esc(val)}"></label>${err}`;
    else if (fd.type === 'choice') out += `<label>${esc(fd.label)}<select data-f="${fd.id}">${fd.options.map((o) => `<option value="${esc(o.value)}" ${String(val) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>${err}`;
    else if (fd.type === 'customer' || fd.type === 'supplier') { const ps = S.ops.parties(fd.type); out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Choose…</option>${ps.map((p) => `<option value="${p.id}" ${val === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>${err}${ps.length ? '' : note(`No ${fd.type}s yet. Add one under Accounts.`)}`; }
    else if (fd.type === 'expense_account') out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Choose…</option>${S.ops.expenseAccounts().map((a) => `<option value="${a.value}" ${val === a.value ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}</select></label>${err}`;
    else if (fd.type === 'month') out += `<label>${esc(fd.label)}<input data-f="${fd.id}" type="month" value="${esc(val)}"></label>${err}`;
    else if (fd.type === 'cheque') { const xs = S.ops.awaitingCheques(); out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Choose…</option>${xs.map((x) => `<option value="${esc(x.id)}" ${val === x.id ? 'selected' : ''}>${esc([x.customer, x.ref ? `cheque ${x.ref}` : 'cheque', `${rs(x.amount)}`, `received ${niceDate(x.received)}`].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>${err}${xs.length ? '' : note('No cheques are waiting to clear.')}`; }
    else if (fd.type === 'loan' || fd.type === 'asset') { const xs = fd.type === 'loan' ? S.ops.loans().map((l) => ({ id: l.id, label: `${l.lender}: ${rs(l.outstanding)} still to repay` })) : S.ops.assets().map((a) => ({ id: a.id, label: `${a.name}: worth ${rs(a.book_value)} now` })); out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Choose…</option>${xs.map((x) => `<option value="${esc(x.id)}" ${val === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>${err}${xs.length ? '' : note(fd.type === 'loan' ? 'No loan yet. Record "Loan received" first.' : 'No equipment yet. Record "Equipment bought" first.')}`; }
    else if (fd.type === 'approve') out += `<label class="check"><input type="checkbox" data-f="${fd.id}" ${val === true ? 'checked' : ''}> ${esc(fd.label)}</label>${err}`;
    else if (fd.type === 'apply_to') { const party = v[fd.of]; const ai = party ? S.ops.accountItems(party, fd.of) : { items: [] }; out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Oldest first (recommended)</option>${val && !ai.items.some((i) => i.id === val) ? `<option value="${esc(val)}" selected>The item it is applied to now</option>` : ''}${ai.items.map((i) => `<option value="${esc(i.id)}" ${val === i.id ? 'selected' : ''}>${esc(i.ref || i.type)} · ${esc(rs(i.open))}</option>`).join('')}</select></label>${err}`; }
    else if (fd.type === 'offals_entitlement') { const sup = v[fd.of]; const ps = sup ? S.ops.offalsPending(sup) : []; out += `<label>${esc(fd.label)} <small>(optional)</small><select data-f="${fd.id}"><option value="">Other offals owed (not from a carcass)</option>${ps.map((e) => `<option value="${esc(e.id)}" ${val === e.id ? 'selected' : ''}>${esc(niceDate(e.date))} ${esc(e.ref)} · offals ${esc(rs(e.value))}${e.status === 'deducted' ? ' (already taken off)' : ''}</option>`).join('')}</select></label>${ps.length ? note('Choose the carcass the credit note is for. Offals already taken off the bill are not taken off again.') : ''}${err}`; }
    else if (fd.type === 'open_item') { const party = v[fd.of]; const items = party ? S.ops.openItems(party, fd.of) : []; out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">${fd.required ? 'Choose…' : 'None (general credit)'}</option>${items.map((i) => `<option value="${i.id}" ${val === i.id ? 'selected' : ''}>${esc(i.ref || i.type)} · ${esc(rs(i.open))}</option>`).join('')}</select></label>${err}`; }
    else if (fd.type === 'open_items') { const kindOf = fd.of === 'dadai_sales' ? 'customer' : 'supplier'; const pid = S.ops.partyId('dadai'); const items = pid ? S.ops.openItems(pid, kindOf) : []; const sel = v[fd.id] || []; out += `<fieldset><legend>${esc(fd.label)}</legend>${items.length ? items.map((i) => `<label class="check"><input type="checkbox" data-f="${fd.id}" data-v="${esc(i.id)}" ${sel.includes(i.id) ? 'checked' : ''}> ${esc(i.ref || i.type)} · ${esc(rs(i.open))}</label>`).join('') : '<small>Nothing waiting for confirmation.</small>'}</fieldset>`; }
    else if (fd.type === 'invoice_deliveries') { const ws = S.ops.waiting(v.supplier); const sel = v.purchases || []; const net = v.net_choice === 'net'; out += `<fieldset><legend>${esc(fd.label)}</legend>${ws.length ? ws.map((w, i) => { const on = sel.includes(w.txn); const typed = (v.inv_amt || {})[w.txn] ?? ''; const calc = on ? invCalc(w, typed, net) : ''; return `<label class="check"><input type="checkbox" data-f="purchases" data-v="${esc(w.txn)}" ${on ? 'checked' : ''}> ${esc(w.ref || 'Delivery')} · ${esc(niceDate(w.delivery_date))} · recorded ${esc(rs(w.amount))}${w.credits ? ` · credit note ${esc(rs(w.credits))} already recorded` : ''}</label>${on ? `<input id="ia-${i}" data-f="inv_amt" data-map="${esc(w.txn)}" inputmode="decimal" autocomplete="off" placeholder="Amount printed on the invoice (empty = ${esc(rs(w.amount))})" value="${esc(typed)}">${calc}` : ''}`; }).join('') : '<small>No deliveries from this supplier are waiting for an invoice.</small>'}</fieldset>${err}`; }
    else if (fd.type === 'lot') { const lots = S.engine.store.all('custody_lots').filter((l) => S.engine.custodyHeld(l.id) > 0).map((l) => ({ id: l.id, held: S.engine.custodyHeld(l.id), party: l.customer, cut: l.cut })); out += `<label>${esc(fd.label)}<select data-f="${fd.id}"><option value="">Choose…</option>${lots.map((l) => `<option value="${esc(l.id)}" ${val === l.id ? 'selected' : ''}>${esc((S.engine.party(l.party) || {}).name || '')} · ${esc(l.cut || 'stock')} · ${kgText(l.held)} held</option>`).join('')}</select></label>${err}`; }
    else if (fd.type === 'lines') { const ls = v.lines || []; let total = 0; out += `<fieldset><legend>${esc(fd.label)}</legend>${ls.map((l, i) => { const g = parseKg(l.kg); const r = parseMoney(l.rate); const typed = String(l.amount ?? '').trim() !== ''; const pa = typed ? parseMoney(l.amount) : null; let calc = null; if (g.ok && r.ok && g.grams > 0) calc = lineAmount(g.grams, r.cents); const a = pa && pa.ok ? pa.cents : calc; if (a) total += a;
      const cuts = S.lists.cuts(l.category || 'beef'); const known = cuts.includes(l.cut) ? l.cut : (l.cut ? '' : ''); const extra = l.cut && !cuts.includes(l.cut) && !l._other ? [l.cut] : [];
      return `<div class="line cut"><select data-f="lines" data-i="${i}" data-k="category" aria-label="Category">${fd.categories.map((c) => `<option value="${c.value}" ${l.category === c.value ? 'selected' : ''}>${c.label}</option>`).join('')}</select><select data-f="lines" data-i="${i}" data-k="cut_sel" aria-label="Product / Cut"><option value="">Product / Cut…</option>${[...cuts, ...extra].map((c) => `<option ${(l.cut === c && !l._other) ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__new__" ${l._other ? 'selected' : ''}>+ Add new cut…</option></select>${l._other ? `<input class="wide" data-f="lines" data-i="${i}" data-k="cut" placeholder="Name of the new cut" value="${esc(l.cut || '')}">` : ''}<input data-f="lines" data-i="${i}" data-k="kg" inputmode="decimal" placeholder="Qty kg" value="${esc(l.kg)}"><input data-f="lines" data-i="${i}" data-k="rate" inputmode="decimal" placeholder="Rate" value="${esc(l.rate)}"><input data-f="lines" data-i="${i}" data-k="amount" inputmode="decimal" placeholder="${calc !== null && !typed ? esc(centsToString(calc)) : 'Amount'}" value="${esc(l.amount ?? '')}" aria-label="Amount">${ls.length > 1 ? `<button class="x" data-act="rmLine" data-i="${i}" aria-label="Remove line">×</button>` : ''}</div>`; }).join('')}<button class="btn quiet" data-act="addLine">+ Add a line</button><p class="sum">Total ${m(total)}</p></fieldset>${err}`; }
  }
  if (F.edit) out += `<label>Reason for the correction <small>(optional)</small><input data-f="edit_reason" type="text" autocomplete="off" value="${esc(F.values.edit_reason || '')}"></label>`;
  out += '</form>';
  if (F.status === 'needs_confirmation') out += card('Below zero', `${note(esc(F.message))}${btn('Yes, record it anyway', 'confirmFunds', {}, 'primary')} ${btn('No, go back', 'dismiss', {}, 'quiet')}`, 'accent');
  if (F.status === 'refused') out += card('Not saved', `${note(esc(F.message), 'warn')}`);
  if (F.status === 'saved') return savedScreen(def);
  out += `<div class="actions sticky">${btn(F.status === 'saving' ? 'Saving…' : 'Save', 'saveForm', {}, `primary ${F.status === 'saving' ? 'disabled' : ''}`)}</div>`; return out;
}
const sumLine = (x) => (x.action === 'same' ? `${x.label}: already saved, left as it is (${rs(x.to)})` : x.action === 'change' ? `${x.label}: changed from ${rs(x.from)} to ${rs(x.to)}` : x.action === 'cancel' ? `${x.label}: removed` : `${x.label}: added ${rs(x.to)}`);
function savedScreen(def) { const F = S.form; return `<header class="top"><h1>Saved</h1></header>${card('', `<p class="ok">✓ ${esc(def.title)} ${F.edit ? 'corrected' : 'saved'}.</p>${F.nothing_changed ? note('Nothing needed changing: it was already saved exactly like this.') : ''}${(F.summary || []).length > 1 || (F.summary || []).some((x) => x.action === 'same') ? `<ul class="checks">${F.summary.map((x) => `<li>${esc(sumLine(x))}</li>`).join('')}</ul>` : ''}${(F.info || []).map((x) => note(esc(x), 'ok')).join('')}${(F.warnings || []).map((w) => note(esc(w.message || w.code), 'warn')).join('')}${btn('Undo', 'undoSave', {}, 'ghost')} ${btn('Another one', 'again', {}, 'primary')} ${btn('Done', 'done', {}, 'quiet')}`)}`; }
const setVal = (el) => { const F = S.form; if (!F || F.status === 'saving') return; const id = el.dataset.f; const prior = F.status; if (id === 'lines') { const i = Number(el.dataset.i); const k = el.dataset.k; F.values.lines = F.values.lines.map((l, j) => { if (j !== i) return l; if (k === 'cut_sel') return el.value === '__new__' ? { ...l, _other: true, cut: '' } : { ...l, _other: false, cut: el.value }; if (k === 'category') return { ...l, category: el.value, cut: '', _other: false }; return { ...l, [k]: el.value }; }); } else if (el.dataset.map !== undefined) { F.values[id] = { ...(F.values[id] || {}), [el.dataset.map]: el.value }; } else if (el.type === 'checkbox' && el.dataset.v !== undefined) { const set = new Set(F.values[id] || []); if (el.checked) set.add(el.dataset.v); else set.delete(el.dataset.v); F.values[id] = [...set]; } else if (el.type === 'checkbox') F.values[id] = el.checked; else { F.values[id] = el.value; if (id === 'supplier' && F.id === 'supplier_invoice') { F.values.purchases = []; F.values.inv_amt = {}; } }
  if (prior !== 'idle') { F.intent = newId(); F.status = 'idle'; F.message = ''; } if (!F.edit) { S.drafts = S.drafts || {}; S.drafts[F.id] = F.values; } F.errors[id] && delete F.errors[id]; return true; };
// Typing in a box never redraws the screen under the finger when it can be avoided. A box in a list of rows (the invoice amounts, the lines of a sale) is found again by its OWN row after any redraw, never by "the first box of that kind".
const keyOf = (el) => (el.id ? `#${CSS.escape(el.id)}` : `[data-f="${CSS.escape(el.dataset.f || '')}"]${el.dataset.i !== undefined ? `[data-i="${CSS.escape(el.dataset.i)}"]` : ''}${el.dataset.k !== undefined ? `[data-k="${CSS.escape(el.dataset.k)}"]` : ''}${el.dataset.map !== undefined ? `[data-map="${CSS.escape(el.dataset.map)}"]` : ''}`);
const onFormInput = (el) => {
  setVal(el); const typing = el.tagName === 'INPUT' && !['checkbox', 'radio', 'date'].includes(el.type);
  if (typing && el.dataset.f === 'inv_amt') { refreshInvCalc(el); return; }
  const sum = el.dataset.f === 'lines' || el.dataset.f === 'inv_amt';
  if (sum || el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'date') {
    const key = keyOf(el); const start = typing ? el.selectionStart : null; const end = typing ? el.selectionEnd : null; const y = window.scrollY; S.refocusing = true; S.render(); const again = document.querySelector(key);
    if (again && again.tagName === 'INPUT' && again.type !== 'checkbox' && again.type !== 'date') { again.focus({ preventScroll: true }); try { const n = again.value.length; again.setSelectionRange(start === null ? n : Math.min(start, n), end === null ? n : Math.min(end, n)); } catch { /* not a text field */ } }
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y); setTimeout(() => { S.refocusing = false; }, 400);
  }
};
ACT.acceptDiff = safe(async (e) => { const amt = Number(e.dataset.amt); if (!confirm(`Accept the difference of ${rs(amt, { sign: true })}? It is posted to the purchase, dated on the delivery, with your approval recorded. The invoice is then taken as correct.`)) return; await S.ops.acceptDifference({ invoice: e.dataset.inv, purchase_root: e.dataset.root }); toast('Difference accepted'); S.render(); });
ACT.addLine = () => { S.form.values.lines = [...S.form.values.lines, { category: 'beef', cut: '', kg: '', rate: '', amount: '' }]; S.render(); };
ACT.rmLine = (e) => { S.form.values.lines = S.form.values.lines.filter((_, i) => i !== Number(e.dataset.i)); S.render(); };
const submit = safe(async () => { const F = S.form; if (F.status === 'saving') return; F.status = 'saving'; S.render(); let r;
  try { r = F.edit ? await S.ops.edit(F.edit, F.id, F.values, { intent: F.intent, confirm: F.confirm }) : await S.ops.submit(F.id, F.values, { intent: F.intent, confirm: F.confirm }); } catch (e) { F.status = 'idle'; S.render(); throw e; }
  if (r.status === 'invalid') { F.errors = r.errors; F.status = 'idle'; S.render(); return; } if (r.status === 'needs_confirmation') { F.status = 'needs_confirmation'; F.message = r.message; F.needs = r.account; S.render(); return; } if (r.status === 'refused') { F.status = 'refused'; F.message = r.message; S.render(); return; }
  for (const l of F.values.lines || []) if (l.cut && String(l.cut).trim() && !S.lists.cuts(l.category || 'beef').includes(String(l.cut).trim()) && !/^1\/2|^offals?$/i.test(String(l.cut).trim())) await S.lists.add(({ beef: 'beefCuts', lamb: 'lambCuts', chicken: 'chickenCuts' })[l.category || 'beef'] || 'beefCuts', l.cut);
  F.status = 'saved'; F.warnings = r.warnings; F.info = r.info || []; F.txns = r.txns; F.summary = r.summary; F.nothing_changed = r.nothing_changed; F.errors = {}; S.drafts && delete S.drafts[F.id];
  if (F.returnTo) { const lines = (r.summary || []).filter((x) => x.action !== 'same').map(sumLine); toast(F.edit ? 'Corrected. The earlier version is in its history.' : r.nothing_changed ? 'Already saved exactly like this.' : lines.length > 1 ? lines.join(' · ') : 'Saved'); S.form = null; back(); return; }
  S.render(); });
ACT.saveForm = submit;
ACT.confirmFunds = () => { const F = S.form; if (!F.needs) { toast('Cannot tell which balance is affected. Nothing was recorded.', 'err'); return; } F.confirm = [...new Set([...(F.confirm || []), String(F.needs)])]; F.status = 'idle'; return submit(); };
ACT.dismiss = () => { S.form.status = 'idle'; S.form.intent = newId(); S.render(); };
ACT.again = () => { const id = S.form.id; S.form = { id, values: defaults(id), errors: {}, intent: newId(), status: 'idle', message: '', confirm: [] }; S.render(); };
ACT.done = () => { S.form = null; S.back = []; S.route = { tab: 'home', screen: null, p: {} }; S.render(); };
ACT.undoSave = safe(async () => { const F = S.form; for (const t of [...F.txns].reverse()) { await S.engine.void(t, { reason: 'Undone by the owner right after saving' }); F.txns = F.txns.filter((x) => x !== t); } toast('Undone'); F.status = 'idle'; F.intent = newId(); S.render(); });

__exports.onFormInput = onFormInput;
__exports.home = home;
__exports.accounts = accounts;
__exports.addPartyScreen = addPartyScreen;
__exports.postingScreen = postingScreen;
__exports.chooser = chooser;
__exports.formScreen = formScreen;
};
__defs["ui/screens_extra.mjs"] = function (__exports) {
// Things the books could always do but no screen offered (0.7.0, K): regular bills, writing off a bad debt, correcting an opening balance, closing a year.
// A regular bill falling due is a reminder only. It is paid when a payment is recorded, never before.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, toast, today, newId, niceDate, safe } = __r("ui/state.mjs");
const { addDays } = __r("engine/dates.mjs");

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dueDate = (c, ym) => { const [y, mo] = ym.split('-').map(Number); const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return `${ym}-${String(Math.min(Math.max(1, Number(c.day) || 1), last)).padStart(2, '0')}`; };
// Whether this month's bill has been paid: a payment recorded against this regular bill, in this month, that is still standing.
function commitmentStatus(E, c, ym) {
  const paid = E.store.all('source_txns').filter((t) => t.status === 'posted' && (t.rule === 'R24' || t.rule === 'R26' || t.rule === 'R27') && t.input && t.input.commitment === c.id && t.effective_date.slice(0, 7) === ym);
  return { due: dueDate(c, ym), paid: paid.length ? paid.map((t) => ({ txn: t.id, date: t.effective_date, amount: t.input.amount })) : [] };
}

function commitmentsScreen() {
  const E = S.engine; const list = S.lists.commitments(); const t = today(); const ym = t.slice(0, 7); const F = S.comF || (S.comF = { open: false, name: '', amount: '', day: '1', account: '', method: 'bank' });
  const accounts = S.ops.expenseAccounts();
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Regular bills</h1><small>Rent, instalments, licences, insurance</small></header>${note('This is a reminder list. A bill that falls due is not a payment: nothing is recorded, and no money moves, until you record the payment.')}`;
  out += list.length ? list.filter((c) => c.active !== false).map((c) => { const st = commitmentStatus(E, c, ym); const late = !st.paid.length && st.due < t; const soon = !st.paid.length && !late;
    return card(esc(c.name), `${row('Amount', m(c.amount))}${row(`Due each month on day ${esc(String(c.day))}`, esc(niceDate(st.due)))}${st.paid.length ? `<p class="ok">✓ Paid ${esc(niceDate(st.paid[0].date))} (${esc(rs(st.paid.reduce((a, p) => a + p.amount, 0)))})</p>` : `<p class="${late ? 'warn' : ''}">${late ? 'Overdue: not paid yet.' : 'Not paid yet.'}</p>`}<div class="actions">${st.paid.length ? '' : btn('Record the payment', 'payCommitment', { id: c.id }, 'primary')} ${btn('Remove', 'rmCommitment', { id: c.id }, 'quiet')}</div>`, late ? 'accent' : ''); }).join('') : empty('No regular bills yet.');
  out += F.open ? card('Add a regular bill', `<label>What is it<input id="com-name" data-in="comIn" data-k="name" autocomplete="off" value="${esc(F.name)}" placeholder="e.g. Shop rent"></label><label>Usual amount<input id="com-amount" data-in="comIn" data-k="amount" inputmode="decimal" autocomplete="off" value="${esc(F.amount)}" placeholder="0.00"></label><label>Day of the month it is due<input id="com-day" data-in="comIn" data-k="day" inputmode="numeric" autocomplete="off" value="${esc(F.day)}"></label><label>Type of expense<select data-chg="comSel" data-k="account"><option value="">Choose…</option>${accounts.map((a) => `<option value="${esc(a.value)}" ${F.account === a.value ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}</select></label><div class="actions">${btn('Add', 'addCommitment', {}, 'primary')} ${btn('Cancel', 'comOpen', { on: '0' }, 'quiet')}</div>${F.error ? `<span class="err">${esc(F.error)}</span>` : ''}`) : `<div class="actions">${btn('+ Add a regular bill', 'comOpen', { on: '1' }, 'primary')}</div>`;
  return out;
}
ACT.comOpen = (e) => { S.comF = { ...(S.comF || {}), open: e.dataset.on === '1', error: '' }; S.render(); };
ACT.comIn = (el) => { S.comF = { ...S.comF, [el.dataset.k]: el.value }; };
ACT.comSel = (el) => { S.comF = { ...S.comF, [el.dataset.k]: el.value }; S.render(); };
ACT.addCommitment = safe(async () => {
  const F = S.comF; const amt = Number(String(F.amount).replace(/[, ]/g, '')); const day = Number(F.day);
  if (!String(F.name).trim()) { F.error = 'Say what the bill is.'; S.render(); return; } if (!(amt > 0)) { F.error = 'Enter the usual amount.'; S.render(); return; } if (!(day >= 1 && day <= 31)) { F.error = 'The day of the month must be 1 to 31.'; S.render(); return; } if (!F.account) { F.error = 'Choose the type of expense.'; S.render(); return; }
  await S.lists.saveCommitments([...S.lists.commitments(), { id: newId(), name: String(F.name).trim().slice(0, 60), amount: Math.round(amt * 100), day, account: F.account, method: F.method || 'bank', active: true }]); S.comF = { open: false, name: '', amount: '', day: '1', account: '', method: 'bank' }; toast('Regular bill added'); S.render();
});
ACT.rmCommitment = safe(async (e) => { await S.lists.saveCommitments(S.lists.commitments().map((c) => (c.id === e.dataset.id ? { ...c, active: false } : c))); toast('Taken off the list. Payments already recorded are not touched.'); S.render(); });
ACT.payCommitment = (e) => { const c = S.lists.commitments().find((x) => x.id === e.dataset.id); if (!c) return; ACT.addEntry({ dataset: { form: 'expense', preset: JSON.stringify({ account: c.account, amount: (c.amount / 100).toFixed(2), method: c.method || 'bank', memo: c.name, commitment: c.id }) } }); };

// ---- corrections and write-offs ----
function correctionsScreen() {
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Write-offs and corrections</h1></header>${note('Each of these needs your approval and a reason, and stays in the history. Nothing is deleted.')}`
    + `<button class="item" data-act="openForm" data-form="bad_debt" data-preset="{}"><div><b>Write off a bad debt</b><small>A customer who will not pay: it becomes an expense and their balance goes down</small></div><div class="r">›</div></button>`
    + `<button class="item" data-act="openForm" data-form="opening_amend" data-preset="{}"><div><b>Correct an opening balance</b><small>A customer or supplier balance brought from the old app was wrong. Profit is not changed.</small></div><div class="r">›</div></button>`
    + `<button class="item" data-act="go" data-tab="more" data-screen="yearclose"><div><b>Close a financial year</b><small>After 31 December: moves the year's profit to retained earnings</small></div><div class="r">›</div></button>`;
}
function yearCloseScreen() {
  const list = S.ops.yearsToClose(today()); const F = S.yc || (S.yc = { year: '', typed: '', error: '' });
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Close a financial year</h1></header>${note('Closing a year moves its profit into retained earnings so the new year starts clean. Sales, costs and profit in your reports do not change. A year can be closed only after 31 December, and only once.')}`;
  out += list.length ? list.map((y) => card(esc(y.year), `${row('Profit after expenses', mSigned(y.profit), 'total')}${y.closed ? '<p class="ok">✓ Closed</p>' : !y.ended ? note('This year has not ended yet.') : F.year === y.year ? `<label>To close ${esc(y.year)}, type CLOSE ${esc(y.year)}<input id="yc-typed" data-in="ycTyped" autocomplete="off" autocapitalize="characters" value="${esc(F.typed)}"></label>${F.error ? `<span class="err">${esc(F.error)}</span>` : ''}<div class="actions">${btn('Close the year', 'ycGo', { y: y.year }, 'primary')} ${btn('Cancel', 'ycAsk', { y: '' }, 'quiet')}</div>` : `<div class="actions">${btn(`Close ${esc(y.year)}`, 'ycAsk', { y: y.year }, 'ghost')}</div>`}`)).join('') : empty('Nothing has been recorded yet.');
  return out;
}
ACT.ycAsk = (e) => { S.yc = { year: e.dataset.y, typed: '', error: '' }; S.render(); };
ACT.ycTyped = (el) => { S.yc.typed = el.value; };
ACT.ycGo = safe(async (e) => { const y = e.dataset.y; if (String(S.yc.typed).trim().toUpperCase() !== `CLOSE ${y}`) { S.yc.error = `Type CLOSE ${y} to confirm.`; S.render(); return; } await S.ops.closeYear(y, { intent: newId(), today: today() }); S.yc = null; toast(`${y} closed. Your reports are unchanged.`); S.render(); });

__exports.commitmentStatus = commitmentStatus;
__exports.commitmentsScreen = commitmentsScreen;
__exports.correctionsScreen = correctionsScreen;
__exports.yearCloseScreen = yearCloseScreen;
};
__defs["ui/screens_more.mjs"] = function (__exports) {
// More: Migration Centre, backup and restore, advanced accounting, legacy view, storage and integrity, about.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, back, toast, today, safe } = __r("ui/state.mjs");
const { CATEGORIES, SOURCES } = __r("app/migration/centre.mjs");
const { parseMoney, parseKg, niceDate, timeMU, kg: kgText } = __r("app/fmt.mjs");
const { irregularities, legacyTotals } = __r("app/migration/legacy.mjs");
const { businessScreen } = __r("ui/screens_customer.mjs");
const { commitmentsScreen, correctionsScreen, yearCloseScreen } = __r("ui/screens_extra.mjs");

const chip = (state, extra = '') => `<span class="chip ${state}">${{ missing: 'Missing', zero: 'Nil', confirmed: 'Confirmed' }[state] || state}${extra}</span>`;
const readFile = async (input) => { const f = input.files && input.files[0]; if (!f) return null; const t = await f.text(); input.value = ''; return { name: f.name, text: t }; };
const val = (id) => (document.getElementById(id) || {}).value;

function more() {
  const r = S.route; const map = { loans: loansScreen, business: businessScreen, commitments: commitmentsScreen, corrections: correctionsScreen, yearclose: yearCloseScreen, migration, mig_names: migNames, mig_cat: migCat, mig_item: migItem, backup, advanced, legacy, storage, about }; if (map[r.screen]) return map[r.screen]();
  const items = [['loans', 'Loans, equipment, VAT', 'What is owed to lenders, what equipment is worth, VAT position'], ['commitments', 'Regular bills', 'Rent, instalments, licences: reminders, never payments'], ['corrections', 'Write-offs and corrections', 'Bad debts, opening balance corrections, closing a year'], ['business', 'Business details', 'Name, address and bank details printed on invoices and reports'], ['migration', 'Migration Centre', 'Opening balances and the old app records'], ['backup', 'Backup and restore', 'Make, check and restore a backup'], ['legacy', 'Old app records', 'Read-only legacy weeks and irregularities'], ['advanced', 'Advanced accounting', 'Trial balance, chart of accounts, journals'], ['storage', 'Storage and integrity', 'Where the data lives and whether it is sound'], ['about', 'About this test version', 'Version, address, what it is']];
  return `<header class="top"><h1>More</h1></header>${items.map(([s, t, d]) => `<button class="item" data-act="go" data-tab="more" data-screen="${s}"><div><b>${t}</b><small>${d}</small></div><div class="r">›</div></button>`).join('')}<button class="item" data-act="refreshFiles"><div><b>Refresh app files</b><small>Reloads the app program only. Your records are not touched.</small></div><div class="r">↻</div></button>`;
}

// ---------- Migration Centre ----------
function migration() {
  const mc = S.mc; const run = mc.run(); const snap = mc.currentSnapshot(); const R = S.mig; let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Migration Centre</h1><small>Opening balances (test data)</small></header>`;
  if (run && run.status === 'activated') return out + activatedView(run);
  out += card('1. The old app records', `${snap ? `${row('File', esc(snap.file_hash.slice(0, 16)))}${row('Exported', esc(timeMU(snap.exported_at)))}${row('Imported', esc(timeMU(snap.imported_at)))}` : note('No file has been chosen yet.')}${R.message ? note(esc(R.message), R.bad ? 'warn' : '') : ''}<label class="btn ghost filebtn">${snap ? 'Choose a newer recovery file' : 'Choose the recovery file'}<input type="file" accept=".json,application/json" hidden data-chg="pickPrimary"></label>${R.pending ? pendingView() : ''}${snap ? `<label class="btn quiet filebtn">Compare with a standard backup<input type="file" accept=".json,application/json" hidden data-chg="pickSecondary"></label>` : ''}${R.compare ? compareView(R.compare) : ''}`);
  if (!snap) return out + note('The file is read on this phone only. Nothing is sent anywhere.');
  const cut = run ? run.cutoff : null; const sug = mc.suggestCutoff(); const st = cut ? mc.straddling(cut) : [];
  out += card('2. Cut-off date', `${cut ? row('Chosen', `<b>${esc(niceDate(cut))}</b>`) : note('No date is chosen. The migration waits for you.')}${sug ? note(`Suggestion: ${esc(niceDate(sug))}, a Monday after the last closed week. It is not filled in for you.`) : ''}<label>Cut-off date<input type="date" id="cutoff" value="${esc(cut || '')}"></label>${btn('Set this date', 'setCutoff', {}, 'ghost')} ${sug ? btn('Use the suggestion', 'useSuggestion', {}, 'quiet') : ''}${st.length ? `${note(`A week straddles this date (${esc(st.map((w) => niceDate(w.start) + ' to ' + niceDate(w.end)).join('; '))}). A mid-week cut-off needs a stock count and a written split.`, 'warn')}<label>How the week is split<textarea id="split" rows="2">${esc((run && run.midweek && run.midweek.note) || '')}</textarea></label>${btn('Record the split', 'recordSplit', {}, 'ghost')}` : ''}`);
  if (!run || !run.cutoff) return out;
  const names = mc.names(); const und = names.filter((n) => !n.decision).length;
  out += card('3. Names without a customer id', `${row('Names to decide', `${und} of ${names.length} open`)}${note('A name is matched to a customer only when you approve it. Similar spellings are listed together, never merged for you.')}${btn('Decide names', 'go', { tab: 'more', screen: 'mig_names' }, 'ghost')}`);
  const items = mc.items(); const cats = Object.entries(CATEGORIES).map(([n, t]) => { const its = items.filter((i) => i.category === Number(n) && i.applies); const miss = its.filter((i) => i.state === 'missing' || i.reconfirm).length; return `<button class="item" data-act="go" data-tab="more" data-screen="mig_cat" data-p='${JSON.stringify({ cat: Number(n) })}'><div><b>${Number(n)}. ${esc(t)}</b><small>${its.length} item(s)</small></div><div class="r">${miss ? `<span class="chip missing">${miss} to do</span>` : '<span class="chip confirmed">Done</span>'}</div></button>`; }).join('');
  { const pr = mc.progress(); const nx = mc.nextOutstanding(); out += card('4. Opening items', `<progress class="migprog" value="${pr.done}" max="${pr.total || 1}"></progress>${row(`${pr.done} of ${pr.total} confirmed`, pr.reconfirm ? `<span class="warn">${pr.reconfirm} to confirm again</span>` : '')}${nx ? btn(`Next: ${nx.label}`, 'migNext', { key: nx.key }, 'primary') : note('Every item is confirmed.', 'ok')}`); }
  out += cats;
  const rp = run.report; out += card('5. Before activating', `${row('Fresh export', snap ? esc(timeMU(snap.exported_at)) : '-')}${row('Backup', esc(backupLine()))}${btn('Backup', 'go', { tab: 'more', screen: 'backup' }, 'ghost')} ${btn('Generate the reconciliation report', 'makeReport', {}, 'ghost')}${rp ? note(`Report ${esc(rp.hash.slice(0, 16))} made ${esc(timeMU(rp.generated_at))}`) : ''}${equityCard()}`);
  const rd = mc.readiness(); out += card('6. Activate', `<ul class="checks">${rd.gates.map((g) => `<li class="${g.ok ? 'pass' : 'fail'}"><b>${g.ok ? '✓' : '✗'}</b> ${esc(g.text)}${!g.ok ? `<small>${g.detail.slice(0, 5).map(esc).join('<br>')}</small>` : ''}</li>`).join('')}</ul>${rd.ready ? `${note(`Type <b>ACTIVATE ${esc(run.cutoff)}</b> to post the opening entry. This is for the test ledger only.`)}<input id="typed" type="text" autocomplete="off" autocapitalize="characters" placeholder="ACTIVATE ${esc(run.cutoff)}">${btn('Activate the opening balances', 'activate', {}, 'primary')}` : note(`First thing to fix: ${esc(rd.first.text)}`, 'warn')}`);
  return out;
}
const pendingView = () => { const p = S.mig.pending; const c = p.comparison; const rows = Object.entries(c).filter(([k]) => k !== 'needs_owner_decision').map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.identical}</td><td>${v.only_primary.length}</td><td>${v.only_secondary.length}</td><td>${v.different.length}</td></tr>`).join(''); return `${note('This file is newer. Look at what differs before you use it.', 'warn')}<table class="grid"><tr><th></th><th>Same</th><th>Old only</th><th>New only</th><th>Differs</th></tr>${rows}</table>${btn('Use this file', 'adopt', {}, 'primary')} ${btn('Keep the current one', 'keepCurrent', {}, 'quiet')}`; };
const compareView = (c) => `${note(`Comparison only (nothing imported). ${c.comparison.needs_owner_decision ? 'The two files differ:' : 'The two files agree.'}`)}<table class="grid"><tr><th></th><th>Same</th><th>Primary only</th><th>Backup only</th><th>Differs</th></tr>${Object.entries(c.comparison).filter(([k]) => k !== 'needs_owner_decision').map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.identical}</td><td>${v.only_primary.length}</td><td>${v.only_secondary.length}</td><td>${v.different.length}</td></tr>`).join('')}</table>`;
ACT.pickPrimary = safe(async (input) => { const f = await readFile(input); if (!f) return; S.mig.message = ''; S.mig.pending = null; const r = await S.mc.importPrimary(f.text); if (r.status === 'rejected') { S.mig.message = `The file was not accepted. ${r.errors.slice(0, 3).join(' ')}`; S.mig.bad = true; } else if (r.status === 'already_imported') { S.mig.message = 'This exact file was already imported. Nothing changed.'; S.mig.bad = false; } else { S.mig.bad = false; if (r.adopted) { await S.mc.startRun(); await S.mc.buildItems(); S.mig.message = 'File checked and imported.'; } else { S.mig.pending = { snapshot: r.snapshot, comparison: r.comparison }; S.mig.message = 'A newer file was stored. It is not used until you choose it.'; } } S.render(); });
ACT.pickSecondary = safe(async (input) => { const f = await readFile(input); if (!f) return; S.mig.compare = S.mc.compareSecondary(f.text); if (S.mig.compare.status === 'rejected') { S.mig.message = S.mig.compare.errors.join(' '); S.mig.compare = null; S.mig.bad = true; } S.render(); });
ACT.adopt = safe(async () => { await S.mc.adoptSnapshot(S.mig.pending.snapshot.id); S.mig.pending = null; S.mig.message = 'The newer file is now used.'; S.render(); });
ACT.keepCurrent = () => { S.mig.pending = null; S.render(); };
ACT.setCutoff = safe(async () => { await S.mc.startRun(); const r = await S.mc.setCutoff(val('cutoff')); toast(r.monday ? 'Cut-off set' : 'Cut-off set (mid-week: a stock count and a split are needed)'); S.render(); });
ACT.useSuggestion = safe(async () => { await S.mc.setCutoff(S.mc.suggestCutoff()); S.render(); });
ACT.recordSplit = safe(async () => { await S.mc.confirmSplit(val('split')); toast('Split recorded'); });
ACT.makeReport = safe(async () => { const r = await S.mc.buildReport(); toast(`Report made (${r.hash.slice(0, 8)})`); });
ACT.activate = safe(async () => { const r = await S.mc.activate({ typed: val('typed'), by: 'owner' }); toast('Opening balances activated (test ledger)'); S.render(); return r; });
function activatedView(run) {
  return card('Activated', `${row('Cut-off date', esc(niceDate(run.cutoff)))}${row('Activated', esc(timeMU(run.activation.completed_at)))}${row('Opening entry', esc(run.activation.opening_txn || '-'))}${note('The opening position is part of the ledger. A later change is made as an amendment: only the difference is posted, dated on the cut-off date, with the reason and the original figure kept. Profit is not touched.')}`) + `<h2 class="sub">Opening items</h2>${S.mc.items().filter((i) => i.applies).map((i) => `<button class="item" data-act="go" data-tab="more" data-screen="mig_item" data-p='${JSON.stringify({ key: i.key })}'><div><b>${esc(i.label)}</b>${chip(i.state)}</div><div class="r">${i.unit === 'register' ? esc(kgText(i.lots.reduce((s, l) => s + l.grams, 0))) : m(i.amount || 0)}</div></button>`).join('')}`;
}
const backupLine = () => { const c = S.bm.currency(); return ({ none: 'No backup yet', save_it: 'Made, not saved yet', check_it: 'Saved, not checked yet', verified_current: 'Checked and up to date', outdated: `Out of date (${S.bm.describeOutdated(c.verified || c.latest).replace(/\.$/, '')})` })[c.state]; };
// FN-16: the opening difference stays where it is, under its own name, supported by the report; it is never profit.
const equityCard = () => { const q = S.mc.equityStatus(); if (!q.unresolved) return note('The opening figures balance. No difference is held.', 'ok'); return `<div class="note warn"><b>Opening difference: ${esc(rs(Math.abs(q.unresolved)))}</b> (${q.unresolved > 0 ? 'debits above credits' : 'credits above debits'}). It is held in ${esc(q.label)} (${q.account}) until it is explained, is named in the reconciliation report${q.reported ? '' : ' (not made yet)'}, and is never counted as profit or retained earnings.</div>`; };
ACT.migNext = (e) => go('more', 'mig_item', { key: e.dataset.key });
function migNames() {
  const mc = S.mc; const names = mc.names(); const cust = mc.model().customers;
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Names</h1></header>${note('Credit entries or settlements that carry a name but no matching customer. Decide each one. "Legacy only" keeps it in the old records and out of the new ledger.')}${names.map((n, i) => `<section class="card"><b>${esc(n.spellings.join(' / '))}</b><small>${n.credit_lines} credit line(s) ${esc(rs(n.credit_total))} · ${n.settlements} settlement(s) ${esc(rs(n.settled_total))}</small>${n.decision ? `<p class="note ok">Decided: ${esc(n.decision.type === 'customer' ? 'matched to ' + (cust.find((c) => c.id === n.decision.legacy_id) || {}).name : n.decision.type === 'new_customer' ? 'new customer ' + n.decision.name : 'legacy only')}</p>` : ''}<label>Decision<select id="nm-${i}"><option value="legacy_only">Legacy only (not in the new ledger)</option><option value="new:${esc(n.spellings[0])}">New customer: ${esc(n.spellings[0])}</option>${cust.map((c) => `<option value="cust:${esc(c.id)}" ${n.proposed && n.proposed.legacy_id === c.id ? 'selected' : ''}>Same as ${esc(c.name)}</option>`).join('')}</select></label>${btn('Save decision', 'decideName', { key: n.key, i }, 'ghost')}</section>`).join('')}`;
}
ACT.decideName = safe(async (e) => { const v = val(`nm-${e.dataset.i}`); const t = v === 'legacy_only' ? { type: 'legacy_only' } : v.startsWith('new:') ? { type: 'new_customer', name: v.slice(4) } : { type: 'customer', legacy_id: v.slice(5) }; await S.mc.decideName(e.dataset.key, t); toast('Decision saved'); });
function migCat() {
  const cat = S.route.p.cat; const its = S.mc.items().filter((i) => i.category === cat);
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(CATEGORIES[cat])}</h1></header>${nilBlock(its)}${cat === 6 ? `${note('Dadai purchases and sales are both settled through Socovia. If nothing is outstanding for Dadai purchases, confirm the balance as nil.')}${btn(S.mc.run().switches.dadai_purchase_leg ? 'Switch the purchase leg off' : 'Switch the purchase leg on', 'toggleDadai', {}, 'ghost')}` : ''}${its.map((i) => `<button class="item ${i.applies ? '' : 'off'}" data-act="go" data-tab="more" data-screen="mig_item" data-p='${JSON.stringify({ key: i.key })}'><div><b>${esc(i.label)}</b><small>${i.applies ? '' : 'Switched off'}${i.reconfirm ? ' · re-confirm needed' : ''}</small></div><div class="r">${i.applies ? chip(i.state) : ''}${i.state === 'confirmed' && i.unit !== 'register' ? m(i.amount) : ''}</div></button>`).join('')}`;
}
const nilBlock = (its) => { const el = its.filter((i) => S.mc.nilEligible(i)); if (el.length < 2) return ''; return card('Nothing outstanding?', `${note('Tick the items that really are nil. Cash, bank, Juice, stock, customers and suppliers are not offered here: they need a counted or stated figure.')}${el.map((i) => `<label class="check"><input type="checkbox" data-chg="nilTick" data-key="${esc(i.key)}" ${S.mig.nil && S.mig.nil[i.key] ? 'checked' : ''}> ${esc(i.label)}</label>`).join('')}${btn('Confirm the ticked items as nil', 'nilGo', {}, 'primary')}`); };
ACT.nilTick = (el) => { S.mig.nil = { ...(S.mig.nil || {}), [el.dataset.key]: el.checked }; };
ACT.nilGo = safe(async () => { const keys = Object.entries(S.mig.nil || {}).filter(([, v]) => v).map(([k]) => k); if (!keys.length) throw new Error('Tick at least one item.'); await S.mc.setNilMany(keys, { note: 'Confirmed nil by the owner' }); S.mig.nil = {}; toast(`${keys.length} item(s) confirmed as nil`); S.render(); });
ACT.toggleDadai = safe(async () => { await S.mc.setSwitch('dadai_purchase_leg', !S.mc.run().switches.dadai_purchase_leg); await S.mc.buildItems(); S.render(); });
const evidenceRows = (ev) => (ev ? Object.entries(ev).map(([k, v]) => (k === 'note' ? note(esc(v)) : row(esc(k.replace(/_/g, ' ')), typeof v === 'number' && /total|value|opening|credits|purchases/.test(k) ? m(v) : esc(Array.isArray(v) ? v.join(', ') : String(v))))).join('') : '');
function migItem() {
  const it = S.mc.item(S.route.p.key); if (!it) return empty('Not found.'); const act = S.mc.run().status === 'activated'; const v = S.mc.versions(it.key);
  let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>${esc(it.label)}</h1><small>${it.account ? 'Account ' + esc(it.account) : 'Register only'} · ${chip(it.state)}</small></header>`;
  out += `<details class="card"><summary>What the old records show</summary>${evidenceRows(it.evidence) || note('Nothing.')}</details>`;
  if (it.proposal) out += card('Proposed by the old-app formula', `${row('Proposed', `${m(it.proposal.amount)} ${it.proposal.side === 'C' ? '(credit)' : ''}`)}${note(esc(it.proposal.formula))}${!act ? btn('Accept this figure', 'acceptProposal', { key: it.key }, 'ghost') : ''}`);
  if (it.reconfirm) out += note(it.reconfirm_reason && it.reconfirm_reason.kind === 'proposal_changed' ? `Confirm again: the old records now give ${rs(it.reconfirm_reason.now.amount)}; you confirmed ${rs(it.reconfirm_reason.was.amount)}.` : 'Confirm again: the date or the old data changed.', 'warn');
  if (it.unit === 'register') { out += card('Kilograms held for the customer', `${note('Enter what is physically held, by cut. This is a register only: no value, no journal.')}<div id="lots">${(it.lots.length ? it.lots : [{ cut: '', grams: 0 }]).map((l, i) => `<div class="line"><input id="lc-${i}" placeholder="Cut" value="${esc(l.cut)}"><input id="lk-${i}" inputmode="decimal" placeholder="kg" value="${l.grams ? esc(kgText(l.grams).replace(' kg', '')) : ''}"></div>`).join('')}</div>${act ? note('After activation, correct held stock with a stock movement.') : `${sourceFields(it)}<div class="btnrow">${btn('Confirm', 'saveItem', { key: it.key, mode: 'lots' }, 'primary')}${btn('Nil on purpose', 'saveItem', { key: it.key, mode: 'zero' }, 'quiet')}</div>`}`); }
  else out += card(act ? 'Amend this figure' : 'Your confirmed figure', `${it.state !== 'missing' ? row('Now', `${m(it.amount)} ${it.side === 'C' ? '(credit)' : '(debit)'}`) : ''}<label>Amount<input id="amt" inputmode="decimal" value="${it.amount ? esc(rs(it.amount).replace('Rs ', '').replace(/,/g, '')) : ''}" placeholder="0.00"></label>${['cust', 'supp', 'azad', 'dadai', 'director', 'retained'].some((p) => it.key.startsWith(p)) ? `<label>Side<select id="side"><option value="${it.side === 'C' ? 'C' : 'D'}">${esc(it.side === 'C' ? 'Credit' : 'Debit')} (as now)</option><option value="${it.side === 'C' ? 'D' : 'C'}">${esc(it.side === 'C' ? 'Debit' : 'Credit')}</option></select></label>` : ''}${it.key === 'loan' ? `<label>Lender<input id="lender" value="${esc(it.lender || '')}"></label>` : ''}${act ? `<label>Reason<input id="reason" type="text"></label>${btn('Post the amendment', 'amendItem', { key: it.key }, 'primary')}` : `${sourceFields(it)}<div class="btnrow">${btn('Confirm', 'saveItem', { key: it.key, mode: 'amount' }, 'primary')}${btn('Nil', 'saveItem', { key: it.key, mode: 'zero' }, 'quiet')}</div>`}`);
  if (v.length) out += card('History', v.map((x) => row(`v${x.version} · ${esc(timeMU(x.at))}`, `${esc(x.state)} ${x.amount ? esc(rs(x.amount)) : ''}`)).join(''));
  return out;
}
const sourceFields = (it) => { const counted = [1, 2, 3, 8, 9].includes(it.category); const keys = Object.keys(SOURCES).filter((k) => k !== 'legacy_formula' && (!counted || ['counted', 'statement', 'owner'].includes(k))); const pre = it.source && keys.includes(it.source) ? it.source : (it.category === 2 ? 'statement' : counted ? 'counted' : keys[0]); return `<label>Where it comes from<select id="src">${keys.map((k) => `<option value="${k}" ${pre === k ? 'selected' : ''}>${esc(SOURCES[k])}</option>`).join('')}</select></label><label>Note <small>${it.proposal || it.reconfirm ? '(optional if your figure is the old-app figure; required if it is different)' : '(optional)'}</small><input id="enote" type="text" value="${esc(it.state !== 'missing' && !Object.values(AUTO).includes(it.note) ? it.note : '')}" placeholder="${it.proposal || it.reconfirm ? 'why it differs from the old records' : 'e.g. counted by two people'}"></label>`; };
const AUTO = { counted: 'Counted by the owner', statement: 'Read from a statement', agreed: 'Agreed with the party', owner: 'Entered by the owner' };
ACT.acceptProposal = safe(async (e) => { await S.mc.setItem(e.dataset.key, { state: 'accept_proposal' }); afterSave(e.dataset.key, 'Accepted'); });
// After a figure is saved, go straight to the next one that still needs doing; when none is left, back to the list.
function afterSave(key, text) { const nx = S.mc.nextOutstanding(key); if (S.mc.run().status === 'activated' || !nx) { toast(nx ? text : `${text}. Every item is done.`); S.back = []; S.route = { tab: 'more', screen: 'migration', p: {} }; S.render(); window.scrollTo(0, 0); return; } toast(`${text}. Next: ${nx.label}`); S.route = { tab: 'more', screen: 'mig_item', p: { key: nx.key } }; S.render(); window.scrollTo(0, 0); }
ACT.saveItem = safe(async (e) => { const it = S.mc.item(e.dataset.key); const mode = e.dataset.mode; if (mode === 'zero') { await S.mc.setItem(it.key, { state: 'zero', note: val('enote') || 'Nil on purpose' }); return afterSave(it.key, 'Marked nil'); }
  if (mode === 'lots') { const lots = []; for (let i = 0; i < 6; i++) { const c = val(`lc-${i}`); const k = val(`lk-${i}`); if (c || k) { const g = parseKg(k); if (!g.ok) throw new Error('Enter kilograms such as 12 or 12.350'); lots.push({ cut: c, grams: g.grams }); } } await S.mc.setItem(it.key, { state: 'confirmed', source: val('src'), note: val('enote'), lots }); return afterSave(it.key, 'Confirmed'); }
  const a = parseMoney(val('amt')); if (!a.ok) throw new Error(a.error || 'Enter an amount, or choose Nil on purpose.'); await S.mc.setItem(it.key, { state: 'confirmed', amount: a.cents, side: (document.getElementById('side') || {}).value, source: val('src'), note: val('enote'), lender: val('lender') }); afterSave(it.key, 'Confirmed'); });
ACT.amendItem = safe(async (e) => { const a = parseMoney(val('amt')); if (!a.ok && !a.empty) throw new Error(a.error); await S.mc.amend(e.dataset.key, { amount: a.ok ? a.cents : 0, side: (document.getElementById('side') || {}).value, reason: val('reason'), by: 'owner' }); toast('Amendment posted'); });

// ---------- Backup and restore ----------
function backup() {
  const B = S.bk; const list = S.bm.list(); const cur = S.bm.currency(); let out = `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Backup and restore</h1></header>`;
  const st = cur.state; const step = st === 'none' || st === 'outdated' ? 1 : st === 'save_it' ? 2 : st === 'check_it' ? 3 : 4; const chips = ['1 Make', '2 Save', '3 Check'].map((t, k) => `<span class="chip ${step > k + 1 ? 'confirmed' : step === k + 1 ? 'zero' : ''}">${t}${step > k + 1 ? ' ✓' : ''}</span>`).join(' ');
  const n = cur.verified ? cur.verified.entries_since : cur.latest ? cur.latest.entries_since : 0; const have = B.last && cur.current && B.last.record.id === cur.current.id;
  let body;
  if (step === 4) body = `${B.verifyMsg ? note(esc(B.verifyMsg), B.verifyBad ? 'warn' : 'ok') : ''}<p class="ok">Your backup is up to date and checked.</p>${row('Made', esc(timeMU(cur.verified.exported_at)))}<details><summary>Make a new one anyway</summary>${btn('Make a backup', 'makeBackup', {}, 'quiet')}</details>`;
  else if (step === 1) body = `${st === 'outdated' ? note(`Your last backup is out of date: ${esc(S.bm.describeOutdated(cur.verified || cur.latest))}`, 'warn') : note('No backup has been made yet.', 'warn')}${btn('Make a backup', 'makeBackup', {}, 'primary')}`;
  else if (step === 2) body = have ? `${row('File', `<span class="docbox">${esc(B.last.name)}</span>`)}${btn('Save the file', 'downloadBackup', {}, 'primary')}${note('Choose where to keep it (for example the Files app). Then come back to check it.')}` : `${note('A backup was made but not saved. The file is not kept on the phone, so make it again.', 'warn')}${btn('Make the file again', 'makeBackup', {}, 'primary')}`;
  else body = `${B.verifyMsg ? note(esc(B.verifyMsg), B.verifyBad ? 'warn' : 'ok') : ''}${note('Bring the saved file back here. The check confirms it is whole and matches this backup.')}<label class="btn primary filebtn">Choose the saved file to check<input type="file" accept=".json,application/json" hidden data-chg="verifyBackup"></label>${have ? `<details><summary>Save the file again</summary>${btn('Save the file', 'downloadBackup', {}, 'quiet')}</details>` : ''}`;
  out += card(`Backup <span class="gstate">${chips}</span>`, body);
  if (step !== 3) out += `<details class="card"><summary>Check a backup file</summary>${step !== 4 && B.verifyMsg ? note(esc(B.verifyMsg), B.verifyBad ? 'warn' : 'ok') : ''}<label class="btn ghost filebtn">Choose the file to check<input type="file" accept=".json,application/json" hidden data-chg="verifyBackup"></label></details>`;
  out += card('Restore from a backup', `${note('A restore builds a new copy of the data from the file and checks it first. Your current data is kept and you can go back with one tap.')}<label class="btn ghost filebtn">Choose a backup to restore<input type="file" accept=".json,application/json" hidden data-chg="stageRestore"></label>${B.stage ? stageView(B.stage) : ''}`);
  const reg = S.db.get('registry', 'active'); if (reg && reg.previous_ledger_db) out += card('Go back', `${note(`The previous data (${esc(reg.previous_ledger_db)}) is still on this phone.`)}${btn('Go back to the previous data', 'rollback', {}, 'ghost')}`);
  out += card('Backups made here', list.length ? list.map((b) => row(`${esc(timeMU(b.exported_at))} <small>${esc(b.name)}</small>`, esc(statusWord(b.status)))).join('') : empty('None yet.')); return out;
}
const statusWord = (s) => ({ generated: 'Generated', export_started: 'Export started', verified: 'Verified' }[s] || s);
const CHANGE_WORD = { replaced: 'replaced by the file\'s version', removed: 'removed (the file has none)', added: 'added' };
const stageView = (st) => !st.ok ? note(`This file cannot be used: ${esc(st.errors.join(' '))}`, 'warn') : `${S.bk.staleMsg ? note(esc(S.bk.staleMsg), 'warn') : ''}${row('Made', esc(timeMU(st.header.exported_at)))}${row('Entries in the file', esc(String(st.backup.journals)))}${row('Entries now', esc(String(st.current.journals)))}${st.diverged ? note(`This backup holds different entries from the books on the phone now. The number of entries may be the same, but they are not the same entries. Restoring it would replace what is on the phone.${st.also_differs && st.also_differs.length > 1 ? ` It would also put back older ${esc(st.also_differs.filter((x) => x !== 'entries in the books').join(', '))}.` : ''}`, 'warn') : ''}${st.older ? note(`This backup holds less than what is on the phone now. Restoring it would take you back in time.${st.also_differs && st.also_differs.length ? ` It would also put back older ${esc(st.also_differs.join(', '))}.` : ''}`, 'warn') : st.requires_typed_choice ? '' : note('This backup is as complete as the current data.')}${st.legacy_format ? note('This file was made by an older version of the app. It does not say what settings it holds, so what it actually contains has been compared with what is on the phone now.', 'warn') : ''}${st.settings_changes && st.settings_changes.length ? `<div class="warnbox"><b>Restoring would change these settings:</b><ul>${st.settings_changes.map((c) => `<li>${esc(c.label)}: ${esc(CHANGE_WORD[c.change] || c.change)}</li>`).join('')}</ul></div>` : ''}${st.requires_typed_choice ? `<input id="rtyped" type="text" autocapitalize="characters" placeholder="Type RESTORE OLDER">` : ''}${btn('Restore', 'doRestore', {}, 'primary')}`;
ACT.makeBackup = safe(async () => { S.bk.verifyMsg = ''; S.bk.verifyBad = false; S.bk.last = await S.bm.generate(); S.render(); });
ACT.downloadBackup = safe(async () => { const b = S.bk.last; const blob = new Blob([b.text], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = b.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000); b.record = await S.bm.markExportStarted(b.record.id); S.render(); });
ACT.verifyBackup = safe(async (input) => { const f = await readFile(input); if (!f) return; const r = await S.bm.verify(f.text); S.bk.verifyBad = r.status !== 'verified'; S.bk.verifyMsg = r.status === 'verified' ? 'Verified: the file is intact and matches the backup made here.' : r.status === 'not_recognised' ? r.message : `The file did not pass: ${r.errors.join(' ')}`; if (S.bk.last && r.status === 'verified') S.bk.last.record = S.bm.list().find((x) => x.id === S.bk.last.record.id) || S.bk.last.record; S.render(); });
ACT.stageRestore = safe(async (input) => { const f = await readFile(input); if (!f) return; S.bk.staleMsg = ''; S.bk.stage = S.bm.stage(f.text); S.render(); });
ACT.doRestore = safe(async () => { let r; try { r = await S.bm.restore(S.bk.stage, { typed: val('rtyped') || '' }); } catch (e) { if (e && e.code === 'STAGE_STALE') { S.bk.stage = S.bm.restage(S.bk.stage); S.bk.staleMsg = `${e.message} The summary below is up to date.`; S.render(); return; } throw e; } S.bk.stage = null; S.bk.staleMsg = ''; await S.reopenAfterSwitch(); toast(`Restored. The previous data is kept (${r.previous}).`); S.render(); });
ACT.rollback = safe(async () => { const r = await S.bm.rollback((name, id) => S.openLedger(name, id)); await S.reopenAfterSwitch(); toast(r.note ? `Went back to the previous data. ${r.note}` : 'Went back to the previous data, with its settings and Migration Centre decisions'); S.render(); });

// ---------- Advanced accounting ----------
function advanced() {
  const E = S.engine; const tb = E.trialBalance(); const acc = (c) => (E.store.get('accounts', c) || {}).name || c; const js = E.allJournals().slice(-40).reverse();
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Advanced accounting</h1><small>For checking. Entries are made through New transaction, not here.</small></header>${card('Trial balance', `<table class="grid"><tr><th>Account</th><th>Debit</th><th>Credit</th></tr>${tb.rows.filter((r) => r.debit || r.credit).map((r) => `<tr><td>${esc(r.account)} ${esc(acc(r.account))}</td><td>${r.debit ? rs(r.debit).replace('Rs ', '') : ''}</td><td>${r.credit ? rs(r.credit).replace('Rs ', '') : ''}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${rs(tb.debit).replace('Rs ', '')}</td><td>${rs(tb.credit).replace('Rs ', '')}</td></tr></table>${note(tb.balanced ? 'The books balance.' : 'The books do NOT balance.', tb.balanced ? 'ok' : 'warn')}`)}<details class="card"><summary>Chart of accounts</summary><table class="grid">${E.store.all('accounts').sort((a, b) => (a.code < b.code ? -1 : 1)).map((a) => `<tr><td>${esc(a.code)}</td><td>${esc(a.name)}${a.active ? '' : ' <small>(off)</small>'}</td><td>${rs(E.balance(a.code)).replace('Rs ', '')}</td></tr>`).join('')}</table></details><details class="card"><summary>Latest journals</summary>${js.map((j) => `<p class="note"><b>${esc(j.ref)}</b> ${esc(j.date)} ${esc(j.memo || '')} <small>${esc(j.status)}</small></p><table class="grid">${E.linesOf(j.id).map((l) => `<tr><td>${esc(l.account)} ${esc(acc(l.account))}</td><td>${l.debit ? rs(l.debit) : ''}</td><td>${l.credit ? rs(l.credit) : ''}</td></tr>`).join('')}</table>`).join('')}</details>`;
}

// ---------- Legacy view ----------
function legacy() {
  const model = S.mc.model(); if (!model) return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Old app records</h1></header>${empty('No old records have been imported.')}`;
  const T = legacyTotals(model); const irr = irregularities(model);
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Old app records</h1><small>Read-only. Never changed, never completed.</small></header>${card('Totals as the old app works them out', `${row('Weeks', String(T.weeks))}${row('From', esc(niceDate(T.firstWeek)))}${row('To', esc(niceDate(T.lastWeek)))}${row('Sales', m(T.revenue))}${row('Purchases', m(T.purchasesNet))}${row('Purchase credits', m(T.purchaseCredits))}`)}${card('Things to know about the old records', irr.length ? `<ul class="warn">${irr.map((x) => `<li><b>${x.count}</b> ${esc(x.text)}</li>`).join('')}</ul>` : empty('Nothing unusual.'))}`;
}

// ---------- Storage and integrity ----------
function storage() {
  const E = S.engine; const info = E.ledgerInfo; const reg = S.db.get('registry', 'active'); const R = S.mig.integrity; const st = S.storageInfo || {};
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Storage and integrity</h1></header>${card('This ledger', `${row('Mode', `<b>${esc(info.mode)}</b>`)}${row('Ledger id', esc(info.id))}${row('Database', esc(reg ? reg.ledger_db : '-'))}${row('Address', esc(S.origin || '(none)'))}${row('Running as', S.standalone ? 'Home Screen app' : 'Browser tab')}${row('Kept safe from clearing', st.persisted === undefined ? 'Not asked yet' : st.persisted ? 'Yes' : 'Not guaranteed')}${st.usage !== undefined ? row('Space used', esc(`${(st.usage / 1048576).toFixed(1)} MB of ${(st.quota / 1048576).toFixed(0)} MB`)) : ''}${btn('Ask the phone to keep the data', 'persist', {}, 'ghost')}${note('The phone may still remove website data if it is short of space. That is why backups matter.')}`)}${card('Integrity check', `${btn('Run the check', 'runIntegrity', {}, 'primary')}${R ? `${note(R.ok ? `All ${R.checks.length} checks passed.` : 'Some checks failed.', R.ok ? 'ok' : 'warn')}${R.checks.filter((c) => !c.ok).map((c) => row(esc(c.id), esc(c.name))).join('')}` : ''}`)}`;
}
ACT.persist = safe(async () => { S.storageInfo = S.storageInfo || {}; if (navigator.storage && navigator.storage.persist) S.storageInfo.persisted = await navigator.storage.persist(); if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); S.storageInfo.usage = e.usage; S.storageInfo.quota = e.quota; } S.render(); });
ACT.runIntegrity = safe(async () => { S.mig.integrity = S.engine.integrity.check(); S.render(); });
ACT.refreshFiles = safe(async () => { if (!confirm('Reload the app files? Your records are not touched.')) return; if (window.caches) for (const k of await caches.keys()) await caches.delete(k); const regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : []; for (const r of regs) await r.unregister(); location.reload(); });

// ---------- About ----------
function about() {
  const c = S.config; return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>About this version</h1></header>${card('', `${row('App', esc(c.appName))}${row('Version', esc(c.version))}${row('Build', esc(window.__BUILD__ || 'development'))}${row('Environment', `<b>${esc(c.env.toUpperCase())}</b>`)}${row('Planned address', esc(c.expectedOrigin))}${row('This address', esc(S.origin || '(none)'))}${note('This is a test version. It must hold invented data only. It makes no network calls and sends nothing anywhere. Every PDF it makes is marked TEST \u2014 NOT VALID FOR PAYMENT.')}${note('PDFs are made with pdf-lib 1.17.1 (MIT licence). Its licence notices are in THIRD_PARTY_LICENSES.txt, next to the app files.')}`)}`;
}

// ---- loans, equipment and VAT: what stands now, in plain words ----
function loansScreen() {
  const E = S.engine; const loans = S.ops.loans(); const assets = S.ops.assets(); const out = E.balance('2400') * -1; const inp = E.balance('1410');
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Loans, equipment, VAT</h1></header>`
    + card('Loans', `${loans.length ? loans.map((l) => `${row(esc(l.lender), m(l.outstanding))}${note(`Borrowed ${rs(l.principal)}; repaid ${rs(l.repaid)} of the loan itself.`)}`).join('') : empty('No loans recorded.')}<div class="actions">${btn('Loan received', 'openForm', { form: 'loan_received' }, 'ghost')} ${btn('Loan repayment', 'openForm', { form: 'loan_repayment' }, 'ghost')}</div>`)
    + card('Equipment', `${assets.length ? assets.map((a) => `${row(esc(a.name), m(a.book_value))}${note(`Cost ${rs(a.cost)}; already charged ${rs(a.depreciated)} over ${a.life_months || '?'} months.`)}`).join('') : empty('No equipment recorded.')}<div class="actions">${btn('Equipment bought', 'openForm', { form: 'equipment' }, 'ghost')} ${btn("This month's wear", 'openForm', { form: 'depreciation' }, 'ghost')}</div>`)
    + card('VAT', `${row('VAT charged on sales, not yet paid', m(Math.max(out, 0)))}${row('VAT paid on purchases, to set off', m(Math.max(inp, 0)))}${note('Both are zero until VAT codes are used on sales and purchases.')}<div class="actions">${btn('VAT return', 'openForm', { form: 'vat_settle' }, 'ghost')}</div>`);
}

__exports.more = more;
};
__defs["app/reporting.mjs"] = function (__exports) {
// Period reports for the owner (0.7.0, I): a week, a month or a year read the same way, from the books. Nothing here stores or posts anything.
//
// Principles kept in every figure:
//   - Profit and cash are different things and are shown apart. Money the business started the period with (opening balances brought from the old app) is never presented as cash generated.
//   - What the director takes out is shown on its own line, never mixed into the business's expenses.
//   - A month or year that is only partly held in this app (older weeks are in the old app) says so; a month that has not finished is not a complete month; months after today do not exist.
//   - Loan repayments: the interest is an expense, the repayment of the loan itself is not. A bill that falls due is not "paid" until it is paid.
const { addDays, weekStart } = __r("engine/dates.mjs");
const { monthView } = __r("app/views.mjs");

const sum = (E, o) => E.sum({ ...o, perf: true });
const FUNDS = (E) => ['1000', ...E.store.all('accounts').filter((a) => a.tag === 'bank').map((a) => a.code), '1150'];
const CHEQUES = ['1160']; const CUST = ['1200', '1210', '1220']; const SUPP = ['2100', '2110', '2120', '2130']; const STOCK = ['1300', '1310', '1320', '1330', '1350'];
const lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, -1); };

// ---- One reporting basis for every figure (0.7.1, C03) ----
// A month is a run of dates. On the calendar basis it is the 1st to the last day. On the trading-week basis it is the whole weeks (Monday to Sunday) that END in the month, so it can start
// in the month before and stop before the month's last day. EVERY figure of a month or year (sales, cost of sales, expenses, their categories, what the director took, the balances at the end,
// the comparison with the month before, profit and cash) is read from these same dates, so they can never disagree with one another. The report always says which dates it covers.
function reportPeriod(E, basis, ym) {
  const first = `${ym}-01`; const last = lastDay(ym); if (basis !== 'trading') return { from: first, to: last, basis: 'calendar' };
  const weeks = []; for (let d = weekStart(first); d <= addDays(last, 7); d = addDays(d, 7)) { const end = addDays(d, 6); if (end >= first && end <= last) weeks.push(d); }
  return weeks.length ? { from: weeks[0], to: addDays(weeks[weeks.length - 1], 6), basis: 'trading' } : { from: first, to: last, basis: 'trading' };
}
const yearPeriod = (E, basis, year, lastYm) => ({ from: reportPeriod(E, basis, `${year}-01`).from, to: reportPeriod(E, basis, lastYm || `${year}-12`).to, basis: basis === 'trading' ? 'trading' : 'calendar' });

// Expenses of the period by category, largest first. Class X (operating) and class O (finance and tax; "other income" is a credit and reduces the total).
function expensesByCategory(E, from, to) {
  const rows = []; for (const a of E.store.all('accounts')) { if (a.cls !== 'X' && a.cls !== 'O') continue; const v = sum(E, { account: a.code, from, to }); if (v) rows.push({ code: a.code, name: a.name.replace(/\s*\(.*\)$/, ''), amount: v, finance: a.cls === 'O' }); }
  return rows.sort((x, y) => y.amount - x.amount);
}
const directorOut = (E, from, to) => E.store.all('source_txns').filter((t) => t.status === 'posted' && (t.rule === 'R29' || t.rule === 'R49') && t.effective_date >= from && t.effective_date <= to).reduce((s, t) => s + (t.rule === 'R29' ? t.input.amount : (t.detail && t.detail.total) || 0), 0);

// The trading result of any run of dates.
function periodReport(E, from, to) {
  const revenue = -sum(E, { cls: 'R', from, to }); const cos = sum(E, { cls: 'C', from, to }); const cats = expensesByCategory(E, from, to); const expenses = cats.reduce((s, c) => s + c.amount, 0);
  const funds = FUNDS(E); const f = (d) => E.sum({ accounts: funds, asOf: d });
  return { from, to, revenue, cost_of_sales: cos, gross_profit: revenue - cos, margin_tenths: revenue ? Math.round(((revenue - cos) * 1000) / revenue) : null, expenses, categories: cats, profit_after_expenses: revenue - cos - expenses,
    director_withdrawals: directorOut(E, from, to), funds_start: f(addDays(from, -1)), funds_end: f(to), cheques_awaiting: E.sum({ accounts: CHEQUES, asOf: to }),
    owed_by_customers: E.sum({ accounts: CUST, asOf: to }), owed_to_suppliers: -E.sum({ accounts: SUPP, asOf: to }), stock: E.sum({ accounts: STOCK, asOf: to }) };
}

// A month, in the trading-week or calendar basis chosen on the screen, with the extra detail the owner asks for.
function monthReport(E, ym, { basis = 'trading', today }) {
  const v = monthView(E, ym, basis); const first = `${ym}-01`; const last = lastDay(ym); const whole = !today || today > last; const period = reportPeriod(E, basis, ym); const p = periodReport(E, period.from, period.to);
  const prev = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7); const pv = monthView(E, prev, basis);
  const comparable = v.coverage === 'full' && pv.coverage === 'full' && whole;
  return { ...v, ym, period, finished: whole, categories: p.categories, expenses_by_category: p.categories, director_withdrawals: p.director_withdrawals, margin_tenths: v.revenue ? Math.round((v.gross_profit * 1000) / v.revenue) : null,
    balances: { funds_end: p.funds_end, cheques_awaiting: p.cheques_awaiting, owed_by_customers: p.owed_by_customers, owed_to_suppliers: p.owed_to_suppliers, stock: p.stock, as_of: period.to },
    previous: comparable ? { month: prev, revenue: pv.revenue, gross_profit: pv.gross_profit, revenue_change: v.revenue - pv.revenue, gross_profit_change: v.gross_profit - pv.gross_profit } : null,
    note_unfinished: whole ? null : 'This month has not finished. The figures are the part of it so far, not the whole month.' };
}

// A calendar year, month by month up to the current month; the months not held in this app are listed as such and left out of the totals.
function yearReport(E, year, { today, basis = 'trading' }) {
  const thisYm = today.slice(0, 7); const months = []; for (let m = 1; m <= 12; m++) { const ym = `${year}-${String(m).padStart(2, '0')}`; if (ym > thisYm) break; months.push(ym); }
  const rows = months.map((ym) => { const r = monthReport(E, ym, { basis, today }); return { ym, coverage: r.coverage, finished: r.finished, revenue: r.revenue, cost_of_sales: r.cost_of_sales, gross_profit: r.gross_profit, expenses: r.expenses, profit: r.net_profit, margin_tenths: r.margin_tenths, director: r.director_withdrawals, estimate: r.estimate, provisional_weeks: r.provisional_weeks }; });
  const held = rows.filter((r) => r.coverage !== 'none'); const total = held.reduce((t, r) => ({ revenue: t.revenue + r.revenue, cost_of_sales: t.cost_of_sales + r.cost_of_sales, gross_profit: t.gross_profit + r.gross_profit, expenses: t.expenses + r.expenses, profit: t.profit + r.profit, director: t.director + r.director }), { revenue: 0, cost_of_sales: 0, gross_profit: 0, expenses: 0, profit: 0, director: 0 });
  const endOfRange = rows.length ? lastDay(rows[rows.length - 1].ym) : `${year}-01-31`; const to = endOfRange > today ? today : endOfRange; const period = yearPeriod(E, basis, year, rows.length ? rows[rows.length - 1].ym : `${year}-01`); const p = periodReport(E, period.from, period.to);
  return { year, rows, period, total: { ...total, margin_tenths: total.revenue ? Math.round((total.gross_profit * 1000) / total.revenue) : null }, categories: p.categories, balances: { funds_end: p.funds_end, cheques_awaiting: p.cheques_awaiting, owed_by_customers: p.owed_by_customers, owed_to_suppliers: p.owed_to_suppliers, stock: p.stock },
    partial: rows.some((r) => r.coverage !== 'full' || !r.finished), notes: [...(rows.some((r) => r.coverage === 'none') ? ['Months before the new app started are in the old app and are not in these totals.'] : []), ...(rows.some((r) => r.coverage === 'part') ? ['A month marked part holds only the days since the new app started.'] : []), ...(rows.some((r) => !r.finished) ? ['The current month has not finished.'] : [])], through: to, closed: !!E.store.all('source_txns').find((t) => t.rule === 'R44' && t.status === 'posted' && String(t.detail.year) === String(year)) };
}

// Profit and cash for a period (I2): where the money was at the start, what the business earned, what it did with its customers, suppliers and stock, what the director took, and where the money is now.
// The funds the business had at the START are shown as such: they are not profit and not cash generated by the period. Cheques received but not yet cleared are kept apart from money in the bank.
// Money brought from the old app is the STARTING position, not money the business generated (0.7.1, C02). The opening entries (R42) and their corrections (R43) are left out of every
// "what happened in the period" line and counted as part of the money at the start, so "Rs 100,000 brought from the old app, then Rs 1,000 of sales" reads as a start of Rs 100,000 and
// Rs 1,000 generated. The ledger entries themselves are untouched; this only reads them.
const OPENING_RULES = new Set(['R42', 'R43']);
function openingFlows(E, from, to) {
  const by = new Map(); const isOpening = new Map();
  for (const l of E.store.all('lines')) {
    if (l.date < from || l.date > to) continue; const j = E.store.get('journals', l.journal_id); if (!j) continue; let o = isOpening.get(j.txn_id); if (o === undefined) { const t = E.store.get('source_txns', j.txn_id); o = !!t && OPENING_RULES.has(t.rule); isOpening.set(j.txn_id, o); }
    if (o) by.set(l.account, (by.get(l.account) || 0) + l.debit - l.credit);
  }
  return (accts) => accts.reduce((n, a) => n + (by.get(a) || 0), 0);
}

// Profit and cash for a period (I2): where the money was at the start, what the business earned, what it did with its customers, suppliers and stock, what the director took, and where the money is now.
// The funds the business had at the START are shown as such: they are not profit and not cash generated by the period. Cheques received but not yet cleared are kept apart from money in the bank.
function profitAndCash(E, from, to) {
  const before = addDays(from, -1); const funds = FUNDS(E); const inPeriod = openingFlows(E, from, to); const upTo = openingFlows(E, '0000-01-01', to);
  const d = (accts) => E.sum({ accounts: accts, asOf: to }) - E.sum({ accounts: accts, asOf: before }) - inPeriod(accts);
  const broughtFunds = inPeriod(funds); const opening = E.sum({ accounts: funds, asOf: before }) + broughtFunds; const closing = E.sum({ accounts: funds, asOf: to });
  const cheques0 = E.sum({ accounts: CHEQUES, asOf: before }) + inPeriod(CHEQUES); const cheques1 = E.sum({ accounts: CHEQUES, asOf: to });
  const profit = -sum(E, { cls: 'R', from, to }) - sum(E, { cls: 'C', from, to }) - sum(E, { cls: 'X', from, to }) - sum(E, { cls: 'O', from, to }) - sum(E, { cls: 'S', from, to });
  const items = [
    ['Customers owe you more', -d(CUST), 'customers'], ['Cheques received but not yet cleared (not in the bank yet)', -d(CHEQUES), 'cheques'], ['Stock rose', -d(STOCK), 'stock'], ['Suppliers are owed more', -d(SUPP), 'suppliers'], ['Loans: money borrowed less repaid (the interest is already in profit)', -d(['2500', '2550']), 'loans'],
    ['Equipment bought, less wear charged', -d(['1500', '1510', '1590']), 'equipment'], ['Taken out by the director, less put in', -d(['2600']), 'director'], ['VAT and other bills', -d(['1410', '2400', '2200', '2210', '2220', '2410', '1400', '2310']), 'bills'], ['Capital and equity entries', -d(['3000', '3100', '3200', '3300']), 'capital'],
  ];
  const known = items.reduce((s, [, v]) => s + v, 0) || 0; const change = closing - opening; const other = (change - profit - known) || 0;
  return { from, to, funds_opening: opening, funds_closing: closing, funds_change: (closing - opening) || 0, cheques_opening: cheques0, cheques_closing: cheques1, cheques_change: (cheques1 - cheques0) || 0, profit: profit || 0, items: items.map(([label, amount, key]) => ({ label, amount: amount || 0, key })).filter((x) => x.amount), other, explained: other === 0,
    brought_in: { funds: broughtFunds, total_funds: upTo(funds), customers: inPeriod(CUST), suppliers: -inPeriod(SUPP), stock: inPeriod(STOCK) } };
}

__exports.yearPeriod = yearPeriod;
__exports.reportPeriod = reportPeriod;
__exports.expensesByCategory = expensesByCategory;
__exports.periodReport = periodReport;
__exports.monthReport = monthReport;
__exports.yearReport = yearReport;
__exports.profitAndCash = profitAndCash;
};
__defs["ui/screens_reports.mjs"] = function (__exports) {
// Reports (0.7.0, I): a month, a year, and why profit and money differ. Everything is read from the books; making a PDF changes nothing.
// Wording follows the owner's weekly report: Sales, Cost of sales, Gross profit, Margin, Expenses, Profit after expenses. The director's withdrawals are shown apart from expenses.
const { S, ACT, esc, rs, m, mSigned, card, row, btn, note, empty, go, today, niceDate, safe } = __r("ui/state.mjs");
const V = __r("app/views.mjs");
const { monthReport, yearReport, profitAndCash } = __r("app/reporting.mjs");
const { monthlyDoc, annualDoc, profitCashDoc, outstandingDoc } = __r("app/docs.mjs");
const { outstandingNow } = __r("app/monitor.mjs");
const { niceMonth } = __r("app/fmt.mjs");
const { addDays } = __r("engine/dates.mjs");
const { preparePdf, pdfCard } = __r("ui/share.mjs");

const tenths = (t) => (t === null || t === undefined ? '-' : `${t < 0 ? '-' : ''}${Math.trunc(Math.abs(t) / 10)}.${Math.abs(t) % 10}%`);
const num = (c) => rs(c, { dash: false }).replace('Rs ', '');
const business = () => S.lists.business();
const lastDay = (ym) => { const [y, mo] = ym.split('-').map(Number); return addDays(`${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}-01`, -1); };

function reports() {
  const r = S.route; if (r.screen === 'bridge') return bridgeScreen(r.p); if (r.screen === 'outstanding') return outstandingScreen();
  const view = S.repView || 'month'; const seg = `<div class="seg"><button class="${view === 'month' ? 'on' : ''}" data-act="repView" data-v="month">Month</button><button class="${view === 'year' ? 'on' : ''}" data-act="repView" data-v="year">Year</button></div>`;
  return `<header class="top"><h1>Reports</h1></header>${seg}${view === 'year' ? yearView() : monthScreen()}`;
}
ACT.repView = (e) => { S.repView = e.dataset.v; S.render(); };
ACT.basis = (e) => { S.basis = e.dataset.b; S.render(); }; ACT.month = (e) => { S.monthPick = e.dataset.ym; S.render(); }; ACT.yearPick = (e) => { S.yearPick = Number(e.dataset.y); S.render(); };

function monthScreen() {
  const E = S.engine; const nowYm = today().slice(0, 7); const ym = S.monthPick || nowYm; const basis = S.basis;
  const shift = (k) => { const [y, mo] = ym.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 7); };
  const v = monthReport(E, ym, { basis, today: today() });
  let out = `<div class="seg"><button class="${basis === 'trading' ? 'on' : ''}" data-act="basis" data-b="trading">Trading weeks</button><button class="${basis === 'calendar' ? 'on' : ''}" data-act="basis" data-b="calendar">Calendar month</button></div>`;
  out += `<div class="monthbar"><button class="btn quiet" data-act="month" data-ym="${shift(-1)}" aria-label="Previous month">‹</button><b>${esc(niceMonth(ym))}</b>${shift(1) <= nowYm ? `<button class="btn quiet" data-act="month" data-ym="${shift(1)}" aria-label="Next month">›</button>` : '<span class="btn quiet disabled" aria-hidden="true"></span>'}</div>`;
  out += card(esc(v.label), `${v.note_unfinished ? note(v.note_unfinished, 'warn') : ''}${note(`Covers ${niceDate(v.period.from)} to ${niceDate(v.period.to)}${v.period.basis === 'trading' ? ': the whole trading weeks that end in this month. Every figure on this page, including the expense categories and what the director took, uses these same dates.' : '.'}`)}${row('Sales', m(v.revenue))}${row('Cost of sales', m(v.cost_of_sales))}${row('Gross profit', mSigned(v.gross_profit), 'total')}${row('Margin', tenths(v.margin_tenths))}${row('Expenses', m(v.expenses))}${row('Profit after expenses', mSigned(v.net_profit), 'total')}${v.provisional_weeks ? note(`${v.provisional_weeks} week(s) in this month are provisional: a stock count or a supplier invoice is still missing, so cost of sales and profit may change.`, 'warn') : ''}${v.estimate ? note('Estimate: there is no stock count at the end of this month.', 'warn') : ''}${v.coverage_note ? note(v.coverage_note, 'warn') : ''}${v.previous ? `${row(`Sales compared with ${niceMonth(v.previous.month)}`, mSigned(v.previous.revenue_change))}${row('Gross profit compared with that month', mSigned(v.previous.gross_profit_change))}` : note('No comparison with an earlier month is shown unless both months are complete in this app.')}`);
  if (v.categories.length) out += card('Expenses by category', `${v.categories.map((c) => row(esc(c.name), m(c.amount))).join('')}${row('All expenses', m(v.expenses), 'total')}${row('Taken out by the director', m(v.director_withdrawals))}${note('What the director takes is not a business expense and does not reduce profit. It is shown here so you can see it.')}`);
  else out += card('Expenses by category', `${empty('No expenses in this month.')}${v.director_withdrawals ? row('Taken out by the director', m(v.director_withdrawals)) : ''}`);
  const b = v.balances; out += card(v.period.basis === 'trading' ? `Where things stand on ${esc(niceDate(b.as_of))}${v.finished ? '' : ' (so far)'}` : `Where things stand at the end of ${esc(niceMonth(ym))}${v.finished ? '' : ' (so far)'}`, `${row('Money in the till, bank and Juice', mSigned(b.funds_end))}${b.cheques_awaiting ? row('Cheques not yet cleared', m(b.cheques_awaiting)) : ''}${row('Customers owe you', m(b.owed_by_customers))}${row('You owe suppliers', m(b.owed_to_suppliers))}${row('Stock (counted)', m(b.stock))}`);
  const months = []; for (let i = 5; i >= 0; i--) { const [y, mo] = nowYm.split('-').map(Number); months.push(new Date(Date.UTC(y, mo - 1 - i, 1)).toISOString().slice(0, 7)); }
  const g = V.growth(E, months, basis); out += card('Last six months', `<table class="grid"><tr><th>Month</th><th>Sales</th><th>Gross profit</th><th>Margin</th></tr>${g.map((x) => `<tr><td>${esc(x.month)}${x.coverage === 'part' ? ' <small>(part)</small>' : x.coverage === 'none' ? ' <small>(old app)</small>' : ''}</td><td>${x.coverage === 'none' ? '—' : num(x.revenue)}</td><td>${x.coverage === 'none' ? '—' : num(x.gross_profit)}</td><td>${tenths(x.margin_tenths)}</td></tr>`).join('')}</table>${g.some((x) => x.coverage !== 'full') ? note('A month marked (part) holds only the days since the new app started; a month marked (old app) is in the old app. Neither is compared with a full month, so no growth figure is shown for them.', 'warn') : ''}${note(basis === 'trading' ? 'A trading week counts in the month it ends.' : 'Calendar months split weeks by date.')}`);
  out += `<div class="actions">${btn('Profit and cash', 'go', { tab: 'reports', screen: 'bridge', p: JSON.stringify({ from: v.period.from, to: v.period.to, basis: v.period.basis }) }, 'ghost')} ${btn(S.busyPdf ? 'Making PDF…' : 'Month PDF', 'pdfMonth', { ym }, 'ghost')} ${btn('Outstanding by week', 'go', { tab: 'reports', screen: 'outstanding' }, 'ghost')}</div>${pdfCard()}`;
  return out;
}
// What is still owed to the business and by the business, under the week each item came from. It is "as it stands today": payments, credit notes and write-offs are already taken off.
// Every figure is read from the same entries as the weekly screens; Open this week shows the entries behind it.
function outstandingScreen() {
  const o = outstandingNow({ E: S.engine, ops: S.ops }); const t = today();
  const part = (title, g, who) => card(title, `${row(`Total ${who}`, m(g.total), 'total')}${g.other_total ? `<details class="card"><summary>Balance brought from the old app or not itemised: ${esc(rs(g.other_total))}</summary>${g.other.map((r) => row(esc(r.name), m(r.open))).join('')}</details>` : ''}${g.weeks.length ? g.weeks.map((w) => `<details class="card"><summary>Week of ${esc(niceDate(w.monday))}: ${esc(rs(w.total))}</summary>${w.parties.map((r) => row(`${esc(r.name)} <small>${r.count} ${/suppliers/.test(who) ? (r.count === 1 ? 'purchase' : 'purchases') : (r.count === 1 ? 'sale' : 'sales')}</small>`, m(r.open))).join('')}<div class="actions">${btn('Open this week', 'openMonitor', { monday: w.monday }, 'ghost')}</div></details>`).join('') : (g.other_total ? '' : empty('Nothing outstanding.'))}`);
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Outstanding by week</h1><small>As it stands on ${esc(niceDate(t))}</small></header>${note('Each line adds up the unpaid sales or purchases of one customer or supplier from one week, after payments, credit notes and write-offs. Open this week shows the entries behind it. A write-off is not a payment.')}${part('Customers owe you', o.customers, 'owed by customers')}${part('You owe suppliers', o.suppliers, 'owed to suppliers')}<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Outstanding PDF', 'pdfOutstanding', {}, `ghost ${S.busyPdf ? 'disabled' : ''}`)}</div>${S.busyPdf ? '<p class="inl-status" role="status">Making the PDF…</p>' : ''}${pdfCard()}`;
}
ACT.pdfOutstanding = safe(async () => { S.busyPdf = true; S.render(); try { await preparePdf(outstandingDoc({ outstanding: outstandingNow({ E: S.engine, ops: S.ops }), asOf: today() }, business()), { size: 'A4' }); } finally { S.busyPdf = false; S.render(); } });
ACT.pdfMonth = safe(async (e) => {
  const ym = e.dataset.ym; const v = monthReport(S.engine, ym, { basis: S.basis, today: today() });
  await preparePdf(monthlyDoc({ month: ym, view: v, expenses: v.categories.map((c) => ({ label: c.name, amount: c.amount })), director: v.director_withdrawals, owed: v.balances.owed_by_customers, owing: v.balances.owed_to_suppliers, asOf: today() }, business()), { size: 'A4' });
});

function yearView() {
  const E = S.engine; const yr = S.yearPick || Number(today().slice(0, 4)); const y = yearReport(E, yr, { today: today(), basis: S.basis });
  let out = `<div class="monthbar"><button class="btn quiet" data-act="yearPick" data-y="${yr - 1}" aria-label="Previous year">‹</button><b>${yr}</b>${yr < Number(today().slice(0, 4)) ? `<button class="btn quiet" data-act="yearPick" data-y="${yr + 1}" aria-label="Next year">›</button>` : '<span class="btn quiet disabled" aria-hidden="true"></span>'}</div>`;
  out += `<div class="seg"><button class="${S.basis === 'trading' ? 'on' : ''}" data-act="basis" data-b="trading">Trading weeks</button><button class="${S.basis === 'calendar' ? 'on' : ''}" data-act="basis" data-b="calendar">Calendar month</button></div>`;
  const t = y.total; out += card(`${yr}${y.partial ? ' so far' : ''}${y.closed ? ' (year closed)' : ''}`, `${y.notes.map((n) => note(n, 'warn')).join('')}${row('Sales', m(t.revenue))}${row('Cost of sales', m(t.cost_of_sales))}${row('Gross profit', mSigned(t.gross_profit), 'total')}${row('Margin', tenths(t.margin_tenths))}${row('Expenses', m(t.expenses))}${row('Profit after expenses', mSigned(t.profit), 'total')}${row('Taken out by the director', m(t.director))}${note('Months not held in this app are left out of these totals, and a month that has not finished is shown but not treated as complete.')}`);
  out += card('Month by month', `<table class="grid"><tr><th>Month</th><th>Sales</th><th>Profit</th></tr>${y.rows.map((r) => `<tr><td>${esc(niceMonth(r.ym))}${r.coverage === 'none' ? ' <small>(old app)</small>' : r.coverage === 'part' ? ' <small>(part)</small>' : !r.finished ? ' <small>(so far)</small>' : ''}</td><td>${r.coverage === 'none' ? '—' : num(r.revenue)}</td><td>${r.coverage === 'none' ? '—' : num(r.profit)}</td></tr>`).join('')}</table>`);
  if (y.categories.length) out += card('Expenses by category', `${y.categories.map((c) => row(esc(c.name), m(c.amount))).join('')}`);
  const b = y.balances; out += card(`Where things stand${y.through < today() ? ` on ${esc(niceDate(y.through))}` : ' today'}`, `${row('Money in the till, bank and Juice', mSigned(b.funds_end))}${b.cheques_awaiting ? row('Cheques not yet cleared', m(b.cheques_awaiting)) : ''}${row('Customers owe you', m(b.owed_by_customers))}${row('You owe suppliers', m(b.owed_to_suppliers))}${row('Stock (counted)', m(b.stock))}`);
  out += `<div class="actions">${btn('Profit and cash for the year', 'go', { tab: 'reports', screen: 'bridge', p: JSON.stringify({ from: y.period.from, to: y.period.to, basis: y.period.basis }) }, 'ghost')} ${btn(S.busyPdf ? 'Making PDF…' : 'Year PDF', 'pdfYear', { y: yr }, 'ghost')}</div>${pdfCard()}`;
  return out;
}
ACT.pdfYear = safe(async (e) => {
  const yr = Number(e.dataset.y); const y = yearReport(S.engine, yr, { today: today(), basis: S.basis });
  const rows = y.rows.map((r) => ({ month: r.ym, coverage: r.coverage === 'full' && !r.finished ? 'part' : r.coverage, revenue: r.revenue, gross_profit: r.gross_profit, margin_tenths: r.margin_tenths, expenses: r.expenses, net_profit: r.profit }));
  await preparePdf(annualDoc({ year: yr, rows, asOf: today(), period: y.period }, business()), { size: 'A4' });
});

// Profit and cash: where the money started, what the business earned, what happened to customers, suppliers, stock, loans, equipment and the director's account, and where the money is now.
function bridgeScreen(p) {
  const b = profitAndCash(S.engine, p.from, p.to);
  return `<header class="top"><button class="back" data-act="back">‹ Back</button><h1>Profit and cash</h1><small>${niceDate(p.from)} to ${niceDate(p.to)}${p.basis === 'trading' ? ' · whole trading weeks' : ''}</small></header>${card('', `${row('Money in the till, bank and Juice at the start', mSigned(b.funds_opening), 'total')}${note('This is money the business already had. It is not profit and it is not cash made in this period.')}${b.brought_in.total_funds ? note(`Of this, ${rs(b.brought_in.total_funds)} was brought from the old app${b.brought_in.funds ? ' (entered in this period)' : ''}. It is your starting position, not money the business has made since.`) : ''}${row('Profit in the period', mSigned(b.profit), 'total')}${b.items.map((x) => row(esc(x.label), mSigned(x.amount))).join('')}${b.other ? row('Other (not itemised)', mSigned(b.other)) : ''}${row('Money in the till, bank and Juice at the end', mSigned(b.funds_closing), 'total')}${row('Change in that money', mSigned(b.funds_change))}${note(b.explained ? 'Every rupee of the change is accounted for.' : 'A part could not be explained: look at Advanced accounting.', b.explained ? '' : 'warn')}${b.cheques_closing ? note(`Cheques received but not yet cleared (${rs(b.cheques_closing)}) are not counted as money in the bank until they clear.`) : ''}`)}<div class="actions">${btn(S.busyPdf ? 'Making PDF…' : 'Profit and cash PDF', 'pdfBridge', { from: p.from, to: p.to }, 'ghost')}</div>${pdfCard()}`;
}
ACT.pdfBridge = safe(async (e) => {
  const b = profitAndCash(S.engine, e.dataset.from, e.dataset.to);
  await preparePdf(profitCashDoc({ bridge: { from: b.from, to: b.to, profit: b.profit, items: b.items, other: b.other, brought_in: b.brought_in }, opening: b.funds_opening, closing: b.funds_closing, asOf: today() }, business()), { size: 'A4' });
});

__exports.reports = reports;
};
__defs["app/lists.mjs"] = function (__exports) {
// The owner's pick-lists and small settings, kept on the phone in the app database (so they are part of every backup): cuts by kind of meat,
// stock items, which customers have meat held for them, and the business details printed on documents. Nothing here touches the ledger.
const DEFAULTS = {
  beefCuts: ['Rump', 'Sirloin', 'Ribeye', 'Fillet', 'Mince Beef', 'Chops', 'Short Ribs', 'Mix', '1 full', '1/2 with offals', '1/2 no offals', 'Offals'],
  lambCuts: ['Mince Lamb', 'Lamb Leg', 'Lamb Chops'], chickenCuts: ['Chicken Fillet', 'Whole Chicken'], stockItems: ['Boneless', 'Bone-in', 'Rump/Sirloin', 'Ribeye'],
};
// The carcass purchase categories are part of the app, not something to set up: they are always on the beef list, whatever list was saved before, and cannot be taken off it.
const STANDARD_BEEF = ['1 full', '1/2 with offals', '1/2 no offals', 'Offals'];
const LIST_KINDS = { beef: 'beefCuts', lamb: 'lambCuts', chicken: 'chickenCuts', other: 'beefCuts' };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

class Lists {
  constructor(db) { this.db = db; }
  get() { const r = this.db.get('settings', 'lists') || { value: {} }; const v = r.value || r; const out = {}; for (const k of Object.keys(DEFAULTS)) out[k] = Array.isArray(v[k]) && v[k].length ? v[k].slice() : DEFAULTS[k].slice(); for (const c of STANDARD_BEEF) if (!out.beefCuts.some((x) => x.toLowerCase() === c.toLowerCase())) out.beefCuts.push(c); return out; }
  cuts(category) { return this.get()[LIST_KINDS[category] || 'beefCuts']; }
  async add(listKey, name) {
    const n = clean(name); if (!n) return false; const cur = this.get(); if (!(listKey in DEFAULTS)) return false; if (cur[listKey].some((x) => x.toLowerCase() === n.toLowerCase())) return false;
    cur[listKey] = [...cur[listKey], n]; await this.db.commit([{ store: 'settings', key: 'lists', value: { value: cur } }]); return true;
  }
  // Taking a name off a pick-list only changes the list. Entries already saved keep the name they were saved with.
  async remove(listKey, name) { if (listKey === 'beefCuts' && STANDARD_BEEF.some((c) => c.toLowerCase() === String(name).toLowerCase())) return false; const cur = this.get(); if (!(listKey in DEFAULTS)) return false; const next = cur[listKey].filter((x) => x !== name); if (next.length === cur[listKey].length || !next.length) return false; cur[listKey] = next; await this.db.commit([{ store: 'settings', key: 'lists', value: { value: cur } }]); return true; }
  // Customers who have meat held for them (dry-ageing). The owner turns this on for a customer; the weekly credit entry then offers "On stock".
  holders() { const r = this.db.get('settings', 'stock_holders'); return (r && r.value) || []; }
  holds(partyId) { return this.holders().includes(partyId); }
  async setHolder(partyId, on) { const cur = new Set(this.holders()); if (on) cur.add(partyId); else cur.delete(partyId); await this.db.commit([{ store: 'settings', key: 'stock_holders', value: { value: [...cur] } }]); }
  // What the owner has counted or checked OUTSIDE the app for a money account (the cash in the till, a bank statement, Juice records). A check is a separate, dated record. It never changes a balance.
  fundChecks(fundId) { const r = this.db.get('settings', 'fund_checks'); const v = (r && r.value) || {}; return (v[fundId] || []).slice(); }
  async addFundCheck(fundId, rec) { const r = this.db.get('settings', 'fund_checks'); const all = { ...((r && r.value) || {}) }; all[fundId] = [...(all[fundId] || []), rec].slice(-60); await this.db.commit([{ store: 'settings', key: 'fund_checks', value: { value: all } }]); }
  // Regular bills and commitments (rent, loan instalments, licences, insurance): a reminder list the owner keeps. A commitment falling due is NEVER a payment; it is paid only when a payment is recorded.
  commitments() { const r = this.db.get('settings', 'commitments'); return ((r && r.value) || []).slice(); }
  async saveCommitments(list) { await this.db.commit([{ store: 'settings', key: 'commitments', value: { value: list } }]); }
  // What each customer is set up for. An ordinary credit customer needs only the simple ledger; a business customer can also have formal invoices and statements, and meat held on their behalf
  // (dry-ageing stock), switched on independently. Changing it never touches any record: it only decides which screens and documents are offered.
  capsRecord(partyId) { const r = this.db.get('settings', 'customer_caps'); const v = (r && r.value) || {}; return v[partyId] || null; }
  async setCaps(partyId, patch) {
    const r = this.db.get('settings', 'customer_caps'); const all = { ...((r && r.value) || {}) }; const cur = all[partyId] || {}; all[partyId] = { ...cur, ...patch }; const ops = [{ store: 'settings', key: 'customer_caps', value: { value: all } }];
    if (patch.stock !== undefined) { const h = new Set(this.holders()); if (patch.stock) h.add(partyId); else h.delete(partyId); ops.push({ store: 'settings', key: 'stock_holders', value: { value: [...h] } }); }
    await this.db.commit(ops);
  }
  // Offals credit notes that confirm an offals entitlement already taken into the supplier's account. The entitlement is the original; this is only its confirmation, so it never deducts again.
  offalsConfirmed() { const r = this.db.get('settings', 'offals_confirmed'); return (r && r.value) || {}; }
  async confirmOffals(entitlement, rec) { const cur = { ...this.offalsConfirmed() }; cur[entitlement] = rec; await this.db.commit([{ store: 'settings', key: 'offals_confirmed', value: { value: cur } }]); }
  // Business details for documents. They are typed on the phone and stay there: they are never part of the program files.
  business() { const r = this.db.get('settings', 'business'); return Object.assign({ name: '', company: '', address: '', phone: '', bank: '', brn: '', vat: '', terms_days: 7 }, (r && r.value) || {}); }
  async setBusiness(v) { const cur = this.business(); const next = { ...cur }; for (const k of Object.keys(cur)) if (v[k] !== undefined) next[k] = k === 'terms_days' ? Math.max(0, Math.min(365, Number(v[k]) || 0)) : clean(v[k]); await this.db.commit([{ store: 'settings', key: 'business', value: { value: next } }]); return next; }
}

__exports.STANDARD_BEEF = STANDARD_BEEF;
__exports.LIST_KINDS = LIST_KINDS;
__exports.Lists = Lists;
};
__defs["ui/main.mjs"] = function (__exports) {
// The app shell: opens the stores, shows the five areas, routes taps. No network calls anywhere in this file or the files it uses.
const { S, ACT, esc, el, clock, toast, go, back } = __r("ui/state.mjs");
const { CONFIG } = __r("app/config.mjs");
const { openStores, originCheck } = __r("app/open.mjs");
const { Engine } = __r("engine/engine.mjs");
const { IdbPersistence } = __r("engine/idb_persistence.mjs");
const { Ops } = __r("app/ops.mjs");
const { MigrationCentre } = __r("app/migration/centre.mjs");
const { BackupManager, seedPersistence } = __r("app/backup.mjs");
const { home, accounts, chooser, formScreen, addPartyScreen, postingScreen, onFormInput } = __r("ui/screens_main.mjs");
const { more } = __r("ui/screens_more.mjs");
const { reports } = __r("ui/screens_reports.mjs");
const { weekly } = __r("ui/screens_week.mjs");
const { Lists } = __r("app/lists.mjs");
const { WeekDesk } = __r("app/week.mjs");

const TABS = [['home', 'Home', '⌂'], ['weekly', 'Weekly', '▤'], ['accounts', 'Accounts', '☰'], ['reports', 'Reports', '◔'], ['more', 'More', '⋯']];
const wire = (engine) => { S.engine = engine; S.cd = null; S.lists = new Lists(S.db); S.ops = new Ops({ engine, clock, lists: S.lists }); S.wk = new WeekDesk({ engine, ops: S.ops, lists: S.lists }); S.mc = new MigrationCentre({ db: S.db, engine, clock }); };
S.setEngine = wire;
S.openLedger = async (name, id) => { const p = await new IdbPersistence(name).open(); return Engine.open({ persistence: p, clock, expectLedgerId: id }); };
S.reopenAfterSwitch = async () => { S.mig = {}; S.form = null; S.back = []; S.route = { tab: 'home', screen: null, p: {} }; };

function screen() {
  const r = S.route; if (r.screen === 'chooser') return chooser(); if (r.screen === 'form') return formScreen(); if (r.screen === 'posting') return postingScreen(); if (r.screen === 'addparty') return addPartyScreen();
  return ({ home, weekly, accounts, reports, more }[r.tab] || home)();
}
S.render = () => {
  const app = el('app'); if (!app || !S.engine) return; const r = S.route; const topLevel = !r.screen && ['home', 'accounts', 'reports'].includes(r.tab);
  const banners = [`<div class="banner test">${esc(S.config.banner)}</div>`]; if (S.originCheck && S.originCheck.level === 'warn') banners.push(`<div class="banner warn">${esc(S.originCheck.message)}</div>`);
  if (!S.standalone && S.origin && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(S.origin)) banners.push('<div class="banner warn">You are in a browser tab. Open the app from the Home Screen icon so its data stays in one place.</div>');
  if (S.update) banners.push(`<div class="banner info">An update is available. <button class="linkbtn" data-act="applyUpdate">Update now</button></div>`);
  const active = document.activeElement; const keep = active && active.id ? { id: active.id, start: active.selectionStart, end: active.selectionEnd } : null;
  app.innerHTML = `${banners.join('')}<main class="screen">${topLevel ? '<div class="topbar"><button class="btn primary small newtx" data-act="newTx">+ New transaction</button></div>' : ''}${screen()}</main><nav class="tabs">${TABS.map(([id, label, ic]) => `<button class="${S.route.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}"><span>${ic}</span>${label}</button>`).join('')}</nav><div id="toast" class="toast ${S.toast ? 'show ' + S.toast.kind : ''}" role="status">${S.toast ? esc(S.toast.text) : ''}</div>`;
  if (keep) { const n = document.getElementById(keep.id); if (n) { n.focus(); try { n.setSelectionRange(keep.start, keep.end); } catch { /* not a text field */ } } }
  document.body.classList.toggle('typing', isField(document.activeElement));   // a screen redraw can remove the field that had the keyboard: the bottom bar must not stay hidden
};
ACT.tab = (e) => { S.back = []; S.route = { tab: e.dataset.tab, screen: null, p: {} }; S.render(); window.scrollTo(0, 0); };
ACT.back = () => back();
ACT.applyUpdate = () => { if (S.swReg && S.swReg.waiting) S.swReg.waiting.postMessage('SKIP_WAITING'); };

function block(title, message, code) { el('app').innerHTML = `<div class="banner test">${esc(CONFIG.banner)}</div><main class="screen"><section class="card accent"><h2>${esc(title)}</h2><p>${esc(message)}</p><p class="note">Nothing was changed. (${esc(code || '')})</p></section></main>`; }

async function boot() {
  S.config = CONFIG; S.origin = location.origin; S.standalone = !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); S.originCheck = originCheck(S.origin, CONFIG);
  try {
    const { engine, db, status } = await openStores({ idb: indexedDB, config: CONFIG, origin: S.origin, clock }); S.db = db; S.status = status;
    S.bm = new BackupManager({ getEngine: () => S.engine, setEngine: (e) => wire(e), db, config: CONFIG, clock, newPersistence: (name) => new IdbPersistence(name).open(), seed: seedPersistence, device: 'iPhone (this device)' });
    wire(engine); const rec = await S.mc.recover(); if (rec.recovered) toast('Finished an interrupted activation');
    if (navigator.storage && navigator.storage.persist) { S.storageInfo = { persisted: await navigator.storage.persist() }; }
    S.render();
  } catch (e) { block(e.code === 'OLD_APP_ORIGIN' ? 'Wrong address' : 'The app did not open', e.message || String(e), e.code); return; }
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) { const hadController = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js').then((reg) => { S.swReg = reg; const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { S.update = true; S.render(); } }); if (reg.waiting && navigator.serviceWorker.controller) { S.update = true; S.render(); } reg.addEventListener('updatefound', () => watch(reg.installing)); let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } }); }).catch(() => {}); }
}

document.addEventListener('submit', (ev) => { ev.preventDefault(); });
document.addEventListener('click', (ev) => { const t = ev.target.closest('[data-act]'); if (!t || t.classList.contains('disabled')) return; const h = ACT[t.dataset.act]; if (h) { ev.preventDefault(); const pend = S.flushGrid && !/^grid/.test(t.dataset.act) ? S.flushGrid() : null; if (pend && pend.then) { pend.then((go) => { if (go !== false) h(t, ev); }); return; } h(t, ev); } });
// What was being typed is saved when the app goes to the background or closes.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.flushGrid) S.flushGrid(); }); window.addEventListener('pagehide', () => { if (S.flushGrid) S.flushGrid(); });
// With the keyboard open the bottom bar steps aside, and the field being typed in is brought into view above the keyboard.
let typingTimer = null; const isField = (n) => n && n.matches && n.matches('input:not([type=checkbox]):not([type=radio]),select,textarea');
document.addEventListener('focusin', (ev) => { if (!isField(ev.target)) return; clearTimeout(typingTimer); document.body.classList.add('typing'); const t = ev.target; if (S.refocusing) return; setTimeout(() => { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* old browser */ } }, 320); });
document.addEventListener('focusout', () => { clearTimeout(typingTimer); typingTimer = setTimeout(() => document.body.classList.remove('typing'), 350); });
document.addEventListener('input', (ev) => { const t = ev.target; if (t.matches && t.matches('[data-f]') && t.tagName !== 'SELECT' && t.type !== 'checkbox') onFormInput(t); else if (t.dataset && t.dataset.in && ACT[t.dataset.in]) ACT[t.dataset.in](t); });
document.addEventListener('change', (ev) => { const t = ev.target; if (t.matches && t.matches('[data-f]') && (t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'date')) onFormInput(t); else if (t.dataset && t.dataset.chg && ACT[t.dataset.chg]) ACT[t.dataset.chg](t); });
window.addEventListener('error', (e) => { try { toast(`Something went wrong: ${e.message}`, 'err'); } catch { /* shell not ready */ } });
window.addEventListener('unhandledrejection', (e) => { try { toast(`Something went wrong: ${e.reason && e.reason.message ? e.reason.message : e.reason}`, 'err'); } catch { /* shell not ready */ } });
boot();


};
__r("ui/main.mjs");
})();

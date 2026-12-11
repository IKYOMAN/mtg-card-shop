// Shared helpers for Cloudflare Pages Functions (zero external dependencies)

const COOKIE_NAME = "mtg_seller_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function getSigningSecret(env) {
  return String(env.SESSION_SECRET || env.SELLER_PASSWORD || "");
}

async function hmacSign(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualStr(a, b) {
  const aa = String(a || "");
  const bb = String(b || "");
  const len = Math.max(aa.length, bb.length);
  let diff = aa.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    diff |= (aa.charCodeAt(i) || 0) ^ (bb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export async function verifySellerPassword(inputPassword, env) {
  const expected = String(env.SELLER_PASSWORD || "");
  if (!expected) return { ok: false, notConfigured: true };
  return { ok: timingSafeEqualStr(String(inputPassword || ""), expected), notConfigured: false };
}

export async function createSessionCookie(request, env) {
  const secret = getSigningSecret(env);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = `seller.${exp}`;
  const sig = await hmacSign(secret, payload);
  const token = `${payload}.${sig}`;
  const isHttps = new URL(request.url).protocol === "https:";
  const secureFlag = isHttps ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}${secureFlag}`;
}

export function clearSessionCookie(request) {
  const isHttps = new URL(request.url).protocol === "https:";
  const secureFlag = isHttps ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`;
}

export async function isSellerAuthenticated(request, env) {
  const secret = getSigningSecret(env);
  if (!secret) return false;
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;
  const parts = match[1].split(".");
  if (parts.length !== 3 || parts[0] !== "seller") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expectedSig = await hmacSign(secret, `${parts[0]}.${parts[1]}`);
  return timingSafeEqualStr(parts[2], expectedSig);
}

export async function requireSeller(context) {
  const ok = await isSellerAuthenticated(context.request, context.env);
  if (!ok) {
    return jsonResponse({ ok: false, error: "Seller authentication required" }, 401);
  }
  return null;
}

let schemaBootstrapped = false;

export async function ensureSchema(db) {
  if (!db) throw new Error("D1 binding 'DB' is not configured in Cloudflare Pages settings.");
  if (schemaBootstrapped) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stable_key TEXT NOT NULL UNIQUE,
      quantity INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      finish TEXT NOT NULL DEFAULT 'Normal',
      condition TEXT NOT NULL DEFAULT 'NM',
      date_added TEXT DEFAULT '',
      language TEXT NOT NULL DEFAULT 'EN',
      purchase_price TEXT DEFAULT '',
      tags TEXT DEFAULT '',
      edition_name TEXT DEFAULT '',
      edition_code TEXT DEFAULT '',
      multiverse_id TEXT DEFAULT '0',
      scryfall_id TEXT DEFAULT '',
      collector_number TEXT DEFAULT '',
      sale_status TEXT NOT NULL DEFAULT 'unlisted',
      ckd_price TEXT DEFAULT '',
      custom_rate TEXT DEFAULT '',
      custom_thb TEXT DEFAULT '',
      ckd_url TEXT DEFAULT '',
      price_locked INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_cards_sale_status ON cards (sale_status)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      buyer_contact TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL,
      total_qty INTEGER NOT NULL DEFAULT 0,
      total_thb REAL NOT NULL DEFAULT 0,
      total_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      seller_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT DEFAULT ''
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders (status, created_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS shop_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`),
    db.prepare(`INSERT OR IGNORE INTO shop_config (key, value) VALUES ('globalRate', '25')`),
    db.prepare(`INSERT OR IGNORE INTO shop_config (key, value) VALUES ('rounding', '5')`),
    db.prepare(`INSERT OR IGNORE INTO shop_config (key, value) VALUES ('fbMessengerUrl', '')`),
    db.prepare(`INSERT OR IGNORE INTO shop_config (key, value) VALUES ('shopOpen', 'true')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS auth_attempts (
      ip TEXT PRIMARY KEY,
      fails INTEGER NOT NULL DEFAULT 0,
      lock_until INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS order_rate_limits (
      ip TEXT PRIMARY KEY,
      window_start INTEGER NOT NULL DEFAULT 0,
      count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`)
  ]);
  schemaBootstrapped = true;
}

export async function readShopConfig(db) {
  await ensureSchema(db);
  const { results } = await db.prepare("SELECT key, value FROM shop_config").all();
  const cfg = { globalRate: 25, rounding: 5, fbMessengerUrl: "", shopOpen: true };
  for (const row of results || []) {
    if (row.key === "globalRate" && Number(row.value) > 0) cfg.globalRate = Number(row.value);
    else if (row.key === "rounding" && Number.isFinite(Number(row.value))) cfg.rounding = Number(row.value);
    else if (row.key === "fbMessengerUrl") cfg.fbMessengerUrl = String(row.value || "");
    else if (row.key === "shopOpen") cfg.shopOpen = String(row.value).toLowerCase() !== "false";
  }
  return cfg;
}

export function applyRounding(val, rounding) {
  const r = Number(rounding);
  if (!r || r <= 0) return Math.round(val * 100) / 100;
  return Math.round(val / r) * r;
}

export function computeCardPriceServer(cardRow, config) {
  const rate =
    cardRow.custom_rate !== "" && Number(cardRow.custom_rate) > 0
      ? Number(cardRow.custom_rate)
      : Number(config.globalRate) || 25;
  const ckdUsd =
    cardRow.ckd_price !== "" && !Number.isNaN(Number(cardRow.ckd_price))
      ? Number(cardRow.ckd_price)
      : null;
  let thb = null;
  let isCustomThb = false;
  if (cardRow.custom_thb !== "" && !Number.isNaN(Number(cardRow.custom_thb))) {
    thb = Number(cardRow.custom_thb);
    isCustomThb = true;
  } else if (ckdUsd !== null) {
    thb = applyRounding(ckdUsd * rate, config.rounding);
  }
  return { ckdUsd, rate, thb, isCustomThb };
}

export function makeStableKey(c) {
  const idPart = String(c.scryfallId || c.scryfall_id || c.name || "").trim().toLowerCase();
  const ed = String(c.editionCode || c.edition_code || "").trim().toLowerCase();
  const num = String(c.collectorNumber || c.collector_number || "").trim();
  const fin = String(c.finish || "Normal").trim();
  const cond = String(c.condition || "NM").trim();
  const lang = String(c.language || "EN").trim();
  return `${idPart}|${ed}|${num}|${fin}|${cond}|${lang}`;
}

-- ============================================================
-- ร้านดูเถื่อน(แต่ของจิงนะ) — MTG Card Shop (Cloudflare D1 Schema)
-- ============================================================

CREATE TABLE IF NOT EXISTS cards (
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
  sale_status TEXT NOT NULL DEFAULT 'unlisted', -- 'for_sale' | 'hold' | 'not_for_sale' | 'unlisted'
  ckd_price TEXT DEFAULT '',
  custom_rate TEXT DEFAULT '',
  custom_thb TEXT DEFAULT '',
  ckd_url TEXT DEFAULT '',
  price_locked INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cards_sale_status ON cards (sale_status);
CREATE INDEX IF NOT EXISTS idx_cards_scryfall_id ON cards (scryfall_id);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  buyer_contact TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  total_qty INTEGER NOT NULL DEFAULT 0,
  total_thb REAL NOT NULL DEFAULT 0,
  total_usd REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'cancelled'
  seller_note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders (status, created_at);

CREATE TABLE IF NOT EXISTS shop_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO shop_config (key, value) VALUES
  ('globalRate', '25'),
  ('rounding', '5'),
  ('fbMessengerUrl', ''),
  ('shopOpen', 'true');

CREATE TABLE IF NOT EXISTS auth_attempts (
  ip TEXT PRIMARY KEY,
  fails INTEGER NOT NULL DEFAULT 0,
  lock_until INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_rate_limits (
  ip TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL DEFAULT 0,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

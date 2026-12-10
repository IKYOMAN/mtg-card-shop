import { ensureSchema, jsonResponse } from "../_lib/auth.js";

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

function requireSyncToken(request, env) {
  const expected = String(env.SYNC_SECRET || env.SELLER_PASSWORD || "");
  if (!expected) {
    return jsonResponse({ ok: false, error: "SYNC_SECRET (or SELLER_PASSWORD) is not configured" }, 503);
  }
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !timingSafeEqualStr(token, expected)) {
    return jsonResponse({ ok: false, error: "Unauthorized sync token" }, 401);
  }
  return null;
}

// GET /api/sync-prices -> returns lightweight card list for the GitHub Actions CKD sync runner
export async function onRequestGet(context) {
  const denied = requireSyncToken(context.request, context.env);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const { results } = await db
      .prepare(
        "SELECT id, name, scryfall_id, finish, condition, ckd_price, ckd_url, price_locked FROM cards ORDER BY id ASC"
      )
      .all();
    return jsonResponse({ ok: true, cards: results || [] });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Failed to read cards" }, 500);
  }
}

// POST /api/sync-prices -> updates ONLY non-locked cards whose CKD price or URL actually changed
// Never touches the orders table (existing orders keep their frozen prices!).
export async function onRequestPost(context) {
  const denied = requireSyncToken(context.request, context.env);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const body = await context.request.json().catch(() => null);
    if (!body || !Array.isArray(body.updates)) {
      return jsonResponse({ ok: false, error: "Expected { updates: [...] }" }, 400);
    }

    const stmts = [];
    for (const u of body.updates) {
      const id = Number(u.id);
      if (!Number.isFinite(id) || id <= 0) continue;
      const ckdPrice = u.ckdPrice != null ? String(u.ckdPrice).trim() : "";
      const ckdUrl = u.ckdUrl != null ? String(u.ckdUrl).trim() : "";
      if (!ckdPrice && !ckdUrl) continue;

      if (ckdPrice && ckdUrl) {
        stmts.push(
          db
            .prepare(
              "UPDATE cards SET ckd_price = ?, ckd_url = ?, updated_at = datetime('now') WHERE id = ? AND price_locked = 0"
            )
            .bind(ckdPrice, ckdUrl, id)
        );
      } else if (ckdPrice) {
        stmts.push(
          db
            .prepare(
              "UPDATE cards SET ckd_price = ?, updated_at = datetime('now') WHERE id = ? AND price_locked = 0"
            )
            .bind(ckdPrice, id)
        );
      } else {
        stmts.push(
          db
            .prepare(
              "UPDATE cards SET ckd_url = ?, updated_at = datetime('now') WHERE id = ? AND price_locked = 0"
            )
            .bind(ckdUrl, id)
        );
      }
    }

    const CHUNK = 150;
    for (let i = 0; i < stmts.length; i += CHUNK) {
      await db.batch(stmts.slice(i, i + CHUNK));
    }

    return jsonResponse({ ok: true, updated: stmts.length });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Failed to update prices" }, 500);
  }
}

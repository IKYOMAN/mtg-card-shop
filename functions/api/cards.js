import {
  ensureSchema,
  isSellerAuthenticated,
  jsonResponse,
  makeStableKey,
  requireSeller
} from "../_lib/auth.js";

function mapRowToCard(row, includePrivate) {
  const saleStatus = row.sale_status || "unlisted";
  return {
    id: row.id,
    stableKey: row.stable_key,
    quantity: Number(row.quantity) || 0,
    name: row.name || "",
    finish: row.finish || "Normal",
    condition: row.condition || "NM",
    dateAdded: row.date_added || "",
    language: row.language || "EN",
    purchasePrice: includePrivate ? row.purchase_price || "" : "",
    tags: row.tags || "",
    editionName: row.edition_name || "",
    editionCode: (row.edition_code || "").toLowerCase(),
    multiverseId: row.multiverse_id || "0",
    scryfallId: row.scryfall_id || "",
    collectorNumber: row.collector_number || "",
    saleStatus,
    forSale: saleStatus === "for_sale",
    ckdPrice: row.ckd_price || "",
    customRate: row.custom_rate || "",
    customThb: row.custom_thb || "",
    ckdUrl: row.ckd_url || "",
    priceLocked: includePrivate ? Boolean(row.price_locked) : false
  };
}

export async function onRequestGet(context) {
  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const isSeller = await isSellerAuthenticated(context.request, context.env);

    const sql = isSeller
      ? "SELECT * FROM cards ORDER BY id ASC"
      : "SELECT * FROM cards WHERE sale_status IN ('for_sale', 'hold') AND quantity > 0 ORDER BY id ASC";
    const { results } = await db.prepare(sql).all();
    const cards = (results || []).map((r) => mapRowToCard(r, isSeller));

    return jsonResponse(
      { ok: true, cards, isSeller },
      200,
      isSeller
        ? { "Cache-Control": "no-store" }
        : { "Cache-Control": "public, max-age=15, s-maxage=30" }
    );
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Failed to load cards" }, 500);
  }
}

// Seller-only full collection sync (replaces D1 cards table with current Seller state)
export async function onRequestPost(context) {
  const denied = await requireSeller(context);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const body = await context.request.json().catch(() => null);
    if (!body || !Array.isArray(body.cards)) {
      return jsonResponse({ ok: false, error: "Expected { cards: [...] }" }, 400);
    }

    const cards = body.cards;
    // Deduplicate by stable_key while keeping order
    const seen = new Map();
    const deduped = [];
    for (const c of cards) {
      if (!c || !c.name) continue;
      let key = c.stableKey || makeStableKey(c);
      if (seen.has(key)) {
        const n = seen.get(key) + 1;
        seen.set(key, n);
        key = `${key}#${n}`;
      } else {
        seen.set(key, 1);
      }
      deduped.push({ ...c, _stableKey: key });
    }

    const insertSql = `INSERT INTO cards (
      stable_key, quantity, name, finish, condition, date_added, language,
      purchase_price, tags, edition_name, edition_code, multiverse_id,
      scryfall_id, collector_number, sale_status, ckd_price, custom_rate,
      custom_thb, ckd_url, price_locked, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`;

    const allStmts = [db.prepare("DELETE FROM cards")];
    for (const c of deduped) {
      const status = ["for_sale", "hold", "not_for_sale", "unlisted"].includes(c.saleStatus)
        ? c.saleStatus
        : c.forSale
        ? "for_sale"
        : "unlisted";
      allStmts.push(
        db.prepare(insertSql).bind(
          c._stableKey,
          Math.max(0, parseInt(c.quantity, 10) || 0),
          String(c.name || ""),
          String(c.finish || "Normal"),
          String(c.condition || "NM"),
          String(c.dateAdded || ""),
          String(c.language || "EN"),
          String(c.purchasePrice || ""),
          String(c.tags || ""),
          String(c.editionName || ""),
          String(c.editionCode || "").toLowerCase(),
          String(c.multiverseId || "0"),
          String(c.scryfallId || ""),
          String(c.collectorNumber || ""),
          status,
          String(c.ckdPrice || ""),
          String(c.customRate || ""),
          String(c.customThb || ""),
          String(c.ckdUrl || ""),
          c.priceLocked ? 1 : 0
        )
      );
    }

    // D1 batch handles hundreds of statements cleanly; chunk if > 200
    const CHUNK = 200;
    for (let i = 0; i < allStmts.length; i += CHUNK) {
      await db.batch(allStmts.slice(i, i + CHUNK));
    }

    return jsonResponse({ ok: true, saved: deduped.length });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Failed to save cards" }, 500);
  }
}

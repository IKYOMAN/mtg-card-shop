import { ensureSchema, isSellerAuthenticated, jsonResponse } from "../_lib/auth.js";

export async function onRequestGet(context) {
  try {
    const db = context.env.DB;
    const authenticated = await isSellerAuthenticated(context.request, context.env);
    let pendingOrders = 0;
    let totalCards = 0;
    if (db) {
      await ensureSchema(db);
      const cRow = await db.prepare("SELECT COUNT(*) AS cnt FROM cards").first();
      totalCards = Number(cRow?.cnt || 0);
      if (authenticated) {
        const oRow = await db.prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'pending'").first();
        pendingOrders = Number(oRow?.cnt || 0);
      }
    }
    return jsonResponse({
      ok: true,
      mode: "cloudflare",
      dbReady: Boolean(db),
      passwordConfigured: Boolean(context.env.SELLER_PASSWORD),
      authenticated,
      pendingOrders,
      totalCards
    });
  } catch (err) {
    return jsonResponse({ ok: false, mode: "cloudflare", error: err?.message || "Server error" }, 500);
  }
}

import {
  computeCardPriceServer,
  ensureSchema,
  isSellerAuthenticated,
  jsonResponse,
  readShopConfig,
  requireSeller
} from "../_lib/auth.js";

const ORDER_RATE_LIMIT_MAX = 3;
const ORDER_RATE_WINDOW_SEC = 10 * 60; // 10 minutes

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}

function generateOrderCode() {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  const buf = new Uint8Array(4);
  crypto.getRandomValues(buf);
  for (let i = 0; i < 4; i++) rand += chars[buf[i] % chars.length];
  return `ORD-${yy}${mm}${dd}-${rand}`;
}

// Public: Buyer creates a Method 2 Timestamped Pending Order (does NOT deduct stock — 100% troll-proof!)
export async function onRequestPost(context) {
  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const isSeller = await isSellerAuthenticated(context.request, context.env);
    const clientIp = getClientIp(context.request);
    const nowSec = Math.floor(Date.now() / 1000);

    // Rate-limit public buyers (max 3 orders per 10 minutes per IP); Seller is exempt!
    let rateRow = null;
    if (!isSeller) {
      rateRow = await db
        .prepare("SELECT window_start, count FROM order_rate_limits WHERE ip = ?")
        .bind(clientIp)
        .first();
      if (rateRow) {
        const winStart = Number(rateRow.window_start) || 0;
        const cnt = Number(rateRow.count) || 0;
        const elapsed = nowSec - winStart;
        if (elapsed < ORDER_RATE_WINDOW_SEC && cnt >= ORDER_RATE_LIMIT_MAX) {
          const retryAfterSec = Math.max(1, ORDER_RATE_WINDOW_SEC - elapsed);
          return jsonResponse(
            {
              ok: false,
              code: "ORDER_RATE_LIMITED",
              retryAfterSec,
              error: `Too many orders placed recently (max ${ORDER_RATE_LIMIT_MAX} per 10 minutes). Please try again in ${Math.ceil(retryAfterSec / 60)} min.`
            },
            429,
            { "Retry-After": String(retryAfterSec) }
          );
        }
      }
    }

    const body = await context.request.json().catch(() => null);
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonResponse({ ok: false, error: "Cart is empty" }, 400);
    }
    if (body.items.length > 60) {
      return jsonResponse({ ok: false, error: "Too many items in one order (max 60)" }, 400);
    }

    const buyerContact = String(body.buyerContact || "").trim().slice(0, 120);
    const config = await readShopConfig(db);
    if (config.shopOpen === false) {
      return jsonResponse(
        {
          ok: false,
          code: "SHOP_CLOSED",
          error: "Shop is currently closed. Ordering is temporarily disabled."
        },
        503
      );
    }

    const verifiedItems = [];
    let totalQty = 0;
    let totalThb = 0;
    let totalUsd = 0;

    for (const reqItem of body.items) {
      const qty = Math.max(1, Math.min(20, parseInt(reqItem.qty, 10) || 1));
      let row = null;
      if (reqItem.stableKey) {
        row = await db.prepare("SELECT * FROM cards WHERE stable_key = ?").bind(String(reqItem.stableKey)).first();
      } else if (reqItem.id) {
        row = await db.prepare("SELECT * FROM cards WHERE id = ?").bind(Number(reqItem.id)).first();
      }
      if (!row) continue;
      if (row.sale_status !== "for_sale" || Number(row.quantity) <= 0) {
        return jsonResponse(
          {
            ok: false,
            error: `"${row.name}" is currently unavailable (sold or on hold). Please refresh your cart.`
          },
          409
        );
      }

      const clampedQty = Math.min(qty, Number(row.quantity));
      // Server recalculates prices directly from D1 — impossible to tamper in browser!
      const p = computeCardPriceServer(row, config);
      const unitThb = p.thb || 0;
      const lineThb = unitThb * clampedQty;

      verifiedItems.push({
        cardId: row.id,
        stableKey: row.stable_key,
        name: row.name,
        editionCode: (row.edition_code || "").toUpperCase(),
        collectorNumber: row.collector_number || "",
        condition: row.condition || "NM",
        finish: row.finish || "Normal",
        language: row.language || "EN",
        qty: clampedQty,
        ckdUsd: p.ckdUsd,
        rate: p.rate,
        isCustomThb: p.isCustomThb,
        unitThb,
        lineThb
      });
      totalQty += clampedQty;
      totalThb += lineThb;
      totalUsd += (p.ckdUsd || 0) * clampedQty;
    }

    if (verifiedItems.length === 0) {
      return jsonResponse({ ok: false, error: "No valid available cards found in order" }, 400);
    }

    const DELIVERY_FEE_THB = 40;
    const FREE_DELIVERY_MIN_THB = 1000;
    const subtotalThb = totalThb;
    const deliveryFee = DELIVERY_FEE_THB;
    const deliveryDiscount = subtotalThb > FREE_DELIVERY_MIN_THB ? DELIVERY_FEE_THB : 0;
    const grandTotalThb = subtotalThb + deliveryFee - deliveryDiscount;

    const orderCode = generateOrderCode();
    const createdAt = new Date().toISOString();

    const insertOrderStmt = db
      .prepare(
        `INSERT INTO orders (order_code, buyer_contact, items_json, total_qty, total_thb, total_usd, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
      .bind(
        orderCode,
        buyerContact,
        JSON.stringify(verifiedItems),
        totalQty,
        grandTotalThb,
        Math.round(totalUsd * 100) / 100,
        createdAt
      );

    if (!isSeller) {
      const prevStart = rateRow ? Number(rateRow.window_start) || 0 : 0;
      const prevCount = rateRow ? Number(rateRow.count) || 0 : 0;
      const withinWindow = prevStart > 0 && nowSec - prevStart < ORDER_RATE_WINDOW_SEC;
      const nextStart = withinWindow ? prevStart : nowSec;
      const nextCount = withinWindow ? prevCount + 1 : 1;
      const upsertRateStmt = db
        .prepare(
          `INSERT INTO order_rate_limits (ip, window_start, count, updated_at)
           VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(ip) DO UPDATE SET
             window_start = excluded.window_start,
             count = excluded.count,
             updated_at = datetime('now')`
        )
        .bind(clientIp, nextStart, nextCount);
      await db.batch([insertOrderStmt, upsertRateStmt]);
    } else {
      await insertOrderStmt.run();
    }

    return jsonResponse({
      ok: true,
      order: {
        orderCode,
        buyerContact,
        items: verifiedItems,
        totalQty,
        subtotalThb,
        deliveryFee,
        deliveryDiscount,
        totalThb: grandTotalThb,
        totalUsd: Math.round(totalUsd * 100) / 100,
        status: "pending",
        createdAt
      }
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Order creation failed" }, 500);
  }
}

// Seller-only: List all orders with live stock status per item (First-Come, First-Served queue)
export async function onRequestGet(context) {
  const denied = await requireSeller(context);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);

    const { results: orderRows } = await db
      .prepare(
        `SELECT * FROM orders
         ORDER BY
           CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END ASC,
           CASE status WHEN 'pending' THEN created_at ELSE '' END ASC,
           created_at DESC
         LIMIT 200`
      )
      .all();

    const { results: cardRows } = await db
      .prepare("SELECT id, stable_key, quantity, sale_status FROM cards")
      .all();
    const stockByKey = new Map();
    for (const c of cardRows || []) {
      stockByKey.set(c.stable_key, { quantity: Number(c.quantity) || 0, saleStatus: c.sale_status });
    }

    const orders = (orderRows || []).map((o) => {
      let items = [];
      try {
        items = JSON.parse(o.items_json || "[]");
      } catch {}
      const enriched = items.map((it) => {
        const live = stockByKey.get(it.stableKey);
        return {
          ...it,
          liveQty: live ? live.quantity : 0,
          liveStatus: live ? live.saleStatus : "missing"
        };
      });
      return {
        id: o.id,
        orderCode: o.order_code,
        buyerContact: o.buyer_contact || "",
        items: enriched,
        totalQty: Number(o.total_qty) || 0,
        totalThb: Number(o.total_thb) || 0,
        totalUsd: Number(o.total_usd) || 0,
        status: o.status || "pending",
        sellerNote: o.seller_note || "",
        createdAt: o.created_at || "",
        resolvedAt: o.resolved_at || ""
      };
    });

    return jsonResponse({ ok: true, orders });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Failed to load orders" }, 500);
  }
}

// Seller-only: Approve (deduct stock atomically), Hold cards (ติดจอง), or Cancel order
export async function onRequestPatch(context) {
  const denied = await requireSeller(context);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const body = await context.request.json().catch(() => ({}));
    const orderCode = String(body.orderCode || "").trim();
    const action = String(body.action || "").trim();
    if (!orderCode || !["approve", "hold", "cancel", "reopen"].includes(action)) {
      return jsonResponse({ ok: false, error: "Invalid orderCode or action" }, 400);
    }

    const order = await db.prepare("SELECT * FROM orders WHERE order_code = ?").bind(orderCode).first();
    if (!order) return jsonResponse({ ok: false, error: "Order not found" }, 404);

    let items = [];
    try {
      items = JSON.parse(order.items_json || "[]");
    } catch {}

    const nowIso = new Date().toISOString();

    if (action === "approve") {
      if (order.status === "approved") {
        return jsonResponse({ ok: false, error: "Order is already approved" }, 400);
      }
      // Verify live stock first unless force=true
      const shortages = [];
      const stmts = [];
      for (const it of items) {
        const card = await db.prepare("SELECT * FROM cards WHERE stable_key = ?").bind(it.stableKey).first();
        const curQty = card ? Number(card.quantity) || 0 : 0;
        if (curQty < it.qty) {
          shortages.push(`${it.name} (need ${it.qty}, have ${curQty})`);
        }
        if (card) {
          const nextQty = Math.max(0, curQty - it.qty);
          const nextStatus = nextQty === 0 ? "sold_out" : card.sale_status === "hold" ? "for_sale" : card.sale_status;
          stmts.push(
            db
              .prepare("UPDATE cards SET quantity = ?, sale_status = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(nextQty, nextStatus, card.id)
          );
        }
      }

      if (shortages.length > 0 && !body.force) {
        return jsonResponse(
          {
            ok: false,
            code: "INSUFFICIENT_STOCK",
            shortages,
            error: `Insufficient stock: ${shortages.join(", ")}`
          },
          409
        );
      }

      stmts.push(
        db
          .prepare("UPDATE orders SET status = 'approved', resolved_at = ? WHERE order_code = ?")
          .bind(nowIso, orderCode)
      );
      await db.batch(stmts);

      // Optional: Auto-append approved order to Google Sheets via Apps Script Web App URL
      const sheetWebhook = String(context.env.GOOGLE_SHEET_WEBHOOK_URL || "").trim();
      if (sheetWebhook && sheetWebhook.startsWith("https://")) {
        const subThb = items.reduce((s, it) => s + Number(it.lineThb || 0), 0);
        const deliveryFee = 40;
        const deliveryDiscount = subThb > 1000 ? 40 : 0;
        const sheetPayload = {
          orderCode,
          createdAt: order.created_at || "",
          approvedAt: nowIso,
          buyerContact: order.buyer_contact || "",
          totalQty: Number(order.total_qty) || 0,
          subtotalThb: subThb,
          deliveryFee,
          deliveryDiscount,
          totalThb: Number(order.total_thb) || 0,
          totalUsd: Number(order.total_usd) || 0,
          items
        };
        const pushPromise = fetch(sheetWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sheetPayload)
        }).catch(() => {});
        if (context.ctx && typeof context.ctx.waitUntil === "function") {
          context.ctx.waitUntil(pushPromise);
        } else {
          await pushPromise;
        }
      }

      return jsonResponse({ ok: true, status: "approved", orderCode, sheetSynced: Boolean(sheetWebhook) });
    }

    if (action === "hold") {
      const stmts = [];
      for (const it of items) {
        stmts.push(
          db
            .prepare(
              "UPDATE cards SET sale_status = 'hold', updated_at = datetime('now') WHERE stable_key = ? AND sale_status = 'for_sale' AND quantity > 0"
            )
            .bind(it.stableKey)
        );
      }
      if (stmts.length > 0) await db.batch(stmts);
      return jsonResponse({ ok: true, held: items.length, orderCode });
    }

    if (action === "cancel") {
      const stmts = [
        db
          .prepare("UPDATE orders SET status = 'cancelled', resolved_at = ? WHERE order_code = ?")
          .bind(nowIso, orderCode)
      ];
      if (body.releaseHolds) {
        for (const it of items) {
          stmts.push(
            db
              .prepare(
                "UPDATE cards SET sale_status = 'for_sale', updated_at = datetime('now') WHERE stable_key = ? AND sale_status = 'hold' AND quantity > 0"
              )
              .bind(it.stableKey)
          );
        }
      }
      await db.batch(stmts);
      return jsonResponse({ ok: true, status: "cancelled", orderCode });
    }

    if (action === "reopen") {
      const stmts = [];
      let restoredStock = false;
      // Only restore stock when reopening an APPROVED order (cancelled orders never deducted stock)
      if (order.status === "approved") {
        restoredStock = true;
        for (const it of items) {
          const qtyToAdd = Math.max(1, parseInt(it.qty, 10) || 1);
          const card = await db.prepare("SELECT * FROM cards WHERE stable_key = ?").bind(it.stableKey).first();
          if (card) {
            const nextQty = (Number(card.quantity) || 0) + qtyToAdd;
            const nextStatus =
              card.sale_status === "unlisted" || card.sale_status === "sold_out" ? "for_sale" : card.sale_status;
            stmts.push(
              db
                .prepare("UPDATE cards SET quantity = ?, sale_status = ?, updated_at = datetime('now') WHERE id = ?")
                .bind(nextQty, nextStatus, card.id)
            );
          }
        }
      }
      stmts.push(
        db
          .prepare("UPDATE orders SET status = 'pending', resolved_at = '' WHERE order_code = ?")
          .bind(orderCode)
      );
      await db.batch(stmts);
      return jsonResponse({ ok: true, status: "pending", orderCode, restoredStock });
    }

    return jsonResponse({ ok: false, error: "Unhandled action" }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Order update failed" }, 500);
  }
}

// Seller-only: Permanently delete a cancelled order (or bulk-clear all cancelled orders)
export async function onRequestDelete(context) {
  const denied = await requireSeller(context);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const body = await context.request.json().catch(() => ({}));
    const url = new URL(context.request.url);
    const orderCode = String(body.orderCode || url.searchParams.get("orderCode") || "").trim();

    if (body.clearCancelled) {
      const res = await db.prepare("DELETE FROM orders WHERE status = 'cancelled'").run();
      return jsonResponse({ ok: true, deleted: res.meta?.changes || 0 });
    }

    if (!orderCode) {
      return jsonResponse({ ok: false, error: "Missing orderCode" }, 400);
    }

    const res = await db
      .prepare("DELETE FROM orders WHERE order_code = ? AND status = 'cancelled'")
      .bind(orderCode)
      .run();
    if (!res.meta?.changes) {
      return jsonResponse({ ok: false, error: "Only cancelled orders can be deleted (or order not found)." }, 400);
    }
    return jsonResponse({ ok: true, deleted: 1, orderCode });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Delete order failed" }, 500);
  }
}

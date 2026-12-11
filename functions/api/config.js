import { ensureSchema, jsonResponse, readShopConfig, requireSeller } from "../_lib/auth.js";

export async function onRequestGet(context) {
  try {
    const cfg = await readShopConfig(context.env.DB);
    return jsonResponse(cfg, 200, {
      "Cache-Control": "public, max-age=5, s-maxage=10"
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Config load failed" }, 500);
  }
}

export async function onRequestPost(context) {
  const denied = await requireSeller(context);
  if (denied) return denied;

  try {
    const db = context.env.DB;
    await ensureSchema(db);
    const body = await context.request.json().catch(() => ({}));
    const statements = [];

    if (body.globalRate != null && Number(body.globalRate) > 0) {
      statements.push(
        db.prepare("INSERT OR REPLACE INTO shop_config (key, value) VALUES ('globalRate', ?)").bind(String(Number(body.globalRate)))
      );
    }
    if (body.rounding != null && Number.isFinite(Number(body.rounding))) {
      statements.push(
        db.prepare("INSERT OR REPLACE INTO shop_config (key, value) VALUES ('rounding', ?)").bind(String(Number(body.rounding)))
      );
    }
    if (typeof body.fbMessengerUrl === "string") {
      statements.push(
        db.prepare("INSERT OR REPLACE INTO shop_config (key, value) VALUES ('fbMessengerUrl', ?)").bind(body.fbMessengerUrl.trim())
      );
    }
    if (typeof body.shopOpen === "boolean") {
      statements.push(
        db.prepare("INSERT OR REPLACE INTO shop_config (key, value) VALUES ('shopOpen', ?)").bind(body.shopOpen ? "true" : "false")
      );
    }
    if (statements.length > 0) await db.batch(statements);

    const cfg = await readShopConfig(db);
    return jsonResponse({ ok: true, config: cfg });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Config save failed" }, 500);
  }
}

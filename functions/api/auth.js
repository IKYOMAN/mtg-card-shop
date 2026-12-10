import {
  clearSessionCookie,
  createSessionCookie,
  ensureSchema,
  isSellerAuthenticated,
  jsonResponse,
  verifySellerPassword
} from "../_lib/auth.js";

const MAX_FAILS_BEFORE_LOCK = 3;

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}

// Escalating lockout duration after every 3 failed attempts: 5m -> 15m -> 30m
function getLockDurationSeconds(totalFails) {
  if (totalFails >= 9) return 30 * 60;
  if (totalFails >= 6) return 15 * 60;
  return 5 * 60;
}

async function getAttemptRecord(db, ip) {
  if (!db) return { fails: 0, lockUntil: 0 };
  await ensureSchema(db);
  const row = await db
    .prepare("SELECT fails, lock_until FROM auth_attempts WHERE ip = ?")
    .bind(ip)
    .first();
  if (!row) return { fails: 0, lockUntil: 0 };
  return { fails: Number(row.fails) || 0, lockUntil: Number(row.lock_until) || 0 };
}

export async function onRequestGet(context) {
  const authenticated = await isSellerAuthenticated(context.request, context.env);
  let retryAfterSec = 0;
  if (!authenticated && context.env.DB) {
    try {
      const ip = getClientIp(context.request);
      const rec = await getAttemptRecord(context.env.DB, ip);
      const nowSec = Math.floor(Date.now() / 1000);
      if (rec.lockUntil > nowSec) {
        retryAfterSec = rec.lockUntil - nowSec;
      }
    } catch {}
  }
  return jsonResponse({
    ok: true,
    authenticated,
    passwordConfigured: Boolean(context.env.SELLER_PASSWORD),
    locked: retryAfterSec > 0,
    retryAfterSec
  });
}

export async function onRequestPost(context) {
  try {
    const db = context.env.DB;
    const ip = getClientIp(context.request);
    const nowSec = Math.floor(Date.now() / 1000);

    // 1. Check active server-side IP lockout BEFORE verifying password
    let rec = { fails: 0, lockUntil: 0 };
    if (db) {
      rec = await getAttemptRecord(db, ip);
      if (rec.lockUntil > nowSec) {
        const retryAfterSec = rec.lockUntil - nowSec;
        return jsonResponse(
          {
            ok: false,
            locked: true,
            retryAfterSec,
            error: `Too many failed attempts. Try again in ${retryAfterSec}s.`
          },
          429,
          { "Retry-After": String(retryAfterSec) }
        );
      }
    }

    const body = await context.request.json().catch(() => ({}));
    const check = await verifySellerPassword(body.password, context.env);
    if (check.notConfigured) {
      return jsonResponse(
        {
          ok: false,
          error: "SELLER_PASSWORD is not set in Cloudflare Worker -> Settings -> Variables and Secrets."
        },
        503
      );
    }

    if (!check.ok) {
      const nextFails = rec.fails + 1;
      const shouldLock = nextFails % MAX_FAILS_BEFORE_LOCK === 0;
      const lockSec = shouldLock ? getLockDurationSeconds(nextFails) : 0;
      const nextLockUntil = shouldLock ? nowSec + lockSec : 0;

      if (db) {
        await db
          .prepare(
            `INSERT INTO auth_attempts (ip, fails, lock_until, updated_at)
             VALUES (?, ?, ?, datetime('now'))
             ON CONFLICT(ip) DO UPDATE SET
               fails = excluded.fails,
               lock_until = excluded.lock_until,
               updated_at = datetime('now')`
          )
          .bind(ip, nextFails, nextLockUntil)
          .run();
      }

      if (shouldLock) {
        return jsonResponse(
          {
            ok: false,
            locked: true,
            retryAfterSec: lockSec,
            error: `Too many failed attempts. Locked for ${Math.round(lockSec / 60)} minutes.`
          },
          429,
          { "Retry-After": String(lockSec) }
        );
      }

      const attemptsLeft = MAX_FAILS_BEFORE_LOCK - (nextFails % MAX_FAILS_BEFORE_LOCK);
      return jsonResponse(
        {
          ok: false,
          locked: false,
          attemptsLeft,
          error: `Invalid seller password (${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} left)`
        },
        401
      );
    }

    // Success: reset failure counter for this IP
    if (db && rec.fails > 0) {
      await db.prepare("DELETE FROM auth_attempts WHERE ip = ?").bind(ip).run();
    }

    const cookie = await createSessionCookie(context.request, context.env);
    return jsonResponse({ ok: true, authenticated: true }, 200, { "Set-Cookie": cookie });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || "Login failed" }, 400);
  }
}

export async function onRequestDelete(context) {
  const cookie = clearSessionCookie(context.request);
  return jsonResponse({ ok: true, authenticated: false }, 200, { "Set-Cookie": cookie });
}

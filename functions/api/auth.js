import {
  clearSessionCookie,
  createSessionCookie,
  isSellerAuthenticated,
  jsonResponse,
  verifySellerPassword
} from "../_lib/auth.js";

export async function onRequestGet(context) {
  const authenticated = await isSellerAuthenticated(context.request, context.env);
  return jsonResponse({
    ok: true,
    authenticated,
    passwordConfigured: Boolean(context.env.SELLER_PASSWORD)
  });
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json().catch(() => ({}));
    const check = await verifySellerPassword(body.password, context.env);
    if (check.notConfigured) {
      return jsonResponse(
        {
          ok: false,
          error: "SELLER_PASSWORD is not set in Cloudflare Pages -> Settings -> Environment variables."
        },
        503
      );
    }
    if (!check.ok) {
      return jsonResponse({ ok: false, error: "Invalid seller password" }, 401);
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

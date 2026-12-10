// Cloudflare Worker entrypoint (Workers + Static Assets)
// Routes /api/* to our API handlers and serves public frontend files via env.ASSETS.

import * as infoApi from "../functions/api/info.js";
import * as authApi from "../functions/api/auth.js";
import * as configApi from "../functions/api/config.js";
import * as cardsApi from "../functions/api/cards.js";
import * as ordersApi from "../functions/api/orders.js";
import * as syncPricesApi from "../functions/api/sync-prices.js";

const ROUTES = {
  "/api/info": infoApi,
  "/api/auth": authApi,
  "/api/config": configApi,
  "/api/cards": cardsApi,
  "/api/orders": ordersApi,
  "/api/sync-prices": syncPricesApi
};

const METHOD_MAP = {
  GET: "onRequestGet",
  POST: "onRequestPost",
  PATCH: "onRequestPatch",
  PUT: "onRequestPut",
  DELETE: "onRequestDelete"
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mod = ROUTES[url.pathname];

    if (mod) {
      const fnName = METHOD_MAP[request.method.toUpperCase()];
      const handler = fnName ? mod[fnName] : null;
      if (typeof handler === "function") {
        return handler({ request, env, ctx });
      }
      return new Response(JSON.stringify({ ok: false, error: "Method Not Allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  }
};

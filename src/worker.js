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
  },

  async scheduled(controller, env, ctx) {
    const token = String(env.GITHUB_SYNC_TOKEN || "").trim();
    const repo = String(env.GITHUB_SYNC_REPO || "IKYOMAN/mtg-card-shop").trim();
    const workflow = String(env.GITHUB_SYNC_WORKFLOW || "sync-ckd-prices.yml").trim();
    const ref = String(env.GITHUB_SYNC_BRANCH || "master").trim();

    if (!token) {
      console.error(
        JSON.stringify({
          event: "ckd_sync_cron_skipped",
          reason: "Missing GITHUB_SYNC_TOKEN secret in Cloudflare Worker",
          cron: controller.cron,
          scheduledTime: new Date(controller.scheduledTime).toISOString()
        })
      );
      return;
    }

    const endpoint = `https://api.github.com/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "mtg-card-shop-cloudflare-worker"
      },
      body: JSON.stringify({ ref })
    });

    if (res.ok) {
      console.log(
        JSON.stringify({
          event: "ckd_sync_cron_dispatched",
          repo,
          workflow,
          ref,
          status: res.status,
          cron: controller.cron,
          scheduledTime: new Date(controller.scheduledTime).toISOString()
        })
      );
    } else {
      const detail = await res.text().catch(() => "");
      console.error(
        JSON.stringify({
          event: "ckd_sync_cron_failed",
          repo,
          workflow,
          ref,
          status: res.status,
          detail: detail.slice(0, 500),
          cron: controller.cron
        })
      );
    }
  }
};

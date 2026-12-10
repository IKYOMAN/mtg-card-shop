// Auto-sync live Card Kingdom USD prices to your Cloudflare D1 shop
// - Zero npm dependencies (uses Node 20+ built-in fetch)
// - Respects `price_locked = 1` cards (skips them automatically)
// - Sends ONLY cards whose CKD price or URL actually changed (saves D1 writes!)
// - Existing Pending/Approved orders are NEVER touched (frozen price snapshots)

const SHOP_URL = (process.env.SHOP_URL || "").trim().replace(/\/+$/, "");
const SYNC_SECRET = (process.env.SYNC_SECRET || "").trim();
const CK_API_URL = "https://api.cardkingdom.com/api/v2/pricelist";

if (!SHOP_URL || !SYNC_SECRET) {
  console.error("Missing required env vars: SHOP_URL and SYNC_SECRET");
  process.exit(1);
}

async function main() {
  console.log(`[1/4] Fetching shop cards from ${SHOP_URL}/api/sync-prices ...`);
  const cardsRes = await fetch(`${SHOP_URL}/api/sync-prices`, {
    headers: { Authorization: `Bearer ${SYNC_SECRET}` }
  });
  if (!cardsRes.ok) {
    const errText = await cardsRes.text();
    throw new Error(`GET /api/sync-prices failed (${cardsRes.status}): ${errText}`);
  }
  const { cards = [] } = await cardsRes.json();
  console.log(`Loaded ${cards.length} cards from Cloudflare D1.`);

  const unlockedCards = cards.filter((c) => !c.price_locked && c.scryfall_id && c.scryfall_id.length >= 32);
  const lockedCount = cards.filter((c) => c.price_locked).length;
  console.log(`Unlocked with Scryfall ID: ${unlockedCards.length} | Locked (skipped): ${lockedCount}`);

  if (unlockedCards.length === 0) {
    console.log("Nothing to sync.");
    return;
  }

  const wantedIds = new Set(unlockedCards.map((c) => c.scryfall_id.trim().toLowerCase()));

  console.log(`[2/4] Downloading live Card Kingdom pricelist...`);
  const ckRes = await fetch(CK_API_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json"
    }
  });
  if (!ckRes.ok) {
    throw new Error(`Card Kingdom API failed: HTTP ${ckRes.status}`);
  }
  const ckJson = await ckRes.json();
  const ckData = Array.isArray(ckJson?.data) ? ckJson.data : [];
  console.log(`Downloaded ${ckData.length.toLocaleString()} Card Kingdom catalog entries.`);

  console.log(`[3/4] Matching your ${wantedIds.size} unique Scryfall IDs...`);
  const ckMap = new Map();
  for (const item of ckData) {
    const sid = String(item.scryfall_id || "").trim().toLowerCase();
    if (!sid || !wantedIds.has(sid)) continue;
    const isFoil = item.is_foil === true || String(item.is_foil).toLowerCase() === "true";
    const key = `${sid}|${isFoil ? "foil" : "normal"}`;
    const cv = item.condition_values || {};
    const num = (v) => (v != null && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : null);
    const fullUrl = item.url
      ? item.url.startsWith("http")
        ? item.url
        : `https://www.cardkingdom.com/${item.url.replace(/^\/+/, "")}`
      : "";
    ckMap.set(key, {
      price_retail: num(item.price_retail),
      nm_price: num(cv.nm_price),
      ex_price: num(cv.ex_price),
      vg_price: num(cv.vg_price),
      g_price: num(cv.g_price),
      url: fullUrl
    });
  }

  const updates = [];
  for (const c of unlockedCards) {
    const sid = c.scryfall_id.trim().toLowerCase();
    const isFoil = String(c.finish || "Normal").toLowerCase() !== "normal";
    const ck =
      ckMap.get(`${sid}|${isFoil ? "foil" : "normal"}`) ||
      ckMap.get(`${sid}|${isFoil ? "normal" : "foil"}`) ||
      null;
    if (!ck) continue;

    const cond = String(c.condition || "NM").toUpperCase();
    let price = ck.price_retail;
    if (cond === "NM" && ck.nm_price != null) price = ck.nm_price;
    else if (cond === "LP" && ck.ex_price != null) price = ck.ex_price;
    else if (cond === "MP" && ck.vg_price != null) price = ck.vg_price;
    else if ((cond === "HP" || cond === "DMG") && ck.g_price != null) price = ck.g_price;

    const nextPriceStr = price != null ? price.toFixed(2) : "";
    const prevPriceStr = c.ckd_price != null ? String(c.ckd_price).trim() : "";
    const nextUrl = ck.url || "";
    const prevUrl = c.ckd_url != null ? String(c.ckd_url).trim() : "";

    const priceChanged = nextPriceStr !== "" && nextPriceStr !== prevPriceStr;
    const urlChanged = nextUrl !== "" && nextUrl !== prevUrl;

    if (priceChanged || urlChanged) {
      updates.push({
        id: c.id,
        name: c.name,
        prevPrice: prevPriceStr,
        ckdPrice: priceChanged ? nextPriceStr : "",
        ckdUrl: urlChanged ? nextUrl : ""
      });
    }
  }

  if (updates.length === 0) {
    console.log("[4/4] All unlocked card prices are already up to date! (0 D1 writes used)");
    return;
  }

  console.log(`[4/4] Pushing ${updates.length} changed card(s) to Cloudflare D1...`);
  for (const u of updates.slice(0, 25)) {
    if (u.ckdPrice) {
      console.log(`  - ${u.name}: $${u.prevPrice || "none"} -> $${u.ckdPrice}`);
    }
  }
  if (updates.length > 25) {
    console.log(`  ...and ${updates.length - 25} more.`);
  }

  const postRes = await fetch(`${SHOP_URL}/api/sync-prices`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SYNC_SECRET}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      updates: updates.map(({ id, ckdPrice, ckdUrl }) => ({ id, ckdPrice, ckdUrl }))
    })
  });
  const postData = await postRes.json().catch(() => ({}));
  if (!postRes.ok || !postData.ok) {
    throw new Error(`POST /api/sync-prices failed (${postRes.status}): ${JSON.stringify(postData)}`);
  }

  console.log(`Done! Updated ${postData.updated} card(s) in Cloudflare D1. (${lockedCount} locked skipped)`);
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});

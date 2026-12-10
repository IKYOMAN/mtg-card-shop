# Deploy ร้านดูเถื่อน(แต่ของจิงนะ) — MTG Card Shop to Cloudflare (100% Free)

Your shop is ready to deploy on **Cloudflare Pages + Functions + D1** with:
- **Public Buyer Shop Only** by default (Seller Manager hidden & locked behind `SELLER_PASSWORD`)
- **Method 2 Timestamped Pending Orders** (`#ORD-YYMMDD-XXXX`) — buyers copy their Order ID to Facebook Inbox; **stock is NEVER deducted until you approve**
- **First-Come, First-Served Seller Orders Queue** + live stock check + 1-click **`ติดจอง (Hold)`** status
- **Private files protected** via `.assetsignore` & `.gitignore` (your raw CSV & 69MB CKD cache are never exposed publicly)

---

## Step 1 — Push this folder to a GitHub Repository
*(No Node.js needed — you already have `git` and `gh` installed!)*

Open PowerShell in `d:\Market`:
```powershell
git init
git add .
git commit -m "Initial Cloudflare Pages + D1 MTG Card Shop"
gh repo create mtg-card-shop --private --source=. --push
```
*(Or create a private repo on github.com and push to it.)*

---

## Step 2 — Create the Free Cloudflare D1 Database
1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/) (free account).
2. Go to **Storage & Databases → D1 SQL Database → Create**.
3. Name it **`mtg-card-shop-db`** and click **Create**.
4. *(Optional)* Open the **Console** tab and paste `schema.sql` — though the API also auto-creates all tables automatically on the very first request!

---

## Step 3 — Deploy on Cloudflare Workers (with Static Assets)
1. In Cloudflare Dashboard, go to **Workers & Pages → Create → Workers → Connect to Git**.
2. Pick your **`mtg-card-shop`** GitHub repo.
3. Keep the default deploy command **`npx wrangler deploy`** (powered by `wrangler.toml` + `src/worker.js`!).
4. Click **Deploy** — your live URL (`https://mtg-card-shop.<your-subdomain>.workers.dev`) will be ready in ~30 seconds!

---

## Step 4 — Bind D1 Database & Set Your Seller Password
1. In Cloudflare Dashboard → **Storage & Databases → D1**, copy your **`mtg-card-shop-db`** Database ID.
2. Uncomment the `[[d1_databases]]` block at the bottom of `wrangler.toml`, paste your real `database_id`, and push (`git add wrangler.toml && git commit -m "Bind D1 database" && git push`).
   - *(Or add the `DB` binding in Worker → Settings → Bindings if you don't overwrite it via `wrangler.toml`.)*
3. In your Worker → **Settings → Variables and Secrets → Add**:
   - **Type:** `Secret`
   - **Variable name:** `SELLER_PASSWORD`
   - **Value:** Choose a strong password only you know!
   - *(Optional)* Add another Secret `SESSION_SECRET` (any random 32+ character string) for signing login cookies.

---

## Step 5 — Upload Your Cards CSV into Cloudflare D1 (1 Click!)
1. Open your live site with `?admin=1` (e.g. `https://mtg-card-shop.pages.dev/?admin=1`) or click the small padlock icon in the top-right.
2. Enter your **`SELLER_PASSWORD`** to unlock **Seller Manager**.
3. Click **`Import CSV`** in the top bar and pick your `archidekt-collection-export-2026-12-09.csv`!
   - All your cards, `For Sale` / `Hold` / `Not For Sale` statuses, custom CKD rates, and `Price Locked` flags immediately save into Cloudflare D1!

---

## Daily Workflow
- **Share with Buyers:** Share `https://mtg-card-shop.pages.dev` — they only see **Buyer Shop**, add cards to cart, click **`ยืนยันสั่งซื้อ (Place Order)`**, get a timestamped **`Order ID`** (`ORD-261210-XXXX`), and paste it into your Facebook Messenger.
- **Process Orders (First-Come, First-Served):** Unlock Seller Manager → click **`ออเดอร์ (Orders)`** → pending orders are sorted oldest-first with live stock checks:
  - Click **`⏸ ติดจอง`** while waiting for PromptPay transfer (shows `ติดจอง` on the shop so nobody else adds it).
  - Click **`✓ อนุมัติ & ตัดสต็อก`** once paid to permanently deduct stock.
  - Click **`✕ ยกเลิก`** to cancel (and automatically release any held cards back to `For Sale`).
- **Sync Card Kingdom Prices Automatically (Every 2 Hours — 100% Free via GitHub Actions):**
  1. In your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**, add two secrets:
     - **`SHOP_URL`**: your live Worker URL (e.g. `https://mtg-card-shop.<your-subdomain>.workers.dev`, no trailing slash)
     - **`SYNC_SECRET`**: your **`SELLER_PASSWORD`** (or a separate `SYNC_SECRET` if you also set it in Cloudflare Worker Secrets)
  2. Go to the **Actions** tab → **Auto Sync Card Kingdom Prices** → click **Run workflow** to test immediately!
  3. From then on, it automatically updates changed Card Kingdom prices every **2 hours**, skips all **`Price Locked`** cards, and **never alters existing Pending or Approved orders**. *(To switch to hourly, change `'0 */2 * * *'` to `'0 * * * *'` in `.github/workflows/sync-ckd-prices.yml`.)*

- **Auto-Log Approved Orders to Google Sheets (Optional — 2-Minute Setup):**
  1. Create a Google Sheet → click **Extensions → Apps Script**.
  2. Paste the code from `scripts/google-sheets-webhook.gs`, save, and click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
  3. Copy the Web App URL (`https://script.google.com/macros/s/.../exec`) and add it as a secret named **`GOOGLE_SHEET_WEBHOOK_URL`** in Cloudflare Worker → **Settings → Variables and Secrets**.
  4. Every time you click **`✓ อนุมัติ & ตัดสต็อก`**, the order is automatically appended into both **`Orders Summary`** and **`Order Items`** tabs in your Google Sheet! *(Or click **`Export CSV`** anytime inside the Seller Orders drawer.)*

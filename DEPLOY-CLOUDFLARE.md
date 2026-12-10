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

## Step 3 — Deploy on Cloudflare Pages
1. In Cloudflare Dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick your **`mtg-card-shop`** GitHub repo.
3. Build settings:
   - **Framework preset:** `None`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `.` (a single dot)
4. Click **Save and Deploy** — your live URL (`https://mtg-card-shop.pages.dev`) will be ready in ~30 seconds!

---

## Step 4 — Bind D1 Database & Set Your Seller Password
1. Open your Cloudflare Pages project → **Settings → Bindings → Add → D1 database**:
   - **Variable name:** `DB` *(must be exact uppercase `DB`)*
   - **D1 database:** `mtg-card-shop-db`
   - Click **Save**.
2. Go to **Settings → Variables and Secrets → Add**:
   - **Type:** `Secret`
   - **Variable name:** `SELLER_PASSWORD`
   - **Value:** Choose a strong password only you know!
   - *(Optional)* Add another Secret `SESSION_SECRET` (any random 32+ character string) for signing login cookies.
3. Go to **Deployments** → click `...` on the latest deployment → **Retry deployment** so the new `DB` binding & `SELLER_PASSWORD` take effect.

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
- **Sync Card Kingdom Prices:** Run your local `start-market.bat`, click **`Sync CKD Prices`** (locked cards are skipped automatically!), click **`Export CSV`**, then click **`Import CSV`** on your live Cloudflare Seller Manager to push fresh CKD prices to D1!

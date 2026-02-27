# Shopify Partner Install + Remote Control (Run / Die) - Express

This project is an **installable Shopify app** (OAuth) that you can create in the **Partner/Dev Dashboard**, deploy to **Render**, then install on a store.
After installation, you can remotely control the app with a **CONTROL_TOKEN**:
- start/stop the app "job" (example background code)
- enable/disable a simple website route

> Notes:
> - This is a minimal, practical template to get you running fast.
> - It stores sessions + state in a local JSON file (`data/db.json`). For production, swap to a real DB.

---

## 1) Requirements
- Node.js 18+ (recommended)
- A Shopify Partner account
- A dev store to install the app

---

## 2) Setup locally

### A) Install dependencies
```bash
npm install
```

### B) Create `.env`
Copy `.env.example` -> `.env` and fill:

- `SHOPIFY_API_KEY`
- `SHOPIFY_API_SECRET`
- `SCOPES` (example: read_products,read_orders)
- `CONTROL_TOKEN` (any long random secret)
- `HOST=http://localhost:3000` for local

### C) Run locally
```bash
npm run dev
```

Your app is now on:
- http://localhost:3000

Health:
- http://localhost:3000/health

---

## 3) Create the app in Shopify Partner / Dev Dashboard

In Partner Dashboard (or Shopify Dev dashboard):
1. **Apps** -> **Create app**
2. Choose **Public** (or Custom/Unlisted, depending on your needs)
3. Copy the **API key** and **API secret** into `.env`
4. Set the app URLs:

### Local development URLs
- App URL: `http://localhost:3000`
- Allowed redirection URL(s):
  - `http://localhost:3000/auth/callback`

> Shopify usually requires HTTPS for embedded/admin usage. For local installs you typically use a tunnel.
> For quick testing without tunnel, you can still run locally and just test the server endpoints; for installing from Shopify, use a tunnel or deploy.

---

## 4) Deploy to Render

1. Push this project to GitHub.
2. Render -> **New Web Service** -> Connect repo
3. Add environment variables on Render:
   - HOST = `https://YOUR-RENDER-URL.onrender.com`
   - SHOPIFY_API_KEY
   - SHOPIFY_API_SECRET
   - SCOPES
   - CONTROL_TOKEN
   - WEBSITE_ROUTE (optional)

4. Deploy.

After deploy, confirm:
- `GET https://YOUR-RENDER-URL.onrender.com/health`

---

## 5) Configure Partner dashboard for Render

Set:
- App URL: `https://YOUR-RENDER-URL.onrender.com`
- Allowed redirection URL(s):
  - `https://YOUR-RENDER-URL.onrender.com/auth/callback`

Then **Create a version** (if needed) and use the **Install link** to install it on your store.

---

## 6) Install flow (on the store)

Open the install link OR use:
- `https://YOUR-RENDER-URL.onrender.com/auth?shop=YOUR-STORE.myshopify.com`

After installing, you'll see a simple success page.

---

## 7) Remote control: Run / Die + Website toggle

### A) Check current status (per shop)
`GET /api/status?shop=YOUR-STORE.myshopify.com`

Example:
```bash
curl "https://YOUR-RENDER-URL.onrender.com/api/status?shop=YOUR-STORE.myshopify.com"
```

### B) Send control commands
`POST /control` with header `x-control-token: CONTROL_TOKEN`

Body examples:

**Stop (die/pause)**
```bash
curl -X POST "https://YOUR-RENDER-URL.onrender.com/control" \
  -H "Content-Type: application/json" \
  -H "x-control-token: YOUR_CONTROL_TOKEN" \
  -d "{\"shop\":\"YOUR-STORE.myshopify.com\",\"action\":\"stop\"}"
```

**Start (run)**
```bash
curl -X POST "https://YOUR-RENDER-URL.onrender.com/control" \
  -H "Content-Type: application/json" \
  -H "x-control-token: YOUR_CONTROL_TOKEN" \
  -d "{\"shop\":\"YOUR-STORE.myshopify.com\",\"action\":\"start\"}"
```

**Enable website**
```bash
curl -X POST "https://YOUR-RENDER-URL.onrender.com/control" \
  -H "Content-Type: application/json" \
  -H "x-control-token: YOUR_CONTROL_TOKEN" \
  -d "{\"shop\":\"YOUR-STORE.myshopify.com\",\"action\":\"website\",\"enabled\":true}"
```

Then open:
- `https://YOUR-RENDER-URL.onrender.com/site?shop=YOUR-STORE.myshopify.com`

---

## 8) Test Shopify Admin API (uses stored offline token)

After install, you can test:
`GET /api/shop?shop=YOUR-STORE.myshopify.com`

```bash
curl "https://YOUR-RENDER-URL.onrender.com/api/shop?shop=YOUR-STORE.myshopify.com"
```

---

## 9) Production notes
- Replace JSON file storage with a real DB (Postgres/Redis/etc.).
- Protect `/control` further (IP allowlist, rotating tokens, HMAC, mTLS, etc.).

import "@shopify/shopify-api/adapters/node";
import "dotenv/config";
import express from "express";
import { createShopify, sanitizeShop, generateNonce } from "./shopify.js";
import { getShopRecord, updateShopRecord } from "./db.js";
import { requireControlToken, handleControl } from "./control.js";
import { createJobs } from "./jobs.js";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const shopify = createShopify();
const jobs = createJobs();

const WEBSITE_ROUTE = process.env.WEBSITE_ROUTE || "/site";

// ---------- Health ----------
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    uptimeSec: Math.round(process.uptime()),
    host: process.env.HOST,
    apiVersion: shopify.config.apiVersion
  });
});

// ---------- OAuth install ----------
/**
 * Start OAuth:
 *   GET /auth?shop=YOUR-STORE.myshopify.com
 */
app.get("/auth", async (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  if (!shop) return res.status(400).send("Invalid or missing ?shop=your-store.myshopify.com");

  // Ensure record exists
  getShopRecord(shop);

  const state = generateNonce();

  // Save state temporarily (to validate callback)
  updateShopRecord(shop, { oauthState: state });

  const redirectUrl = await shopify.auth.begin({
    shop,
    callbackPath: "/auth/callback",
    isOnline: false,
    rawRequest: req,
    rawResponse: res,
    state
  });

  return res.redirect(redirectUrl);
});

/**
 * OAuth callback:
 * Shopify redirects to /auth/callback?code=...&shop=...&state=...&hmac=...
 */
app.get("/auth/callback", async (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  if (!shop) return res.status(400).send("Invalid shop.");

  const record = getShopRecord(shop);
  const expectedState = record.oauthState;

  try {
    const { session } = await shopify.auth.callback({
      rawRequest: req,
      rawResponse: res
    });

    // Extra state check (defense-in-depth)
    if (!expectedState || String(req.query.state) !== String(expectedState)) {
      return res.status(400).send("Invalid OAuth state.");
    }

    // Persist offline token in db.json (demo). Replace with DB in production.
    updateShopRecord(shop, {
      installedAt: new Date().toISOString(),
      accessToken: session.accessToken,
      oauthState: null
    });

    // Start job by default if codeRunning=true
    const updated = getShopRecord(shop);
    if (updated.codeRunning) jobs.start(shop);

    return res.redirect(`/installed?shop=${encodeURIComponent(shop)}`);
  } catch (e) {
    console.error(e);
    return res.status(500).send(`OAuth callback failed: ${e.message}`);
  }
});

// Simple post-install landing
app.get("/installed", (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  res.type("html").send(`
    <html>
      <head><title>Installed</title></head>
      <body style="font-family: Arial; padding: 24px;">
        <h1>✅ App installed</h1>
        <p>Shop: <b>${shop || "unknown"}</b></p>
        <p>Try:</p>
        <ul>
          <li><a href="/api/status?shop=${encodeURIComponent(shop || "")}">/api/status</a></li>
          <li><a href="/api/shop?shop=${encodeURIComponent(shop || "")}">/api/shop</a></li>
          <li><a href="${WEBSITE_ROUTE}?shop=${encodeURIComponent(shop || "")}">${WEBSITE_ROUTE}</a></li>
        </ul>
        <p>Remote control endpoint: <code>POST /control</code> with header <code>x-control-token</code>.</p>
      </body>
    </html>
  `);
});

// ---------- API: status ----------
app.get("/api/status", (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  if (!shop) return res.status(400).json({ ok: false, error: "Invalid or missing shop." });
  const record = getShopRecord(shop);
  res.json({ ok: true, shop, record });
});

// ---------- API: Shopify Admin API test ----------
app.get("/api/shop", async (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  if (!shop) return res.status(400).json({ ok: false, error: "Invalid or missing shop." });

  const record = getShopRecord(shop);
  if (!record.accessToken) {
    return res.status(400).json({ ok: false, error: "No access token stored for this shop. Install the app first." });
  }

  try {
    const client = new shopify.clients.Rest({ session: { shop, accessToken: record.accessToken } });
    const result = await client.get({ path: "shop" });
    res.json({ ok: true, shop: result.body?.shop ?? result.body });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ---------- Gate non-essential routes when stopped ----------
app.use((req, res, next) => {
  // Always allow these
  if (req.path === "/health" || req.path.startsWith("/auth") || req.path === "/installed" || req.path === "/control") {
    return next();
  }

  const shop = sanitizeShop(req.query.shop);
  if (!shop) return next(); // if no shop param, don't gate

  const record = getShopRecord(shop);
  if (!record.codeRunning && (req.path.startsWith("/api/") || req.path === WEBSITE_ROUTE)) {
    return res.status(503).json({ ok: false, error: "App is paused for this shop (stop action)." });
  }
  next();
});

// ---------- Website route (only if enabled) ----------
app.get(WEBSITE_ROUTE, (req, res) => {
  const shop = sanitizeShop(req.query.shop);
  if (!shop) return res.status(400).send("Missing ?shop=your-store.myshopify.com");

  const record = getShopRecord(shop);
  if (!record.websiteEnabled) return res.status(404).send("Website is disabled for this shop.");

  res.type("html").send(`
    <html>
      <head><title>Controlled Website</title></head>
      <body style="font-family: Arial; padding: 24px;">
        <h1>✅ Website Enabled</h1>
        <p>Shop: <b>${shop}</b></p>
        <p>codeRunning: <b>${record.codeRunning}</b></p>
        <p>websiteEnabled: <b>${record.websiteEnabled}</b></p>
      </body>
    </html>
  `);
});

// ---------- Remote control ----------
app.post("/control", requireControlToken, (req, res) => {
  return handleControl(req, res, jobs);
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Server listening on ${process.env.HOST || `http://localhost:${port}`}`);
  console.log(`Health: ${process.env.HOST || `http://localhost:${port}`}/health`);
});

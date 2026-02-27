import { shopifyApi, LATEST_API_VERSION } from "@shopify/shopify-api";
import crypto from "crypto";

export function createShopify() {
  const apiKey = process.env.SHOPIFY_API_KEY;
  const apiSecretKey = process.env.SHOPIFY_API_SECRET;
  const scopes = (process.env.SCOPES || "").split(",").map(s => s.trim()).filter(Boolean);
  const hostName = (process.env.HOST || "").replace(/^https?:\/\//, "");

  if (!apiKey || !apiSecretKey) {
    throw new Error("Missing SHOPIFY_API_KEY or SHOPIFY_API_SECRET in env.");
  }
  if (!hostName) {
    throw new Error("Missing HOST in env (example: https://your-app.onrender.com OR http://localhost:3000).");
  }

  return shopifyApi({
    apiKey,
    apiSecretKey,
    scopes,
    hostName,
    apiVersion: LATEST_API_VERSION,
    isEmbeddedApp: false, // keep simple; you can switch to true later if you build an embedded UI
    logger: { level: "info" }
  });
}

export function sanitizeShop(shop) {
  if (!shop) return null;
  const s = String(shop).trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9\-]*\.myshopify\.com$/.test(s)) return null;
  return s;
}

export function generateNonce() {
  return crypto.randomBytes(16).toString("hex");
}

import { updateShopRecord, getShopRecord } from "./db.js";

export function requireControlToken(req, res, next) {
  const expected = process.env.CONTROL_TOKEN;
  const got = req.header("x-control-token");

  if (!expected) return res.status(500).json({ ok: false, error: "CONTROL_TOKEN not set." });
  if (!got || got !== expected) return res.status(401).json({ ok: false, error: "Unauthorized." });
  next();
}

export function handleControl(req, res, jobs) {
  const { shop, action, enabled } = req.body || {};
  if (!shop) return res.status(400).json({ ok: false, error: "Missing shop in body." });

  // Ensure record exists
  getShopRecord(shop);

  if (action === "start") {
    const record = updateShopRecord(shop, { codeRunning: true });
    jobs.start(shop);
    return res.json({ ok: true, shop, record });
  }

  if (action === "stop") {
    const record = updateShopRecord(shop, { codeRunning: false });
    jobs.stop(shop);
    return res.json({ ok: true, shop, record });
  }

  if (action === "website") {
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ ok: false, error: "enabled must be boolean." });
    }
    const record = updateShopRecord(shop, { websiteEnabled: enabled });
    return res.json({ ok: true, shop, record });
  }

  return res.status(400).json({ ok: false, error: "Unknown action. Use start | stop | website." });
}

import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function ensure() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ shops: {} }, null, 2));
  }
}

export function readDb() {
  ensure();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
  } catch {
    const reset = { shops: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(reset, null, 2));
    return reset;
  }
}

export function writeDb(next) {
  ensure();
  fs.writeFileSync(DB_FILE, JSON.stringify(next, null, 2));
  return next;
}

export function getShopRecord(shop) {
  const db = readDb();
  if (!db.shops[shop]) {
    db.shops[shop] = {
      installedAt: null,
      // offline access token for Admin API calls
      accessToken: null,
      // toggles controlled by /control
      codeRunning: true,
      websiteEnabled: false,
      updatedAt: new Date().toISOString()
    };
    writeDb(db);
  }
  return db.shops[shop];
}

export function updateShopRecord(shop, patch) {
  const db = readDb();
  if (!db.shops[shop]) db.shops[shop] = {};
  db.shops[shop] = {
    ...db.shops[shop],
    ...patch,
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  return db.shops[shop];
}

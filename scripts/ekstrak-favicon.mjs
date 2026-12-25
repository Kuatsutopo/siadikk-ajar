// Ekstrak frame favicon animasi dari halaman live → simpan PNG
// untuk verifikasi visual (bukan test lulus/gagal).
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("/home/z/.npm-global/lib/node_modules/playwright");

const BASE = process.env.TEST_URL || "http://localhost:3000";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1800); // tunggu logo termuat + beberapa frame animasi
const href = await page.evaluate(() => document.querySelector("link[rel='icon']")?.getAttribute("href"));
if (typeof href === "string" && href.startsWith("data:image/png")) {
  const b64 = href.slice(href.indexOf(",") + 1);
  writeFileSync("/tmp/favicon-frame.png", Buffer.from(b64, "base64"));
  console.log("OK — frame tersimpan: /tmp/favicon-frame.png (" + b64.length + " byte b64)");
} else {
  console.log("GAGAL — href bukan data URL:", String(href).slice(0, 60));
}
await browser.close();

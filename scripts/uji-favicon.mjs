// ============================================================
// E2E SIADIKK Ajar — Uji AnimatedFavicon (kilau elegan):
//  1. SSR memuat favicon statis dari metadata (fallback no-JS)
//  2. Setelah hidrasi, link rel=icon digantikan data:image/png
//     hasil kanvas animasi (teal-navy + bingkai pirus)
//  3. Animasi hidup: href berubah antar sampel (bingkai bernapas)
//  4. PNG animasi berukuran 64x64 dan berbeda dari logo statis
//  5. Logo /favicon-siadikk.png dapat dimuat (naturalWidth > 0)
//  6. Halaman tanpa page error
// ============================================================
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/home/z/.npm-global/lib/node_modules/playwright");

const BASE = process.env.TEST_URL || "http://localhost:3000";
let lulus = 0, gagal = 0;
const step = (name, ok, info = "") => {
  if (ok) { lulus++; console.log(`PASS | ${name}${info ? " — " + info : ""}`); }
  else { gagal++; console.log(`FAIL | ${name}${info ? " — " + info : ""}`); }
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const errors = [];
context.on("pageerror", (e) => errors.push(String(e).slice(0, 220)));

const page = await context.newPage();
page.setDefaultTimeout(9000);
const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
step("Halaman utama terbuka", res.status() === 200, `HTTP ${res.status()}`);

// ---------- 1. SSR: favicon statis dari metadata ----------
const html = await res.text();
step(
  "SSR memuat favicon statis /favicon-siadikk.png (fallback tanpa JS)",
  html.includes('rel="icon"') && html.includes("/favicon-siadikk.png"),
);

// ---------- 2. Hidrasi: ikon digantikan hasil kanvas ----------
await page.waitForTimeout(900);
const hrefAwal = await page.evaluate(() => {
  const l = document.querySelector("link[rel='icon']");
  return l ? l.getAttribute("href") : null;
});
step(
  "rel=icon digantikan data:image/png hasil kanvas",
  typeof hrefAwal === "string" && hrefAwal.startsWith("data:image/png"),
  hrefAwal ? `${hrefAwal.slice(0, 40)}… (${hrefAwal.length} byte)` : "tidak ditemukan",
);

// ---------- 3. Animasi hidup: href berubah antar sampel ----------
const hrefDua = await page.evaluate(() => document.querySelector("link[rel='icon']")?.getAttribute("href"));
await page.waitForTimeout(600);
const hrefTiga = await page.evaluate(() => document.querySelector("link[rel='icon']")?.getAttribute("href"));
step(
  "Animasi berjalan (href frame berbeda antar sampel)",
  hrefDua !== hrefTiga && typeof hrefTiga === "string" && hrefTiga.startsWith("data:image/png"),
);

// ---------- 4. PNG animasi 64x64 & bukan salinan logo statis ----------
const cekPng = await page.evaluate(async (href) => {
  const img = new Image();
  await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; img.src = href; });
  return { w: img.naturalWidth, h: img.naturalHeight };
}, hrefAwal);
step("PNG animasi berukuran 64x64", cekPng.w === 64 && cekPng.h === 64, `${cekPng.w}x${cekPng.h}`);
step("PNG animasi bukan file statis (data URL, bukan path)", hrefAwal !== "/favicon-siadikk.png");

// ---------- 5. Logo mark dimuat ----------
const logoOk = await page.evaluate(async () => {
  const img = new Image();
  await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; img.src = "/favicon-siadikk.png"; });
  return { ok: img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight };
});
step("Logo /favicon-siadikk.png dimuat", logoOk.ok === true, `${logoOk.w}x${logoOk.h}`);

// ---------- 6. Tab dokumen lain tetap normal (draf kosong) ----------
step("Judul dokumen tampil (halaman utuh)", (await page.getByText("SIADIKK").count()) >= 1);

// ---------- error konsol ----------
step("Tanpa page error", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
console.log(`\nTOTAL: ${lulus} PASS / ${gagal} FAIL`);
process.exit(gagal ? 1 : 0);

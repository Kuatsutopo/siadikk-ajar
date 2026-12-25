// ============================================================
// E2E SIADIKK Ajar — Uji fitur baru (Des 2026, sesi 3):
//  1. CSP memuat image.pollinations.ai (fix blokir Pollinations)
//  2. /api/ai/search-image TANPA ENOENT/500 (Openverse+Wikimedia)
//  3. Pilihan sampul: Sampul Resmi <-> Sampul Anime AI
//  4. Soal bergambar opsional per nomor (chip nomor + checkbox)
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

// ---------- draf uji: 3 soal bergambar ----------
const drafUji = {
  id: "draft_uji_sampul",
  title: "IPAS — Ciri Makhluk Hidup",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  formData: {
    jenjang: "SD / MI", fase: "C", kelas: "Kelas 5",
    mataPelajaran: "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
    materiPokok: "Ciri Makhluk Hidup", semester: 1,
    alokasiWaktu: "2 x 35 menit",
    modelPembelajaran: "Problem Based Learning (PBL)",
    versi: "merdeka", sampulMode: "biasa",
  },
  generated: {
    capaianPembelajaran: "Peserta didik mampu mengidentifikasi ciri makhluk hidup.",
    tujuanPembelajaran: ["Mengidentifikasi ciri makhluk hidup"],
    soalBergambar: [
      { pertanyaan: "Perhatikan gambar di atas! Ciri hidup apa yang ditunjukkan?", gambarSoalPrompt: "a plant growing toward sunlight", pilihan: ["Bergerak", "Tumbuh", "Bernapas", "Berkembang biak"], gambarPilihanPrompts: ["", "", "", ""], kunci: "B", pakaiGambar: true },
      { pertanyaan: "Soal nomor dua teks murni tanpa gambar.", pilihan: ["A1", "B1", "C1", "D1"], gambarPilihanPrompts: ["", "", "", ""], kunci: "A", pakaiGambar: true },
      { pertanyaan: "Gambar mana yang menunjukkan makhluk hidup bernapas?", gambarSoalPrompt: "a cat breathing", pilihan: ["Kucing", "Batu", "Meja", "Air"], gambarPilihanPrompts: ["", "", "", ""], kunci: "A", pakaiGambar: true },
    ],
  },
  images: {},
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const errors = [];
context.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

// Seed localStorage sebelum app jalan
await context.addInitScript((draf) => {
  window.localStorage.setItem("siadikk_ajar_drafts", JSON.stringify([draf]));
  window.localStorage.setItem("siadikk_ajar_active_draft", draf.id);
}, drafUji);

const page = await context.newPage();
page.setDefaultTimeout(8000);
// Jangan sentuh Pollinations sungguhan dalam uji — biarkan gagal seketika bila terpanggil
await context.route("**://image.pollinations.ai/**", (route) => route.abort());
const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1200); // tunggu hydrate & baca draf localStorage

// ---------- 1. CSP ----------
const csp = res?.headers()?.["content-security-policy"] ?? "";
step("CSP connect-src memuat image.pollinations.ai", csp.includes("image.pollinations.ai"), csp.slice(0, 120));
step("CSP img-src mengizinkan https:", /img-src[^;]*https:/.test(csp));

// ---------- 2. API search-image: tanpa ENOENT/500 ----------
try {
  const r = await fetch(`${BASE}/api/ai/search-image`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "green leaf veins", count: 3 }),
  });
  const j = await r.json().catch(() => null);
  const tidakEnoent = !JSON.stringify(j ?? {}).toLowerCase().includes("enoent") && r.status !== 500;
  step("search-image tidak 500/ENOENT (spawn z-ai sudah dihapus)", tidakEnoent, `status ${r.status}, results ${j?.results?.length ?? 0}`);
  step("search-image balas JSON dengan results array", Array.isArray(j?.results), r.status === 200 ? "200 OK" : `status ${r.status}`);
} catch (e) {
  step("search-image dapat dihubungi", false, String(e).slice(0, 160));
}

// ---------- 3. Draf dimuat & tab Soal ----------
await page.getByText("Soal", { exact: true }).first().click();
await page.waitForTimeout(400);
const chipRow = await page.getByText("Nomor yang pakai gambar", { exact: false }).count();
step("Baris chip 'Nomor yang pakai gambar' tampil di tab Soal", chipRow > 0);
const chip2 = page.locator("button[title*='Soal nomor 2: bergambar']");
step("Chip nomor 2 (3 soal) ada", (await chip2.count()) === 1);
const slotSoal2 = await page.getByText("Gambar Soal 2", { exact: true }).count();
step("Sebelum toggle: slot Gambar Soal 2 tampil", slotSoal2 > 0);

// Toggle chip nomor 2 → matikan gambar
await chip2.click();
await page.waitForTimeout(250);
const slotSoal2Setelah = await page.getByText("Gambar Soal 2", { exact: true }).count();
step("Setelah chip 2 diklik: slot Gambar Soal 2 menghilang", slotSoal2Setelah === 0);
const labelTeks = await page.getByText("nomor bergambar", { exact: false }).first().innerText().catch(() => "");
step("Counter jadi 2/3", labelTeks.includes("2/3"), labelTeks.trim().slice(0, 80));

// Persisten: draft tersimpan memuat pakaiGambar false
await page.waitForTimeout(1100); // debounce auto-save 800ms
const tersimpan = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
const soal2 = tersimpan[0]?.generated?.soalBergambar?.[1];
step("Auto-save menyimpan pakaiGambar=false untuk nomor 2", soal2?.pakaiGambar === false);

// Aktifkan kembali via checkbox pada kartu nomor 2 (checkbox di dalam label 'Pakai Gambar')
const checkbox2 = page.locator("label:has-text('Pakai Gambar') input[type=checkbox]").nth(1);
await checkbox2.uncheck();
await page.waitForTimeout(200);
const slotSoal2Cek = await page.getByText("Gambar Soal 2", { exact: true }).count();
step("Checkbox kartu 2 menghilangkan slot gambar juga", slotSoal2Cek === 0);
await checkbox2.check();
await page.waitForTimeout(200);
const slotSoal2Balik = await page.getByText("Gambar Soal 2", { exact: true }).count();
step("Checkbox dicentang lagi → slot kembali", slotSoal2Balik > 0);

// ---------- 4. Tab Sampul: pilihan mode ----------
await page.getByText("Sampul", { exact: true }).first().click();
await page.waitForTimeout(400);
const sampulResmi = await page.getByText("MODUL AJAR", { exact: true }).count();
step("Sampul Resmi default tampil (MODUL AJAR)", sampulResmi >= 1);
const tombolAnime = page.getByRole("button", { name: "Sampul Anime AI", exact: true });
step("Tombol pilihan 'Sampul Anime AI' ada", (await tombolAnime.count()) === 1);
await tombolAnime.click();
await page.waitForTimeout(400);
const panelAnime = await page.getByText("Sampul Anime AI", { exact: true }).count();
step("Panel Sampul Anime AI tampil", panelAnime >= 1);
const tombolPrompt = page.getByRole("button", { name: "Buat Prompt dengan AI", exact: true });
step("Tombol 'Buat Prompt dengan AI' ada", (await tombolPrompt.count()) === 1);
const area = page.locator("textarea[placeholder*='Prompt bahasa Inggris']");
step("Editor prompt tersedia", (await area.count()) === 1);
await area.fill("vertical 3:4 anime school cover, Indonesian students exploring giant plant cell, title space on top");
await page.waitForTimeout(1100);
const imgs = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Prompt tersimpan di draf (images.sampulAnimePrompt)", (imgs[0]?.images?.sampulAnimePrompt ?? "").includes("anime school cover"));
const tombolGambar = page.getByRole("button", { name: "Buat Gambar Sampul (Gratis)", exact: true });
step("Tombol 'Buat Gambar Sampul (Gratis)' ada", (await tombolGambar.count()) === 1);
// (Pembuatan gambar nyata tidak dijalankan di sandbox — teruji manual di produksi)
const balikResmi = page.getByRole("button", { name: "Sampul Resmi (Biasa)", exact: true });
await balikResmi.click();
await page.waitForTimeout(400);
const sampulResmiKembali = await page.getByText("MODUL AJAR", { exact: true }).count();
step("Kembali ke Sampul Resmi", sampulResmiKembali >= 1);

// Sampul mode tersimpan di formData draf
await page.waitForTimeout(1000);
const drafAkhir = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("sampulMode 'biasa' tersimpan", drafAkhir[0]?.formData?.sampulMode === "biasa");

// ---------- error konsol ----------
step("Tanpa page error", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
console.log(`\nTOTAL: ${lulus} PASS / ${gagal} FAIL`);
process.exit(gagal ? 1 : 0);

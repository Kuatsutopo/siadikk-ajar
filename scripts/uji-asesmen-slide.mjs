// ============================================================
// E2E SIADIKK Ajar — Uji fitur baru (sesi 4):
//  1. Tab Asesmen: 4 bentuk lembar + edit manual + persistensi
//  2. Kuis interaktif: unduh HTML mandiri (isi & tema biru)
//  3. Tab Slide: pratinjau 16:9, editor outline, unduh PPTX valid
//  4. Hybrid: tombol AI tanpa kunci → pesan ramah, bukan crash
// ============================================================
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("/home/z/.npm-global/lib/node_modules/playwright");

const BASE = process.env.TEST_URL || "http://localhost:3000";
let lulus = 0, gagal = 0;
const step = (name, ok, info = "") => {
  if (ok) { lulus++; console.log(`PASS | ${name}${info ? " — " + info : ""}`); }
  else { gagal++; console.log(`FAIL | ${name}${info ? " — " + info : ""}`); }
};

// ---------- draf uji ----------
const drafUji = {
  id: "draft_uji_asesmen_slide",
  title: "IPAS — Energi dan Perubahannya",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  formData: {
    jenjang: "SD / MI", fase: "C", kelas: "Kelas 5",
    mataPelajaran: "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
    materiPokok: "Energi dan Perubahannya", semester: 1,
    alokasiWaktu: "2 x 35 menit",
    modelPembelajaran: "Problem Based Learning (PBL)",
    versi: "merdeka", sampulMode: "biasa",
  },
  generated: null,
  images: {},
  asesmen: {
    jenis: "pg",
    petunjuk: "Berilah tanda silang pada jawaban yang paling tepat!",
    pg: [
      { pertanyaan: "Sumber energi terbesar bagi bumi adalah…", pilihan: ["Bulan", "Matahari", "Angin", "Air"], kunci: "B", pembahasan: "Matahari memancarkan energi cahaya dan panas bagi bumi." },
      { pertanyaan: "Perubahan energi pada kipas angin listrik adalah…", pilihan: ["Listrik → gerak", "Gerak → listrik", "Cahaya → panas", "Panas → kimia"], kunci: "A", pembahasan: "" },
      { pertanyaan: "Benda berikut yang BUKAN sumber energi adalah…", pilihan: ["Baterai", "Petromak", "Meja kayu mati", "Angin"], kunci: "C", pembahasan: "Meja mati tidak dapat menghasilkan energi." },
    ],
    uraian: [{ pertanyaan: "Jelaskan 3 contoh perubahan energi di rumah!", kunciRubrik: "Setrika, kompor, lampu…" }],
    observasi: [{ aspek: "Kerja sama kelompok", indikator: ["Membagikan tugas", "Mendengarkan teman"] }],
    refleksi: [{ pertanyaan: "Bagian mana yang paling menarik hari ini?" }],
  },
  slideDeck: {
    judul: "Energi dan Perubahannya",
    slide: [
      { judul: "Tujuan Pembelajaran", butir: ["Menyebutkan sumber energi", "Menjelaskan perubahan bentuk energi"] },
      { judul: "Sumber Energi di Sekitar Kita", butir: ["Matahari sebagai sumber utama", "Angin, air, dan bahan bakar", "Baterai pada gawai"] },
    ],
  },
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const errors = [];
context.on("pageerror", (e) => errors.push(String(e).slice(0, 220)));

await context.addInitScript((draf) => {
  window.localStorage.setItem("siadikk_ajar_drafts", JSON.stringify([draf]));
  window.localStorage.setItem("siadikk_ajar_active_draft", draf.id);
}, drafUji);

const page = await context.newPage();
page.setDefaultTimeout(9000);
const res = await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1300);

// ---------- 0. Tab baru tampil ----------
const tabAsesmen = page.getByRole("button", { name: "Asesmen", exact: true });
step("Tab 'Asesmen' ada di bilah dokumen", (await tabAsesmen.count()) === 1);
const tabSlide = page.getByRole("button", { name: "Slide", exact: true });
step("Tab 'Slide' ada di bilah dokumen", (await tabSlide.count()) === 1);

// ---------- 1. Tab Asesmen ----------
await tabAsesmen.click();
await page.waitForTimeout(500);
step("Header lembar PG tampil (Lembar Pilihan Ganda)", (await page.getByText("Lembar Pilihan Ganda", { exact: false }).count()) >= 1);
const chipUraian = page.getByRole("button", { name: "Uraian / Essay" });
step("Chip bentuk Uraian ada", (await chipUraian.count()) === 1);
const opsiTersedianya = await page.locator('input[placeholder="tulis pertanyaan soal…"]').count();
step("3 butir PG dari draf dimuat", opsiTersedianya === 3, `ditemukan ${opsiTersedianya}`);

// Tambah manual (hybrid tanpa AI)
await page.getByRole("button", { name: "Tambah Butir Manual" }).click();
await page.waitForTimeout(250);
const setelahTambah = await page.locator('input[placeholder="tulis pertanyaan soal…"]').count();
step("Tambah Butir Manual menambah ke 4", setelahTambah === 4);

// Isi butir manual → autosave
await page.locator('input[placeholder="tulis pertanyaan soal…"]').nth(3).fill("Lampu menyala karena energi listrik berubah menjadi energi…");
await page.waitForTimeout(1100);
const tersimpanA = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave menyimpan butir manual ke-4", (tersimpanA[0]?.asesmen?.pg?.[3]?.pertanyaan ?? "").includes("Lampu menyala"));

// Ganti bentuk → Uraian (data uraian dari draf tampil)
await chipUraian.click();
await page.waitForTimeout(350);
step("Bentuk Uraian: butir draf tampil", (await page.locator('input[placeholder="tulis soal uraian…"]').count()) === 1);
await page.waitForTimeout(1000);
const tersimpanB = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave jenis='uraian' tersimpan", tersimpanB[0]?.asesmen?.jenis === "uraian");
await page.getByRole("button", { name: "Pilihan Ganda" }).click();
await page.waitForTimeout(300);

// ---------- 2. Hybrid: AI tanpa kunci → pesan ramah ----------
await page.getByRole("button", { name: "Susun dengan AI (Gemini)" }).click();
await page.waitForTimeout(400);
const pesanRamah = await page.getByText("API Key Gemini belum diisi", { exact: false }).count();
step("AI tanpa kunci → pesan ramah (bukan crash)", pesanRamah >= 1);

// ---------- 3. Unduh Kuis Interaktif HTML ----------
const dwnKuis = page.waitForEvent("download", { timeout: 20000 });
await page.getByRole("button", { name: "Unduh Kuis Interaktif (HTML)" }).click();
const kuisDl = await dwnKuis;
const namaKuis = kuisDl.suggestedFilename();
const isiKuis = readFileSync(await kuisDl.path(), "utf8");
step("Nama berkas kuis memakai topik materi", /^kuis-.*\.html$/.test(namaKuis), namaKuis);
step("Kuis HTML memuat 3 soal terisi & butir tanpa opsi dikecualikan", isiKuis.includes("Matahari") && isiKuis.includes("kipas angin") && !isiKuis.includes("Lampu menyala"));
step("Kuis HTML tema biru siadikk", isiKuis.includes("#1d4ed8"));
step("Kuis HTML punya layar skor & pembahasan", isiKuis.includes("SKOR KAMU") && isiKuis.includes("pembahasan"));
step("Kuis HTML tanpa dependensi eksternal", !/(src|href)=["']https?:\/\/(?!image)/.test(isiKuis.replace(/<meta[^>]+>/g, "")));

// ---------- 4. Tab Slide ----------
await tabSlide.click();
await page.waitForTimeout(500);
step("Judul deck dimuat di input", (await page.locator('input[placeholder*="Judul presentasi"]').count()) === 1);
const miniSlide = await page.locator(".aspect-video").count();
step("Pratinjau mini 16:9 tampil (pembuka + 2 isi)", miniSlide === 3, `ditemukan ${miniSlide}`);
const editorSlide = await page.locator('input[placeholder="Judul slide…"]').count();
step("Editor outline memuat 2 slide", editorSlide === 2);

// Edit judul slide → autosave
await page.locator('input[placeholder="Judul slide…"]').first().fill("Tujuan Pembelajaran Kita");
await page.waitForTimeout(1100);
const tersimpanC = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave judul slide tersimpan", tersimpanC[0]?.slideDeck?.slide?.[0]?.judul === "Tujuan Pembelajaran Kita");

// Tambah slide manual
await page.getByRole("button", { name: "Tambah Slide Manual" }).click();
await page.waitForTimeout(250);
step("Tambah slide manual → 3 slide", (await page.locator('input[placeholder="Judul slide…"]').count()) === 3);

// ---------- 5. Unduh PPTX ----------
const dwnPptx = page.waitForEvent("download", { timeout: 45000 });
await page.getByRole("button", { name: "Unduh PPTX", exact: true }).click();
const pptxDl = await dwnPptx;
const namaPptx = pptxDl.suggestedFilename();
const pathPptx = await pptxDl.path();
const bytes = readFileSync(pathPptx);
const magic = bytes.subarray(0, 2).toString("latin1");
step("Nama berkas PPTX memakai topik materi", /^slide-.*\.pptx$/.test(namaPptx), namaPptx);
step("PPTX valid (magic bytes PK zip)", magic === "PK", `${bytes.length} byte`);
step("PPTX ukuran wajar (>8 KB)", bytes.length > 8000, `${bytes.length} byte`);

// ---------- error konsol ----------
step("Tanpa page error", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
console.log(`\nTOTAL: ${lulus} PASS / ${gagal} FAIL`);
process.exit(gagal ? 1 : 0);

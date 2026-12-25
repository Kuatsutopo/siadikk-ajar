// ============================================================
// E2E SIADIKK Ajar — Uji fitur baru (sesi 5):
//  1. Tab Kokurikuler: modul P5 lengkap (identifikasi, alur 5
//     fase, rubrik 4 level) + edit manual + persistensi
//  2. Tab KAIH: 7 kebiasaan — lembar harian (toggle Ya, jam,
//     gizi) + rekap mingguan pola konsistensi + catatan wali
//  3. Tab Rangkuman: paragraf lengkap, tautan sumber (Buka),
//     istilah, poin inti, tombol Cari Gambar + persistensi
//  4. Bilah tab 9 pill: semua tab lama tetap ada & berfungsi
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

// ---------- draf uji ----------
const hariIni = new Date().toISOString().slice(0, 10);
const kemarin = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

const drafUji = {
  id: "draft_uji_tab_baru",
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
    jenis: "pg", petunjuk: "Berilah tanda silang pada jawaban yang paling tepat!",
    pg: [{ pertanyaan: "Sumber energi terbesar bagi bumi adalah…", pilihan: ["Bulan", "Matahari", "Angin", "Air"], kunci: "B", pembahasan: "Matahari memancarkan energi cahaya dan panas." }],
    uraian: [], observasi: [], refleksi: [],
  },
  slideDeck: {
    judul: "Energi dan Perubahannya",
    slide: [{ judul: "Tujuan Pembelajaran", butir: ["Menyebutkan sumber energi"] }],
  },
  kokurikuler: {
    tema: "Gaya Hidup Berkelanjutan",
    topikProjek: "Bank Sampah Mini Sekolah",
    dimensiProfil: ["Bergotong Royong", "Bernalar Kritis"],
    subElemen: ["Kolaborasi dan kepedulian"],
    capaian: "Siswa mengelola sampah sekolah menjadi produk bernilai.",
    tujuan: ["Mengidentifikasi jenis sampah", "Mendesain bank sampah mini"],
    pertanyaanPemantik: ["Ke mana sampah sekolah kita pergi?"],
    prasyarat: ["Mengenal jenis sampah"],
    alur: [
      { fase: "Fase 1 — Menggali Ide", pemantik: "Apa itu bank sampah?", kegiatan: ["Observasi sampah sekolah", "Diskusi kelompok"] },
      { fase: "Fase 2 — Merancang", kegiatan: ["Menyusun desain produk"] },
    ],
    peranPartisipan: "Murid pelaksana, guru fasilitator.",
    produk: "Bank sampah mini + laporan",
    kriteriaKarya: ["Produk bersih dan rapi"],
    rubrik: [{ aspek: "Kualitas produk", sangatBaik: "Luar biasa dan mandiri", baik: "Baik", cukup: "Cukup", perluBimbingan: "Perlu bimbingan" }],
    teknikAsesmen: ["Observasi", "Portofolio"],
    refleksi: ["Apa yang paling berkesan?"],
  },
  kaih: {
    namaSiswa: "Aisyah Putri",
    kelas: "Kelas 5",
    catatanWaliKelas: "",
    entri: [
      {
        tanggal: kemarin,
        butir: { bangunPagi: { ya: true, jam: "05:45" } },
        parafOrangTua: "", parafGuru: "",
      },
    ],
    tips: [],
  },
  rangkuman: {
    pengantar: "Materi energi membantu kita memahami perubahan di sekitar kita.",
    bagian: [
      { judul: "Sumber Energi", paragraf: ["Matahari adalah sumber energi utama bagi bumi.", "Selain matahari ada angin, air, dan bahan bakar."], gambarPrompt: "ilustrasi matahari dan panel surya sederhana" },
      { judul: "Perubahan Energi", paragraf: ["Energi dapat berubah dari satu bentuk ke bentuk lain.", "Kipas angin mengubah energi listrik menjadi energi gerak."] },
    ],
    poinInti: ["Matahari sumber energi utama", "Energi berubah bentuk"],
    istilah: [{ istilah: "Energi", arti: "Kemampuan untuk melakukan kerja" }],
    sumber: [{ judul: "Wikipedia — Energi", url: "https://id.wikipedia.org/w/index.php?search=energi", jenis: "Bacaan" }],
    latihan: ["Sebutkan 3 sumber energi di sekitarmu!"],
  },
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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
step("Halaman utama terbuka", res.status() === 200, `HTTP ${res.status()}`);

// ---------- 0. Bilah tab 9 pill ----------
for (const label of ["Sampul", "Isi Modul", "Rangkuman", "Soal", "Asesmen", "Kokurikuler", "KAIH", "Slide", "LKPD"]) {
  const cnt = await page.getByRole("button", { name: label, exact: true }).count();
  step(`Tab "${label}" ada di bilah dokumen`, cnt === 1, cnt === 1 ? "" : `ditemukan ${cnt}`);
}

// ---------- 1. Tab Kokurikuler ----------
const tabKoku = page.getByRole("button", { name: "Kokurikuler", exact: true });
await tabKoku.click();
await page.waitForTimeout(500);
step("Judul modul P5 tampil", (await page.getByText("Modul Projek — Penguatan Profil Pelajar Pancasila").count()) >= 1);
const chipDimensi = await page.getByRole("button", { name: "Beriman & Bertakwa" }).count();
step("Pilihan 6 dimensi profil tampil (chip)", chipDimensi === 1);
const chipAktif = await page.getByRole("button", { name: "Bergotong Royong", exact: true }).count();
step("Dimensi terpilih dari draf aktif (chip Bergotong Royong)", chipAktif === 1);
step("Alur 2 fase dari draf dimuat", (await page.locator('input[placeholder^="Fase "]').count()) === 2, `ditemukan ${await page.locator('input[placeholder^="Fase "]').count()}`);
step("Rubrik memuat aspek draf", (await page.locator('input[placeholder="aspek penilaian…"]').count()) === 1);

// Edit topik → autosave
await page.locator('input[placeholder="judul projek…"]').fill("Bank Sampah Mini dan Pupuk Kompos");
await page.waitForTimeout(1100);
const tersimpan1 = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave topik kokurikuler tersimpan", tersimpan1[0]?.kokurikuler?.topikProjek === "Bank Sampah Mini dan Pupuk Kompos", tersimpan1[0]?.kokurikuler?.topikProjek);

// Edit kegiatan fase 1 → autosave
await page.locator('input[placeholder="kegiatan konkret…"]').first().fill("Observasi timbunan sampah sekolah");
await page.waitForTimeout(1100);
const tersimpan1b = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave kegiatan fase tersimpan", tersimpan1b[0]?.kokurikuler?.alur?.[0]?.kegiatan?.[0] === "Observasi timbunan sampah sekolah");

// Tambah fase manual
await page.getByRole("button", { name: "tambah fase" }).click();
await page.waitForTimeout(250);
step("Tambah fase manual → 3 fase", (await page.locator('.doc-wrap[data-active="true"] input[placeholder^="Fase "]').count()) === 3);

// ---------- 2. Tab KAIH ----------
const tabKaih = page.getByRole("button", { name: "KAIH", exact: true });
await tabKaih.click();
await page.waitForTimeout(500);
step("Judul jurnal KAIH tampil", (await page.getByText("Jurnal 7 Kebiasaan Anak Indonesia Hebat").count()) >= 1);
step("Tabel harian memuat 7 kebiasaan", (await page.locator('.doc-wrap[data-active="true"] table tbody tr').count()) === 7, `${await page.locator('.doc-wrap[data-active="true"] table tbody tr').count()} baris`);
step("Nama siswa dari draf dimuat", (await page.locator('input[placeholder="nama siswa…"]').first().inputValue()) === "Aisyah Putri");

// Toggle "Ya" pada Bangun Pagi (baris pertama)
await page.getByRole("button", { name: "Tandai Bangun Pagi" }).click();
await page.waitForTimeout(1100);
const tersimpan2 = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
const entriHariIni = tersimpan2[0]?.kaih?.entri?.find((e) => e.tanggal === hariIni);
step("Toggle kebiasaan tersimpan (entri hari ini + bangunPagi.ya)", entriHariIni?.butir?.bangunPagi?.ya === true, `${entriHariIni?.butir?.bangunPagi?.ya}`);

// Isi jam bangun
await page.locator('input[type="time"]').first().fill("05:12");
await page.waitForTimeout(1100);
const tersimpan2b = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Jam bangun tersimpan", tersimpan2b[0]?.kaih?.entri?.find((e) => e.tanggal === hariIni)?.butir?.bangunPagi?.jam === "05:12");

// Ceklis gizi: sayur
await page.locator('input[type="checkbox"]').first().check();
await page.waitForTimeout(1100);
const tersimpan2c = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Sayur (gizi makanSehat) tersimpan", tersimpan2c[0]?.kaih?.entri?.find((e) => e.tanggal === hariIni)?.butir?.makanSehat?.sayur === true);

// ---------- 3. Rekap mingguan ----------
await page.getByRole("button", { name: "Rekap Mingguan/Bulanan" }).click();
await page.waitForTimeout(500);
step("Tabel rekap tampil (kolom konsistensi)", (await page.getByText("Konsistensi").count()) >= 1);
const selaluCount = await page.locator("td", { hasText: "Selalu" }).count();
step("Pola konsistensi 'Selalu' muncul untuk bangunPagi (2/2 hari)", selaluCount >= 1, `${selaluCount} sel`);

// Catatan wali kelas → autosave
await page.locator('textarea[placeholder*="pola yang ditemukan"]').fill("Konsistensi bangun pagi meningkat, pertahankan!");
await page.waitForTimeout(1100);
const tersimpan3 = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Catatan wali kelas tersimpan", tersimpan3[0]?.kaih?.catatanWaliKelas?.includes("pertahankan") === true);

// ---------- 4. Tab Rangkuman ----------
const tabRangkuman = page.getByRole("button", { name: "Rangkuman", exact: true });
await tabRangkuman.click();
await page.waitForTimeout(500);
step("Judul rangkuman tampil", (await page.getByText("Rangkuman Materi", { exact: true }).count()) >= 1);
step("2 sub-bab dimuat", (await page.locator('input[placeholder="judul sub-bab…"]').count()) === 2);
step("4 paragraf dimuat", (await page.locator('textarea[placeholder*="paragraf penjelasan"]').count()) === 4);
step("Tombol Cari Gambar per bagian ada", (await page.getByRole("button", { name: "Cari Gambar" }).count()) === 2);

// Tautan sumber: Buka dengan href benar
const linkBuka = page.locator('a[href*="wikipedia.org"]', { hasText: "Buka" });
step("Tautan sumber 'Buka' mengarah ke Wikipedia", (await linkBuka.count()) === 1);

// Edit poin inti → autosave
await page.locator('input[placeholder="poin kunci…"]').first().fill("Matahari adalah sumber energi utama bumi");
await page.waitForTimeout(1100);
const tersimpan4 = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave poin inti tersimpan", tersimpan4[0]?.rangkuman?.poinInti?.[0] === "Matahari adalah sumber energi utama bumi");

// Edit paragraf → autosave
await page.locator('textarea[placeholder*="paragraf penjelasan"]').first().fill("Matahari memancarkan energi cahaya dan panas bagi seluruh makhluk hidup.");
await page.waitForTimeout(1100);
const tersimpan4b = await page.evaluate(() => JSON.parse(window.localStorage.getItem("siadikk_ajar_drafts") || "[]"));
step("Autosave paragraf tersimpan", tersimpan4b[0]?.rangkuman?.bagian?.[0]?.paragraf?.[0]?.startsWith("Matahari memancarkan") === true);

// Tambah bagian manual
await page.getByRole("button", { name: "Tambah Bagian Manual" }).click();
await page.waitForTimeout(250);
step("Tambah bagian manual → 3 bagian", (await page.locator('input[placeholder="judul sub-bab…"]').count()) === 3);

// ---------- 5. Tab lama tetap berfungsi ----------
await page.getByRole("button", { name: "Asesmen", exact: true }).click();
await page.waitForTimeout(400);
step("Tab Asesmen masih memuat lembar PG", (await page.locator('input[placeholder*="tulis pertanyaan soal"]').count()) === 1);
await page.getByRole("button", { name: "Slide", exact: true }).click();
await page.waitForTimeout(400);
step("Tab Slide masih memuat deck", (await page.locator('input[placeholder*="Judul presentasi"]').count()) === 1);

// ---------- error konsol ----------
step("Tanpa page error", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
console.log(`\nTOTAL: ${lulus} PASS / ${gagal} FAIL`);
process.exit(gagal ? 1 : 0);

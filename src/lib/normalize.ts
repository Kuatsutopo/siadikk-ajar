// ============================================================
// SIADIKK Ajar — Normalisasi Struktur Data Modul
// Draf lama (sebelum restrukturisasi Kegiatan Inti) menyimpan
// kegiatanInti sebagai objek {fase1..fase5: string}. Struktur baru:
// array FaseKegiatanInti[]. Fungsi ini menerima keduanya agar draf
// lama, hasil sync cloud, maupun respons AI tetap bisa dibuka.
// ============================================================

import type { FaseKegiatanInti, GeneratedModul, SoalBergambar } from "@/types/modul-ajar";

/** Label generik sintaks PBL — dipakai bila draf lama tidak menyimpan label fase */
const LABEL_FASE_LAMA = [
  "Orientasi Masalah",
  "Mengorganisasikan Peserta Didik untuk Belajar",
  "Membimbing Penyelidikan/Eksplorasi",
  "Mengembangkan dan Menyajikan Hasil",
  "Menganalisis dan Mengevaluasi",
];

/**
 * Pecah satu string fase lama menjadi langkah-langkah runtut.
 * Strategi: baris baru → penomoran awalan (1. 1) a. a) - ) → kalimat berisi
 * "Guru .../Peserta didik ..." — selalu fallback ke satu langkah utuh.
 */
export function pecahLangkah(teks: string): string[] {
  const t = (teks ?? "").trim();
  if (!t) return [];

  // 1) Baris baru eksplisit
  const baris = t
    .split(/\r?\n/)
    .map((b) => b.replace(/^\s*(?:\d+[).]|[a-zA-Z][).]|[-•])\s*/, "").trim())
    .filter(Boolean);
  if (baris.length >= 2) return baris;

  // 2) Penomoran inline. Angka ("1) ... 2) ...") aman dipakai langsung;
  //    huruf ("a. ... b. ...") hanya jika pola berurutan a→b terdeteksi,
  //    agar inisial nama ("Budi S.") tidak memicu pemecahan salah.
  const splitNomor = t
    .split(/(?=(?:^|\s)\d{1,2}[).]\s)/g)
    .map((s) => s.replace(/^\s*\d{1,2}[).]\s*/, "").trim())
    .filter((s) => s.length > 3);
  if (splitNomor.length >= 2) return splitNomor;

  const adaUrutanHurufKurung = /\ba\)\s/.test(t) && /\bb\)\s/.test(t);
  const adaUrutanHurufTitik = /\ba\.\s/.test(t) && /\bb\.\s/.test(t);
  if (adaUrutanHurufKurung || adaUrutanHurufTitik) {
    const splitHuruf = t
      .split(adaUrutanHurufKurung ? /(?=(?:^|\s)[a-z]\)\s)/g : /(?=(?:^|\s)[a-z]\.\s)/g)
      .map((s) => s.replace(/^\s*[a-z][).]\s*/, "").trim())
      .filter((s) => s.length > 3);
    if (splitHuruf.length >= 2) return splitHuruf;
  }

  // 3) Pemisah titik-koma antarlangkah
  const semi = t
    .split(/;\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (semi.length >= 2) return semi;

  return [t];
}

function normalisasiSatuFase(raw: unknown, idx: number): FaseKegiatanInti {
  // Bentuk lama: string panjang satu fase
  if (typeof raw === "string") {
    return {
      fase: LABEL_FASE_LAMA[idx] ?? `Fase ${idx + 1}`,
      durasi: "",
      langkah: pecahLangkah(raw),
    };
  }
  // Bentuk baru: {fase, durasi?, langkah}
  const obj = (raw ?? {}) as { fase?: unknown; durasi?: unknown; langkah?: unknown };
  const langkah = Array.isArray(obj.langkah)
    ? obj.langkah.flatMap((l) => (typeof l === "string" && l.trim() ? [l.trim()] : []))
    : typeof obj.langkah === "string"
      ? pecahLangkah(obj.langkah)
      : [];
  return {
    fase: typeof obj.fase === "string" && obj.fase.trim() ? obj.fase.trim() : LABEL_FASE_LAMA[idx] ?? `Fase ${idx + 1}`,
    durasi: typeof obj.durasi === "string" ? obj.durasi.trim() : "",
    langkah: langkah.length ? langkah : ["(Langkah belum tersedia — klik Generate ulang)"],
  };
}

/** Pastikan kegiatanInti selalu FaseKegiatanInti[] — menerima bentuk lama & baru */
export function normalisasiKegiatanInti(raw: unknown): FaseKegiatanInti[] {
  if (Array.isArray(raw)) {
    return raw.map((f, i) => normalisasiSatuFase(f, i));
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const kunci = ["fase1", "fase2", "fase3", "fase4", "fase5"];
    const hasil: FaseKegiatanInti[] = [];
    kunci.forEach((k, i) => {
      if (obj[k] !== undefined) hasil.push(normalisasiSatuFase(obj[k], i));
    });
    if (hasil.length) return hasil;
  }
  return [
    { fase: LABEL_FASE_LAMA[0], durasi: "", langkah: ["(Langkah belum tersedia — klik Generate ulang)"] },
  ];
}

/** Pastikan soal bergambar selalu lengkap: 4 opsi, prompts paralel, kunci valid */
export function normalisasiSoalBergambar(raw: unknown): SoalBergambar[] {
  const list = Array.isArray(raw) ? raw : [];
  const hasil: SoalBergambar[] = [];
  for (const item of list) {
    const o = (item ?? {}) as Partial<SoalBergambar>;
    const pilihan = (Array.isArray(o.pilihan) ? o.pilihan : [])
      .map((p) => (typeof p === "string" ? p.trim() : ""))
      .filter(Boolean)
      .slice(0, 4);
    if (!pilihan.length && !o.pertanyaan) continue;
    while (pilihan.length < 4) pilihan.push("");

    const prompts = Array.isArray(o.gambarPilihanPrompts)
      ? o.gambarPilihanPrompts.map((p) => (typeof p === "string" ? p.trim() : ""))
      : [];
    while (prompts.length < 4) prompts.push("");

    const kunciRaw = typeof o.kunci === "string" ? o.kunci.trim().toUpperCase() : "";
    const kunci = /^[A-D]$/.test(kunciRaw) ? kunciRaw : "A";

    hasil.push({
      pertanyaan: typeof o.pertanyaan === "string" ? o.pertanyaan.trim() : "",
      // Pilihan guru "nomor ini tanpa gambar" ikut dinormalisasi (draf lama = bergambar)
      pakaiGambar: o.pakaiGambar !== false,
      gambarSoal: typeof o.gambarSoal === "string" && o.gambarSoal ? o.gambarSoal : undefined,
      gambarSoalPrompt: typeof o.gambarSoalPrompt === "string" ? o.gambarSoalPrompt : "",
      pilihan,
      gambarPilihan: Array.isArray(o.gambarPilihan) ? o.gambarPilihan : pilihan.map(() => ""),
      gambarPilihanPrompts: prompts,
      kunci,
    });
  }
  return hasil;
}

/** Terapkan normalisasi menyeluruh pada objek hasil generate (draf lama/cloud/AI) */
export function normalisasiGeneratedModul(data: unknown): GeneratedModul {
  const m = (data ?? {}) as Partial<GeneratedModul> & { kegiatanInti?: unknown };
  return {
    capaianPembelajaran: typeof m.capaianPembelajaran === "string" ? m.capaianPembelajaran : "",
    tujuanPembelajaran: Array.isArray(m.tujuanPembelajaran) ? m.tujuanPembelajaran : [],
    pemahamanBermakna: Array.isArray(m.pemahamanBermakna) ? m.pemahamanBermakna : [],
    pertanyaanPemantik: Array.isArray(m.pertanyaanPemantik) ? m.pertanyaanPemantik : [],
    pendahuluan: Array.isArray(m.pendahuluan) ? m.pendahuluan : [],
    kegiatanInti: normalisasiKegiatanInti(m.kegiatanInti),
    diferensiasi:
      m.diferensiasi ?? { konten: "-", proses: "-", produk: "-" },
    deepLearning:
      m.deepLearning ?? { mindful: "-", meaningful: "-", joyful: "-" },
    penutup: Array.isArray(m.penutup) ? m.penutup : [],
    asesmenDiagnostik:
      m.asesmenDiagnostik ?? { kognitif: [], nonKognitif: [], tindakLanjut: "-" },
    asesmenSumatif:
      m.asesmenSumatif ?? { soalPG: [], soalUraian: [] },
    lkpd: m.lkpd ?? {
      judulEksplorasi: "",
      petunjuk: [],
      langkahKegiatan: [],
      pertanyaanDiskusi: [],
    },
    glosarium: Array.isArray(m.glosarium) ? m.glosarium : [],
    daftarPustaka: Array.isArray(m.daftarPustaka) ? m.daftarPustaka : [],
    // Bank soal bergambar (opsional — draf lama tanpa bidang ini tetap valid)
    soalBergambar: normalisasiSoalBergambar(m.soalBergambar),
    // Bidang versi Pembelajaran Mendalam & pengayaan/remedial (opsional — draf
    // lama tanpa bidang ini tetap valid)
    dimensiProfilLulusan: Array.isArray(m.dimensiProfilLulusan) ? m.dimensiProfilLulusan : [],
    praktikPedagogis: typeof m.praktikPedagogis === "string" ? m.praktikPedagogis : "",
    kemitraanPembelajaran: typeof m.kemitraanPembelajaran === "string" ? m.kemitraanPembelajaran : "",
    lingkunganPembelajaran: typeof m.lingkunganPembelajaran === "string" ? m.lingkunganPembelajaran : "",
    pemanfaatanDigital: typeof m.pemanfaatanDigital === "string" ? m.pemanfaatanDigital : "",
    pengayaan: typeof m.pengayaan === "string" ? m.pengayaan : "",
    remedial: typeof m.remedial === "string" ? m.remedial : "",
  };
}

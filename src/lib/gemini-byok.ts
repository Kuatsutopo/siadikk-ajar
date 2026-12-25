// ============================================================
// SIADIKK Ajar — BYOK (Bring Your Own Key) Gemini (model aktif: Gemini 3.5/3.8 & 4)
// Pemanggilan langsung dari browser (client-side fetch).
// API Key guru TIDAK PERNAH dikirim ke server SIADIKK.
// ============================================================

import type {
  AspekObservasi,
  ButirAsesmenPG,
  ButirAsesmenUraian,
  GeneratedModul,
  JenisLembarAsesmen,
  KaihData,
  KokurikulerData,
  KokurikulerRubrik,
  KokurikulerTahapan,
  LembarAsesmenData,
  RangkumanData,
  SlideDeckData,
  SoalBergambar,
  VersiModulAjar,
} from "@/types/modul-ajar";
import { DAFTAR_KEBIASAAN_KAIH } from "@/types/modul-ajar";
import { normalisasiKegiatanInti, normalisasiSoalBergambar } from "@/lib/normalize";

// PENTING: base HANYA origin — versi API (v1beta/v1) ditambahkan terpisah oleh
// matriks kandidat. Menyimpan "/v1beta" di sini pernah membuat URL dobel
// v1beta/v1beta yang 404 tanpa header CORS.
export const GEMINI_API_BASE = "https://generativelanguage.googleapis.com";

// Nama model Gemini kerap berganti: per Desember 2026 keluarga 1.5, 2.0, dan
// 2.5 TELAH DIPENSIUNKAN Google (gemini-2.5-flash & 2.5-pro mati 1 Des 2026,
// 2.0 mati 1 Jun 2026) — kunci/proyek baru menerima 404 bila memakainya.
// Alias gemini-flash-latest juga HANYA tersedia di endpoint v1beta.
// Solusi: urutan preferensi model AKTIF (Gemini 3.5/3.8 & 4) + deteksi DINAMIS
// via GET /models — aplikasi memilih model yang benar-benar tersedia utk kunci.
export const MODEL_PREFERENCE = [
  // Urutan disarankan: paling murah/kuota longgar dulu agar jarang 503/limit.
  "gemini-3.5-flash-lite", // target redirect gemini-2.5-flash; kuota longgar
  "gemini-4-hydrogen", // Gemini 4 general-purpose, hemat
  "gemini-3.8-flash", // Flash stabil terbaru (target redirect gemini-2.5-pro)
  "gemini-flash-latest", // alias — hanya ada di v1beta
  "gemini-3.5-flash",
  "gemini-3.7-flash", // deprecated, belum ada tanggal mati
  "gemini-3.1-flash-lite",
  // Nama warisan utk kunci/proyek lama yang masih memilikinya. Untuk kunci
  // baru cepat 404 dan langsung di-skip tanpa menggagalkan generate.
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

// HTTP 500/502/503/504 dari Gemini = sibuk/kelebihan beban SEMENTARA —
// bukan kunci salah. Diulang pada kombinasi yang sama dengan jeda sebelum
// mencari kandidat lain, agar 503 sesaat tidak membuat generate gagal total.
const STATUS_SEMENARA = new Set([500, 502, 503, 504]);

function tidur(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * fetch dengan batas waktu per percobaan + ulangan otomatis untuk error
 * sementara (5xx). Jeda naik: percobaan ke-2 setelah `jeda[0]`, ke-3 setelah
 * `jeda[1]`. Melempar bila jaringan gagal atau batas waktu habis total.
 */
async function fetchDenganUlang(
  url: string,
  init: RequestInit,
  jeda: number[],
  batasWaktuMs: number
): Promise<Response> {
  let terakhir: Response | null = null;
  for (let i = 0; i <= jeda.length; i++) {
    if (i > 0) await tidur(jeda[i - 1]);
    const pengendali = new AbortController();
    const pewaktu = setTimeout(() => pengendali.abort(), batasWaktuMs);
    try {
      terakhir = await fetch(url, { ...init, signal: pengendali.signal });
    } finally {
      clearTimeout(pewaktu);
    }
    if (!terakhir || !STATUS_SEMENARA.has(terakhir.status) || i === jeda.length) {
      return terakhir as Response;
    }
  }
  return terakhir as Response;
}

let cachedEndpoint: GeminiEndpointResolution | null = null;

interface GeminiModelInfo {
  name?: string;
  supportedGenerationMethods?: string[];
}

/**
 * Pilih model terbaik dari daftar nama model yang tersedia untuk sebuah kunci.
 * Murni fungsi — dipakai resolver runtime sekaligus tombol "Tes Kunci & Model".
 */
export function pickPreferredModel(names: string[]): string | null {
  for (const pref of MODEL_PREFERENCE) {
    if (names.includes(pref)) return pref;
  }
  // Tidak ada nama preferensi → pilih model generatif apa pun. Keluarga Gemini
  // 4 (hydrogen/neon/carbon) TIDAK mengandung kata "flash", jadi dicantumkan
  // eksplisit; model khusus media/robotika/keputusan tetap dikecualikan.
  // (alias terbaru diutamakan lewat urutan alfabet terbalik).
  const flash = names
    .filter((n) => /flash|gemini-4/i.test(n))
    .filter(
      (n) =>
        !/(thinking|image|audio|video|embedding|tts|live|native|aqa|omni|robotics|decision|genie|lyria|8b|-001|-002)/i.test(
          n
        )
    )
    .sort()
    .reverse();
  return flash[0] ?? null;
}

const API_VERSIONS = ["v1beta", "v1"];

export interface GeminiEndpoint {
  version: string;
  model: string;
}

export interface GeminiEndpointResolution {
  endpoint: GeminiEndpoint;
  /** true bila kombinasi lolos uji generateContent NYATA (bukan sekadar ada di daftar) */
  verified: boolean;
}

/**
 * Uji generateContent nyata (prompt mini, murah) pada tiap kombinasi sampai ada
 * yang lolos. Mencakup dua skenario "berganti-ganti": nama model DIPENSIUNKAN
 * (404) dan versi API berubah (v1beta ditolak, v1 dilayani).
 */
async function probeGenerate(
  apiKey: string,
  combos: GeminiEndpoint[]
): Promise<GeminiEndpoint | null> {
  for (const c of combos) {
    try {
      const res = await fetchDenganUlang(
        `${GEMINI_API_BASE}/${c.version}/models/${c.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey.trim(),
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Balas satu kata: siap" }] }],
            generationConfig: { maxOutputTokens: 64 },
          }),
        },
        [600, 1500],
        20000
      );
      if (res.ok) return c;
      if (res.status === 429) return c; // kunci+model valid, hanya kuota yang habis
      // 404 (model/versi tak ada) atau 400/5xx → coba kombinasi berikutnya
    } catch {
      // jaringan gagal / batas waktu → coba kombinasi berikutnya
    }
  }
  return null;
}

/**
 * Pilih kombinasi (versi API × model) yang BENAR-BENAR bisa generate untuk
 * kunci ini. Hasil di-cache sehingga Generate berikutnya langsung kena.
 */
export async function resolveGeminiEndpoint(
  apiKey: string
): Promise<GeminiEndpointResolution> {
  if (cachedEndpoint) return cachedEndpoint;
  const matrix: GeminiEndpoint[] = [];
  for (const v of API_VERSIONS) {
    for (const m of MODEL_PREFERENCE) matrix.push({ version: v, model: m });
  }

  // 1) Bila daftar model bisa diambil, utamakan model terbaik dari daftar,
  //    diuji nyata pada kedua versi API.
  const tried: GeminiEndpoint[] = [];
  try {
    const res = await fetch(`${GEMINI_API_BASE}/v1beta/models?pageSize=200`, {
      headers: { "x-goog-api-key": apiKey.trim() },
    });
    if (res.ok) {
      const data = (await res.json()) as { models?: GeminiModelInfo[] };
      const names = (data.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
        .map((m) => String(m.name ?? "").replace(/^models\//, ""));
      const best = pickPreferredModel(names);
      if (best) {
        const combos: GeminiEndpoint[] = [
          { version: "v1beta", model: best },
          { version: "v1", model: best },
        ];
        tried.push(...combos);
        const ok = await probeGenerate(apiKey, combos);
        if (ok) {
          cachedEndpoint = { endpoint: ok, verified: true };
          return cachedEndpoint;
        }
      }
    }
  } catch {
    // daftar gagal diambil → lanjut probe matrix penuh
  }

  // 2) Probe seluruh matrix preferensi (lewati kombinasi yang sudah dicoba)
  const rest = matrix.filter(
    (c) => !tried.some((t) => t.version === c.version && t.model === c.model)
  );
  const ok = await probeGenerate(apiKey, rest);
  if (ok) {
    cachedEndpoint = { endpoint: ok, verified: true };
    return cachedEndpoint;
  }

  // 3) Tidak ada yang lolos — fallback terakhir; pesan ramah muncul saat generate
  cachedEndpoint = {
    endpoint: { version: "v1beta", model: MODEL_PREFERENCE[0] },
    verified: false,
  };
  return cachedEndpoint;
}

export class GeminiByokError extends Error {
  code?: number;
  constructor(message: string, code?: number) {
    super(message);
    this.name = "GeminiByokError";
    this.code = code;
  }
}

// PENTING: format kunci Google berubah-ubah (AIzaSy..., AK..., dan lainnya).
// Jangan menyaring kunci berdasarkan awalan/panjang tertentu — fungsi ini hanya
// menolak kunci kosong/trivial. Keabsahan sesungguhnya ditentukan oleh respons
// API Gemini (HTTP 400/403) saat generate, yang sudah diberi pesan ramah.
export function isApiKeyFormatValid(key: string): boolean {
  const k = key.trim();
  return k.length >= 10;
}

// ---------- System Instruction (Anti-Template Generik) ----------
export interface FormPromptModulAjar {
  jenjang: string;
  fase: string;
  kelas: string;
  mataPelajaran: string;
  materiPokok: string;
  modelPembelajaran: string;
  alokasiWaktu: string;
  karakteristikSiswa?: string;
  versi?: VersiModulAjar;
  // Masukan khusus guru — diintegrasikan KONKRET ke langkah/media/asesmen/LKPD
  metodeKhusus?: string;
  mediaAjar?: string;
  gameInteraktif?: string;
  instruksiKhusus?: string;
}

/** Susun blok "MASUKAN KHUSUS GURU" — hanya field yang benar-benar diisi guru */
function buildBlokMasukanKhusus(form: FormPromptModulAjar): string {
  const bagian: string[] = [];
  if (form.metodeKhusus?.trim()) {
    bagian.push(
      `- Metode KHUSUS pilihan guru: ${form.metodeKhusus.trim()} → jalankan metode ini pada langkah Kegiatan Inti secara eksplisit (sebutkan pada langkah yang memakainya).`
    );
  }
  if (form.mediaAjar?.trim()) {
    bagian.push(
      `- Media ajar KHUSUS pilihan guru: ${form.mediaAjar.trim()} → sebutkan media pada langkah-langkah yang memakainya dan cantumkan pada Sarana & Prasarana. Bila guru menyebut IFP (Interactive Flat Panel), langkah pembelajaran WAJIB memanfaatkan layar sentuh IFP secara interaktif: stimulus video/gambar di IFP, pengerjaan soal langsung di layar, anotasi hasil kerja siswa, atau game kelompok di depan kelas.`
    );
  }
  if (form.gameInteraktif?.trim()) {
    bagian.push(
      `- Game interaktif pilihan guru: ${form.gameInteraktif.trim()} → rancang SATU momen game yang konkret (sebutkan platform-nya, durasi, aturan singkat, dan kaitan langsung dengan materi) pada Kegiatan Inti atau Penutup, serta selaraskan dengan LKPD.`
    );
  }
  if (form.instruksiKhusus?.trim()) {
    bagian.push(
      `- Instruksi bebas guru (PATUHI SEPENUHNYA sebagai keputusan pedagogis guru): "${form.instruksiKhusus.trim()}"`
    );
  }
  if (!bagian.length) return "";
  return `

MASUKAN KHUSUS GURU (PRIORITAS TINGGI — WAJIB DIINTEGRASIKAN KONKRET ke langkah pembelajaran, media, asesmen, dan LKPD — BUKAN sekadar disebut di identitas):
${bagian.join("\n")}`;
}

function buildSystemInstruction(form: FormPromptModulAjar): string {
  const isMendalam = (form.versi ?? "merdeka") === "mendalam";

  // Aturan Kegiatan Inti membedakan kedua versi struktur:
  // - Kurikulum Merdeka  → sintaks model pembelajaran 5 fase
  // - Pembelajaran Mendalam → kerangka Memahami–Mengaplikasi–Merefleksi (3 fase)
  const aturanInti = isMendalam
    ? `3. Kegiatan Inti WAJIB memakai KERANGKA PEMBELAJARAN MENDALAM: TEPAT 3 fase berurutan — "Memahami", "Mengaplikasi", "Merefleksi". Sintaks ${form.modelPembelajaran} dijalankan DI DALAM fase-fase tersebut (bukan 5 fase sintaks terpisah). Setiap fase wajib memuat 6-9 langkah pada array "langkah" yang RUNTUT, OPERASIONAL, dan SIAP DIJALANKAN GURU — satu langkah = satu tindakan spesifik (diawali "Guru ...", "Peserta didik ...", atau "Setiap kelompok ..."), menyebut media/alat/bahan yang dipakai, dan memuat pertanyaan penggali secara verbatim bila ada. DILARANG menulis ringkasan paragraf panjang dalam satu langkah; pecah menjadi langkah bernomor berurutan dari memahami konsep hingga refleksi diri. Cantumkan "durasi" tiap fase (mis. "± 15 menit") sehingga total ± ${form.alokasiWaktu} dikurangi bagian pendahuluan dan penutup.`
    : `3. Kegiatan Inti WAJIB mengikuti sintaks ${form.modelPembelajaran} yang murni: TEPAT 5 fase. Setiap fase wajib memuat 4-8 langkah pada array "langkah" yang RUNTUT, OPERASIONAL, dan SIAP DIJALANKAN GURU — satu langkah = satu tindakan spesifik (diawali "Guru ...", "Peserta didik ...", atau "Setiap kelompok ..."), menyebut media/alat/bahan yang dipakai, dan memuat pertanyaan penggali secara verbatim bila ada. DILARANG menulis ringkasan paragraf panjang dalam satu langkah; pecah menjadi langkah bernomor berurutan dari pembukaan hingga konfirmasi pemahaman. Cantumkan "durasi" tiap fase (mis. "± 15 menit") sehingga total ± ${form.alokasiWaktu} dikurangi bagian pendahuluan dan penutup.`;

  // Blok khusus per versi struktur
  const blokVersi = isMendalam
    ? `

KERANGKA KUSUS — MODUL AJAR PEMBELAJARAN MENDALAM (STRUKTUR TERBARU 8-3-3-4 KEMENDIKDASMEN):
- "dimensiProfilLulusan": pilih 3-5 dimensi PALING RELEVAN dari 8 Dimensi Profil Lulusan resmi — Keimanan dan Ketakwaan kepada Tuhan YME; Kewargaan; Penalaran Kritis; Kreativitas; Kolaborasi; Kemandirian; Kesehatan; Komunikasi. Tulis tiap butir format "Nama Dimensi — cara nyata mengembangkannya pada materi ini".
- EMPAT KOMPONEN PEMBELAJARAN MENDALAM wajib diisi konkret sesuai mapel & fase:
  • "praktikPedagogis" — metode/strategi/urutan pengalaman belajar yang membuat murid aktif membangun pengetahuan (bukan ceramah satu arah);
  • "kemitraanPembelajaran" — kolaborasi guru-murid, antarmurid, serta pelibatan orang tua/komunitas/lingkungan sekitar;
  • "lingkunganPembelajaran" — ruang fisik, lingkungan virtual, dan budaya kelas yang aman, inklusif, dan menantang;
  • "pemanfaatanDigital" — teknologi/petamedia digital yang dipakai beserta tujuan pedagogisnya.`
    : `

KERANGKA KUSUS — MODUL AJAR KURIKULUM MERDEKA:
- Kegiatan Inti 5 fase mengikuti sintaks ${form.modelPembelajaran}; identitas mencantumkan Dimensi Profil Pelajar Pancasila yang relevan dengan materi (Beriman & Bertakwa, Berkebinekaan Global, Bergotong Royong, Mandiri, Bernalar Kritis, Kreatif).`;

  const blokPengayaan = `

ATURAN PENGAYAAN & REMEDIAL:
- "pengayaan" — aktivitas perluasan/perkaya yang bermakna bagi peserta didik yang telah melampaui KKTP.
- "remedial" — strategi pendampingan ulang spesifik bagi peserta didik yang belum mencapai KKTP.`;

  const blokMasukan = buildBlokMasukanKhusus(form);

  return `Anda adalah pakar penyusun perangkat ajar ${
    isMendalam
      ? "Pembelajaran Mendalam (Deep Learning) versi terbaru Kemendikdasmen"
      : "Kurikulum Merdeka & Deep Learning Indonesia"
  }. Sesuaikan 100% istilah, Kata Kerja Operasional (KKO Taksonomi Bloom), alat peraga, aktivitas belajar, asesmen, dan LKPD dengan Jenjang/Fase serta karakteristik asli Mata Pelajaran yang dipilih. Dilarang keras memakai kalimat generik lintas mapel (misalnya menggunakan istilah eksperimen sains untuk pelajaran Matematika atau Bahasa).

KONTEKS WAJIB:
- Jenjang: ${form.jenjang} | Fase: ${form.fase} | Kelas: ${form.kelas}
- Mata Pelajaran: ${form.mataPelajaran}
- Materi Pokok: ${form.materiPokok}
- Model Pembelajaran: ${form.modelPembelajaran}
- Alokasi Waktu: ${form.alokasiWaktu}
${form.karakteristikSiswa ? `- Karakteristik Siswa: ${form.karakteristikSiswa}` : ""}
${blokVersi}
${blokMasukan}

ATURAN OUTPUT (WAJIB DIPATUHI SEMUA):
1. Semua teks dalam Bahasa Indonesia formal-pedagogis, siap pakai, tanpa placeholder.
2. Tujuan Pembelajaran memakai KKO Taksonomi Bloom yang terukur dan sesuai fase.
${aturanInti}
4. Pembelajaran Berdiferensiasi harus nyata: konten, proses, produk dengan strategi spesifik mapel.
5. ${
    isMendalam
      ? "3 Prinsip Pembelajaran Mendalam"
      : "3 Pilar Deep Learning"
  }: mindful (kesadaran fokus & refleksi), meaningful (keterkaitan kontekstual dunia nyata), joyful (aktivitas menggembirakan & interaktif) — deskripsikan bagaimana prinsip itu DIIMPLEMENTASIKAN pada materi ini, bukan definisi teori.
6. Asesmen Diagnostik: pertanyaan pemetaan kesiapan kognitif & non-kognitif beserta tindak lanjutnya.
7. Asesmen Formatif direpresentasikan oleh rubrik 4 kriteria di aplikasi (4 Sangat Baik, 3 Baik, 2 Cukup, 1 Perlu Bimbingan).
8. Asesmen Sumatif: tepat 5 soal Pilihan Ganda HOTS kontekstual (4 opsi A-D, sertakan kunci) + tepat 2 soal Uraian studi kasus beserta kunci jawaban dan rumus skor KKTP di kunci uraian (contoh rumus: Skor = (Skor Perolehan / Skor Maksimal) x 100, KKTP = 75).
9. LKPD: judul aktivitas, petunjuk kerja siswa, langkah eksplorasi/latihan sesuai mapel, pertanyaan diskusi, dan kunci jawaban pegangan guru.
10. Glosarium berisi istilah kunci materi; Daftar Pustaka merujuk buku teks resmi Kemendikbudristek / buku siswa Kurikulum Merdeka yang relevan (judul realistis, penulis & penerbit nyata bila yakin, tanpa mengarang ISBN).${blokPengayaan}`;
}

// ---------- Strict JSON responseSchema ----------
const responseSchema = {
  type: "OBJECT",
  properties: {
    capaianPembelajaran: { type: "STRING" },
    tujuanPembelajaran: { type: "ARRAY", items: { type: "STRING" } },
    pemahamanBermakna: { type: "ARRAY", items: { type: "STRING" } },
    pertanyaanPemantik: { type: "ARRAY", items: { type: "STRING" } },
    pendahuluan: { type: "ARRAY", items: { type: "STRING" } },
    kegiatanInti: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          fase: { type: "STRING" },
          durasi: { type: "STRING" },
          langkah: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["fase", "durasi", "langkah"],
      },
    },
    diferensiasi: {
      type: "OBJECT",
      properties: {
        konten: { type: "STRING" },
        proses: { type: "STRING" },
        produk: { type: "STRING" },
      },
      required: ["konten", "proses", "produk"],
    },
    deepLearning: {
      type: "OBJECT",
      properties: {
        mindful: { type: "STRING" },
        meaningful: { type: "STRING" },
        joyful: { type: "STRING" },
      },
      required: ["mindful", "meaningful", "joyful"],
    },
    penutup: { type: "ARRAY", items: { type: "STRING" } },
    asesmenDiagnostik: {
      type: "OBJECT",
      properties: {
        kognitif: { type: "ARRAY", items: { type: "STRING" } },
        nonKognitif: { type: "ARRAY", items: { type: "STRING" } },
        tindakLanjut: { type: "STRING" },
      },
      required: ["kognitif", "nonKognitif", "tindakLanjut"],
    },
    asesmenSumatif: {
      type: "OBJECT",
      properties: {
        soalPG: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              pertanyaan: { type: "STRING" },
              pilihan: { type: "ARRAY", items: { type: "STRING" } },
              kunci: { type: "STRING" },
            },
            required: ["pertanyaan", "pilihan", "kunci"],
          },
        },
        soalUraian: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              pertanyaan: { type: "STRING" },
              kunci: { type: "STRING" },
            },
            required: ["pertanyaan", "kunci"],
          },
        },
      },
      required: ["soalPG", "soalUraian"],
    },
    lkpd: {
      type: "OBJECT",
      properties: {
        judulEksplorasi: { type: "STRING" },
        petunjuk: { type: "ARRAY", items: { type: "STRING" } },
        langkahKegiatan: { type: "ARRAY", items: { type: "STRING" } },
        pertanyaanDiskusi: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              pertanyaan: { type: "STRING" },
              kunciJawaban: { type: "STRING" },
            },
            required: ["pertanyaan", "kunciJawaban"],
          },
        },
      },
      required: ["judulEksplorasi", "langkahKegiatan", "pertanyaanDiskusi"],
    },
    glosarium: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { istilah: { type: "STRING" }, arti: { type: "STRING" } },
        required: ["istilah", "arti"],
      },
    },
    daftarPustaka: { type: "ARRAY", items: { type: "STRING" } },
    // ---- Bidang versi Pembelajaran Mendalam & pengayaan/remedial (opsional) ----
    dimensiProfilLulusan: { type: "ARRAY", items: { type: "STRING" } },
    praktikPedagogis: { type: "STRING" },
    kemitraanPembelajaran: { type: "STRING" },
    lingkunganPembelajaran: { type: "STRING" },
    pemanfaatanDigital: { type: "STRING" },
    pengayaan: { type: "STRING" },
    remedial: { type: "STRING" },
  },
  required: [
    "capaianPembelajaran",
    "tujuanPembelajaran",
    "pemahamanBermakna",
    "pertanyaanPemantik",
    "pendahuluan",
    "kegiatanInti",
    "diferensiasi",
    "deepLearning",
    "penutup",
    "asesmenDiagnostik",
    "asesmenSumatif",
    "lkpd",
    "glosarium",
  ],
  propertyOrdering: [
    "capaianPembelajaran",
    "tujuanPembelajaran",
    "pemahamanBermakna",
    "pertanyaanPemantik",
    "pendahuluan",
    "kegiatanInti",
    "diferensiasi",
    "deepLearning",
    "penutup",
    "asesmenDiagnostik",
    "asesmenSumatif",
    "lkpd",
    "glosarium",
    "daftarPustaka",
    "dimensiProfilLulusan",
    "praktikPedagogis",
    "kemitraanPembelajaran",
    "lingkunganPembelajaran",
    "pemanfaatanDigital",
    "pengayaan",
    "remedial",
  ],
};

function friendlyHttpError(code: number): string {
  if (code === 400 || code === 403) {
    return "API Key Gemini tidak valid atau belum aktif. Periksa kembali kunci Anda.";
  }
  if (code === 429) {
    return "Batas permintaan gratis akun Gemini Anda tercapai. Tunggu ±1 menit lalu klik Generate lagi.";
  }
  if (code === 404) {
    return "Model Gemini tidak tersedia untuk kunci Anda. Model lama (1.5/2.0/2.5) telah dipensiunkan Google — aplikasi mencoba otomatis model aktif (Gemini 3.5/3.8 & 4); bila tetap gagal, buat kunci baru di Google AI Studio.";
  }
  if (code === 503) {
    return "Server Gemini sedang sibuk (HTTP 503). Aplikasi sudah mencoba ulang otomatis — mohon tunggu ±1 menit lalu klik Buat Perangkat Ajar sekali lagi.";
  }
  return `Terjadi kesalahan dari layanan Gemini (HTTP ${code}). Coba beberapa saat lagi.`;
}

/** Validasi minimal struktur hasil AI agar tidak merusak editor & ekspor */
function validateModul(data: unknown): GeneratedModul {
  const m = data as Partial<GeneratedModul>;
  const must = (v: unknown, msg: string): void => {
    if (v === undefined || v === null) throw new GeminiByokError(msg);
  };
  must(m.capaianPembelajaran, "Format respons AI tidak lengkap (CP).");
  if (!m.kegiatanInti) throw new GeminiByokError("Format respons AI tidak lengkap (Kegiatan Inti).");
  must(m.asesmenSumatif, "Format respons AI tidak lengkap (Asesmen Sumatif).");
  must(m.lkpd, "Format respons AI tidak lengkap (LKPD).");
  return {
    capaianPembelajaran: m.capaianPembelajaran ?? "",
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
    asesmenSumatif: m.asesmenSumatif as GeneratedModul["asesmenSumatif"],
    lkpd: m.lkpd as GeneratedModul["lkpd"],
    glosarium: Array.isArray(m.glosarium) ? m.glosarium : [],
    daftarPustaka: Array.isArray(m.daftarPustaka) ? m.daftarPustaka : [],
    // Bidang versi Pembelajaran Mendalam & pengayaan/remedial (opsional)
    dimensiProfilLulusan: Array.isArray(m.dimensiProfilLulusan) ? m.dimensiProfilLulusan : [],
    praktikPedagogis: typeof m.praktikPedagogis === "string" ? m.praktikPedagogis : "",
    kemitraanPembelajaran: typeof m.kemitraanPembelajaran === "string" ? m.kemitraanPembelajaran : "",
    lingkunganPembelajaran: typeof m.lingkunganPembelajaran === "string" ? m.lingkunganPembelajaran : "",
    pemanfaatanDigital: typeof m.pemanfaatanDigital === "string" ? m.pemanfaatanDigital : "",
    pengayaan: typeof m.pengayaan === "string" ? m.pengayaan : "",
    remedial: typeof m.remedial === "string" ? m.remedial : "",
  };
}

/**
 * POST generateContent ke semua kandidat endpoint (versi API × model) sampai
 * ada yang lolos; kembalikan teks gabungan parts. Semantik kesalahan ramah
 * dipertahankan untuk kedua pemanggil (modul & soal bergambar).
 */
async function fetchGenerateText(apiKey: string, requestBody: string): Promise<string> {
  // Kandidat: kombinasi terverifikasi (probe nyata) di depan, lalu seluruh
  // matrix versi API × model preferensi sebagai jaring pengaman.
  const primary = (await resolveGeminiEndpoint(apiKey)).endpoint;
  const matrix: GeminiEndpoint[] = [];
  for (const v of API_VERSIONS) {
    for (const m of MODEL_PREFERENCE) matrix.push({ version: v, model: m });
  }
  const candidates: GeminiEndpoint[] = [
    primary,
    ...matrix.filter(
      (c) => !(c.version === primary.version && c.model === primary.model)
    ),
  ];

  let res: Response | null = null;
  for (const cand of candidates) {
    let attempt: Response;
    try {
      attempt = await fetchDenganUlang(
        `${GEMINI_API_BASE}/${cand.version}/models/${cand.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Keamanan BYOK: kunci dikirim via header, BUKAN query param URL
            // (query param bocor ke log server & Referer; header tidak).
            "x-goog-api-key": apiKey,
          },
          body: requestBody,
        },
        [900, 2500],
        90000
      );
    } catch {
      throw new GeminiByokError(
        "Koneksi ke layanan Gemini gagal. Periksa jaringan internet perangkat Anda."
      );
    }
    if (attempt.ok) {
      cachedEndpoint = { endpoint: cand, verified: true }; // kombinasi terbukti jalan
      res = attempt;
      break;
    }
    if (attempt.status === 404) {
      continue; // model/versi ini tak tersedia untuk kunci ini → kandidat berikutnya
    }
    throw new GeminiByokError(friendlyHttpError(attempt.status), attempt.status);
  }
  if (!res) {
    throw new GeminiByokError(
      "Tidak ada model Gemini yang tersedia untuk kunci Anda. Model lama (1.5/2.0/2.5) sudah dipensiunkan — buat kunci baru di Google AI Studio agar mendapat model aktif (Gemini 3.5/3.8 & 4), lalu coba lagi.",
      404
    );
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) {
    throw new GeminiByokError("Gemini tidak mengembalikan konten. Coba klik Generate lagi.");
  }
  return text;
}

/** Parse JSON mentah (tangkal markdown fence) menjadi objek */
function parseJsonLoose(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new GeminiByokError("Respons AI bukan JSON valid. Silakan coba generate ulang.");
    }
  }
}

/**
 * Generate Modul Ajar langsung dari browser menggunakan API Key milik guru (BYOK).
 * Hasil selalu JSON valid berkat responseMimeType + responseSchema ketat.
 */
export async function generateModulAjar(
  apiKey: string,
  form: FormPromptModulAjar & { semester: number }
): Promise<GeneratedModul> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel di atas.");
  }
  // Tidak ada pengecekan format: kunci apa pun yang non-kosong langsung dipakai.
  // Kunci salah akan terdeteksi Google (400/403) dan diberi pesan ramah di bawah.

  const isMendalam = (form.versi ?? "merdeka") === "mendalam";

  const userPrompt = `Susun ${
    isMendalam
      ? "Modul Ajar PEMBELAJARAN MENDALAM versi terbaru (8 Dimensi Profil Lulusan, kerangka Kegiatan Inti Memahami–Mengaplikasi–Merefleksi, 4 Komponen PM: praktik pedagogis, kemitraan, lingkungan, pemanfaatan digital)"
      : "Modul Ajar Kurikulum Merdeka"
  } lengkap untuk: ${form.mataPelajaran}, materi pokok "${form.materiPokok}", jenjang ${form.jenjang} (${form.kelas}, Fase ${form.fase}), Semester ${form.semester}, alokasi ${form.alokasiWaktu}, menggunakan model ${form.modelPembelajaran}. Kegiatan Inti wajib diuraikan per fase beserta langkah-langkah bernomor yang runtut, operasional, dan spesifik konteks mapel. Integrasikan SELURUH masukan khusus guru (metode, media/IFP, game interaktif, instruksi bebas) secara konkret ke langkah pembelajaran, asesmen, dan LKPD. Ikuti seluruh aturan output yang ditetapkan.`;

  const requestBody = JSON.stringify({
    systemInstruction: { parts: [{ text: buildSystemInstruction(form) }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      maxOutputTokens: 65536,
      responseMimeType: "application/json",
      responseSchema,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text);
  return validateModul(parsed);
}

// ---------- Generator Soal Bergambar (soal & opsi bergambar) ----------
const schemaSoalBergambar = {
  type: "OBJECT",
  properties: {
    soal: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          pertanyaan: { type: "STRING" },
          gambarSoalPrompt: { type: "STRING" },
          pilihan: { type: "ARRAY", items: { type: "STRING" } },
          gambarPilihanPrompts: { type: "ARRAY", items: { type: "STRING" } },
          kunci: { type: "STRING" },
        },
        required: ["pertanyaan", "gambarSoalPrompt", "pilihan", "gambarPilihanPrompts", "kunci"],
      },
    },
  },
  required: ["soal"],
};

/**
 * Generate bank Soal Bergambar: setiap soal PG HOTS kontekstual disertai
 * deskripsi gambar untuk SOAL dan/atau OPSI (A-D). Gambar dibuat terpisah
 * oleh panel UI (AI premium/Pollinations/SVG Gemini/unggah guru).
 */
export async function generateSoalBergambar(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number },
  jumlah: number
): Promise<SoalBergambar[]> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel di atas.");
  }
  const n = Math.min(Math.max(1, Math.floor(jumlah) || 5), 10);

  const masukan = buildBlokMasukanKhusus(form);
  const userPrompt = `Buat ${n} soal PILIHAN GANDA BERGAMBAR (HOTS, kontekstual, sesuai karakteristik mapel) untuk:
- Mata Pelajaran: ${form.mataPelajaran} | Fase ${form.fase} | ${form.kelas} | ${form.jenjang}
- Materi Pokok: "${form.materiPokok}"
${masukan ? `- Masukan khusus guru (selaraskan konteks soal): ${masukan.replace(/\n/g, " ")}` : ""}

Aturan WAJIB:
1. "pertanyaan" menghadirkan situasi nyata/kontekstual; bila soal bergantung pada gambar, rujuk gambar secara eksplisit (mis. "Perhatikan gambar di atas...").
2. "gambarSoalPrompt" = deskripsi ilustrasi pendukung soal. PENTING: tulis dalam bahasa Inggris untuk kualitas gambar terbaik, gaya "flat vector educational illustration, clean white background, child friendly" — DAN TANPA teks/huruf/angka di dalam gambar (label dibaca dari soal, bukan gambar). Kosongkan (\"\") hanya jika soal benar-benar murni teks.
3. "pilihan" = TEPAT 4 opsi A-D berupa teks SINGKAT (1-6 kata, boleh labelGambar). Salah satu opsi adalah jawaban benar.
4. "gambarPilihanPrompts" = TEPAT 4 butir paralel dgn opsi: deskripsi bahasa Inggris bergaya "flat vector educational illustration, white background, single object" bila opsi digambarkan, atau string kosong "" bila opsi cukup teks. Minimal 2 opsi bergambar untuk soal identifikasi/pengelompokan; soal hitungan/analisis boleh semua "".
5. "kunci" = huruf opsi jawaban benar (A/B/C/D) — sebar merata, jangan selalu A.
6. Variasi: campur soal yang bergantung pada gambar soal, soal dengan opsi bergambar, dan kombinasi keduanya.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Anda pakar asesmen Kurikulum Merdeka & Pembelajaran Mendalam. Hasil SELALU JSON valid sesuai skema. Konteks pembelajaran: model ${form.modelPembelajaran}, alokasi ${form.alokasiWaktu}.${form.karakteristikSiswa ? ` Karakteristik siswa: ${form.karakteristikSiswa}.` : ""}`,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.8,
      topP: 0.95,
      maxOutputTokens: 16384,
      responseMimeType: "application/json",
      responseSchema: schemaSoalBergambar,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as { soal?: unknown };
  return normalisasiSoalBergambar(parsed?.soal);
}

// ---------- Prompt Sampul Anime AI (Art Director) ----------
/**
 * Gemini berperan Art Director sampul buku pelajaran bergaya Anime Modern:
 * data form modul diubah menjadi SATU paragraf prompt gambar bahasa Inggris
 * (rasio vertikal 3:4) — dipakai guru untuk menggambar sampul via layanan
 * gambar gratis. Output murni teks prompt (tanpa JSON, tanpa markdown).
 */
export async function generatePromptSampulAnime(
  apiKey: string,
  form: { jenjang: string; fase?: string; kelas: string; mataPelajaran: string; materiPokok: string; semester?: number }
): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }

  const systemInstruction = `Anda seorang Art Director dan Ilustrator Sampul Buku Pelajaran bergaya Anime Modern.
Tugas Anda mengubah data input Modul Ajar menjadi SATU paragraf prompt pembuat gambar (Image Generation Prompt) dalam BAHASA INGGRIS yang sangat deskriptif, kreatif, dan tidak kaku (rasio vertikal 3:4, ukuran kertas F4).

ATURAN PENYESUAIAN OTOMATIS (wajib dipatuhi dalam prompt):
1. SERAGAM & USIA KARAKTER sesuai jenjang:
   - PAUD/TK: anak-anak ceria usia 5-6 tahun memakai pakaian bermain/seragam TK yang lucu.
   - SD/MI: siswa usia 7-12 tahun memakai seragam SD Indonesia (atasan putih, bawahan merah).
   - SMP/MTs: remaja usia 13-15 tahun memakai seragam SMP Indonesia (atasan putih, bawahan biru dongker/navy).
   - SMA/MA: remaja usia 16-18 tahun memakai seragam SMA Indonesia (atasan putih, bawahan abu-abu).
   - SMK: seragam praktik kejuruan sesuai bidang keahlian.
2. KONSEP VISUAL DINAMIS sesuai mapel & topik — jangan sekadar menulis nama topiknya; terjemahkan menjadi ADEGAN NYATA, METAFORA VISUAL, atau EKSPERIMEN:
   - IPA/Biologi: siswa mengamati ekosistem, anatomi tumbuhan raksasa, atau tata surya melayang magis.
   - Matematika/Fisika: teka-teki geometri bercahaya, bangun ruang 3D di udara, eksperimen laboratorium.
   - IPS/Sejarah/PKN: suasana budaya Nusantara, peta Indonesia bercahaya, lini masa sejarah yang hidup.
   - Bahasa/Seni: buku cerita terbuka memancarkan imajinasi, panggung drama, studio lukis penuh warna.
   - Agama: suasana masjid/tempat ibadah yang damai, kegiatan berbagi, nilai moral yang hangat.
3. TATA LETAK & TIPOGRAFI (wajib ada): bagian atas memiliki ruang kosong/langit untuk judul besar ber-outline putih tebal (gaya stiker 3D) dengan teks bahasa Indonesia yang SINGKAT sesuai inti Topik; badge pita kecil di paling atas bertuliskan "${form.mataPelajaran} • ${form.kelas}".
4. GAYA VISUAL: modern aesthetic Japanese anime school illustration, vibrant colors, clean cel-shading, Makoto Shinkai & Studio Ghibli inspired lighting, expressive characters, crisp linework.

OUTPUT: HANYA teks prompt bahasa Inggris final dalam satu paragraf — tanpa penjelasan pembuka/penutup, tanpa markdown, tanpa tanda kutip pembungkus.`;

  const userPayload = `Jenjang: ${form.jenjang}
Fase/Kelas: ${form.fase ? `Fase ${form.fase} — ` : ""}${form.kelas}
Mata Pelajaran: ${form.mataPelajaran}
Topik / Materi Pokok: ${form.materiPokok || "-"}${form.semester ? `\nSemester: ${form.semester}` : ""}`;

  const requestBody = JSON.stringify({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userPayload }] }],
    generationConfig: {
      temperature: 0.85, // ide visual selalu segar dan tidak kaku
      topP: 0.95,
      maxOutputTokens: 2048,
    },
  });

  const raw = await fetchGenerateText(key, requestBody);
  return raw
    .replace(/^```[a-z]*\s*/i, "")
    .replace(/```\s*$/i, "")
    .replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, "")
    .trim();
}

// ============================================================
// Generator Lembar Asesmen (tab Asesmen) — 4 bentuk asesmen
// ============================================================

const LABEL_JENIS: Record<JenisLembarAsesmen, string> = {
  pg: "Pilihan Ganda (juga dipakai kuis interaktif siswa)",
  uraian: "Uraian / Essay",
  observasi: "Observasi / Jurnal Sikap (rubrik)",
  refleksi: "Refleksi Peserta Didik",
};

/** Susun lembar asesmen via Gemini BYOK — selalu JSON valid (responseSchema ketat) */
export async function generateLembarAsesmen(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number },
  jenis: JenisLembarAsesmen,
  jumlah: number
): Promise<LembarAsesmenData> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }
  const n = Math.min(Math.max(1, Math.floor(jumlah) || 5), 20);
  const masukan = buildBlokMasukanKhusus(form);

  const userPrompt = `Susun LEMBAR ASESMEN bentuk ${LABEL_JENIS[jenis]} sebanyak ${n} ${
    jenis === "observasi" ? "ASPEK (dengan 1-4 indikator per aspek)" : "BUTIR"
  } untuk:
- Mata Pelajaran: ${form.mataPelajaran} | Fase ${form.fase} | ${form.kelas} | ${form.jenjang} | Semester ${form.semester ?? 1}
- Materi Pokok: "${form.materiPokok}"
${masukan ? `- Masukan khusus guru (selaraskan konteks): ${masukan.replace(/\n/g, " ")}` : ""}

Aturan WAJIB:
1. Soal/indikator sesuai jenjang & karakteristik siswa, kontekstual, bahasa Indonesia yang santun dan jelas.
2. "pg" : pilihan = TEPAT 4 opsi singkat (A-D); "kunci" = huruf opsi benar sebar merata (jangan selalu A); "pembahasan" = 1 kalimat alasan jawaban benar (tampil pada kuis siswa setelah menjawab).
3. "uraian" : pertanyaan terbuka + "kunciRubrik" = poin-poin jawaban ideal singkat untuk guru.
4. "observasi" : aspek sikap/keterampilan yang DIAMATI (bukan soal) + indikator perilaku konkret teramati di kelas.
5. "refleksi" : pertanyaan perasaan/pemahaman diri siswa (apa yang paling berkesan, bagian yang sulit, dll).
6. "petunjuk" = petunjuk pengerjaan satu-dua kalimat sesuai bentuk lembar.
7. Hanya isi array sesuai bentuk lembar (${jenis}); array bentuk lain boleh kosong.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Anda pakar asesmen Kurikulum Merdeka & Pembelajaran Mendalam. Hasil SELALU JSON valid sesuai skema. Konteks pembelajaran: model ${form.modelPembelajaran}, alokasi ${form.alokasiWaktu}.${form.karakteristikSiswa ? ` Karakteristik siswa: ${form.karakteristikSiswa}.` : ""}`,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.8,
      topP: 0.95,
      maxOutputTokens: 16384,
      responseMimeType: "application/json",
      responseSchema: schemaLembarAsesmen,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as Partial<LembarAsesmenData> | null;
  return normalisasiLembarAsesmen(parsed, jenis);
}

const schemaLembarAsesmen = {
  type: "OBJECT",
  properties: {
    jenis: { type: "STRING" },
    petunjuk: { type: "STRING" },
    pg: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          pertanyaan: { type: "STRING" },
          pilihan: { type: "ARRAY", items: { type: "STRING" } },
          kunci: { type: "STRING" },
          pembahasan: { type: "STRING" },
        },
        required: ["pertanyaan", "pilihan", "kunci"],
      },
    },
    uraian: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          pertanyaan: { type: "STRING" },
          kunciRubrik: { type: "STRING" },
        },
        required: ["pertanyaan"],
      },
    },
    observasi: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          aspek: { type: "STRING" },
          indikator: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["aspek", "indikator"],
      },
    },
    refleksi: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { pertanyaan: { type: "STRING" } },
        required: ["pertanyaan"],
      },
    },
  },
  required: ["petunjuk", "pg", "uraian", "observasi", "refleksi"],
};

/** Pastikan struktur lembar asesmen aman (array array, jenis valid, pilihan 4 butir) */
function normalisasiLembarAsesmen(
  parsed: Partial<LembarAsesmenData> | null,
  jenis: JenisLembarAsesmen
): LembarAsesmenData {
  const daftar = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const teks = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

  const pg: ButirAsesmenPG[] = daftar(parsed?.pg)
    .map((raw) => {
      const b = (raw ?? {}) as { pertanyaan?: unknown; pilihan?: unknown; kunci?: unknown; pembahasan?: unknown };
      const pilihan = daftar(b.pilihan)
        .map((p) => teks(p))
        .slice(0, 4);
      while (pilihan.length < 4) pilihan.push("");
      const kunciRaw = teks(b.kunci).toUpperCase().charAt(0);
      return {
        pertanyaan: teks(b.pertanyaan),
        pilihan,
        kunci: ["A", "B", "C", "D"].includes(kunciRaw) ? kunciRaw : "A",
        pembahasan: teks(b.pembahasan) || undefined,
      };
    })
    .filter((b) => b.pertanyaan);

  const uraian: ButirAsesmenUraian[] = daftar(parsed?.uraian)
    .map((raw) => {
      const b = (raw ?? {}) as { pertanyaan?: unknown; kunciRubrik?: unknown };
      return { pertanyaan: teks(b.pertanyaan), kunciRubrik: teks(b.kunciRubrik) || undefined };
    })
    .filter((b) => b.pertanyaan);

  const observasi: AspekObservasi[] = daftar(parsed?.observasi)
    .map((raw) => {
      const b = (raw ?? {}) as { aspek?: unknown; indikator?: unknown };
      return {
        aspek: teks(b.aspek),
        indikator: daftar(b.indikator).map((i) => teks(i)).filter(Boolean).slice(0, 4),
      };
    })
    .filter((b) => b.aspek);

  const refleksi = daftar(parsed?.refleksi)
    .map((raw) => {
      const b = (raw ?? {}) as { pertanyaan?: unknown };
      return { pertanyaan: teks(b.pertanyaan) };
    })
    .filter((b) => b.pertanyaan);

  return {
    jenis,
    petunjuk: teks(parsed?.petunjuk) || "Kerjakan seluruh butir dengan jujur dan teliti.",
    pg,
    uraian,
    observasi,
    refleksi,
  };
}

// ============================================================
// Generator Outline Slide Presentasi (tab Slide)
// ============================================================

/** Susun outline slide via Gemini BYOK — 8-12 slide, judul + butir pendek */
export async function generateSlideOutline(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number }
): Promise<SlideDeckData> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }
  const masukan = buildBlokMasukanKhusus(form);

  const userPrompt = `Susun outline PRESENTASI MENGAJAR 8-12 slide untuk:
- Mata Pelajaran: ${form.mataPelajaran} | Fase ${form.fase} | ${form.kelas} | ${form.jenjang} | Semester ${form.semester ?? 1}
- Materi Pokok: "${form.materiPokok}"
${masukan ? `- Masukan khusus guru (selaraskan media: ${masukan.replace(/\n/g, " ")})` : ""}

Aturan WAJIB:
1. Alur logis: pembuka judul materi → tujuan → konten inti bertahap (2-5 slide) → contoh/kasus → latihan/kuis singkat → rangkuman → penutup/refleksi.
2. "judul" tiap slide = kalimat/frasa PENDEK (maks 6 kata, tanpa titik).
3. "butir" = 3-5 butir per slide, SATU kalimat pendek (maks 14 kata) per butir, bahasa Indonesia siswa-friendly; slide pembuka boleh butir 1-2 (subjudul/identitas kelas).
4. Tidak menulis "(slide 1)" dsb — hanya konten.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Anda perancang media presentasi pembelajaran yang ringkas dan menarik. Hasil SELALU JSON valid sesuai skema. Konteks: model ${form.modelPembelajaran}, alokasi ${form.alokasiWaktu}.${form.karakteristikSiswa ? ` Karakteristik siswa: ${form.karakteristikSiswa}.` : ""}`,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.8,
      topP: 0.95,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      responseSchema: schemaSlideDeck,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as { judul?: unknown; slide?: unknown } | null;
  return normalisasiSlideDeck(parsed, form);
}

const schemaSlideDeck = {
  type: "OBJECT",
  properties: {
    judul: { type: "STRING" },
    slide: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          judul: { type: "STRING" },
          butir: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["judul", "butir"],
      },
    },
  },
  required: ["judul", "slide"],
};

/** Pastikan struktur deck aman (judul ada, butir array string) */
function normalisasiSlideDeck(
  parsed: { judul?: unknown; slide?: unknown } | null,
  form: FormPromptModulAjar & { semester?: number }
): SlideDeckData {
  const teks = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  const daftar = Array.isArray(parsed?.slide) ? parsed.slide : [];
  const slide = daftar
    .map((raw) => {
      const s = (raw ?? {}) as { judul?: unknown; butir?: unknown };
      const butir = (Array.isArray(s.butir) ? s.butir : [])
        .map((b) => teks(b))
        .filter(Boolean)
        .slice(0, 6);
      return { judul: teks(s.judul), butir };
    })
    .filter((s) => s.judul)
    .slice(0, 14);
  return {
    judul: teks(parsed?.judul) || `${form.mataPelajaran} — ${form.materiPokok}`,
    slide,
  };
}

// ============================================================
// Generator Modul Kokurikuler P5 (tab Kokurikuler)
// ============================================================

export const TEMA_P5: string[] = [
  "Gaya Hidup Berkelanjutan",
  "Bhinneka Tunggal Ika",
  "Kearifan Lokal",
  "Bangunlah Jiwa dan Raganya",
  "Suara Demokrasi",
  "Reka Cipta dan Rekayasa",
  "Karya untuk Negeriku",
  "Kewirausahaan dan Literasi Keuangan",
];

const schemaKokurikuler = {
  type: "OBJECT",
  properties: {
    tema: { type: "STRING" },
    topikProjek: { type: "STRING" },
    dimensiProfil: { type: "ARRAY", items: { type: "STRING" } },
    subElemen: { type: "ARRAY", items: { type: "STRING" } },
    capaian: { type: "STRING" },
    tujuan: { type: "ARRAY", items: { type: "STRING" } },
    pertanyaanPemantik: { type: "ARRAY", items: { type: "STRING" } },
    prasyarat: { type: "ARRAY", items: { type: "STRING" } },
    alur: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          fase: { type: "STRING" },
          pemantik: { type: "STRING" },
          kegiatan: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["fase", "kegiatan"],
      },
    },
    peranPartisipan: { type: "STRING" },
    produk: { type: "STRING" },
    kriteriaKarya: { type: "ARRAY", items: { type: "STRING" } },
    rubrik: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          aspek: { type: "STRING" },
          sangatBaik: { type: "STRING" },
          baik: { type: "STRING" },
          cukup: { type: "STRING" },
          perluBimbingan: { type: "STRING" },
        },
        required: ["aspek", "sangatBaik", "baik", "cukup", "perluBimbingan"],
      },
    },
    teknikAsesmen: { type: "ARRAY", items: { type: "STRING" } },
    refleksi: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [
    "tema", "topikProjek", "dimensiProfil", "subElemen", "capaian", "tujuan",
    "pertanyaanPemantik", "prasyarat", "alur", "peranPartisipan", "produk",
    "kriteriaKarya", "rubrik", "teknikAsesmen", "refleksi",
  ],
};

const FASE_P5 = ["Menggali Ide", "Merancang", "Merealisasi", "Membagi Hasil", "Merefleksi"];

/** Susun Modul Kokurikuler P5 lengkap via Gemini BYOK — JSON valid (responseSchema ketat) */
export async function generateModulKokurikuler(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number },
  tema?: string
): Promise<KokurikulerData> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }
  const masukan = buildBlokMasukanKhusus(form);
  const temaDipilih = (tema ?? "").trim() || TEMA_P5[0];

  const userPrompt = `Susun MODUL KOKURIKULER P5 (Projek Penguatan Profil Pelajar Pancasila) yang LENGKAP untuk:
- Jenjang: ${form.jenjang} | Fase ${form.fase} | ${form.kelas}
- Tema P5: "${temaDipilih}" (WAJIB dipertahankan)
- Materi/topik pelajaran terkait: "${form.mataPelajaran} — ${form.materiPokok}"
${masukan ? `- Masukan khusus guru (selaraskan konteks): ${masukan.replace(/\n/g, " ")}` : ""}

Aturan WAJIB:
1. topikProjek = judul projek konkret, kontekstual lingkungan siswa, menarik, 4-8 kata.
2. dimensiProfil = 2-3 dimensi dari 6 resmi (Beriman & Bertakwa, Berkebinekaan Global, Bergotong Royong, Mandiri, Bernalar Kritis, Kreatif) yang PALING relevan; subElemen = 2-4 sub-elemen resmi sesuai dimensi terpilih.
3. capaian = 1 paragraf ringkas; tujuan = 4-6 butir spesifik terukur.
4. pertanyaanPemantik = 3-4 pertanyaan; prasyarat = 3-5 pengetahuan/keterampilan awal.
5. alur = TEPAT 5 fase berurutan bernama: Menggali Ide, Merancang, Merealisasi, Membagi Hasil, Merefleksi — tiap fase: pemantik singkat + 4-6 kegiatan konkret operasional (murid aktif, guru fasilitator).
6. peranPartisipan = paragraf pembagian peran murid/guru/orang tua/komunitas; produk = produk akhir jelas (fisik/sosial/digital).
7. kriteriaKarya = 4-5 kriteria keberhasilan produk; rubrik = 4-5 aspek dengan deskriptor berbeda tiap level (Sangat Baik/Baik/Cukup/Perlu Bimbingan), kalimat perilaku teramati.
8. teknikAsesmen = 3-4 teknik (observasi, penilaian diri, antarteman, portofolio, penilaian produk); refleksi = 4-5 pertanyaan refleksi guru & murid.
9. Bahasa Indonesia santun, sesuai usia ${form.kelas}.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Anda perancang projek kokurikuler P5 Kurikulum Merdeka berpengalaman, struktur resmi Identifikasi-Desain-Tindakan-Refleksi. Hasil SELALU JSON valid sesuai skema.${form.karakteristikSiswa ? ` Karakteristik siswa: ${form.karakteristikSiswa}.` : ""}`,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.8,
      topP: 0.95,
      maxOutputTokens: 16384,
      responseMimeType: "application/json",
      responseSchema: schemaKokurikuler,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as Partial<KokurikulerData> | null;
  return normalisasiKokurikuler(parsed, temaDipilih);
}

/** Pastikan struktur modul kokurikuler aman (array aman, 5 fase, rubrik 4 kolom) */
function normalisasiKokurikuler(parsed: Partial<KokurikulerData> | null, temaDipilih: string): KokurikulerData {
  const teks = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  const daftar = (v: unknown): string[] =>
    (Array.isArray(v) ? v : []).map((x) => teks(x)).filter(Boolean);

  const alur: KokurikulerTahapan[] = (Array.isArray(parsed?.alur) ? parsed.alur : [])
    .map((raw, i) => {
      const t = (raw ?? {}) as { fase?: unknown; pemantik?: unknown; kegiatan?: unknown };
      return {
        fase: teks(t.fase) || `Fase ${i + 1} — ${FASE_P5[i] ?? "Kegiatan"}`,
        pemantik: teks(t.pemantik) || undefined,
        kegiatan: daftar(t.kegiatan).slice(0, 8),
      };
    })
    .filter((t) => t.kegiatan.length > 0)
    .slice(0, 6);

  const rubrik: KokurikulerRubrik[] = (Array.isArray(parsed?.rubrik) ? parsed.rubrik : [])
    .map((raw) => {
      const r = (raw ?? {}) as Partial<KokurikulerRubrik>;
      return {
        aspek: teks(r.aspek),
        sangatBaik: teks(r.sangatBaik) || "Melaksanakan dengan konsisten dan mandiri.",
        baik: teks(r.baik) || "Melaksanakan dengan tepat.",
        cukup: teks(r.cukup) || "Melaksanakan dengan bantuan sebagian.",
        perluBimbingan: teks(r.perluBimbingan) || "Baru mulai, masih perlu pendampingan penuh.",
      };
    })
    .filter((r) => r.aspek);

  return {
    tema: teks(parsed?.tema) || temaDipilih,
    topikProjek: teks(parsed?.topikProjek),
    dimensiProfil: daftar(parsed?.dimensiProfil).slice(0, 6),
    subElemen: daftar(parsed?.subElemen).slice(0, 8),
    capaian: teks(parsed?.capaian),
    tujuan: daftar(parsed?.tujuan).slice(0, 10),
    pertanyaanPemantik: daftar(parsed?.pertanyaanPemantik).slice(0, 8),
    prasyarat: daftar(parsed?.prasyarat).slice(0, 10),
    alur: alur.length
      ? alur
      : FASE_P5.map((f, i) => ({ fase: `Fase ${i + 1} — ${f}`, kegiatan: [""] })),
    peranPartisipan: teks(parsed?.peranPartisipan),
    produk: teks(parsed?.produk),
    kriteriaKarya: daftar(parsed?.kriteriaKarya).slice(0, 10),
    rubrik: rubrik.length
      ? rubrik
      : [{ aspek: "Kualitas produk", sangatBaik: "", baik: "", cukup: "", perluBimbingan: "" }],
    teknikAsesmen: daftar(parsed?.teknikAsesmen).slice(0, 8),
    refleksi: daftar(parsed?.refleksi).slice(0, 10),
  };
}

// ============================================================
// Generator Tips Jurnal KAIH (tab KAIH) — 7 Kebiasaan
// Anak Indonesia Hebat (Kemendikdasmen). Jurnal harian diisi
// siswa/orang tua; AI menyediakan saran kegiatan per kebiasaan.
// ============================================================

const schemaKaihTips = {
  type: "OBJECT",
  properties: {
    tips: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          kebiasaan: { type: "STRING" },
          saran: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["kebiasaan", "saran"],
      },
    },
  },
  required: ["tips"],
};

const LABEL_KAIH = DAFTAR_KEBIASAAN_KAIH.map((k) => k.label);

/** Susun tips kegiatan 7 kebiasaan KAIH sesuai jenjang via Gemini BYOK */
export async function generateKaihTips(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number }
): Promise<{ kebiasaan: string; saran: string[] }[]> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }

  const userPrompt = `Buat SARAN KEGIATAN untuk jurnal harian 7 Kebiasaan Anak Indonesia Hebat (KAIH) program Kemendikdasmen:
- Jenjang: ${form.jenjang} | ${form.kelas} (sesuaikan usia!)
- Konteks: ${form.mataPelajaran} — ${form.materiPokok || "kegiatan pembelajaran umum"}

Untuk SETIAP kebiasaan berikut, tulis nama kebiasaan PERSIS dan 3 saran kegiatan singkat sesuai usia:
${LABEL_KAIH.map((l) => `- "${l}"`).join("\n")}

Aturan WAJIB:
1. Tiap saran = 1 kalimat operasional yang bisa dilakukan anak di rumah/sekolah (maks 12 kata).
2. "Beribadah" ditulis netral inklusif (sesuai keyakinan masing-masing).
3. "Makan Sehat dan Bergizi" contoh menu bergizi seimbang (karbohidrat-protein-sayur-buah-susu).
4. Nama kebiasaan pada output harus identik dengan daftar di atas.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: "Anda fasilitator penguatan karakter program 7 Kebiasaan Anak Indonesia Hebat. Hasil SELALU JSON valid sesuai skema." }],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
      responseSchema: schemaKaihTips,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as { tips?: unknown } | null;
  const daftar = Array.isArray(parsed?.tips) ? parsed.tips : [];
  const hasil = daftar
    .map((raw) => {
      const t = (raw ?? {}) as { kebiasaan?: unknown; saran?: unknown };
      const saran = (Array.isArray(t.saran) ? t.saran : [])
        .map((s) => (typeof s === "string" ? s.trim() : ""))
        .filter(Boolean)
        .slice(0, 5);
      return { kebiasaan: typeof t.kebiasaan === "string" ? t.kebiasaan.trim() : "", saran };
    })
    .filter((t) => t.kebiasaan && t.saran.length > 0);

  // Selaraskan urutan dengan 7 kebiasaan resmi; fallback tip bila AI menyingkat
  return LABEL_KAIH.map((label) => {
    const cocok = hasil.find((h) => h.kebiasaan.toLowerCase() === label.toLowerCase()) ?? hasil.find((h) => label.toLowerCase().includes(h.kebiasaan.toLowerCase().slice(0, 8)));
    return (
      cocok ?? {
        kebiasaan: label,
        saran: ["Laksanakan sesuai panduan sekolah dan pantau bersama orang tua."],
      }
    );
  });
}

// ============================================================
// Generator Rangkuman Materi (tab Rangkuman) — materi lengkap
// berparagraf + prompt gambar per bagian + tautan sumber belajar.
// ============================================================

const schemaRangkuman = {
  type: "OBJECT",
  properties: {
    pengantar: { type: "STRING" },
    bagian: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          judul: { type: "STRING" },
          paragraf: { type: "ARRAY", items: { type: "STRING" } },
          gambarPrompt: { type: "STRING" },
        },
        required: ["judul", "paragraf"],
      },
    },
    poinInti: { type: "ARRAY", items: { type: "STRING" } },
    istilah: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { istilah: { type: "STRING" }, arti: { type: "STRING" } },
        required: ["istilah", "arti"],
      },
    },
    sumber: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          judul: { type: "STRING" },
          url: { type: "STRING" },
          jenis: { type: "STRING" },
        },
        required: ["judul", "url"],
      },
    },
    latihan: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["pengantar", "bagian", "poinInti", "istilah", "sumber", "latihan"],
};

/** Susun rangkuman materi lengkap via Gemini BYOK — JSON valid (responseSchema ketat) */
export async function generateRangkuman(
  apiKey: string,
  form: FormPromptModulAjar & { semester?: number }
): Promise<RangkumanData> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiByokError("API Key Gemini belum diisi. Tempel kunci Anda pada panel Pengaturan.");
  }
  const masukan = buildBlokMasukanKhusus(form);

  const userPrompt = `Susun RANGKUMAN MATERI AJAR LENGKAP (buku pegangan mini) untuk:
- Mata Pelajaran: ${form.mataPelajaran} | Fase ${form.fase} | ${form.kelas} | ${form.jenjang} | Semester ${form.semester ?? 1}
- Materi Pokok: "${form.materiPokok}"
${masukan ? `- Masukan khusus guru: ${masukan.replace(/\n/g, " ")}` : ""}

Aturan WAJIB:
1. pengantar = 1 paragraf (3-4 kalimat) memotivasi & memetakan isi materi.
2. bagian = 4-6 sub-bab berurutan logis; tiap sub-bab judul pendek + paragraf = 2-3 paragraf PENJELASAN UTUH (tiap paragraf 3-5 kalimat, ada contoh konkret & angka/istilah nyata sesuai usia) — bukan butir kasar.
3. gambarPrompt tiap bagian = deskripsi gambar pendukung BAHASA INDONESIA singkat (mis. "diagram siklus air sederhana"); boleh kosong bila tak perlu gambar.
4. poinInti = 5-8 butir kunci untuk belajar cepat (satu kalimat per butir).
5. istilah = 4-8 istilah penting + artinya satu kalimat.
6. sumber = 4-5 TAUTAN BELAJAR yang selalu valid — HANYA pola URL pencarian/agregator berikut (JANGAN mengarang URL artikel spesifik):
   - Wikipedia pencarian: https://id.wikipedia.org/w/index.php?search=<kata+kunci>
   - YouTube pencarian: https://www.youtube.com/results?search_query=<kata+kunci>
   - Khan Academy: https://id.khanacademy.org/math (atau jalur topik umum lain yang stabil)
   judul = nama sumber jelas; jenis = "Bacaan"/"Video"/"Latihan".
7. latihan = 5-7 pertanyaan latihan mandiri berjenjang (mudah→menantang), tanpa kunci.
8. Bahasa Indonesia santun sesuai usia ${form.kelas}.`;

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Anda penulis buku pelajaran yang menjelaskan runtut, konkret, dan mudah dipahami siswa. Hasil SELALU JSON valid sesuai skema.${form.karakteristikSiswa ? ` Karakteristik siswa: ${form.karakteristikSiswa}.` : ""}`,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.75,
      topP: 0.95,
      maxOutputTokens: 16384,
      responseMimeType: "application/json",
      responseSchema: schemaRangkuman,
    },
  });

  const text = await fetchGenerateText(key, requestBody);
  const parsed = parseJsonLoose(text) as Partial<RangkumanData> | null;
  return normalisasiRangkuman(parsed);
}

/** Pastikan struktur rangkuman aman (array aman, URL valid pola aman) */
function normalisasiRangkuman(parsed: Partial<RangkumanData> | null): RangkumanData {
  const teks = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
  const daftar = (v: unknown): string[] =>
    (Array.isArray(v) ? v : []).map((x) => teks(x)).filter(Boolean);

  const bagian = (Array.isArray(parsed?.bagian) ? parsed.bagian : [])
    .map((raw) => {
      const b = (raw ?? {}) as { judul?: unknown; paragraf?: unknown; gambarPrompt?: unknown; gambarUrl?: unknown; gambarCaption?: unknown };
      return {
        judul: teks(b.judul),
        paragraf: daftar(b.paragraf).slice(0, 6),
        gambarUrl: teks(b.gambarUrl) || undefined,
        gambarPrompt: teks(b.gambarPrompt) || undefined,
        gambarCaption: teks(b.gambarCaption) || undefined,
      };
    })
    .filter((b) => b.judul && b.paragraf.length > 0)
    .slice(0, 10);

  const istilah = (Array.isArray(parsed?.istilah) ? parsed.istilah : [])
    .map((raw) => {
      const i = (raw ?? {}) as { istilah?: unknown; arti?: unknown };
      return { istilah: teks(i.istilah), arti: teks(i.arti) };
    })
    .filter((i) => i.istilah)
    .slice(0, 12);

  // Hanya terima URL yang aman (https) — anti-tautan rusak dari AI
  const sumber = (Array.isArray(parsed?.sumber) ? parsed.sumber : [])
    .map((raw) => {
      const s = (raw ?? {}) as { judul?: unknown; url?: unknown; jenis?: unknown };
      return { judul: teks(s.judul), url: teks(s.url), jenis: teks(s.jenis) || undefined };
    })
    .filter((s) => s.judul && s.url.startsWith("https://"))
    .slice(0, 10);

  return {
    pengantar: teks(parsed?.pengantar),
    bagian,
    poinInti: daftar(parsed?.poinInti).slice(0, 12),
    istilah,
    sumber,
    latihan: daftar(parsed?.latihan).slice(0, 10),
  };
}

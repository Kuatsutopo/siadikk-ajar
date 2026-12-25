// ============================================================
// SIADIKK Ajar — Tipe Data Inti
// Generator Modul Ajar & RPP Kurikulum Merdeka berbasis Deep Learning AI
// ============================================================

export type JenisNomor = "NIP" | "NUPTK" | "NIY";

/** Profil Satuan Pendidikan & Penyusun — disimpan di localStorage (siadikk_ajar_school_profile) */
export interface SchoolProfile {
  instansiInduk?: string; // Opsional: PEMERINTAH KABUPATEN ... / YAYASAN PENDIDIKAN ...
  dinasTerkait?: string; // Opsional: DINAS PENDIDIKAN / KANTOR KEMENTERIAN AGAMA
  unitWilayah?: string; // Opsional: KORWILCAM DINDIK ... (kosongkan untuk SMP/SMA/Swasta)
  namaSekolah: string; // Wajib
  namaGuru: string;
  jenisNomorGuru?: JenisNomor;
  nomorGuru?: string;
  namaKepsek: string;
  jenisNomorKepsek?: JenisNomor;
  nomorKepsek?: string;
  kotaPenetapan: string;
  tanggalDokumen: string; // default hari ini, bisa diedit
  tahunPelajaran: string;
  logoUrl?: string; // Base64 / URL logo instansi
}

/** Pilihan sintaks pembelajaran */
export type ModelPembelajaran =
  | "Problem Based Learning (PBL)"
  | "Project Based Learning (PjBL)"
  | "Discovery Learning"
  | "Inquiry Learning"
  | "Cooperative Learning";

/**
 * Versi struktur Modul Ajar:
 * - "merdeka" : struktur klasik Kurikulum Merdeka (Profil Pelajar Pancasila,
 *               sintaks model 5 fase).
 * - "mendalam": struktur TERBARU Pembelajaran Mendalam Kemendikdasmen
 *               (kerangka 8-3-3-4): 8 Dimensi Profil Lulusan, 3 Prinsip
 *               (Berkesadaran, Bermakna, Menggembirakan), 3 Kerangka Kegiatan
 *               (Memahami–Mengaplikasi–Merefleksi), 4 Komponen PM
 *               (Praktik Pedagogis, Kemitraan, Lingkungan, Digital).
 */
export type VersiModulAjar = "merdeka" | "mendalam";

export const DAFTAR_VERSI: { value: VersiModulAjar; label: string; detail: string }[] = [
  {
    value: "merdeka",
    label: "Kurikulum Merdeka — Profil Pelajar Pancasila",
    detail:
      "Struktur klasik: 6 Dimensi Profil Pelajar Pancasila, Kegiatan Inti 5 fase sesuai sintaks model pembelajaran.",
  },
  {
    value: "mendalam",
    label: "Pembelajaran Mendalam — Terbaru (Struktur 8-3-3-4)",
    detail:
      "Struktur terbaru Kemendikdasmen: 8 Dimensi Profil Lulusan, 3 Prinsip (Berkesadaran, Bermakna, Menggembirakan), Kerangka Memahami–Mengaplikasi–Merefleksi, 4 Komponen (Praktik Pedagogis, Kemitraan, Lingkungan, Digital).",
  },
];

/** Data input form generator */
export interface ModulAjarFormState {
  jenjang: string; // PAUD, SD/MI, SMP/MTs, SMA/SMK/MA
  fase: string; // A, B, C, D, E, F
  kelas: string;
  mataPelajaran: string;
  materiPokok: string;
  semester: 1 | 2;
  alokasiWaktu: string;
  /** Model/sintaks pembelajaran — string agar guru dapat menulis model khusus sendiri */
  modelPembelajaran: string;
  karakteristikSiswa?: string;
  /** Versi struktur modul ajar — kosong di draf lama dianggap "merdeka" */
  versi?: VersiModulAjar;

  // ---------- Masukan khusus guru (WAJIB diintegrasikan ke output AI) ----------
  /** Metode pembelajaran tertentu, mis. "diskusi kelompok, demonstrasi" */
  metodeKhusus?: string;
  /** Media ajar tertentu, mis. "IFP (Interactive Flat Panel), video interaktif" */
  mediaAjar?: string;
  /** Game interaktif yang ingin dipakai, mis. "Quizizz, Wordwall" */
  gameInteraktif?: string;
  /** Masukan bebas guru, mis. "penerapan IFP dan game interaktif; tutor sebaya" */
  instruksiKhusus?: string;

  /**
   * Pilihan gaya sampul (tab Sampul):
   * - "biasa" (default, juga utk draf lama tanpa bidang ini): sampul resmi F4
   * - "anime" : sampul ilustrasi anime dibuat AI (prompt via Gemini, gambar gratis)
   */
  sampulMode?: SampulMode;
}

/** Mode sampul dokumen — lihat ModulAjarFormState.sampulMode */
export type SampulMode = "biasa" | "anime";

export interface SoalPG {
  pertanyaan: string;
  pilihan: string[]; // A-D
  kunci: string; // A/B/C/D
}

export interface SoalUraian {
  pertanyaan: string;
  kunci: string;
}

/**
 * Soal Pilihan Ganda BERGAMBAR — gambar pada soal dan/atau pada opsi.
 * Gambar berupa data URL / https URL; "" berarti opsi tanpa gambar.
 * Prompt deskripsi disimpan agar guru bisa membuat ulang gambar otomatis.
 */
export interface SoalBergambar {
  pertanyaan: string;
  /**
   * Pilihan guru: soal nomor ini pakai gambar atau tidak.
   * undefined/true = bergambar (default); false = soal murni teks —
   * slot gambar disembunyikan, generator massal melewati nomor ini,
   * dan salinan cetak/PDF pun tanpa gambar.
   */
  pakaiGambar?: boolean;
  /** Gambar pendukung soal (opsional) */
  gambarSoal?: string;
  /** Deskripsi gambar soal — dipakai generator gambar otomatis */
  gambarSoalPrompt?: string;
  /** 4 opsi A-D */
  pilihan: string[];
  /** Gambar per opsi — paralel dgn pilihan; ""/undefined = tanpa gambar */
  gambarPilihan?: string[];
  /** Deskripsi gambar tiap opsi ("" = opsi tanpa gambar) */
  gambarPilihanPrompts?: string[];
  /** Kunci jawaban A/B/C/D */
  kunci: string;
}

export interface PertanyaanDiskusi {
  pertanyaan: string;
  kunciJawaban: string;
}

export interface GlosariumItem {
  istilah: string;
  arti: string;
}

export interface AsesmenDiagnostik {
  kognitif: string[];
  nonKognitif: string[];
  tindakLanjut: string;
}

/** Satu fase pada Kegiatan Inti — langkah ditulis runtut per butir, bukan paragraf */
export interface FaseKegiatanInti {
  /** Label fase sesuai sintaks model, mis. "Orientasi Masalah" */
  fase: string;
  /** Estimasi durasi fase, mis. "± 15 menit" (boleh kosong) */
  durasi?: string;
  /** 4-8 langkah operasional runtut (aktivitas guru, peserta didik, media, penggali) */
  langkah: string[];
}

/** Hasil generate AI — dipetakan ketat dari responseSchema Gemini */
export interface GeneratedModul {
  capaianPembelajaran: string;
  tujuanPembelajaran: string[];
  pemahamanBermakna: string[];
  pertanyaanPemantik: string[];
  pendahuluan: string[];
  /** 5 fase sesuai sintaks model pembelajaran, tiap fase berisi langkah runtut */
  kegiatanInti: FaseKegiatanInti[];
  diferensiasi: {
    konten: string;
    proses: string;
    produk: string;
  };
  deepLearning: {
    mindful: string;
    meaningful: string;
    joyful: string;
  };
  penutup: string[];
  asesmenDiagnostik: AsesmenDiagnostik;
  asesmenSumatif: {
    soalPG: SoalPG[];
    soalUraian: SoalUraian[];
  };
  lkpd: {
    judulEksplorasi: string;
    petunjuk: string[];
    langkahKegiatan: string[];
    pertanyaanDiskusi: PertanyaanDiskusi[];
  };
  glosarium: GlosariumItem[];
  daftarPustaka: string[];

  // ---------- Bank Soal Bergambar (soal & opsi bergambar, opsional) ----------
  soalBergambar?: SoalBergambar[];

  // ---------- Bidang khusus versi Pembelajaran Mendalam (8-3-3-4) ----------
  /** Dimensi Profil Lulusan yang dikembangkan (pilih dari 8 dimensi resmi) */
  dimensiProfilLulusan?: string[];
  /** Komponen PM 1 — metode/strategi pengalaman belajar yang aktif */
  praktikPedagogis?: string;
  /** Komponen PM 2 — kemitraan guru-murid-orang tua-komunitas */
  kemitraanPembelajaran?: string;
  /** Komponen PM 3 — lingkungan fisik, virtual, dan budaya belajar */
  lingkunganPembelajaran?: string;
  /** Komponen PM 4 — pemanfaatan teknologi/digital */
  pemanfaatanDigital?: string;

  // ---------- Pengayaan & Remedial (dua versi) ----------
  pengayaan?: string;
  remedial?: string;
}

/** Slot gambar opsional di dalam dokumen */
export interface ImageSlot {
  ilustrasiMateri?: string; // dataURL (termasuk SVG) / URL — Materi Bergambar
  ilustrasiLKPD?: string; // dataURL / URL — Ilustrasi / Media pada LKPD
  dokumentasiKegiatan?: string;
  /** Sampul Anime AI — dataURL / URL gambar (rasio 3:4) — ikut tersimpan di draf */
  sampulAnime?: string;
  /** Prompt bahasa Inggris hasil Art Director Gemini — diedit & dipakai ulang guru */
  sampulAnimePrompt?: string;
}

/** Draf tersimpan (siadikk_ajar_drafts) */
export interface Draft {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  formData: ModulAjarFormState;
  generated: GeneratedModul | null;
  images: ImageSlot;
  /** Lembar asesmen pilihan guru (tab Asesmen) — opsional, draf lama tanpa bidang ini */
  asesmen?: LembarAsesmenData;
  /** Deck slide presentasi (tab Slide) — opsional, draf lama tanpa bidang ini */
  slideDeck?: SlideDeckData;
  /** Modul kokurikuler P5 (tab Kokurikuler) — opsional, draf lama tanpa bidang ini */
  kokurikuler?: KokurikulerData;
  /** Jurnal KAIH 7 Kebiasaan Anak Indonesia Hebat (tab KAIH) — opsional */
  kaih?: KaihData;
  /** Rangkuman materi + gambar + tautan (tab Rangkuman) — opsional */
  rangkuman?: RangkumanData;
}

// ============================================================
// Lembar Asesmen (tab Asesmen) — macam-macam bentuk asesmen
// Hybrid: AI menyusun bila kunci Gemini ada; guru juga bisa
// mengisi manual tanpa kunci. Tersimpan pada draf.
// ============================================================

export type JenisLembarAsesmen = "pg" | "uraian" | "observasi" | "refleksi";

/** Butir pilihan ganda — dipakai lembar cetak DAN kuis interaktif HTML siswa */
export interface ButirAsesmenPG {
  pertanyaan: string;
  /** TEPAT 4 opsi (indeks 0-3 = A-D) */
  pilihan: string[];
  /** Huruf kunci A/B/C/D */
  kunci: string;
  /** Alasan/penjelasan singkat — tampil pada kuis setelah dijawab (opsional) */
  pembahasan?: string;
}

export interface ButirAsesmenUraian {
  pertanyaan: string;
  /** Kunci/rubrik singkat untuk guru (opsional) */
  kunciRubrik?: string;
}

/** Satu aspek pada lembar observasi/jurnal (rubrik Ya-Tidak / skor 1-4) */
export interface AspekObservasi {
  aspek: string;
  /** 1-4 indikator perilaku yang diamati */
  indikator: string[];
}

/** Seluruh data lembar asesmen draf — hanya array sesuai `jenis` yang tampil & tercetak */
export interface LembarAsesmenData {
  jenis: JenisLembarAsesmen;
  /** Petunjuk pengerjaan di kepala lembar */
  petunjuk: string;
  pg: ButirAsesmenPG[];
  uraian: ButirAsesmenUraian[];
  observasi: AspekObservasi[];
  refleksi: { pertanyaan: string }[];
}

// ============================================================
// Slide Presentasi (tab Slide) — outline diedit guru, diekspor
// PPTX tema biru siadikk via pptxgenjs (murni sisi klien).
// ============================================================

export interface SlideItemData {
  judul: string;
  /** Butir-butir konten slide, satu kalimat pendek per butir */
  butir: string[];
}

export interface SlideDeckData {
  /** Judul slide pembuka */
  judul: string;
  slide: SlideItemData[];
}

// ============================================================
// Modul Kokurikuler (tab Kokurikuler) — projek kokurikuler P5
// (Projek Penguatan Profil Pelajar Pancasila) lengkap:
// identifikasi → desain → penilaian → refleksi. Hybrid AI/manual.
// ============================================================

/** Satu tahapan alur kegiatan projek (resmi 5 fase P5) */
export interface KokurikulerTahapan {
  /** Label fase, mis. "Fase 1 — Menggali Ide" */
  fase: string;
  /** Pertanyaan pemantik fase (opsional) */
  pemantik?: string;
  /** 3-6 kegiatan konkret pada fase ini */
  kegiatan: string[];
}

/** Satu baris rubrik penilaian projek (deskriptor 4 level) */
export interface KokurikulerRubrik {
  aspek: string;
  sangatBaik: string;
  baik: string;
  cukup: string;
  perluBimbingan: string;
}

export interface KokurikulerData {
  /** Tema P5 resmi, mis. "Gaya Hidup Berkelanjutan" */
  tema: string;
  /** Judul/topik projek konkret */
  topikProjek: string;
  /** Dimensi Profil Pelajar Pancasila yang dikembangkan */
  dimensiProfil: string[];
  /** Sub-elemen profil per dimensi (mis. "Muatan nilai agama & budaya lokal") */
  subElemen: string[];
  /** Ringkasan capaian pembelajaran projek */
  capaian: string;
  /** Tujuan spesifik projek (3-6 butir) */
  tujuan: string[];
  /** Pertanyaan pemantik projek */
  pertanyaanPemantik: string[];
  /** Pengetahuan & keterampilan prasyarat murid */
  prasyarat: string[];
  /** Alur kegiatan 5 fase P5 */
  alur: KokurikulerTahapan[];
  /** Pembagian peran murid, guru, dan mitra */
  peranPartisipan: string;
  /** Produk akhir projek (fisik/sosial/digital) */
  produk: string;
  /** Kriteria keberhasilan produk (penilaian produk) */
  kriteriaKarya: string[];
  /** Aspek & deskriptor rubrik penilaian */
  rubrik: KokurikulerRubrik[];
  /** Teknik & instrumen asesmen */
  teknikAsesmen: string[];
  /** Pertanyaan refleksi guru & murid */
  refleksi: string[];
}

// ============================================================
// Jurnal KAIH (tab KAIH) — 7 Kebiasaan Anak Indonesia Hebat.
// Program penguatan karakter Kemendikdasmen (PAUD s.d. menengah):
// catatan harian kolaborasi siswa–orang tua–wali kelas +
// rekap mingguan/bulanan pola konsistensi (jarang/sering/selalu).
// ============================================================

/** Identitas satu kebiasaan KAIH */
export interface KaihKebiasaan {
  id:
    | "bangunPagi"
    | "beribadah"
    | "berolahraga"
    | "makanSehat"
    | "gemarBelajar"
    | "bermasyarakat"
    | "tidurCepat";
  label: string;
  ket: string;
}

export const DAFTAR_KEBIASAAN_KAIH: KaihKebiasaan[] = [
  { id: "bangunPagi", label: "Bangun Pagi", ket: "jam bangun & pendampingan" },
  { id: "beribadah", label: "Beribadah", ket: "ibadah sesuai keyakinan" },
  { id: "berolahraga", label: "Berolahraga", ket: "aktivitas fisik mandiri/kelompok" },
  { id: "makanSehat", label: "Makan Sehat & Bergizi", ket: "menu utama, sayur, buah, susu" },
  { id: "gemarBelajar", label: "Gemar Belajar", ket: "mapel/topik yang dipelajari" },
  { id: "bermasyarakat", label: "Bermasyarakat", ket: "kerja bakti & kegiatan sosial" },
  { id: "tidurCepat", label: "Tidur Cepat", ket: "jam istirahat & catatan" },
];

/** Catatan satu kebiasaan pada satu hari */
export interface KaihButirHarian {
  /** Kebiasaan dilaksanakan hari itu? */
  ya: boolean;
  /** Jam bangun (bangunPagi) / jam tidur (tidurCepat) */
  jam?: string;
  /** Uraian: jenis ibadah/olahraga/menu/topik/kegiatan */
  keterangan?: string;
  /** Pendampingan orang tua (bangunPagi) / catatan melewati batas (tidurCepat) */
  catatan?: string;
  /** Detail gizi khusus makanSehat */
  sayur?: boolean;
  buah?: boolean;
  susu?: boolean;
  /** Berolahraga: "Mandiri" | "Kelompok" */
  cara?: string;
}

/** Satu hari pada jurnal KAIH — kunci butir = id kebiasaan */
export interface KaihEntri {
  /** Tanggal ISO yyyy-mm-dd */
  tanggal: string;
  butir: Record<string, KaihButirHarian>;
  /** Paraf orang tua/wali (nama) */
  parafOrangTua?: string;
  /** Paraf guru/wali kelas */
  parafGuru?: string;
  /** Catatan singkat hari itu (opsional) */
  catatanHari?: string;
}

export interface KaihData {
  /** Nama siswa pemilik jurnal */
  namaSiswa: string;
  kelas: string;
  entri: KaihEntri[];
  /** Catatan refleksi wali kelas pada lembar rekap */
  catatanWaliKelas: string;
  /** Tips AI per kebiasaan (opsional — dihasilkan Gemini BYOK) */
  tips?: { kebiasaan: string; saran: string[] }[];
}

// ============================================================
// Rangkuman Materi (tab Rangkuman) — materi ajar lengkap:
// pengantar, sub-bab berparagraf, gambar pendukung per bagian,
// poin inti, istilah, TAUTAN sumber belajar & latihan mandiri.
// ============================================================

export interface RangkumanBagian {
  judul: string;
  /** 2-4 paragraf penjelasan */
  paragraf: string[];
  /** Gambar pendukung — URL https/dataURL (kosong = belum ada) */
  gambarUrl?: string;
  /** Deskripsi gambar untuk pencarian foto nyata */
  gambarPrompt?: string;
  /** Keterangan gambar pada dokumen */
  gambarCaption?: string;
}

export interface RangkumanSumber {
  judul: string;
  /** URL tautan belajar (Wikipedia, video, latihan daring) */
  url: string;
  /** Jenis singkat, mis. "Bacaan", "Video", "Latihan" */
  jenis?: string;
}

export interface RangkumanData {
  /** Paragraf pengantar materi */
  pengantar: string;
  bagian: RangkumanBagian[];
  /** Poin-poin inti untuk belajar cepat */
  poinInti: string[];
  /** Istilah penting + artinya */
  istilah: { istilah: string; arti: string }[];
  /** Tautan sumber belajar */
  sumber: RangkumanSumber[];
  /** Pertanyaan latihan mandiri */
  latihan: string[];
}

/** Payload ekspor .docx (lihat lib/export-docx.ts) */
export interface ModulAjarDocxPayload {
  profil: SchoolProfile;
  identitas: {
    jenjangKelasFase: string;
    mataPelajaran: string;
    materiPokok: string;
    semester: 1 | 2;
    alokasiWaktu: string;
    modelPembelajaran: string;
    profilPelajarPancasila: string;
    saranaPrasarana: string;
  };
  kontenAI: {
    capaianPembelajaran: string;
    tujuanPembelajaran: string[];
    pemahamanBermakna: string[];
    pertanyaanPemantik: string[];
    pendahuluan: string[];
    kegiatanInti: GeneratedModul["kegiatanInti"];
    diferensiasi: GeneratedModul["diferensiasi"];
    deepLearning: GeneratedModul["deepLearning"];
    asesmenDiagnostik: GeneratedModul["asesmenDiagnostik"];
    penutup: string[];
    asesmenSumatif: GeneratedModul["asesmenSumatif"];
    lkpd: GeneratedModul["lkpd"];
    glosarium: GlosariumItem[];
    daftarPustaka?: string[];
    // Bidang versi Pembelajaran Mendalam & pengayaan/remedial (opsional)
    dimensiProfilLulusan?: string[];
    praktikPedagogis?: string;
    kemitraanPembelajaran?: string;
    lingkunganPembelajaran?: string;
    pemanfaatanDigital?: string;
    pengayaan?: string;
    remedial?: string;
    // Bank soal bergambar (opsional — ikut terekspor ke lampiran Word)
    soalBergambar?: SoalBergambar[];
  };
  /** Identitas tambahan: metode/media/game khusus & masukan bebas guru */
  metodeMediaKhusus?: string;
  masukanKhususGuru?: string;
  images?: ImageSlot; // gambar disematkan ke dokumen Word (SVG diraster ke PNG otomatis)
  paperSize?: "F4" | "A4";
  /** Versi struktur — kosong = "merdeka" */
  versi?: VersiModulAjar;
}

export const DAFTAR_JENJANG: { label: string; fase: string[]; kelas: string[] }[] = [
  { label: "PAUD", fase: ["Fondasi"], kelas: ["Kelompok A", "Kelompok B"] },
  { label: "SD / MI", fase: ["A", "B", "C"], kelas: ["Kelas 1", "Kelas 2", "Kelas 3", "Kelas 4", "Kelas 5", "Kelas 6"] },
  { label: "SMP / MTs", fase: ["D"], kelas: ["Kelas 7", "Kelas 8", "Kelas 9"] },
  { label: "SMA / MA", fase: ["E", "F"], kelas: ["Kelas 10", "Kelas 11", "Kelas 12"] },
  { label: "SMK", fase: ["E", "F"], kelas: ["Kelas 10", "Kelas 11", "Kelas 12"] },
];

export const DAFTAR_MAPEL: string[] = [
  "Pendidikan Agama Islam dan Budi Pekerti",
  "Pendidikan Agama Kristen dan Budi Pekerti",
  "Pendidikan Agama Katolik dan Budi Pekerti",
  "Pendidikan Agama Hindu dan Budi Pekerti",
  "Pendidikan Agama Buddha dan Budi Pekerti",
  "Pendidikan Pancasila",
  "Bahasa Indonesia",
  "Matematika",
  "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
  "Ilmu Pengetahuan Alam (IPA)",
  "Ilmu Pengetahuan Sosial (IPS)",
  "Bahasa Inggris",
  "Informatika",
  "Seni Budaya / Seni Rupa",
  "PJOK (Pendidikan Jasmani, Olahraga, dan Kesehatan)",
  "Prakarya dan Kewirausahaan",
  "Muatan Lokal",
  "Fikih",
  "Akidah Akhlak",
  "SkI (Sejarah Kebudayaan Islam)",
  "Bahasa Arab",
  "Lainnya (tulis manual)",
];

export const DAFTAR_MODEL: ModelPembelajaran[] = [
  "Problem Based Learning (PBL)",
  "Project Based Learning (PjBL)",
  "Discovery Learning",
  "Inquiry Learning",
  "Cooperative Learning",
];

// ---------- Pilihan cepat Masukan Khusus Guru ----------
export const DAFTAR_METODE_KHUSUS: string[] = [
  "Diskusi Kelompok",
  "Demonstrasi",
  "Eksperimen",
  "Role Playing",
  "Tanya Jawab",
  "Latihan / Drill",
  "Presentasi Karya",
  "Tutor Sebaya",
  "Numbered Head Together",
];

export const DAFTAR_MEDIA_KHUSUS: string[] = [
  "IFP (Interactive Flat Panel)",
  "Video Interaktif",
  "PowerPoint Interaktif",
  "Simulasi PhET",
  "Alat Peraga Konkret",
  "Poster / Kartu Belajar",
  "Peta Konsep",
  "Buku Siswa Kurikulum Merdeka",
];

export const DAFTAR_GAME_INTERAKTIF: string[] = [
  "Quizizz",
  "Kahoot!",
  "Wordwall",
  "Baamboozle",
  "Educaplay",
  "Wheel of Names",
  "Tebak Gambar",
];

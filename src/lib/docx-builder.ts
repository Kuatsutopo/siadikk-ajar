// ============================================================
// SIADIKK Ajar — Pembangun Dokumen Word (.docx)
// Gaya dokumen sekolah standar (mirip tulisan tangan guru di Word):
//   • Seluruh teks HITAM polos — tanpa warna khas template AI
//   • Tabel bergaya "Table Grid" (garis hitam tipis, tanpa shading)
//   • Times New Roman 12 pt, spasi 1,5, rata kiri-kanan
//   • Margin: kiri 4 cm, atas 3 cm, kanan 3 cm, bawah 3 cm
//   • Penomoran hierarki: A. → 1. → a. → 1) → a)
//   • Kegiatan Inti diuraikan per fase + langkah runtut per butir
// Modul murni (tanpa API browser) — glue browser ada di export-docx.ts.
// ============================================================

import {
  Document,
  Paragraph,
  TextRun,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  VerticalAlign,
  PageBreak,
  convertMillimetersToTwip,
} from "docx";
import type { FaseKegiatanInti, ModulAjarDocxPayload } from "../types/modul-ajar";

// ---------- Konstanta gaya ----------
const FONT = "Times New Roman";
const HITAM = "000000";

const SIZE_BODY = 12; // pt
const SIZE_TABEL = 11; // pt
const SIZE_RUBRIK = 10; // pt
const SIZE_JUDUL = 14; // pt

const SPASI_1_5 = 360; // twip (1,5 baris)
const SPASI_TUNGGAL = 240; // twip (spasi tunggal, dipakai di tabel)

const RATA_KIRI = AlignmentType.LEFT;
const RATA_TENGAH = AlignmentType.CENTER;
const RATA_KANANKIRI = AlignmentType.JUSTIFIED;

/** Garis tabel hitam 0,5 pt (bawaan Word "Table Grid") */
const GARIS = { style: BorderStyle.SINGLE, size: 4, color: HITAM };
const GARIS_TABEL = {
  top: GARIS,
  bottom: GARIS,
  left: GARIS,
  right: GARIS,
  insideHorizontal: GARIS,
  insideVertical: GARIS,
};

// ---------- Helper paragraf ----------
interface ParOps {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  size?: number; // pt
  align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  line?: number; // twip
  before?: number; // twip
  after?: number; // twip
  indentLeft?: number; // twip
  indentHanging?: number; // twip
}

function par(text: string, o: ParOps = {}): Paragraph {
  return new Paragraph({
    alignment: o.align ?? RATA_KANANKIRI,
    spacing: { line: o.line ?? SPASI_1_5, before: o.before ?? 0, after: o.after ?? 120 },
    indent:
      o.indentLeft || o.indentHanging
        ? { left: o.indentLeft ?? 0, hanging: o.indentHanging ?? 0 }
        : undefined,
    children: [
      new TextRun({
        text,
        font: FONT,
        color: HITAM,
        bold: o.bold ?? false,
        italics: o.italic ?? false,
        underline: o.underline ? {} : undefined,
        size: (o.size ?? SIZE_BODY) * 2,
      }),
    ],
  });
}

/** Judul bagian: "A. INFORMASI UMUM" (tebal, rata kiri, tanpa shading) */
function judulBagian(t: string): Paragraph {
  return par(t, { bold: true, align: RATA_KIRI, before: 280, after: 140 });
}

/** Sub-bagian bernomor: "1. Capaian Pembelajaran (CP)" */
function judulSub(t: string): Paragraph {
  return par(t, { bold: true, align: RATA_KIRI, before: 200, after: 100 });
}

/** Sub-sub bagian berhuruf: "a. Kegiatan Pendahuluan" */
function judulAnak(t: string): Paragraph {
  return par(t, { bold: true, align: RATA_KIRI, before: 160, after: 80, indentLeft: 360 });
}

/** Daftar bernomor "1) 2) 3)" dengan hanging indent (menjorok di bawah sub-bagian) */
function daftar(items: string[]): Paragraph[] {
  return items
    .map((s) => s.trim())
    .filter(Boolean)
    .map(
      (item, i) =>
        par(`${i + 1})  ${item}`, {
          indentLeft: 720,
          indentHanging: 360,
          after: 60,
        })
    );
}

/** Langkah berhuruf "a) b) c)" untuk butir di dalam fase kegiatan inti */
function langkahAbjad(items: string[]): Paragraph[] {
  return items
    .map((s) => s.trim())
    .filter(Boolean)
    .map(
      (item, i) =>
        par(`${String.fromCharCode(97 + (i % 26))})  ${item}`, {
          indentLeft: 1080,
          indentHanging: 360,
          after: 60,
        })
    );
}

/** Kegiatan Inti: per fase (1) 2) 3) …) + langkah runtut (a) b) c) …) */
function kegiatanIntiParagraf(faseList: FaseKegiatanInti[]): Paragraph[] {
  const hasil: Paragraph[] = [];
  faseList.forEach((f, fi) => {
    const durasi = f.durasi?.trim() ? ` (${f.durasi.trim()})` : "";
    hasil.push(
      par(`${fi + 1})  ${f.fase}${durasi}`, {
        bold: true,
        indentLeft: 720,
        indentHanging: 360,
        before: 80,
        after: 60,
      })
    );
    hasil.push(...langkahAbjad(f.langkah ?? []));
  });
  return hasil;
}

// ---------- Helper tabel ----------
function selTeks(
  text: string,
  o: { bold?: boolean; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}
): TableCell {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      par(text, {
        bold: o.bold,
        size: o.size ?? SIZE_TABEL,
        align: o.align ?? RATA_KIRI,
        line: SPASI_TUNGGAL,
        after: 0,
      }),
    ],
  });
}

/** Tabel identitas umum: label tebal tanpa shading, garis hitam polos */
function tabelIdentitas(rows: [string, string][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: GARIS_TABEL,
    rows: rows.map(
      ([label, nilai]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [par(label, { bold: true, size: SIZE_TABEL, line: SPASI_TUNGGAL, after: 0 })],
            }),
            new TableCell({
              width: { size: 70, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [par(nilai || "-", { size: SIZE_TABEL, line: SPASI_TUNGGAL, after: 0 })],
            }),
          ],
        })
    ),
  });
}

// ---------- Gambar tersemat ----------
export interface ResolvedImage {
  label: string;
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export interface ResolvedImages {
  ilustrasiMateri?: ResolvedImage;
  ilustrasiLKPD?: ResolvedImage;
  dokumentasiKegiatan?: ResolvedImage;
}

function blokGambar(img?: ResolvedImage): Paragraph[] {
  if (!img) return [];
  const maxW = 620; // px @96dpi — pas di lebar teks F4/A4 dengan margin 4-3
  const scale = Math.min(1, maxW / img.widthPx);
  const w = Math.max(1, Math.round(img.widthPx * scale));
  const h = Math.max(1, Math.round(img.heightPx * scale));
  return [
    judulAnak(img.label),
    new Paragraph({
      alignment: RATA_TENGAH,
      spacing: { after: 160, line: SPASI_TUNGGAL },
      children: [
        new ImageRun({
          type: "png",
          data: img.bytes,
          transformation: { width: w, height: h },
        }),
      ],
    }),
  ];
}

// ---------- Dokumen utama ----------
export interface SoalBergambarDocx {
  pertanyaan: string;
  pilihan: string[];
  kunci: string;
  gambarSoal?: ResolvedImage;
  /** Gambar per opsi (A-D) — undefined/absen = opsi tanpa gambar */
  gambarPilihan?: (ResolvedImage | undefined)[];
}

export function buildModulAjarDocument(
  payload: ModulAjarDocxPayload,
  images?: ResolvedImages,
  soalBergambarDocx?: SoalBergambarDocx[]
): Document {
  const { profil, identitas, kontenAI, paperSize = "F4", versi = "merdeka" } = payload;
  const isMendalam = versi === "mendalam";

  // F4 = 215 x 330 mm | A4 = 210 x 297 mm
  const pageWidth =
    paperSize === "F4" ? convertMillimetersToTwip(215) : convertMillimetersToTwip(210);
  const pageHeight =
    paperSize === "F4" ? convertMillimetersToTwip(330) : convertMillimetersToTwip(297);

  // ===== KOP SURAT =====
  const kop: Paragraph[] = [];
  if (profil.instansiInduk?.trim()) {
    kop.push(par(profil.instansiInduk.toUpperCase(), { bold: true, align: RATA_TENGAH, after: 20, line: SPASI_TUNGGAL, size: SIZE_BODY }));
  }
  if (profil.dinasTerkait?.trim()) {
    kop.push(par(profil.dinasTerkait.toUpperCase(), { bold: true, align: RATA_TENGAH, after: 20, line: SPASI_TUNGGAL, size: SIZE_BODY }));
  }
  if (profil.unitWilayah?.trim()) {
    kop.push(par(profil.unitWilayah.toUpperCase(), { bold: true, align: RATA_TENGAH, after: 20, line: SPASI_TUNGGAL, size: SIZE_BODY }));
  }
  kop.push(
    new Paragraph({
      alignment: RATA_TENGAH,
      spacing: { after: 60, line: SPASI_TUNGGAL },
      border: { bottom: { color: HITAM, space: 6, style: BorderStyle.DOUBLE, size: 12 } },
      children: [
        new TextRun({
          text: (profil.namaSekolah || "SATUAN PENDIDIKAN").toUpperCase(),
          font: FONT,
          bold: true,
          size: SIZE_JUDUL * 2,
          color: HITAM,
        }),
      ],
    })
  );

  // ===== JUDUL DOKUMEN =====
  const judul: Paragraph[] = [
    par(
      isMendalam
        ? "MODUL AJAR PEMBELAJARAN MENDALAM (DEEP LEARNING)"
        : "MODUL AJAR KURIKULUM MERDEKA & DEEP LEARNING",
      {
        bold: true,
        size: SIZE_JUDUL,
        align: RATA_TENGAH,
        before: 160,
        after: 60,
      }
    ),
    par(`${identitas.mataPelajaran.toUpperCase()} — ${identitas.materiPokok.toUpperCase()}`, {
      bold: true,
      size: SIZE_BODY,
      align: RATA_TENGAH,
      after: 200,
    }),
  ];

  // ===== A. INFORMASI UMUM =====
  const bagianA: (Paragraph | Table)[] = [
    judulBagian("A. INFORMASI UMUM"),
    tabelIdentitas([
      ["Nama Satuan Pendidikan", profil.namaSekolah],
      [
        "Penyusun / Guru",
        `${profil.namaGuru || "-"} (${profil.jenisNomorGuru || "NIP"}: ${profil.nomorGuru || "-"})`,
      ],
      ["Jenjang / Kelas / Fase", identitas.jenjangKelasFase],
      ["Mata Pelajaran", identitas.mataPelajaran],
      ["Topik / Materi Pokok", identitas.materiPokok],
      [
        "Semester / Tahun Pelajaran",
        `Semester ${identitas.semester} (${identitas.semester === 1 ? "Ganjil" : "Genap"}) / ${profil.tahunPelajaran}`,
      ],
      ["Alokasi Waktu", identitas.alokasiWaktu],
      ["Model Pembelajaran", identitas.modelPembelajaran],
      ...(payload.metodeMediaKhusus?.trim()
        ? [["Metode / Media & Game Khusus", payload.metodeMediaKhusus.trim()] as [string, string]]
        : []),
      ...(payload.masukanKhususGuru?.trim()
        ? [["Masukan Khusus Guru", payload.masukanKhususGuru.trim()] as [string, string]]
        : []),
      isMendalam
        ? [
            "Dimensi Profil Lulusan (8 Dimensi)",
            (kontenAI.dimensiProfilLulusan ?? []).join("; ") ||
              "Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi (dipilih sesuai fokus materi)",
          ]
        : ["Dimensi Profil Pelajar Pancasila", identitas.profilPelajarPancasila],
      ["Sarana & Prasarana", identitas.saranaPrasarana],
    ]),
  ];

  // ===== B. KOMPONEN INTI =====
  const bagianB: Paragraph[] = [
    judulBagian("B. KOMPONEN INTI"),
    judulSub("1. Capaian Pembelajaran (CP)"),
    par(kontenAI.capaianPembelajaran || "-"),

    judulSub("2. Tujuan Pembelajaran (TP)"),
    ...daftar(kontenAI.tujuanPembelajaran),

    judulSub("3. Pemahaman Bermakna"),
    ...daftar(kontenAI.pemahamanBermakna),

    judulSub("4. Pertanyaan Pemantik"),
    ...daftar(kontenAI.pertanyaanPemantik),

    judulSub("5. Langkah-Langkah Kegiatan Pembelajaran"),
    judulAnak("a. Kegiatan Pendahuluan"),
    ...daftar(kontenAI.pendahuluan),
    judulAnak(
      isMendalam
        ? "b. Kegiatan Inti (Kerangka Memahami — Mengaplikasi — Merefleksi)"
        : `b. Kegiatan Inti (${identitas.modelPembelajaran})`
    ),
    ...kegiatanIntiParagraf(kontenAI.kegiatanInti),
    ...blokGambar(images?.ilustrasiMateri),
    judulAnak("c. Kegiatan Penutup"),
    ...daftar(kontenAI.penutup),

    judulSub("6. Asesmen Awal (Diagnostik)"),
    ...langkahAbjad([
      `Pemetaan Kognitif: ${kontenAI.asesmenDiagnostik?.kognitif?.join("; ") || "-"}`,
      `Pemetaan Non-Kognitif: ${kontenAI.asesmenDiagnostik?.nonKognitif?.join("; ") || "-"}`,
      `Tindak Lanjut: ${kontenAI.asesmenDiagnostik?.tindakLanjut || "-"}`,
    ]),

    judulSub("7. Fokus Pembelajaran Berdiferensiasi"),
    ...langkahAbjad([
      `Diferensiasi Konten: ${kontenAI.diferensiasi?.konten || "-"}`,
      `Diferensiasi Proses: ${kontenAI.diferensiasi?.proses || "-"}`,
      `Diferensiasi Produk: ${kontenAI.diferensiasi?.produk || "-"}`,
    ]),

    judulSub(
      isMendalam
        ? "8. Prinsip Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)"
        : "8. Integrasi Tiga Pilar Deep Learning"
    ),
    ...langkahAbjad([
      isMendalam
        ? `Berkesadaran / Mindful: ${kontenAI.deepLearning?.mindful || "-"}`
        : `Mindful (Berkesadaran): ${kontenAI.deepLearning?.mindful || "-"}`,
      isMendalam
        ? `Bermakna / Meaningful: ${kontenAI.deepLearning?.meaningful || "-"}`
        : `Meaningful (Bermakna): ${kontenAI.deepLearning?.meaningful || "-"}`,
      isMendalam
        ? `Menggembirakan / Joyful: ${kontenAI.deepLearning?.joyful || "-"}`
        : `Joyful (Menggembirakan): ${kontenAI.deepLearning?.joyful || "-"}`,
    ]),

    // Khusus versi terbaru Pembelajaran Mendalam: Empat Komponen PM
    ...(isMendalam
      ? [
          judulSub("9. Empat Komponen Pembelajaran Mendalam"),
          ...langkahAbjad([
            `Praktik Pedagogis: ${kontenAI.praktikPedagogis || "-"}`,
            `Kemitraan Pembelajaran: ${kontenAI.kemitraanPembelajaran || "-"}`,
            `Lingkungan Pembelajaran: ${kontenAI.lingkunganPembelajaran || "-"}`,
            `Pemanfaatan Digital: ${kontenAI.pemanfaatanDigital || "-"}`,
          ]),
        ]
      : []),
  ];

  // ===== C. ASESMEN & RUBRIK =====
  const rubrikData = [
    [
      "Pemahaman Konsep",
      "Menjelaskan konsep secara akurat, mendalam, dan memberi contoh kontekstual tepat.",
      "Menjelaskan konsep dengan benar namun contoh masih bersifat standar buku teks.",
      "Memahami sebagian konsep utama, masih ada kekeliruan kecil saat analisis.",
      "Belum memahami konsep dasar dan memerlukan pendampingan intensif guru.",
    ],
    [
      "Kolaborasi & Sikap",
      "Sangat aktif berbagi tugas, menghargai pendapat teman, dan santun berdiskusi.",
      "Aktif berpartisipasi dalam kelompok dan menyelesaikan tugas bagiannya dengan baik.",
      "Cukup berpartisipasi namun terkadang pasif jika tidak diingatkan rekan.",
      "Belum terlibat aktif dalam kerja kelompok dan memerlukan bimbingan.",
    ],
    [
      "Komunikasi & Karya",
      "Menyajikan hasil runut, percaya diri, jelas, serta mampu menjawab pertanyaan.",
      "Menyajikan hasil dengan jelas dan percaya diri, masih dominan membaca catatan.",
      "Menyajikan hasil kurang terstruktur namun inti pesan masih dapat dipahami.",
      "Ragu-ragu menyampaikan pendapat dan membutuhkan dorongan penuh guru.",
    ],
  ];

  const tabelRubrik = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: GARIS_TABEL,
    rows: [
      new TableRow({
        tableHeader: true,
        children: ["Aspek Penilaian", "Sangat Baik (4)", "Baik (3)", "Cukup (2)", "Perlu Bimbingan (1)"].map((h) =>
          selTeks(h, { bold: true, size: SIZE_RUBRIK, align: RATA_TENGAH })
        ),
      }),
      ...rubrikData.map(
        (cols) =>
          new TableRow({
            children: cols.map((t, i) => selTeks(t, { bold: i === 0, size: SIZE_RUBRIK })),
          })
      ),
    ],
  });

  const bagianC: (Paragraph | Table)[] = [
    judulBagian("C. ASESMEN"),
    judulSub("1. Rubrik Penilaian Formatif"),
    tabelRubrik,

    judulSub("2. Asesmen Sumatif — Soal Pilihan Ganda"),
    ...kontenAI.asesmenSumatif?.soalPG?.flatMap((q, i) => [
      par(`${i + 1})  ${q.pertanyaan}`, { bold: true, indentLeft: 720, indentHanging: 360, after: 40 }),
      ...q.pilihan.map(
        (optRaw, oi) => {
          // Pastikan tiap opsi berawalan huruf A. B. C. D. (hilangkan awalan ganda)
          const teks = optRaw.replace(/^\s*[A-Da-d][.)]\s*/, "");
          return par(`${String.fromCharCode(65 + oi)}.  ${teks}`, {
            size: SIZE_TABEL,
            indentLeft: 1080,
            after: 20,
            line: SPASI_1_5,
          });
        }
      ),
      par(`Kunci Jawaban: ${q.kunci}`, {
        italic: true,
        size: SIZE_TABEL,
        indentLeft: 1080,
        after: 100,
      }),
    ]) ?? [],

    judulSub("3. Asesmen Sumatif — Soal Uraian"),
    ...kontenAI.asesmenSumatif?.soalUraian?.flatMap((q, i) => [
      par(`${i + 1})  ${q.pertanyaan}`, { bold: true, indentLeft: 720, indentHanging: 360, after: 40 }),
      par(`Pedoman Jawaban: ${q.kunci}`, {
        italic: true,
        size: SIZE_TABEL,
        indentLeft: 1080,
        after: 100,
      }),
    ]) ?? [],

    judulSub("4. Pedoman Penskoran"),
    par(
      "Skor akhir = (Skor Perolehan / Skor Maksimal) × 100. Ketuntasan individu ditetapkan pada KKTP = 75; peserta didik yang belum mencapai KKTP mengikuti remedial, dan yang telah mencapainya diberi pengayaan.",
      { after: 120 }
    ),

    judulSub("5. Pengayaan dan Remedial"),
    ...langkahAbjad([
      `Pengayaan: ${kontenAI.pengayaan || "-"}`,
      `Remedial: ${kontenAI.remedial || "-"}`,
    ]),
  ];

  // ===== BLOK PENGESAHAN =====
  const tanpaGaris = { style: BorderStyle.NONE, size: 0, color: "auto" };
  const pengesahan = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: tanpaGaris,
      bottom: tanpaGaris,
      left: tanpaGaris,
      right: tanpaGaris,
      insideHorizontal: tanpaGaris,
      insideVertical: tanpaGaris,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris },
            children: [
              par("Mengetahui,", { align: RATA_KIRI, after: 20 }),
              par("Kepala Sekolah,", { bold: true, align: RATA_KIRI, after: 800 }),
              par(profil.namaKepsek || "....................................", {
                bold: true,
                underline: true,
                align: RATA_KIRI,
                after: 20,
              }),
              par(`${profil.jenisNomorKepsek || "NIP"}. ${profil.nomorKepsek || "-"}`, {
                align: RATA_KIRI,
                after: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris },
            children: [
              par(`${profil.kotaPenetapan || ".................."}, ${profil.tanggalDokumen}`, {
                align: RATA_KIRI,
                after: 20,
              }),
              par("Guru Mata Pelajaran,", { bold: true, align: RATA_KIRI, after: 800 }),
              par(profil.namaGuru || "....................................", {
                bold: true,
                underline: true,
                align: RATA_KIRI,
                after: 20,
              }),
              par(`${profil.jenisNomorGuru || "NIP"}. ${profil.nomorGuru || "-"}`, {
                align: RATA_KIRI,
                after: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // ===== D. LAMPIRAN LKPD =====
  const tanpaGarisSel = { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris };
  const kepalaLKPD = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: tanpaGaris,
      bottom: tanpaGaris,
      left: tanpaGaris,
      right: tanpaGaris,
      insideHorizontal: tanpaGaris,
      insideVertical: tanpaGaris,
    },
    rows: [
      ["Nama Satuan Pendidikan", profil.namaSekolah || "...................................."],
      ["Mata Pelajaran", identitas.mataPelajaran],
      ["Kelas / Fase", identitas.jenjangKelasFase],
      ["Alokasi Waktu", identitas.alokasiWaktu],
    ].map(
      ([label, nilai]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 34, type: WidthType.PERCENTAGE },
              borders: tanpaGarisSel,
              children: [par(label, { align: RATA_KIRI, line: SPASI_1_5, after: 20 })],
            }),
            new TableCell({
              width: { size: 66, type: WidthType.PERCENTAGE },
              borders: tanpaGarisSel,
              children: [par(`: ${nilai}`, { align: RATA_KIRI, line: SPASI_1_5, after: 20 })],
            }),
          ],
        })
    ),
  });

  const bagianD: (Paragraph | Table)[] = [
    new Paragraph({ children: [new PageBreak()] }),
    judulBagian("D. LAMPIRAN: LEMBAR KERJA PESERTA DIDIK (LKPD)"),
    kepalaLKPD,
    par(
      `Judul Aktivitas: ${kontenAI.lkpd?.judulEksplorasi || identitas.materiPokok}`,
      { bold: true, align: RATA_KIRI, after: 100 }
    ),
    par("Nama Kelompok / Siswa : ........................................................", { align: RATA_KIRI, after: 20 }),
    par("Kelas / No. Presensi     : ........................................................", { align: RATA_KIRI, after: 140 }),

    judulSub("1. Petunjuk Kerja Peserta Didik"),
    ...daftar(kontenAI.lkpd?.petunjuk ?? []),

    judulSub("2. Langkah Kerja / Eksplorasi"),
    ...daftar(kontenAI.lkpd?.langkahKegiatan ?? []),
    ...blokGambar(images?.ilustrasiLKPD),

    judulSub("3. Pertanyaan Diskusi & Analisis"),
    ...(kontenAI.lkpd?.pertanyaanDiskusi ?? []).flatMap((item, idx) => [
      par(`${idx + 1})  ${item.pertanyaan}`, { bold: true, indentLeft: 720, indentHanging: 360, after: 40 }),
      par("Jawaban: ...............................................................................................", {
        indentLeft: 1080,
        after: 100,
      }),
    ]),

    judulSub("4. Kunci Jawaban LKPD (Pegangan Guru)"),
    ...daftar(
      (kontenAI.lkpd?.pertanyaanDiskusi ?? []).map(
        (item, idx) => `Soal ${idx + 1}: ${item.kunciJawaban}`
      )
    ),
  ];

  // ===== E. GLOSARIUM & DAFTAR PUSTAKA =====
  const bagianE: Paragraph[] = [
    judulBagian("E. GLOSARIUM & DAFTAR PUSTAKA"),
    judulSub("1. Glosarium"),
    ...daftar((kontenAI.glosarium ?? []).map((g) => `${g.istilah}: ${g.arti}`)),
    judulSub("2. Daftar Pustaka"),
    ...(kontenAI.daftarPustaka?.length
      ? daftar(kontenAI.daftarPustaka)
      : [par("-", { indentLeft: 720 })]),
    par(
      "Rujukan utama: Buku Siswa dan Buku Panduan Guru Kurikulum Merdeka (Pusat Perbukuan, Kemendikbudristek RI).",
      { italic: true, size: SIZE_TABEL, before: 120, after: 0, align: RATA_KIRI }
    ),
  ];

  // ===== F. LAMPIRAN: BANK SOAL BERGAMBAR =====
  // Soal dengan gambar pada SOAL dan/atau pada OPSI. Opsi bergambar
  // disusun dalam tabel 2 kolom agar rapi (gaya buku soal).
  const gambarTengah = (img?: ResolvedImage, maxW = 500): Paragraph[] => {
    if (!img) return [];
    const scale = Math.min(1, maxW / img.widthPx);
    const w = Math.max(1, Math.round(img.widthPx * scale));
    const h = Math.max(1, Math.round(img.heightPx * scale));
    return [
      new Paragraph({
        alignment: RATA_TENGAH,
        spacing: { after: 120, line: SPASI_TUNGGAL },
        children: [
          new ImageRun({ type: "png", data: img.bytes, transformation: { width: w, height: h } }),
        ],
      }),
    ];
  };

  const selOpsiBergambar = (huruf: string, teks: string, img?: ResolvedImage): TableCell => {
    const paragrafTeks = par(`${huruf}.  ${teks}`, {
      size: SIZE_TABEL,
      align: RATA_KIRI,
      line: SPASI_TUNGGAL,
      after: 40,
    });
    const paragrafGambar: Paragraph[] = img
      ? (() => {
          const scale = Math.min(1, 210 / img.widthPx);
          const w = Math.max(1, Math.round(img.widthPx * scale));
          const h = Math.max(1, Math.round(img.heightPx * scale));
          return [
            new Paragraph({
              alignment: RATA_TENGAH,
              spacing: { after: 40, line: SPASI_TUNGGAL },
              children: [
                new ImageRun({ type: "png", data: img.bytes, transformation: { width: w, height: h } }),
              ],
            }),
          ];
        })()
      : [];
    return new TableCell({
      verticalAlign: VerticalAlign.TOP,
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [paragrafTeks, ...paragrafGambar],
    });
  };

  const bagianF: (Paragraph | Table)[] = [];
  if (soalBergambarDocx && soalBergambarDocx.length > 0) {
    bagianF.push(new Paragraph({ children: [new PageBreak()] }));
    bagianF.push(judulBagian("F. LAMPIRAN: BANK SOAL PILIHAN GANDA BERGAMBAR"));
    bagianF.push(
      par(
        "Soal berikut menampilkan gambar pada pertanyaan dan/atau pada opsi jawaban. Setiap gambar dapat diganti guru sesuai kebutuhan kelas.",
        { italic: true, size: SIZE_TABEL, align: RATA_KIRI, after: 160 }
      )
    );
    soalBergambarDocx.forEach((q, i) => {
      bagianF.push(par(`${i + 1})  ${q.pertanyaan}`, { bold: true, indentLeft: 720, indentHanging: 360, after: 40 }));
      bagianF.push(...gambarTengah(q.gambarSoal, 500));

      const adaGambarOpsi = (q.gambarPilihan ?? []).some(Boolean);
      if (adaGambarOpsi) {
        const opsi = q.pilihan.map((t, oi) => ({
          huruf: String.fromCharCode(65 + oi),
          teks: t.replace(/^\s*[A-Da-d][.)]\s*/, ""),
          img: q.gambarPilihan?.[oi],
        }));
        const rows: TableRow[] = [];
        for (let r = 0; r < 2; r++) {
          rows.push(
            new TableRow({
              children: [
                selOpsiBergambar(opsi[r * 2].huruf, opsi[r * 2].teks, opsi[r * 2].img),
                selOpsiBergambar(opsi[r * 2 + 1].huruf, opsi[r * 2 + 1].teks, opsi[r * 2 + 1].img),
              ],
            })
          );
        }
        bagianF.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: GARIS_TABEL,
            rows,
          })
        );
      } else {
        q.pilihan.forEach((optRaw, oi) => {
          const teks = optRaw.replace(/^\s*[A-Da-d][.)]\s*/, "");
          bagianF.push(
            par(`${String.fromCharCode(65 + oi)}.  ${teks}`, {
              size: SIZE_TABEL,
              indentLeft: 1080,
              after: 20,
              line: SPASI_1_5,
            })
          );
        });
      }
      bagianF.push(par(`Kunci Jawaban: ${q.kunci}`, { italic: true, size: SIZE_TABEL, indentLeft: 1080, after: 160 }));
    });
  }

  // ===== Rakit dokumen =====
  return new Document({
    creator: profil.namaGuru || "SIADIKK Ajar",
    title: `Modul Ajar - ${identitas.mataPelajaran} - ${identitas.materiPokok}`,
    description: isMendalam
      ? "Modul Ajar Pembelajaran Mendalam (Struktur Terbaru 8-3-3-4)"
      : "Modul Ajar Kurikulum Merdeka",
    sections: [
      {
        properties: {
          page: {
            size: { width: pageWidth, height: pageHeight },
            // Margin standar dokumen perangkat ajar:
            // kiri 4 cm, atas 3 cm, kanan 3 cm, bawah 3 cm
            margin: {
              top: convertMillimetersToTwip(30),
              bottom: convertMillimetersToTwip(30),
              left: convertMillimetersToTwip(40),
              right: convertMillimetersToTwip(30),
            },
          },
        },
        children: [
          ...kop,
          ...judul,
          ...bagianA,
          ...bagianB,
          ...bagianC,
          ...blokGambar(images?.dokumentasiKegiatan),
          new Paragraph({ spacing: { before: 240, after: 0 } }),
          pengesahan,
          ...bagianD,
          ...bagianE,
          ...bagianF,
        ],
      },
    ],
  });
}

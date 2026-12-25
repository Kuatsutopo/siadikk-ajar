// ============================================================
// SIADIKK Ajar — Ekspor Microsoft Word (.docx)  [glue browser]
// Semua aturan format (margin, huruf, spasi, penomoran, hitam
// polos) ada di lib/docx-builder.ts. File ini hanya:
//   1. meraster gambar slot & gambar soal bergambar via <canvas>
//      (butuh browser), lalu
//   2. membangun dokumen & mengunduhnya via file-saver.
// ============================================================

import { Packer } from "docx";
import { saveAs } from "file-saver";
import type { ModulAjarDocxPayload, SchoolProfile } from "@/types/modul-ajar";
import { resolveImageForDocx } from "@/lib/image-utils";
import {
  buildModulAjarDocument,
  type ResolvedImage,
  type ResolvedImages,
  type SoalBergambarDocx,
} from "@/lib/docx-builder";

/** Raster slot gambar opsional menjadi PNG siap semat; undefined bila kosong/gagal */
async function resolveSlot(src: string | undefined, label: string): Promise<ResolvedImage | undefined> {
  if (!src) return undefined;
  const img = await resolveImageForDocx(src);
  if (!img) return undefined;
  return { label, bytes: img.bytes, widthPx: img.widthPx, heightPx: img.heightPx };
}

export async function exportModulAjarToDocx(payload: ModulAjarDocxPayload) {
  const images: ResolvedImages = {};
  const [materi, lkpd, dok] = await Promise.all([
    resolveSlot(payload.images?.ilustrasiMateri, "Materi Bergambar / Diagram"),
    resolveSlot(payload.images?.ilustrasiLKPD, "Ilustrasi / Media pada LKPD"),
    resolveSlot(payload.images?.dokumentasiKegiatan, "Dokumentasi Kegiatan Pembelajaran"),
  ]);
  images.ilustrasiMateri = materi;
  images.ilustrasiLKPD = lkpd;
  images.dokumentasiKegiatan = dok;

  // Gambar Soal Bergambar: gambar soal + gambar tiap opsi (A-D)
  const soalBergambarDocx: SoalBergambarDocx[] = [];
  for (const s of payload.kontenAI.soalBergambar ?? []) {
    const [gambarSoal, ...opsiImg] = await Promise.all([
      resolveSlot(s.gambarSoal, `Gambar Soal ${s.kunci}`),
      ...(s.pilihan ?? []).map((_, oi) =>
        resolveSlot(s.gambarPilihan?.[oi], `Gambar Opsi ${String.fromCharCode(65 + oi)}`)
      ),
    ]);
    soalBergambarDocx.push({
      pertanyaan: s.pertanyaan,
      pilihan: s.pilihan,
      kunci: s.kunci,
      gambarSoal,
      gambarPilihan: opsiImg,
    });
  }

  const doc = buildModulAjarDocument(payload, images, soalBergambarDocx);
  const blob = await Packer.toBlob(doc);

  const safeFileName = `Modul_Ajar_${payload.identitas.mataPelajaran}_${payload.identitas.materiPokok}_${payload.paperSize ?? "F4"}.docx`
    .replace(/[^a-zA-Z0-9_\-.]/g, "_")
    .replace(/_+/g, "_");

  saveAs(blob, safeFileName);
}

// Re-export agar tipe kompatibel dengan pemanggil di komponen
export type { SchoolProfile };

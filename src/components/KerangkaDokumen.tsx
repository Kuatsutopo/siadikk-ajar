"use client";

// ============================================================
// SIADIKK Ajar — Kerangka Dokumen (Sebelum AI Dijalankan)
// Pratinjau langsung terisi otomatis dari pilihan jenjang,
// kelas, dan mata pelajaran di formulir — bagian hasil AI
// ditampilkan sebagai garis kosong siap terisi.
// ============================================================

import React from "react";
import type { ModulAjarFormState, SchoolProfile } from "@/types/modul-ajar";

interface KerangkaDokumenProps {
  formData: ModulAjarFormState;
  profil: SchoolProfile | null;
}

const SERIF = { fontFamily: "var(--font-dokumen)" } as const;

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex border-b border-slate-300 py-1.5 text-[11pt] last:border-0">
      <span className="w-44 shrink-0 font-bold text-black">{label}</span>
      <span className="w-6 shrink-0 text-black">:</span>
      <span className="min-w-0 flex-1 text-black">{value}</span>
    </div>
  );
}

function JudulBagian({ no, children }: { no: string; children: React.ReactNode }) {
  return (
    <h3 className="mb-3 mt-7 text-[13pt] font-bold uppercase text-black">
      {no}. {children}
    </h3>
  );
}

function SubJudul({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-2 mt-5 text-[12pt] font-bold text-black">{children}</h4>;
}

/** Garis kosong bergaya naskah yang belum terisi AI */
function GarisKosong({ jumlah = 3 }: { jumlah?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: jumlah }).map((_, i) => (
        <div
          key={i}
          className="h-[10pt] rounded border-b border-dashed border-slate-300 bg-slate-50/60"
          style={{ width: `${100 - ((i * 17) % 35)}%` }}
        />
      ))}
    </div>
  );
}

function CatatanMenunggu() {
  return (
    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[9pt] font-semibold text-teal-800">
      <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
      Terisi otomatis setelah tombol Buat Perangkat Ajar dijalankan
    </p>
  );
}

export default function KerangkaDokumen({ formData, profil }: KerangkaDokumenProps) {
  const isMendalam = (formData.versi ?? "merdeka") === "mendalam";
  const nomorGuru = profil?.nomorGuru || "-";

  return (
    <div
      id="doc-isi"
      className="print-area mx-auto w-[820px] max-w-full bg-white px-[18mm] py-[16mm] text-black shadow-xl"
      style={SERIF}
    >
      {/* ===== KOP SURAT DINAMIS (langsung terisi dari profil) ===== */}
      <header className="border-b-4 border-double border-black pb-3 text-center">
        {profil?.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profil.logoUrl} alt="Logo" className="mx-auto mb-2 h-[18mm] w-[18mm] object-contain" />
        )}
        {profil?.instansiInduk?.trim() && (
          <p className="text-[11pt] font-bold uppercase tracking-wide text-black">{profil.instansiInduk}</p>
        )}
        {profil?.dinasTerkait?.trim() && (
          <p className="text-[11pt] font-bold uppercase tracking-wide text-black">{profil.dinasTerkait}</p>
        )}
        {profil?.unitWilayah?.trim() && (
          <p className="text-[11pt] font-bold uppercase tracking-wide text-black">{profil.unitWilayah}</p>
        )}
        <h2 className="mt-1 text-[14pt] font-bold uppercase tracking-wide text-black">
          {profil?.namaSekolah?.trim() || "NAMA SATUAN PENDIDIKAN"}
        </h2>
      </header>

      <div className="mt-4 text-center">
        <h1 className="text-[13pt] font-bold text-black">
          {isMendalam ? "MODUL AJAR PEMBELAJARAN MENDALAM (DEEP LEARNING)" : "MODUL AJAR KURIKULUM MERDEKA & DEEP LEARNING"}
        </h1>
        <p className="mt-1 text-[12pt] font-bold uppercase text-black">
          {formData.mataPelajaran} — {formData.materiPokok || "Topik / Materi Pokok"}
        </p>
      </div>

      {/* ===== A. INFORMASI UMUM — penuh terisi dari formulir ===== */}
      <JudulBagian no="A">INFORMASI UMUM</JudulBagian>
      <div id="doc-identitas" className="border border-slate-400 px-4 py-2">
        <InfoRow label="Nama Satuan Pendidikan" value={profil?.namaSekolah || "-"} />
        <InfoRow
          label="Penyusun / Guru"
          value={`${profil?.namaGuru || "-"} (${profil?.jenisNomorGuru || "NIP"}: ${nomorGuru})`}
        />
        <InfoRow label="Jenjang / Kelas / Fase" value={`${formData.jenjang} / ${formData.kelas} / Fase ${formData.fase}`} />
        <InfoRow label="Mata Pelajaran" value={formData.mataPelajaran} />
        <InfoRow label="Topik / Materi Pokok" value={formData.materiPokok || "-"} />
        <InfoRow
          label="Semester / Tahun Pelajaran"
          value={`Semester ${formData.semester} (${formData.semester === 1 ? "Ganjil" : "Genap"}) / ${profil?.tahunPelajaran || "-"}`}
        />
        <InfoRow label="Alokasi Waktu" value={formData.alokasiWaktu} />
        <InfoRow label="Model Pembelajaran" value={formData.modelPembelajaran} />
        {(formData.metodeKhusus?.trim() || formData.mediaAjar?.trim() || formData.gameInteraktif?.trim()) && (
          <InfoRow
            label="Metode / Media & Game Khusus"
            value={
              [
                formData.metodeKhusus?.trim() ? `Metode: ${formData.metodeKhusus.trim()}` : "",
                formData.mediaAjar?.trim() ? `Media: ${formData.mediaAjar.trim()}` : "",
                formData.gameInteraktif?.trim() ? `Game interaktif: ${formData.gameInteraktif.trim()}` : "",
              ]
                .filter(Boolean)
                .join(" | ")
            }
          />
        )}
        {formData.instruksiKhusus?.trim() && <InfoRow label="Masukan Khusus Guru" value={formData.instruksiKhusus.trim()} />}
        <InfoRow
          label={isMendalam ? "Dimensi Profil Lulusan (8 Dimensi)" : "Dimensi Profil Pelajar Pancasila"}
          value={
            isMendalam
              ? "Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi (dipilih sesuai fokus materi)"
              : "Beriman & Bertakwa, Berkebinekaan Global, Bergotong Royong, Mandiri, Bernalar Kritis, Kreatif (disesuaikan fokus materi)"
          }
        />
        <InfoRow label="Sarana & Prasarana" value="Papan tulis, LCD/proyektor, alat peraga/media relevan mapel, LKPD, sumber belajar digital" />
      </div>

      {/* ===== B. KOMPONEN INTI — kerangka kosong ===== */}
      <JudulBagian no="B">KOMPONEN INTI</JudulBagian>

      <SubJudul>1. Capaian Pembelajaran (CP)</SubJudul>
      <GarisKosong jumlah={2} />
      <CatatanMenunggu />

      <SubJudul>2. Tujuan Pembelajaran (TP)</SubJudul>
      <GarisKosong jumlah={3} />
      <CatatanMenunggu />

      <SubJudul>3. Pemahaman Bermakna</SubJudul>
      <GarisKosong jumlah={2} />
      <CatatanMenunggu />

      <SubJudul>4. Pertanyaan Pemantik</SubJudul>
      <GarisKosong jumlah={2} />
      <CatatanMenunggu />

      <div id="doc-kegiatan">
      <SubJudul>5. Langkah-Langkah Kegiatan Pembelajaran</SubJudul>
      <p className="mt-1 pl-6 text-[12pt] font-bold">a. Kegiatan Pendahuluan</p>
      <GarisKosong jumlah={3} />
      <p className="mt-3 pl-6 text-[12pt] font-bold">
        b. Kegiatan Inti ({isMendalam ? "Memahami — Mengaplikasi — Merefleksi" : formData.modelPembelajaran})
      </p>
      <GarisKosong jumlah={4} />
      <p className="mt-3 pl-6 text-[12pt] font-bold">c. Kegiatan Penutup</p>
      <GarisKosong jumlah={2} />
      <CatatanMenunggu />
      </div>

      <SubJudul>6. Asesmen Awal (Diagnostik)</SubJudul>
      <GarisKosong jumlah={2} />
      <CatatanMenunggu />

      <SubJudul>7. Fokus Pembelajaran Berdiferensiasi</SubJudul>
      <GarisKosong jumlah={3} />
      <CatatanMenunggu />

      <SubJudul>
        {isMendalam ? "8. Prinsip Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)" : "8. Integrasi Tiga Pilar Deep Learning"}
      </SubJudul>
      <GarisKosong jumlah={3} />
      <CatatanMenunggu />

      {/* ===== C. ASESMEN — kerangka kosong ===== */}
      <div id="doc-asesmen">
      <JudulBagian no="C">ASESMEN</JudulBagian>
      <SubJudul>1. Rubrik Penilaian Formatif</SubJudul>
      <div className="border border-dashed border-slate-300 p-3">
        <GarisKosong jumlah={2} />
      </div>
      <SubJudul>2. Asesmen Sumatif — Soal</SubJudul>
      <GarisKosong jumlah={3} />
      <CatatanMenunggu />
      </div>

      {/* ===== BLOK PENGESAHAN (terisi dari profil) ===== */}
      <div className="mt-10 grid grid-cols-2 gap-4 text-[12pt] text-black">
        <div>
          <p>Mengetahui,</p>
          <p className="font-bold">Kepala Sekolah,</p>
          <div className="h-16" />
          <p className="font-bold underline">{profil?.namaKepsek || "........................."}</p>
          <p>
            {profil?.jenisNomorKepsek || "NIP"}. {profil?.nomorKepsek || "-"}
          </p>
        </div>
        <div>
          <p>
            {profil?.kotaPenetapan || "................"}, {profil?.tanggalDokumen || "..."}
          </p>
          <p className="font-bold">Guru Mata Pelajaran,</p>
          <div className="h-16" />
          <p className="font-bold underline">{profil?.namaGuru || "........................."}</p>
          <p>
            {profil?.jenisNomorGuru || "NIP"}. {nomorGuru}
          </p>
        </div>
      </div>
    </div>
  );
}

"use client";

// ============================================================
// SIADIKK Ajar — Sampul Resmi Modul Ajar Ukuran F4 (215mm x 330mm)
// Dinamis untuk seluruh sekolah — terhubung langsung dengan data
// form Modul Ajar & Profil Satuan Pendidikan.
// ============================================================

import React, { useState } from "react";
import type { ModulAjarFormState, SchoolProfile, VersiModulAjar } from "@/types/modul-ajar";
import { safeImageUrl } from "@/lib/local-storage";

export interface ModulAjarCoverData {
  instansiInduk?: string;
  dinasTerkait?: string;
  unitWilayah?: string;
  namaSekolah: string;
  mataPelajaran: string;
  materiPokok: string;
  faseDanKelas: string;
  semester?: 1 | 2;
  alokasiWaktu: string;
  namaGuru: string;
  jenisNomorGuru?: "NIP" | "NUPTK" | "NIY";
  nipGuru?: string;
  tahunPelajaran: string;
  logoUrl?: string;
  versi?: VersiModulAjar;
}

export function coverDataFromSources(
  form: ModulAjarFormState,
  profil: SchoolProfile | null
): ModulAjarCoverData {
  return {
    instansiInduk: profil?.instansiInduk,
    dinasTerkait: profil?.dinasTerkait,
    unitWilayah: profil?.unitWilayah,
    namaSekolah: profil?.namaSekolah || "",
    mataPelajaran: form.mataPelajaran,
    materiPokok: form.materiPokok,
    faseDanKelas: `${form.fase} / ${form.kelas}`,
    semester: form.semester,
    alokasiWaktu: form.alokasiWaktu,
    namaGuru: profil?.namaGuru || "",
    jenisNomorGuru: profil?.jenisNomorGuru ?? "NIP",
    nipGuru: profil?.nomorGuru || "",
    tahunPelajaran: profil?.tahunPelajaran || "2025/2026",
    logoUrl: safeImageUrl(profil?.logoUrl),
    versi: form.versi ?? "merdeka",
  };
}

interface ModulAjarCoverProps {
  data: ModulAjarCoverData;
  showControls?: boolean;
}

export default function ModulAjarCover({
  data,
  showControls = true,
}: ModulAjarCoverProps) {
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(
    data.semester ?? 1
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col items-center bg-slate-200 py-6 print:bg-white print:py-0">
      {/* Panel Kontrol (Otomatis hilang saat Print/PDF) */}
      {showControls && (
        <div className="cover-controls mb-6 flex flex-wrap items-center gap-4 rounded-xl border border-slate-300 bg-white px-5 py-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-700">
              Pilih Semester:
            </span>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectedSemester(1)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  selectedSemester === 1
                    ? "bg-blue-700 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semester 1 (Ganjil)
              </button>
              <button
                type="button"
                onClick={() => setSelectedSemester(2)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  selectedSemester === 2
                    ? "bg-blue-700 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semester 2 (Genap)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-400"
          >
            Cetak / Simpan PDF (F4)
          </button>
        </div>
      )}

      {/* Halaman Sampul Ukuran F4 (215mm x 330mm) — lebar responsif di layar kecil */}
      <div className="print-area halaman-sampul relative flex h-[330mm] w-full max-w-[215mm] flex-col justify-between overflow-hidden bg-white px-6 py-[22mm] shadow-xl sm:px-[20mm] print:w-[215mm] print:px-[20mm] print:shadow-none">
        {/* Dekorasi Geometris */}
        <div className="absolute top-0 right-0 left-0 h-[14mm] bg-gradient-to-r from-[#0f294a] via-[#1d4ed8] to-[#f59e0b]" />
        <div className="pointer-events-none absolute -top-[45mm] -right-[45mm] h-[125mm] w-[125mm] rounded-full bg-blue-50" />
        <div className="pointer-events-none absolute -bottom-[35mm] -left-[35mm] h-[95mm] w-[95mm] rounded-full bg-amber-50/70" />
        <div className="absolute right-0 bottom-0 left-0 h-[8mm] bg-[#0f294a]" />

        {/* Konten Utama */}
        <div className="relative z-10 flex h-full flex-col justify-between">
          {/* 1. Kop Instansi Resmi (Dinamis) */}
          <header className="border-b-2 border-slate-200 pb-[6mm] text-center">
            {data.logoUrl ? (
              <img
                src={data.logoUrl}
                alt="Logo Instansi"
                className="mx-auto mb-[3mm] h-[22mm] w-[22mm] object-contain"
              />
            ) : (
              <div className="mx-auto mb-[3mm] flex h-[22mm] w-[22mm] items-center justify-center rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50 text-[9pt] font-bold text-blue-700">
                LOGO
              </div>
            )}
            {data.instansiInduk && (
              <p className="text-[10.5pt] font-bold tracking-wider text-slate-700 uppercase">
                {data.instansiInduk}
              </p>
            )}
            {data.dinasTerkait && (
              <p className="text-[10.5pt] font-bold tracking-wider text-slate-700 uppercase">
                {data.dinasTerkait}
              </p>
            )}
            {data.unitWilayah && (
              <p className="text-[10.5pt] font-bold tracking-wider text-blue-800 uppercase">
                {data.unitWilayah}
              </p>
            )}
            <h2 className="mt-[1.5mm] text-[15pt] font-extrabold tracking-tight text-[#0f294a] uppercase">
              {data.namaSekolah || "NAMA SATUAN PENDIDIKAN"}
            </h2>
          </header>

          {/* 2. Judul Dokumen */}
          <section className="my-[6mm] text-center">
            <span className="mb-[5mm] inline-block rounded-full border border-amber-300 bg-amber-100 px-[6mm] py-[2mm] text-[10pt] font-extrabold tracking-widest text-amber-800">
              {(data.versi ?? "merdeka") === "mendalam"
                ? "PEMBELAJARAN MENDALAM (DEEP LEARNING) — STRUKTUR TERBARU"
                : "KURIKULUM MERDEKA & DEEP LEARNING"}
            </span>
            <h1 className="text-[34pt] leading-tight font-black tracking-tight text-[#0f294a]">
              MODUL AJAR
            </h1>
            <p className="mt-[2.5mm] text-[12pt] font-medium text-slate-600">
              Perangkat Pembelajaran Berbasis Capaian Pembelajaran
            </p>
          </section>

          {/* 3. Ikon Visual Tengah */}
          <div className="my-[3mm] flex justify-center">
            <div className="rounded-3xl border border-blue-100 bg-blue-50/80 p-5">
              <svg
                width="76"
                height="76"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                <path d="M8 7h6" />
                <path d="M8 11h8" />
                <path d="M8 15h5" />
              </svg>
            </div>
          </div>

          {/* 4. Kartu Detail Materi */}
          <section className="my-[4mm] rounded-2xl border border-slate-300 border-l-[6px] border-l-blue-700 bg-slate-50/95 px-[8mm] py-[7mm]">
            <div className="space-y-[3.8mm] text-[11.5pt]">
              <div className="flex">
                <span className="w-[44mm] font-semibold text-slate-600">
                  Mata Pelajaran
                </span>
                <span className="w-[5mm] font-semibold text-slate-600">:</span>
                <span className="min-w-0 flex-1 font-bold text-[#0f294a]">
                  {data.mataPelajaran}
                </span>
              </div>

              <div className="flex">
                <span className="w-[44mm] font-semibold text-slate-600">
                  Topik / Materi
                </span>
                <span className="w-[5mm] font-semibold text-slate-600">:</span>
                <span className="min-w-0 flex-1 font-bold text-[#0f294a]">
                  {data.materiPokok}
                </span>
              </div>

              <div className="flex">
                <span className="w-[44mm] font-semibold text-slate-600">
                  Fase / Kelas
                </span>
                <span className="w-[5mm] font-semibold text-slate-600">:</span>
                <span className="min-w-0 flex-1 font-bold text-[#0f294a]">
                  {data.faseDanKelas}
                </span>
              </div>

              <div className="flex">
                <span className="w-[44mm] font-semibold text-slate-600">
                  Semester
                </span>
                <span className="w-[5mm] font-semibold text-slate-600">:</span>
                <span className="min-w-0 flex-1 font-bold text-blue-800">
                  {selectedSemester === 1 ? "1 (Ganjil)" : "2 (Genap)"}
                </span>
              </div>

              <div className="flex">
                <span className="w-[44mm] font-semibold text-slate-600">
                  Alokasi Waktu
                </span>
                <span className="w-[5mm] font-semibold text-slate-600">:</span>
                <span className="min-w-0 flex-1 font-bold text-[#0f294a]">
                  {data.alokasiWaktu}
                </span>
              </div>
            </div>
          </section>

          {/* 5. Footer Identitas Penyusun */}
          <footer className="rounded-2xl bg-[#0f294a] px-[6mm] py-[6.5mm] text-center text-white">
            <p className="text-[9.5pt] font-semibold tracking-widest text-blue-300 uppercase">
              Disusun Oleh
            </p>
            <p className="mt-[1.5mm] text-[13.5pt] font-bold">
              {data.namaGuru}
            </p>
            <p className="mt-[1mm] text-[10pt] text-slate-300">
              {data.jenisNomorGuru || "NIP"}. {data.nipGuru || "-"}
            </p>
            <div className="mt-[3.5mm] border-t border-white/15 pt-[3.5mm] text-[11pt] font-extrabold tracking-wide text-amber-400">
              TAHUN PELAJARAN {data.tahunPelajaran}
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

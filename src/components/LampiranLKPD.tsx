"use client";

// ============================================================
// SIADIKK Ajar — Lampiran LKPD, Glosarium & Daftar Pustaka
// Tab ketiga workspace; mendukung live inline edit.
// Dua gaya tampil (pilihan guru, tersimpan di perangkat):
//   • "dokumen" — Times New Roman hitam polos (meniru .docx resmi)
//   • "menarik" — desain cerdas gaya Canva: kartu warna, ikon,
//     kotak jawab dekoratif (tetap rapi saat dicetak/PDF)
// ============================================================

import React, { useEffect, useState } from "react";
import { Palette, FileText } from "lucide-react";
import type { GeneratedModul, ModulAjarFormState, SchoolProfile, ImageSlot } from "@/types/modul-ajar";
import FreeEduImageGenerator from "@/components/FreeEduImageGenerator";

interface LampiranLKPDProps {
  formData: ModulAjarFormState;
  profil: SchoolProfile | null;
  data: GeneratedModul;
  images?: ImageSlot;
  onImageChange?: (slot: keyof ImageSlot, dataUrl?: string) => void;
  onEditText: (path: string, value: string) => void;
}

const LS_LKPD_STYLE = "siadikk_ajar_lkpd_style";

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;

function Editable({
  value,
  path,
  onEditText,
  className,
}: {
  value: string;
  path: string;
  onEditText: (path: string, value: string) => void;
  className?: string;
}) {
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      className={`cursor-text ${className ?? ""}`}
      onBlur={(e) => {
        const next = e.currentTarget.innerText.replace(/\u00a0/g, " ").trim();
        if (next !== value) onEditText(path, next);
        e.currentTarget.innerText = next || value;
      }}
    >
      {value}
    </span>
  );
}

function DaftarPolos({
  items,
  basePath,
  onEditText,
  marker = "angka",
}: {
  items: string[];
  basePath: string;
  onEditText: (path: string, value: string) => void;
  marker?: "angka" | "bullet";
}) {
  const tanda = (i: number) => (marker === "angka" ? `${i + 1})` : "–");
  return (
    <ol className="mt-1 list-none space-y-1">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 text-justify text-black">
          <span className="shrink-0">{tanda(i)}</span>
          <Editable value={item} path={`${basePath}.${i}`} onEditText={onEditText} className="min-w-0 flex-1" />
        </li>
      ))}
    </ol>
  );
}

function SubJudul({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 mb-2 text-[12pt] font-bold text-black">{children}</h3>;
}

export default function LampiranLKPD({ formData, profil, data, images, onImageChange, onEditText }: LampiranLKPDProps) {
  const [gaya, setGaya] = useState<"dokumen" | "menarik">("dokumen");

  useEffect(() => {
    if (!isBrowserSafe()) return;
    const simpan = window.localStorage.getItem(LS_LKPD_STYLE);
    if (simpan === "menarik" || simpan === "dokumen") setGaya(simpan);
  }, []);
  const pilihGaya = (g: "dokumen" | "menarik") => {
    setGaya(g);
    if (isBrowserSafe()) window.localStorage.setItem(LS_LKPD_STYLE, g);
  };
  const isBrowserSafe = () => typeof window !== "undefined";

  const warnaBadge = ["bg-rose-500", "bg-sky-500", "bg-amber-500", "bg-emerald-500", "bg-violet-500"];

  // ---------- GAYA MENARIK (Canva) ----------
  const DaftarCanva = ({
    items,
    basePath,
    warna,
    kotakJawab,
    pathFor,
  }: {
    items: string[];
    basePath: string;
    warna: string;
    kotakJawab?: boolean;
    /** Peta path edit khusus per butir (mis. pertanyaanDiskusi) */
    pathFor?: (i: number) => string;
  }) => (
    <ol className="mt-2 space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${warna} text-[11px] font-extrabold text-white shadow-sm`}
          >
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 text-[12pt] leading-relaxed text-slate-800">
            <Editable value={item} path={pathFor ? pathFor(i) : `${basePath}.${i}`} onEditText={onEditText} />
            {kotakJawab && (
              <span className="mt-1.5 block rounded-xl border-2 border-dashed border-sky-300 bg-sky-50/70 px-3 py-4 text-[10.5pt] italic text-sky-500">
                Tulis jawabanmu di sini…
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );

  const KartuCanva = ({
    nomor,
    ikon,
    judul,
    warna,
    children,
  }: {
    nomor: string;
    ikon: string;
    judul: string;
    warna: string;
    children: React.ReactNode;
  }) => (
    <section className="mt-5 break-inside-avoid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className={`flex items-center gap-2.5 px-4 py-2.5 ${warna}`}>
        <span className="text-lg">{ikon}</span>
        <h3 className="text-[13pt] font-extrabold tracking-wide text-white">{judul}</h3>
        <span className="ml-auto rounded-full bg-white/25 px-2.5 py-0.5 text-[10px] font-bold text-white">
          Bagian {nomor}
        </span>
      </div>
      <div className="px-4 py-3.5">{children}</div>
    </section>
  );

  const renderMenarik = () => (
    <div
      data-lkpd-canvas
      className="lkpd-menarik print-area mx-auto max-w-[210mm] bg-white px-[12mm] py-[12mm] shadow-xl print:bg-white"
      style={{ fontFamily: "'Segoe UI', 'Noto Sans', Arial, sans-serif" }}
    >
      {/* Header gradien */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-sky-500 to-emerald-400 px-6 py-7 text-center text-white shadow-md">
        <span className="absolute -left-6 -top-6 h-24 w-24 rounded-full bg-white/15" />
        <span className="absolute -bottom-8 right-8 h-28 w-28 rounded-full bg-white/10" />
        {profil?.instansiInduk?.trim() && (
          <p className="text-[10pt] font-bold uppercase tracking-wider text-white/90">{profil.instansiInduk}</p>
        )}
        <h2 className="mt-1 text-[15pt] font-black uppercase tracking-wide">
          {profil?.namaSekolah?.trim() || "NAMA SATUAN PENDIDIKAN"}
        </h2>
        <p className="mt-3 inline-block rounded-full bg-white/20 px-5 py-1.5 text-[14pt] font-black tracking-wide">
          ✏️ LEMBAR KERJA PESERTA DIDIK (LKPD)
        </p>
        <p className="mt-2 text-[11pt] font-semibold text-white/95">
          <Editable value={data.lkpd.judulEksplorasi || formData.materiPokok} path="lkpd.judulEksplorasi" onEditText={onEditText} />
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-[10px] font-bold">
          {[
            `📘 ${formData.mataPelajaran}`,
            `🏫 ${formData.kelas} · Fase ${formData.fase}`,
            `⏱️ ${formData.alokasiWaktu}`,
          ].map((chip) => (
            <span key={chip} className="rounded-full bg-white/20 px-3 py-1">
              {chip}
            </span>
          ))}
        </div>
      </header>

      {/* Kotak identitas siswa */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/60 px-3 py-2.5 text-[11pt] font-semibold text-indigo-900">
          Nama Kelompok / Siswa:
          <div className="mt-1.5 border-b-2 border-dotted border-indigo-300" />
        </div>
        <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-[11pt] font-semibold text-emerald-900">
          Kelas / No. Presensi:
          <div className="mt-1.5 border-b-2 border-dotted border-emerald-300" />
        </div>
      </div>

      <KartuCanva nomor="1" ikon="📋" judul="Petunjuk Kerja Peserta Didik" warna="bg-gradient-to-r from-indigo-600 to-indigo-500">
        <DaftarCanva items={data.lkpd.petunjuk ?? []} basePath="lkpd.petunjuk" warna="bg-indigo-500" />
      </KartuCanva>

      <KartuCanva nomor="2" ikon="🔍" judul="Langkah Kerja / Eksplorasi" warna="bg-gradient-to-r from-sky-600 to-sky-500">
        <DaftarCanva items={data.lkpd.langkahKegiatan} basePath="lkpd.langkahKegiatan" warna="bg-sky-500" />
      </KartuCanva>

      <KartuCanva nomor="3" ikon="💬" judul="Pertanyaan Diskusi & Analisis" warna="bg-gradient-to-r from-amber-500 to-orange-400">
        {/* Slot gambar LKPD — generator AI gratis / unggah / URL */}
        {onImageChange && (
          <div className="print:hidden">
            <FreeEduImageGenerator
              labelSlot="🖼️ Ilustrasi / Media pada LKPD (opsional)"
              mapel={formData.mataPelajaran}
              topik={formData.materiPokok}
              kelas={`${formData.kelas}, Fase ${formData.fase}`}
              value={images?.ilustrasiLKPD}
              onChange={(url) => onImageChange("ilustrasiLKPD", url)}
            />
          </div>
        )}
        <DaftarCanva
          items={data.lkpd.pertanyaanDiskusi.map((item) => item.pertanyaan)}
          basePath="lkpd.diskusiView"
          warna="bg-amber-500"
          kotakJawab
          pathFor={(i) => `lkpd.pertanyaanDiskusi.${i}.pertanyaan`}
        />
      </KartuCanva>

      <KartuCanva nomor="4" ikon="🔑" judul="Kunci Jawaban LKPD — Pegangan Guru" warna="bg-gradient-to-r from-rose-600 to-rose-500">
        <ol className="mt-2 space-y-2">
          {data.lkpd.pertanyaanDiskusi.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${warnaBadge[i % warnaBadge.length]} text-[11px] font-extrabold text-white`}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 text-[12pt] leading-relaxed text-slate-800">
                <Editable value={item.kunciJawaban} path={`lkpd.pertanyaanDiskusi.${i}.kunciJawaban`} onEditText={onEditText} />
              </span>
            </li>
          ))}
        </ol>
      </KartuCanva>

      <KartuCanva nomor="5" ikon="📖" judul="Glosarium" warna="bg-gradient-to-r from-violet-600 to-violet-500">
        <ol className="mt-2 space-y-1.5">
          {data.glosarium.map((g, i) => (
            <li key={i} className="text-[12pt] leading-relaxed text-slate-800">
              <span className="font-extrabold text-violet-700">
                <Editable value={g.istilah} path={`glosarium.${i}.istilah`} onEditText={onEditText} />
              </span>
              <span> — </span>
              <Editable value={g.arti} path={`glosarium.${i}.arti`} onEditText={onEditText} />
            </li>
          ))}
        </ol>
      </KartuCanva>

      {/* Footer dekoratif */}
      <footer className="mt-6 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-center">
        <p className="text-[10pt] font-bold text-slate-600">
          🌟 Selamat mengerjakan! Kerjakan dengan jujur, rapi, dan sungguh-sungguh. 🌟
        </p>
        <p className="mt-1 text-[9pt] italic text-slate-500">
          {profil?.namaSekolah?.trim() || "Satuan Pendidikan"} · {formData.mataPelajaran} · Tahun Pelajaran {profil?.tahunPelajaran || "-"}
        </p>
      </footer>
    </div>
  );

  // ---------- GAYA DOKUMEN (hitam polos) ----------
  const renderDokumen = () => (
    <div className="print-area mx-auto max-w-[210mm] bg-white px-[18mm] py-[16mm] shadow-xl text-black print:mt-6" style={SERIF}>
      <header className="border-b-4 border-double border-black pb-3 text-center">
        {profil?.instansiInduk?.trim() && (
          <p className="text-[10.5pt] font-bold tracking-wide text-black uppercase">{profil.instansiInduk}</p>
        )}
        {profil?.dinasTerkait?.trim() && (
          <p className="text-[10.5pt] font-bold tracking-wide text-black uppercase">{profil.dinasTerkait}</p>
        )}
        {profil?.unitWilayah?.trim() && (
          <p className="text-[10.5pt] font-bold tracking-wide text-black uppercase">{profil.unitWilayah}</p>
        )}
        <h2 className="mt-1 text-[14pt] font-bold tracking-wide text-black uppercase">
          {profil?.namaSekolah?.trim() || "NAMA SATUAN PENDIDIKAN"}
        </h2>
      </header>

      <h1 className="mt-5 text-center text-[13pt] font-bold text-black">
        LAMPIRAN: LEMBAR KERJA PESERTA DIDIK (LKPD)
      </h1>
      <p className="mt-1 text-center text-[11pt] font-bold text-black">
        {formData.mataPelajaran} — {formData.materiPokok} ({formData.kelas}, Fase {formData.fase})
      </p>

      <div className="mt-6 border border-slate-400 px-4 py-3 text-[11pt]">
        <p className="font-bold">
          Judul Aktivitas:{" "}
          <Editable
            value={data.lkpd.judulEksplorasi || formData.materiPokok}
            path="lkpd.judulEksplorasi"
            onEditText={onEditText}
          />
        </p>
        <div className="mt-2 flex items-baseline text-black">
          <span className="shrink-0">Nama Kelompok / Siswa&nbsp;:&nbsp;</span>
          <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">................................................................</span>
        </div>
        <div className="flex items-baseline text-black">
          <span className="shrink-0">Kelas / No. Presensi&nbsp;&nbsp;&nbsp;:&nbsp;</span>
          <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">................................................................</span>
        </div>
      </div>

      <SubJudul>1. Petunjuk Kerja Peserta Didik</SubJudul>
      <DaftarPolos items={data.lkpd.petunjuk ?? []} basePath="lkpd.petunjuk" onEditText={onEditText} />

      <SubJudul>2. Langkah Kerja / Eksplorasi</SubJudul>
      <DaftarPolos items={data.lkpd.langkahKegiatan} basePath="lkpd.langkahKegiatan" onEditText={onEditText} />

      <SubJudul>3. Pertanyaan Diskusi &amp; Analisis</SubJudul>

      {/* Slot gambar LKPD — generator AI gratis / unggah / URL */}
      {onImageChange && (
        <FreeEduImageGenerator
          labelSlot="Ilustrasi / Media pada LKPD (opsional)"
          mapel={formData.mataPelajaran}
          topik={formData.materiPokok}
          kelas={`${formData.kelas}, Fase ${formData.fase}`}
          value={images?.ilustrasiLKPD}
          onChange={(url) => onImageChange("ilustrasiLKPD", url)}
        />
      )}

      {data.lkpd.pertanyaanDiskusi.map((item, i) => (
        <div key={i} className="mb-4">
          <p className="text-justify font-bold text-black">
            <Editable value={`${i + 1}. ${item.pertanyaan}`} path={`lkpd.pertanyaanDiskusi.${i}.pertanyaan`} onEditText={onEditText} />
          </p>
          <div className="mt-1 flex items-baseline pl-10 text-black">
            <span className="shrink-0">Jawaban:&nbsp;</span>
            <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">..............................................................................................................</span>
          </div>
        </div>
      ))}

      <SubJudul>4. Kunci Jawaban LKPD (Pegangan Guru)</SubJudul>
      <ol className="mt-2 list-none space-y-1.5">
        {data.lkpd.pertanyaanDiskusi.map((item, i) => (
          <li key={i} className="text-justify text-black">
            <b>Soal {i + 1}:</b>{" "}
            <Editable value={item.kunciJawaban} path={`lkpd.pertanyaanDiskusi.${i}.kunciJawaban`} onEditText={onEditText} />
          </li>
        ))}
      </ol>

      <h3 className="mt-8 text-[12pt] font-bold text-black">GLOSARIUM</h3>
      <ol className="mt-2 list-none space-y-1.5">
        {data.glosarium.map((g, i) => (
          <li key={i} className="text-justify text-black">
            <b>
              <Editable value={g.istilah} path={`glosarium.${i}.istilah`} onEditText={onEditText} />
            </b>
            <span>: </span>
            <Editable value={g.arti} path={`glosarium.${i}.arti`} onEditText={onEditText} />
          </li>
        ))}
      </ol>

      <h3 className="mt-8 text-[12pt] font-bold text-black">DAFTAR PUSTAKA</h3>
      <DaftarPolos items={data.daftarPustaka ?? []} basePath="daftarPustaka" onEditText={onEditText} />
      <p className="mt-3 text-[10pt] italic text-black">
        Rujukan utama: Buku Siswa &amp; Buku Panduan Guru Kurikulum Merdeka (Pusat Perbukuan, Kemendikbudristek RI).
      </p>
    </div>
  );

  return (
    <div>
      {/* Pemilih gaya (tidak tercetak) */}
      <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
          <Palette size={14} /> Gaya LKPD:
        </span>
        <button
          type="button"
          onClick={() => pilihGaya("dokumen")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
            gaya === "dokumen" ? "bg-[#0f294a] text-white shadow-sm" : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <FileText size={13} /> Gaya Dokumen (Hitam Polos)
        </button>
        <button
          type="button"
          onClick={() => pilihGaya("menarik")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
            gaya === "menarik" ? "bg-gradient-to-r from-indigo-600 to-emerald-500 text-white shadow-sm" : "border border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50"
          }`}
        >
          <Palette size={13} /> Gaya Menarik (Canva)
        </button>
        <span className="ml-auto text-[11px] text-slate-500">
          Gaya Menarik: kartu warna &amp; ikon gaya Canva — warna tetap keluar saat dicetak/PDF.
        </span>
      </div>

      {/* CSS cetak: pertahankan warna pada mode menarik */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            [data-lkpd-canvas] * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          `,
        }}
      />

      {gaya === "menarik" ? renderMenarik() : renderDokumen()}
    </div>
  );
}

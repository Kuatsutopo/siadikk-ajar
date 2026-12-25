"use client";

// ============================================================
// SIADIKK Ajar — Footer situs (mengikuti gaya footer siadikk.com)
// Struktur: 3 kolom (Jelajah / Bantuan / Platform) + strip teknis
// + baris hak cipta "Terakhir diperbarui". Isi disesuaikan fitur
// aplikasi ini (BYOK, local-first, enkripsi AES-GCM).
// ============================================================

import React from "react";

interface Props {
  onSusun: () => void;
  onPratinjau: () => void;
  onArsip: () => void;
  onPengaturan: () => void;
  onPanduan: () => void;
}

function judul(children: React.ReactNode): React.ReactNode {
  return (
    <h3 className="mb-2.5 text-[10.5px] font-black uppercase tracking-wider text-slate-400">
      {children}
    </h3>
  );
}

export default function SiteFooter({ onSusun, onPratinjau, onArsip, onPengaturan, onPanduan }: Props) {
  const kelasTautan =
    "text-left text-[12px] font-semibold text-slate-600 transition hover:text-teal-800";
  return (
    <footer className="no-print mt-6 border-t border-garis bg-slate-50/80 px-5 pb-6 pt-7">
      <div className="mx-auto max-w-3xl">
        {/* Identitas */}
        <div className="mb-5 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-siadikk-ajar.png" alt="Logo SIADIKK Ajar" className="h-8 w-auto object-contain" />
          <div className="min-w-0">
            <p className="text-[13px] font-black leading-tight text-utama-tua">SIADIKK Ajar</p>
            <p className="truncate text-[10.5px] leading-tight text-slate-500">
              Studio Perangkat Ajar &amp; Dokumen Sekolah — AI Lokal (BYOK)
            </p>
          </div>
        </div>

        {/* Tiga kolom seperti footer siadikk.com */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            {judul("Jelajah")}
            <ul className="space-y-1.5">
              <li><button type="button" onClick={onSusun} className={kelasTautan}>Susun Perangkat Ajar</button></li>
              <li><button type="button" onClick={onPratinjau} className={kelasTautan}>Pratinjau &amp; Ekspor</button></li>
              <li><button type="button" onClick={onArsip} className={kelasTautan}>Arsip Draf</button></li>
              <li><button type="button" onClick={onPengaturan} className={kelasTautan}>Pengaturan Kunci AI</button></li>
            </ul>
          </div>
          <div>
            {judul("Bantuan")}
            <ul className="space-y-1.5">
              <li><button type="button" onClick={onPanduan} className={kelasTautan}>Panduan Suara</button></li>
              <li><button type="button" onClick={onPengaturan} className={kelasTautan}>Tes Kunci &amp; Model</button></li>
              <li>
                <a
                  href="https://siadikk.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={kelasTautan}
                >
                  Pusat Bantuan — siadikk.com
                </a>
              </li>
            </ul>
          </div>
          <div>
            {judul("Platform")}
            <ul className="space-y-1.5 text-[12px] font-semibold text-slate-600">
              <li>Cetak F4 / A4 / Word / PDF</li>
              <li>Kunci AI Sendiri (BYOK Gemini)</li>
              <li>Sinkron Cloud Terenkripsi AES-GCM</li>
              <li>Local-First Auto-Save</li>
            </ul>
          </div>
        </div>

        {/* Strip teknis */}
        <div className="mt-5 border-t border-garis pt-3 text-center text-[10px] font-semibold tracking-wide text-slate-400">
          Gemini BYOK | Enkripsi TLS | Kunci Tidak Pernah ke Server | Local-First
        </div>

        {/* Hak cipta */}
        <p className="mt-1.5 text-center text-[10.5px] font-medium text-slate-500">
          SIADIKK Ajar — Terakhir diperbarui Desember 2026
        </p>
      </div>
    </footer>
  );
}

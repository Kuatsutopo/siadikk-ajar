"use client";

// ============================================================
// SIADIKK Ajar — Sampul Anime AI (pilihan kedua di tab Sampul)
// Alur: Gemini (BYOK) berperan Art Director → mengubah data form
// (jenjang/kelas/mapel/topik) menjadi 1 paragraf prompt bahasa
// Inggris (rasio 3:4, seragam per jenjang, tipografi cover) →
// guru boleh menyunting prompt → gambar dirender gratis via
// Pollinations (tanpa API key) → menjadi halaman sampul F4.
// Guru juga bisa mengunggah gambar sampul sendiri.
// Tersimpan di draf (localStorage + cloud sync terenkripsi).
// ============================================================

import React, { useRef, useState } from "react";
import { Loader2, Sparkles, ImageIcon, Trash2, Upload, RefreshCw } from "lucide-react";
import type { ModulAjarFormState } from "@/types/modul-ajar";
import { generatePromptSampulAnime } from "@/lib/gemini-byok";
import { buatGambarSampulAnime } from "@/lib/buat-gambar-ai";
import { compressImageFile, getStoredApiKey } from "@/lib/local-storage";

interface SampulAnimePanelProps {
  formData: ModulAjarFormState;
  /** Gambar sampul tersimpan (URL/dataURL) — kosong = belum dibuat */
  gambar?: string;
  /** Prompt bahasa Inggris tersimpan — tampil di editor & dipakai ulang */
  promptTersimpan?: string;
  onChangeGambar: (url?: string) => void;
  onChangePrompt: (teks: string) => void;
}

export default function SampulAnimePanel({
  formData,
  gambar,
  promptTersimpan,
  onChangeGambar,
  onChangePrompt,
}: SampulAnimePanelProps) {
  const [membuatPrompt, setMembuatPrompt] = useState(false);
  const [membuatGambar, setMembuatGambar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // ---------- 1. Buat prompt Art Director via Gemini BYOK ----------
  const handleBuatPrompt = async () => {
    if (membuatPrompt || membuatGambar) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi — buka Pengaturan (kanan atas), tempel kunci gratis Anda, lalu coba lagi.");
      return;
    }
    setMembuatPrompt(true);
    setError(null);
    try {
      const p = await generatePromptSampulAnime(key, {
        jenjang: formData.jenjang,
        fase: formData.fase,
        kelas: formData.kelas,
        mataPelajaran: formData.mataPelajaran,
        materiPokok: formData.materiPokok,
        semester: formData.semester,
      });
      onChangePrompt(p);
      setInfo("Prompt siap. Anda bisa menyuntingnya, lalu klik Buat Gambar Sampul.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat prompt sampul.");
    } finally {
      setMembuatPrompt(false);
    }
  };

  // ---------- 2. Gambar dari prompt (Pollinations gratis, rasio 3:4) ----------
  const handleBuatGambar = async () => {
    if (membuatGambar || membuatPrompt) return;
    const p = (promptTersimpan ?? "").trim();
    if (!p) {
      setError("Prompt masih kosong — klik 'Buat Prompt dengan AI' dulu, atau tulis sendiri deskripsi sampul.");
      return;
    }
    setMembuatGambar(true);
    setError(null);
    try {
      const url = await buatGambarSampulAnime(p);
      onChangeGambar(url);
      setInfo("Sampul anime selesai — kurang pas? Klik Buat Gambar lagi untuk variasi baru.");
    } catch {
      setError("Server gambar gratis sedang antre. Tunggu ±30 detik lalu coba lagi.");
    } finally {
      setMembuatGambar(false);
    }
  };

  // ---------- 3. Unggah gambar sampul sendiri ----------
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    setError(null);
    try {
      onChangeGambar(await compressImageFile(file, 1280, 0.85));
      setInfo("Gambar unggahan dipakai sebagai sampul.");
    } catch {
      setError("Gagal memproses file gambar.");
    }
  };

  const promptSiap = Boolean(promptTersimpan?.trim());

  return (
    <div className="flex flex-col items-center bg-slate-200 py-6 print:bg-white print:py-0">
      {/* ===== PANEL KONTROL (hilang saat cetak) ===== */}
      <div className="no-print mb-6 w-full max-w-[820px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Sampul Anime AI</h3>
          <span className="rounded-full bg-purple-100 px-3 py-1 text-[11px] font-bold text-purple-800">
            Gemini Art Director + gambar gratis
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
          AI menyusun prompt ilustrasi sampul bergaya anime sesuai jenjang ({formData.jenjang} — seragam sesuai usia),
          mapel {formData.mataPelajaran}, dan topik {formData.materiPokok ? `"${formData.materiPokok}"` : "(isi topik di panel Susun)"}.
          Prompt bisa disunting guru, lalu digambar gratis tanpa API key. Rasio 3:4 mengikuti kertas F4.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBuatPrompt}
            disabled={membuatPrompt || membuatGambar}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {membuatPrompt ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {membuatPrompt ? "Merancang Prompt..." : promptSiap ? "Buat Prompt Baru" : "Buat Prompt dengan AI"}
          </button>
          <button
            type="button"
            onClick={handleBuatGambar}
            disabled={membuatPrompt || membuatGambar}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
          >
            {membuatGambar ? <Loader2 size={14} className="animate-spin" /> : promptSiap ? <RefreshCw size={14} /> : <ImageIcon size={14} />}
            {membuatGambar ? "Menggambar (±20-60 detik)..." : "Buat Gambar Sampul (Gratis)"}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={membuatPrompt || membuatGambar}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Upload size={14} /> Unggah Gambar Sendiri
          </button>
          {gambar && (
            <button
              type="button"
              onClick={() => {
                onChangeGambar(undefined);
                setInfo(null);
              }}
              disabled={membuatPrompt || membuatGambar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 size={14} /> Hapus Sampul
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </div>

        {/* Editor prompt — guru boleh menyunting */}
        <textarea
          rows={4}
          value={promptTersimpan ?? ""}
          onChange={(e) => onChangePrompt(e.target.value)}
          placeholder="Prompt bahasa Inggris akan muncul di sini setelah 'Buat Prompt dengan AI' — atau tulis sendiri, misal: vertical 3:4 anime school cover, Indonesian students in white-red uniform exploring a giant plant cell, title space on top..."
          className="mt-3 w-full resize-y rounded-xl border border-slate-300 bg-slate-50/60 px-3 py-2 text-[11px] leading-relaxed text-slate-700 shadow-inner outline-none focus:border-utama focus:ring-2 focus:ring-utama/20"
        />

        {info && !error && <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">{info}</p>}
        {error && <p className="mt-1.5 text-[11px] font-semibold text-red-600">{error}</p>}
      </div>

      {/* ===== HALAMAN SAMPUL F4 (ikut tercetak) ===== */}
      <div className="print-area halaman-sampul relative flex h-[330mm] w-full max-w-[215mm] items-center justify-center overflow-hidden bg-white shadow-xl print:shadow-none">
        {gambar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={gambar}
            alt={`Sampul anime ${formData.mataPelajaran} — ${formData.materiPokok}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="mx-10 rounded-2xl border-2 border-dashed border-purple-300 bg-purple-50/60 px-8 py-12 text-center">
            <ImageIcon size={44} className="mx-auto text-purple-300" />
            <p className="mt-4 text-base font-extrabold text-purple-900">Sampul anime belum dibuat</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-purple-700">
              Langkah 1 — klik <b>Buat Prompt dengan AI</b> (perlu kunci Gemini).
              Langkah 2 — klik <b>Buat Gambar Sampul (Gratis)</b>. Atau langsung unggah gambar sampul milik guru.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

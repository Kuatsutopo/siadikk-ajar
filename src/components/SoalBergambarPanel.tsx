"use client";

// ============================================================
// SIADIKK Ajar — Panel Bank Soal Bergambar
// Tab "Soal Bergambar": buat soal PG HOTS dengan GAMBAR pada soal
// DAN/ATAU pada opsi A-D. Gambar dibuat otomatis (AI premium server /
// Pollinations) berdasarkan deskripsi AI, lalu dapat diganti guru via
// Diagram SVG Gemini / AI premium / Foto web / Unggah / URL.
// Pratinjau bergaya dokumen (Times New Roman, hitam polos) agar hasil
// cetak tetap seperti dokumen buatan guru — gambar adalah konten soal.
// ============================================================

import React, { useState } from "react";
import { Loader2, Sparkles, ImageIcon, Trash2, PlusCircle, Wand2 } from "lucide-react";
import type { ModulAjarFormState, SoalBergambar } from "@/types/modul-ajar";
import { generateSoalBergambar } from "@/lib/gemini-byok";
import { getStoredApiKey } from "@/lib/local-storage";
import { buatGambarAiDenganFallback, kompresDataUrlGambar, tunggu } from "@/lib/buat-gambar-ai";
import FreeEduImageGenerator from "@/components/FreeEduImageGenerator";

interface SoalBergambarPanelProps {
  formData: ModulAjarFormState;
  soal: SoalBergambar[];
  onChange: (list: SoalBergambar[]) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;
const HURUF = ["A", "B", "C", "D"];

export default function SoalBergambarPanel({ formData, soal, onChange }: SoalBergambarPanelProps) {
  const [jumlah, setJumlah] = useState(5);
  const [membuatSoal, setMembuatSoal] = useState(false);
  const [membuatGambar, setMembuatGambar] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  const setSatu = (idx: number, patch: Partial<SoalBergambar>) => {
    onChange(soal.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const setOpsi = (idx: number, opsiIdx: number, nilai: string) => {
    const s = soal[idx];
    const pilihan = [...s.pilihan];
    pilihan[opsiIdx] = nilai;
    setSatu(idx, { pilihan });
  };

  const setGambarOpsi = (idx: number, opsiIdx: number, gambar: string) => {
    const s = soal[idx];
    const gambarPilihan = [...(s.gambarPilihan ?? s.pilihan.map(() => ""))];
    gambarPilihan[opsiIdx] = gambar;
    setSatu(idx, { gambarPilihan });
  };

  // ---------- Generate soal (teks + deskripsi gambar) via Gemini BYOK ----------
  const handleGenerateSoal = async () => {
    if (membuatSoal || membuatGambar) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi — tempel kunci pada panel di atas.");
      return;
    }
    setMembuatSoal(true);
    setError(null);
    try {
      const hasil = await generateSoalBergambar(key, {
        jenjang: formData.jenjang,
        fase: formData.fase,
        kelas: formData.kelas,
        mataPelajaran: formData.mataPelajaran,
        materiPokok: formData.materiPokok,
        modelPembelajaran: formData.modelPembelajaran,
        alokasiWaktu: formData.alokasiWaktu,
        karakteristikSiswa: formData.karakteristikSiswa,
        versi: formData.versi,
        metodeKhusus: formData.metodeKhusus,
        mediaAjar: formData.mediaAjar,
        gameInteraktif: formData.gameInteraktif,
        instruksiKhusus: formData.instruksiKhusus,
      }, jumlah);
      if (!hasil.length) throw new Error("AI tidak mengembalikan soal. Coba lagi.");
      onChange(hasil);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat soal bergambar.");
    } finally {
      setMembuatSoal(false);
      setProgress("");
    }
  };

  // ---------- Buat semua gambar otomatis (soal + opsi bergambar) ----------
  const buatGambarSlot = async (prompt: string, size: string): Promise<string> => {
    const raw = await buatGambarAiDenganFallback(prompt, size);
    return kompresDataUrlGambar(raw, 640, 0.8);
  };

  const handleBuatSemuaGambar = async () => {
    if (membuatGambar || membuatSoal || !soal.length) return;
    setMembuatGambar(true);
    setError(null);
    try {
      for (let i = 0; i < soal.length; i++) {
        const s = soal[i];
        // Nomor yang guru pilih "tanpa gambar" dilewati generator massal
        if (s.pakaiGambar === false) continue;
        if (s.gambarSoalPrompt?.trim() && !s.gambarSoal) {
          setProgress(`Soal ${i + 1}/${soal.length}: membuat gambar soal...`);
          const url = await buatGambarSlot(s.gambarSoalPrompt.trim(), "1344x768");
          setSatu(i, { gambarSoal: url });
          await tunggu(600);
        }
        for (let oi = 0; oi < 4; oi++) {
          const promptOpsi = s.gambarPilihanPrompts?.[oi]?.trim();
          const sudah = (s.gambarPilihan ?? [])[oi];
          if (promptOpsi && !sudah) {
            setProgress(`Soal ${i + 1}/${soal.length}: membuat gambar opsi ${HURUF[oi]}...`);
            const url = await buatGambarSlot(promptOpsi, "1024x1024");
            setGambarOpsi(i, oi, url);
            await tunggu(600);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat gambar otomatis.");
    } finally {
      setMembuatGambar(false);
      setProgress("");
    }
  };

  // ---------- Render slot gambar kecil (thumb + generator lengkap) ----------
  // Editor (print:hidden) + salinan gambar khusus cetak (hidden print:block)
  function SlotGambar({
    label,
    prompt,
    size,
    value,
    onGanti,
  }: {
    label: string;
    prompt?: string;
    size: string;
    value?: string;
    onGanti: (url: string) => void;
  }) {
    const [sibuk, setSibuk] = useState(false);
    const buatCepat = async () => {
      if (sibuk || !prompt?.trim()) return;
      setSibuk(true);
      try {
        onGanti(await buatGambarSlot(prompt.trim(), size));
      } finally {
        setSibuk(false);
      }
    };
    return (
      <>
        {/* Salinan untuk cetak/PDF — gambar ikut tercetak rapi */}
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt={label}
            className="hidden print:mx-auto print:my-1 print:block print:max-h-[42mm] print:w-auto"
          />
        )}

        {/* Editor interaktif — hilang saat cetak */}
        <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50/80 p-2 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-600">{label}</span>
            {value && (
              <button
                type="button"
                onClick={() => onGanti("")}
                className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
              >
                Hapus Gambar
              </button>
            )}
          </div>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={label} className="mt-1.5 max-h-40 w-auto rounded-md border border-slate-300 bg-white object-contain" />
          ) : (
            <div className="mt-1.5 flex h-20 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
              <ImageIcon size={16} />
              Belum ada gambar
            </div>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {prompt?.trim() && (
              <button
                type="button"
                onClick={buatCepat}
                disabled={sibuk}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {sibuk ? <Loader2 size={11} className="animate-spin" /> : <Wand2 size={11} />}
                {sibuk ? "Membuat..." : value ? "Buat Ulang Otomatis" : "Buat Otomatis"}
              </button>
            )}
            <span className="text-[10px] italic text-slate-400">
              Prompt: {prompt?.trim() ? prompt.slice(0, 90) + (prompt.length > 90 ? "…" : "") : "—"}
            </span>
          </div>
          <details className="mt-1.5">
            <summary className="cursor-pointer text-[11px] font-semibold text-blue-700 hover:underline">
              Ganti dengan Diagram SVG / AI Premium / Foto Web / Unggah / URL
            </summary>
            <FreeEduImageGenerator
              labelSlot={label}
              mapel={formData.mataPelajaran}
              topik={formData.materiPokok}
              kelas={`${formData.kelas}, Fase ${formData.fase}`}
              value={value}
              onChange={onGanti}
              sizePremium={size}
            />
          </details>
        </div>
      </>
    );
  }

  const totalGambar = soal.reduce(
    (n, s) => n + (s.gambarSoal ? 1 : 0) + (s.gambarPilihan ?? []).filter(Boolean).length,
    0
  );

  return (
    <div>
      {/* ===== KONTROL (tidak tercetak) ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Bank Soal Bergambar</h3>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
            Gambar di soal &amp; di opsi A-D
          </span>
          <label className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            Jumlah soal:
            <select
              value={jumlah}
              onChange={(e) => setJumlah(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
            >
              {[3, 5, 8, 10].map((n) => (
                <option key={n} value={n}>{n} soal</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleGenerateSoal}
            disabled={membuatSoal || membuatGambar}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {membuatSoal ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {membuatSoal ? "Menyusun Soal..." : "Generate Soal Bergambar"}
          </button>
          {soal.length > 0 && (
            <button
              type="button"
              onClick={handleBuatSemuaGambar}
              disabled={membuatSoal || membuatGambar}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
            >
              {membuatGambar ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
              {membuatGambar ? "Membuat Gambar..." : "Buat Semua Gambar Otomatis"}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onChange([
                ...soal,
                {
                  pertanyaan: "",
                  pakaiGambar: true,
                  gambarSoalPrompt: "",
                  pilihan: ["", "", "", ""],
                  gambarPilihan: ["", "", "", ""],
                  gambarPilihanPrompts: ["", "", "", ""],
                  kunci: "A",
                },
              ])
            }
            disabled={membuatSoal || membuatGambar}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <PlusCircle size={14} /> Tambah Soal Manual
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          AI menyusun soal HOTS kontekstual beserta <b>deskripsi gambar</b> untuk soal dan opsi. Klik{" "}
          <b>Buat Semua Gambar Otomatis</b> untuk menghasilkan gambarnya (AI premium server tanpa API key; otomatis
          beralih ke layanan gratis bila server tidak tersedia). Setiap gambar bisa diganti guru — termasuk Diagram SVG
          Gemini berlabel Bahasa Indonesia. Saat ini: <b>{soal.length} soal · {totalGambar} gambar</b>.
        </p>

        {/* ===== Pilihan guru: nomor berapa yang pakai gambar ===== */}
        {soal.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2">
            <span className="text-[11px] font-bold text-emerald-900">
              Nomor yang pakai gambar — klik nomor untuk mengubah:
            </span>
            {soal.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSatu(i, { pakaiGambar: s.pakaiGambar === false })}
                title={
                  s.pakaiGambar === false
                    ? `Soal nomor ${i + 1}: TANPA gambar — klik agar bergambar`
                    : `Soal nomor ${i + 1}: bergambar — klik agar tanpa gambar`
                }
                className={`h-7 w-7 rounded-full text-[11px] font-extrabold transition ${
                  s.pakaiGambar === false
                    ? "border border-slate-300 bg-white text-slate-400 line-through hover:border-emerald-400"
                    : "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                }`}
              >
                {i + 1}
              </button>
            ))}
            <span className="ml-1 text-[10px] font-semibold text-emerald-700">
              {soal.filter((s) => s.pakaiGambar !== false).length}/{soal.length} nomor bergambar — nomor tanpa gambar
              dilewati generator massal &amp; tercetak murni teks
            </span>
          </div>
        )}
        {(membuatSoal || membuatGambar) && progress && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-blue-700">
            <Loader2 size={12} className="animate-spin" /> {progress}
          </p>
        )}
        {error && <p className="mt-1.5 text-[11px] font-semibold text-red-600">{error}</p>}
      </div>

      {/* ===== PRATINJAU DOKUMEN (ikut tercetak) ===== */}
      <div className="print-area mx-auto max-w-[210mm] bg-white px-[18mm] py-[16mm] shadow-xl text-black" style={SERIF}>
        <h2 className="text-center text-[13pt] font-bold">
          LAMPIRAN: BANK SOAL PILIHAN GANDA BERGAMBAR
        </h2>
        <p className="mt-1 text-center text-[11pt] font-bold">
          {formData.mataPelajaran} — {formData.materiPokok} ({formData.kelas}, Fase {formData.fase})
        </p>

        {soal.length === 0 ? (
          <div className="mt-8 text-center text-[11pt] text-slate-500">
            Belum ada soal bergambar. Klik <b>Generate Soal Bergambar</b> pada panel di atas.
          </div>
        ) : (
          <div className="mt-6">
            {soal.map((s, i) => (
              <div key={i} className="mb-8 border-b border-dashed border-slate-300 pb-6 last:border-0">
                {/* Pertanyaan — bisa diedit langsung */}
                <p className="text-justify font-bold">
                  {i + 1}.{" "}
                  <span
                    contentEditable
                    suppressContentEditableWarning
                    className="cursor-text"
                    onBlur={(e) => {
                      const next = e.currentTarget.innerText.replace(/\u00a0/g, " ").trim();
                      if (next !== s.pertanyaan) setSatu(i, { pertanyaan: next });
                    }}
                  >
                    {s.pertanyaan || "(Tulis pertanyaan soal...)"}
                  </span>
                </p>

                {/* Gambar soal — hanya bila guru memilih nomor ini bergambar */}
                {s.pakaiGambar !== false && (
                  <SlotGambar
                    label={`Gambar Soal ${i + 1}`}
                    prompt={s.gambarSoalPrompt}
                    size="1344x768"
                    value={s.gambarSoal}
                    onGanti={(url) => setSatu(i, { gambarSoal: url || undefined })}
                  />
                )}

                {/* Opsi A-D — editor interaktif (tidak tercetak) */}
                <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 print:hidden sm:grid-cols-2">
                  {s.pilihan.map((opt, oi) => (
                    <div key={oi} className="rounded-lg border border-slate-200 p-2">
                      <div className="flex items-start gap-1.5">
                        <span className="font-bold">{HURUF[oi]}.</span>
                        <input
                          className="w-full flex-1 rounded border-0 bg-transparent p-0 text-[11pt] outline-none focus:ring-0"
                          value={opt}
                          placeholder="(teks opsi)"
                          onChange={(e) => setOpsi(i, oi, e.target.value)}
                        />
                      </div>
                      {s.pakaiGambar !== false && (
                        <SlotGambar
                          label={`Gambar Opsi ${HURUF[oi]}`}
                          prompt={s.gambarPilihanPrompts?.[oi]}
                          size="1024x1024"
                          value={(s.gambarPilihan ?? [])[oi]}
                          onGanti={(url) => setGambarOpsi(i, oi, url)}
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Salinan opsi khusus cetak/PDF — teks + gambar opsi */}
                <div className="hidden print:mt-2 print:grid print:grid-cols-2 print:gap-x-4 print:gap-y-1">
                  {s.pilihan.map((opt, oi) => (
                    <div key={oi} className="print:break-inside-avoid">
                      <span className="font-bold">{HURUF[oi]}. </span>
                      <span>{opt}</span>
                      {s.pakaiGambar !== false && (s.gambarPilihan ?? [])[oi] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={(s.gambarPilihan ?? [])[oi]}
                          alt={`Opsi ${HURUF[oi]}`}
                          className="print:mx-auto print:my-1 print:block print:max-h-[32mm] print:w-auto"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Kunci + pilihan gambar per nomor */}
                <div className="mt-2 flex flex-wrap items-center gap-3 print:hidden">
                  <label
                    className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600"
                    title="Hilangkan centang bila soal nomor ini cukup murni teks tanpa gambar"
                  >
                    <input
                      type="checkbox"
                      checked={s.pakaiGambar !== false}
                      onChange={(e) => setSatu(i, { pakaiGambar: e.target.checked })}
                      className="h-3.5 w-3.5 accent-emerald-600"
                    />
                    Pakai Gambar
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    Kunci:
                    <select
                      value={s.kunci}
                      onChange={(e) => setSatu(i, { kunci: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                    >
                      {HURUF.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => onChange(soal.filter((_, idx) => idx !== i))}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={11} /> Hapus Soal
                  </button>
                </div>
                <p className="mt-1 pl-6 italic text-black print:mt-0">
                  <span className="print:hidden">Kunci Jawaban: {s.kunci}</span>
                  <span className="hidden print:inline">Kunci Jawaban: {s.kunci}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

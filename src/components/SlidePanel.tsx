"use client";

// ============================================================
// SIADIKK Ajar — Panel Slide Presentasi (tab "Slide")
// Outline deck diedit guru (atau disusun AI BYOK hybrid), lalu
// diekspor .pptx TEMA BIRU SIADIKK via pptxgenjs — murni sisi
// klien, tanpa server. Pratinjau 16:9 menyerupai hasil akhir.
// ============================================================

import React, { useState } from "react";
import { Loader2, Sparkles, PlusCircle, Trash2, ArrowUp, ArrowDown, Download } from "lucide-react";
import type { ModulAjarFormState, SlideDeckData } from "@/types/modul-ajar";
import { generateSlideOutline } from "@/lib/gemini-byok";
import { getStoredApiKey } from "@/lib/local-storage";
import { namaBerkasAman } from "@/lib/kuis-html";

interface SlidePanelProps {
  formData: ModulAjarFormState;
  deck: SlideDeckData;
  onChange: (deck: SlideDeckData) => void;
  /** Nama guru untuk slide pembuka (opsional) */
  namaGuru?: string;
}

export function slideDeckKosong(): SlideDeckData {
  return { judul: "", slide: [] };
}

const WADAH = "w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11pt] outline-none focus:border-utama";

export default function SlidePanel({ formData, deck, onChange, namaGuru }: SlidePanelProps) {
  const [menyusun, setMenyusun] = useState(false);
  const [mengekspor, setMengekspor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const patch = (p: Partial<SlideDeckData>) => onChange({ ...deck, ...p });

  // ---------- Susun outline via AI (BYOK) ----------
  const handleSusun = async () => {
    if (menyusun) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi (Pengaturan) — atau tambah slide manual di bawah.");
      return;
    }
    setMenyusun(true);
    setError(null);
    try {
      const hasil = await generateSlideOutline(key, {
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
        semester: formData.semester,
      });
      if (!hasil.slide.length) throw new Error("AI tidak mengembalikan slide. Coba lagi.");
      onChange(hasil);
      setInfo(`Outline ${hasil.slide.length} slide siap — sunting teksnya bila perlu, lalu Unduh PPTX.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun outline slide.");
    } finally {
      setMenyusun(false);
    }
  };

  // ---------- Editor slide ----------
  const ubahSlide = (i: number, judul: string, butir: string[]) => {
    const slide = [...deck.slide];
    slide[i] = { judul, butir };
    patch({ slide });
  };

  const pindah = (i: number, arah: -1 | 1) => {
    const j = i + arah;
    if (j < 0 || j >= deck.slide.length) return;
    const slide = [...deck.slide];
    [slide[i], slide[j]] = [slide[j], slide[i]];
    patch({ slide });
  };

  // ---------- Ekspor PPTX (pptxgenjs, tema biru siadikk) ----------
  const handleUnduhPptx = async () => {
    if (mengekspor) return;
    if (!deck.slide.length) {
      setError("Slide masih kosong — susun outline dulu (AI) atau tambah slide manual.");
      return;
    }
    setMengekspor(true);
    setError(null);
    try {
      const modul = await import("pptxgenjs");
      const PptxGenJS = modul.default;
      const pptx = new PptxGenJS();
      pptx.defineLayout({ name: "WIDE", width: 13.33, height: 7.5 });
      pptx.layout = "WIDE";
      pptx.author = namaGuru || "SIADIKK Ajar";
      pptx.title = deck.judul || `Slide ${formData.mataPelajaran}`;

      const BIRU = "1D4ED8";
      const BIRU_TUA = "0F294A";
      const EMAS = "F59E0B";
      const ABU = "475569";

      // ===== Slide pembuka =====
      const s0 = pptx.addSlide();
      s0.background = { color: BIRU_TUA };
      s0.addShape(pptx.ShapeType.rect, {
        x: 0, y: 4.7, w: 13.33, h: 0.14, fill: { color: EMAS },
      });
      s0.addText(deck.judul || `${formData.mataPelajaran} — ${formData.materiPokok}`, {
        x: 0.7, y: 1.9, w: 11.9, h: 1.8, align: "center",
        fontSize: 34, bold: true, color: "FFFFFF",
      });
      s0.addText(
        `${formData.mataPelajaran} • ${formData.kelas} (Fase ${formData.fase})` +
          (formData.materiPokok ? `\nMateri: ${formData.materiPokok}` : "") +
          (namaGuru ? `\n${namaGuru}` : ""),
        {
          x: 0.7, y: 3.75, w: 11.9, h: 0.9, align: "center",
          fontSize: 14, color: "93C5FD", lineSpacingMultiple: 1.2,
        }
      );

      // ===== Slide isi =====
      deck.slide.forEach((s, i) => {
        const sl = pptx.addSlide();
        sl.background = { color: "FFFFFF" };
        sl.addShape(pptx.ShapeType.rect, {
          x: 0, y: 0, w: 13.33, h: 1.06, fill: { color: BIRU },
        });
        sl.addShape(pptx.ShapeType.rect, {
          x: 0, y: 1.06, w: 13.33, h: 0.08, fill: { color: EMAS },
        });
        sl.addText(s.judul, {
          x: 0.6, y: 0.16, w: 11.9, h: 0.75,
          fontSize: 24, bold: true, color: "FFFFFF", valign: "middle",
        });
        if (s.butir.length) {
          sl.addText(
            s.butir.map((b) => ({ text: b, options: { bullet: { characterCode: "2022" } } })),
            {
              x: 0.85, y: 1.6, w: 11.6, h: 5.0,
              fontSize: 17, color: ABU, lineSpacingMultiple: 1.35, valign: "top",
            }
          );
        }
        sl.addText(`${i + 2}`, {
          x: 12.45, y: 7.0, w: 0.7, h: 0.35, fontSize: 11, color: "94A3B8", align: "right",
        });
      });

      // ===== Slide penutup =====
      const sn = pptx.addSlide();
      sn.background = { color: BIRU_TUA };
      sn.addText("Terima kasih — sampai jumpa di pembelajaran berikutnya!", {
        x: 0.7, y: 2.9, w: 11.9, h: 1.0, align: "center",
        fontSize: 24, bold: true, color: "FFFFFF",
      });
      sn.addText(`${formData.mataPelajaran} • ${formData.kelas}`, {
        x: 0.7, y: 4.0, w: 11.9, h: 0.5, align: "center", fontSize: 14, color: "93C5FD",
      });

      await pptx.writeFile({ fileName: namaBerkasAman(`slide-${formData.materiPokok || formData.mataPelajaran}`, "pptx") });
      setInfo("PPTX terunduh — buka di PowerPoint/Google Slides/Canva, siap dipresentasikan.");
    } catch (err) {
      setError(err instanceof Error ? `Gagal membuat PPTX: ${err.message}` : "Gagal membuat PPTX.");
    } finally {
      setMengekspor(false);
    }
  };

  const pratinjau = deck.slide.slice(0, 6);

  return (
    <div>
      {/* ===== KONTROL ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Slide Presentasi</h3>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-[11px] font-bold text-blue-800">
            outline AI • ekspor PPTX tema biru siadikk
          </span>
        </div>

        <input
          className={`${WADAH} no-print mt-3 font-bold`}
          value={deck.judul}
          placeholder="Judul presentasi — mis. Energi dan Perubahannya"
          onChange={(e) => patch({ judul: e.target.value })}
        />

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSusun}
            disabled={menyusun}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {menyusun ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {menyusun ? "Menyusun Outline..." : "Susun Outline dengan AI"}
          </button>
          <button
            type="button"
            onClick={() =>
              patch({ slide: [...deck.slide, { judul: "", butir: ["", "", ""] }] })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <PlusCircle size={14} /> Tambah Slide Manual
          </button>
          <button
            type="button"
            onClick={handleUnduhPptx}
            disabled={mengekspor || deck.slide.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
          >
            {mengekspor ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            {mengekspor ? "Membuat PPTX..." : "Unduh PPTX"}
          </button>
          <span className="text-[11px] font-semibold text-slate-400">{deck.slide.length} slide</span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Hybrid — AI menyusun outline 8–12 slide dari materi (perlu kunci Gemini di Pengaturan); tanpa kunci guru bisa
          menulis outline sendiri. PPTX dihasilkan <b>langsung di browser</b> (tanpa server): tema biru siadikk, slide
          pembuka + isi + penutup, siap dibuka di PowerPoint/Google Slides.
        </p>
        {(info || error) && (
          <p className={`mt-1.5 text-[11px] font-semibold ${error ? "text-red-600" : "text-emerald-700"}`}>
            {error ?? info}
          </p>
        )}
      </div>

      {/* ===== PRATINJAU 16:9 ===== */}
      {deck.slide.length > 0 && (
        <div className="no-print mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {/* mini slide pembuka */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0f294a] shadow-sm">
            <div className="flex aspect-video flex-col justify-center px-4 text-center">
              <p className="text-[13px] font-extrabold leading-snug text-white">
                {deck.judul || `${formData.mataPelajaran} — ${formData.materiPokok}`}
              </p>
              <p className="mt-1.5 text-[9px] text-blue-300">
                {formData.mataPelajaran} • {formData.kelas}
                {namaGuru ? ` • ${namaGuru}` : ""}
              </p>
              <div className="mx-auto mt-2 h-[2px] w-16 rounded bg-amber-500"></div>
            </div>
          </div>
          {pratinjau.map((s, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="aspect-video">
                <div className="bg-[#1d4ed8] px-3 py-2">
                  <p className="truncate text-[10.5px] font-extrabold text-white">
                    {s.judul || `(tanpa judul)`}
                  </p>
                </div>
                <div className="h-[3px] w-full bg-amber-500"></div>
                <ul className="px-3 py-2 text-[9.5px] leading-relaxed text-slate-600">
                  {s.butir.filter(Boolean).slice(0, 5).map((b, bi) => (
                    <li key={bi} className="flex gap-1.5">
                      <span className="text-[#1d4ed8]">•</span>
                      <span className="line-clamp-2">{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ===== EDITOR OUTLINE ===== */}
      <div className="no-print space-y-3">
        {deck.slide.map((s, i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1d4ed8] text-[11px] font-extrabold text-white">
                {i + 1}
              </span>
              <input
                className={`${WADAH} flex-1 font-bold`}
                value={s.judul}
                placeholder="Judul slide…"
                onChange={(e) => ubahSlide(i, e.target.value, s.butir)}
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => pindah(i, -1)}
                  disabled={i === 0}
                  className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                  title="Naikkan slide"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => pindah(i, 1)}
                  disabled={i === deck.slide.length - 1}
                  className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                  title="Turunkan slide"
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => patch({ slide: deck.slide.filter((_, idx) => idx !== i) })}
                  className="rounded-md border border-red-200 p-1.5 text-red-500 hover:bg-red-50"
                  title="Hapus slide"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <textarea
              rows={Math.max(3, s.butir.length + 1)}
              className={`${WADAH} mt-2 resize-y text-[11pt] leading-relaxed`}
              value={s.butir.join("\n")}
              placeholder="Butir konten — satu baris satu butir"
              onChange={(e) =>
                ubahSlide(
                  i,
                  s.judul,
                  e.target.value.split("\n").slice(0, 8)
                )
              }
            />
          </div>
        ))}
        {deck.slide.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white px-8 py-12 text-center">
            <p className="text-base font-bold text-slate-600">Outline slide masih kosong</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Klik <b>Susun Outline dengan AI</b> (perlu kunci Gemini) atau <b>Tambah Slide Manual</b> — lalu{" "}
              <b>Unduh PPTX</b>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

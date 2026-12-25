"use client";

// ============================================================
// SIADIKK Ajar — Panel Pratinjau (Tab 2)
// Kanvas pratinjau dokumen rasio kertas F4 (215mm x 330mm),
// navigasi lompat cepat antar bagian, dan Floating Action Bar
// (Unduh Word — Cetak PDF — Bagikan). Kerangka dokumen terisi
// otomatis dari formulir sebelum AI dijalankan.
// ============================================================

export type PaperSize = "F4" | "A4";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Printer, Share2, FileText, LayoutTemplate, BookOpen, ImageIcon, Loader2, ClipboardCheck, Presentation, Compass, HeartHandshake, GraduationCap } from "lucide-react";
import type { GeneratedModul, ImageSlot, KaihData, KokurikulerData, LembarAsesmenData, ModulAjarFormState, RangkumanData, SchoolProfile, SlideDeckData, SoalBergambar, SampulMode } from "@/types/modul-ajar";
import type { ModulAjarCoverData } from "@/components/ModulAjarCover";

import ModulAjarCover from "@/components/ModulAjarCover";
import SampulAnimePanel from "@/components/SampulAnimePanel";
import ModulAjarPreview from "@/components/ModulAjarPreview";
import KerangkaDokumen from "@/components/KerangkaDokumen";
import SoalBergambarPanel from "@/components/SoalBergambarPanel";
import LampiranLKPD from "@/components/LampiranLKPD";
import AsesmenPanel from "@/components/AsesmenPanel";
import SlidePanel from "@/components/SlidePanel";
import KokurikulerPanel from "@/components/KokurikulerPanel";
import KaihPanel from "@/components/KaihPanel";
import RangkumanPanel from "@/components/RangkumanPanel";

export type DocTab = "sampul" | "isi" | "rangkuman" | "soal" | "asesmen" | "kokurikuler" | "kaih" | "slide" | "lkpd";

interface PreviewPanelProps {
  formData: ModulAjarFormState;
  profil: SchoolProfile | null;
  coverData: ModulAjarCoverData;
  /** Pilihan guru: sampul resmi (default) atau sampul anime AI */
  sampulMode?: SampulMode;
  onSampulModeChange?: (m: SampulMode) => void;
  generated: GeneratedModul | null;
  images: ImageSlot;
  /** Lembar asesmen draf (tab Asesmen) — hybrid, tidak butuh modul ter-generate */
  asesmen: LembarAsesmenData;
  onAsesmenChange: (data: LembarAsesmenData) => void;
  /** Deck slide draf (tab Slide) — hybrid, tidak butuh modul ter-generate */
  slideDeck: SlideDeckData;
  onSlideDeckChange: (deck: SlideDeckData) => void;
  /** Modul kokurikuler P5 (tab Kokurikuler) — hybrid */
  kokurikuler: KokurikulerData;
  onKokurikulerChange: (data: KokurikulerData) => void;
  /** Jurnal KAIH (tab KAIH) — hybrid */
  kaih: KaihData;
  onKaihChange: (data: KaihData) => void;
  /** Rangkuman materi + gambar + tautan (tab Rangkuman) — hybrid */
  rangkuman: RangkumanData;
  onRangkumanChange: (data: RangkumanData) => void;
  paperSize: PaperSize;
  generating: boolean;
  docTab: DocTab;
  onDocTabChange: (t: DocTab) => void;
  onEditText: (path: string, value: string) => void;
  onImageChange: (slot: keyof ImageSlot, dataUrl?: string) => void;
  onSoalBergambarChange: (list: SoalBergambar[]) => void;
  onDownloadDocx: () => void;
  onPrint: () => void;
  onShare: () => void;
}

/** Lebar kertas F4 dalam px CSS (215mm ≈ 813px @96dpi) */
const LEBAR_KERTAS_PX = 820;

/** Pembungkus skala: kanvas 215mm lebar diskalakan mengikuti lebar panel */
function KertasSkala({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [tinggi, setTinggi] = useState(1100);

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    const ukur = () => {
      const lebar = wrap.clientWidth;
      if (lebar > 0) setScale(Math.min(1.05, Math.max(0.3, (lebar - 24) / LEBAR_KERTAS_PX)));
      setTinggi(inner.offsetHeight || 1100);
    };
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="w-full">
      <div
        className="kertas-scala-outer mx-auto"
        style={{ width: LEBAR_KERTAS_PX * scale, height: tinggi * scale }}
      >
        <div
          ref={innerRef}
          className="kertas-scala-inner"
          style={{ width: LEBAR_KERTAS_PX, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function PlaceholderBelumAda({ judul }: { judul: string }) {
  return (
    <div className="mx-auto mt-10 w-[820px] max-w-full rounded-2xl border-2 border-dashed border-slate-300 bg-white px-8 py-16 text-center shadow-sm">
      <FileText size={40} className="mx-auto text-slate-300" />
      <p className="mt-4 text-base font-bold text-slate-600">{judul}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">
        Jalankan tombol <b>Buat Perangkat Ajar</b> pada panel Susun (atau tab Susun di ponsel) — bagian ini akan terisi otomatis oleh AI.
      </p>
    </div>
  );
}

const TAB_DOKUMEN: { id: DocTab; label: string; icon: React.ElementType }[] = [
  { id: "sampul", label: "Sampul", icon: LayoutTemplate },
  { id: "isi", label: "Isi Modul", icon: FileText },
  { id: "rangkuman", label: "Rangkuman", icon: BookOpen },
  { id: "soal", label: "Soal", icon: ImageIcon },
  { id: "asesmen", label: "Asesmen", icon: ClipboardCheck },
  { id: "kokurikuler", label: "Kokurikuler", icon: Compass },
  { id: "kaih", label: "KAIH", icon: HeartHandshake },
  { id: "slide", label: "Slide", icon: Presentation },
  { id: "lkpd", label: "LKPD", icon: GraduationCap },
];

const TUJUAN_LOMPAT: { label: string; tab: DocTab; target: string }[] = [
  { label: "Identitas", tab: "isi", target: "doc-identitas" },
  { label: "Langkah Kegiatan", tab: "isi", target: "doc-kegiatan" },
  { label: "Penilaian", tab: "isi", target: "doc-asesmen" },
  { label: "Lembar Kerja", tab: "lkpd", target: "doc-lkpd" },
];

export default function PreviewPanel({
  formData,
  profil,
  coverData,
  sampulMode,
  onSampulModeChange,
  generated,
  images,
  asesmen,
  onAsesmenChange,
  slideDeck,
  onSlideDeckChange,
  kokurikuler,
  onKokurikulerChange,
  kaih,
  onKaihChange,
  rangkuman,
  onRangkumanChange,
  paperSize,
  generating,
  docTab,
  onDocTabChange,
  onEditText,
  onImageChange,
  onSoalBergambarChange,
  onDownloadDocx,
  onPrint,
  onShare,
}: PreviewPanelProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [lompatAktif, setLompatAktif] = useState<string>("");

  const jumpTo = useCallback(
    (tab: DocTab, target: string) => {
      const pindah = () => {
        const el = document.getElementById(target);
        if (el && canvasRef.current) {
          const atas = el.getBoundingClientRect().top - canvasRef.current.getBoundingClientRect().top - 12;
          canvasRef.current.scrollTo({ top: Math.max(0, atas), behavior: "smooth" });
        }
      };
      if (docTab !== tab) {
        onDocTabChange(tab);
        setLompatAktif(target);
        window.setTimeout(pindah, 180);
      } else {
        setLompatAktif(target);
        pindah();
      }
      window.setTimeout(() => setLompatAktif(""), 2400);
    },
    [docTab, onDocTabChange]
  );

  const modeSampul: SampulMode = sampulMode ?? "biasa";

  return (
    <div className="doc-panel relative flex h-full flex-col bg-kanvas">
      {/* ===== BILAH ATAS: sub-tab dokumen + navigasi lompat ===== */}
      <div className="no-print z-20 flex-none border-b border-garis bg-white/95 px-3 py-2.5 backdrop-blur">
        <div className="flex items-center gap-3">
          {/* 9 sub-tab — baris pill yang bisa digulir di layar sempit */}
          <div className="flex max-w-full flex-1 gap-1.5 overflow-x-auto pb-0.5">
            {TAB_DOKUMEN.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onDocTabChange(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-extrabold transition ${
                  docTab === id
                    ? "bg-utama text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-utama/60 hover:text-utama"
                }`}
              >
                <Icon size={14} className={docTab === id ? "text-white" : "text-slate-400"} />
                {label}
              </button>
            ))}
          </div>
          <span className="hidden text-[11px] font-semibold text-slate-400 lg:block">
            Kertas {paperSize === "A4" ? "A4 (210×297mm)" : "F4 (215×330mm)"} — klik teks di dokumen untuk mengedit
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-slate-400">Lompat:</span>
          {TUJUAN_LOMPAT.map(({ label, tab, target }) => (
            <button
              key={target}
              type="button"
              onClick={() => jumpTo(tab, target)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
                lompatAktif === target
                  ? "border-utama bg-utama text-white"
                  : "border-garis bg-white text-slate-600 hover:border-utama hover:text-utama"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ===== KANVAS KERTAS (scroll mandiri) ===== */}
      <div ref={canvasRef} className="doc-canvas scroll-mandiri min-h-0 flex-1 pb-24">
        {generating && (
          <div className="no-print sticky top-2 z-30 mx-auto flex w-fit items-center gap-2.5 rounded-full border border-utama/30 bg-white px-5 py-2.5 shadow-lg">
            <Loader2 size={16} className="animate-spin text-utama" />
            <span className="text-xs font-bold text-utama-tua">
              AI sedang menyusun komponen: CP, TP, Langkah Kegiatan, Asesmen, LKPD...
            </span>
          </div>
        )}

        {/* Sampul F4 — pilihan guru: sampul resmi atau sampul anime AI */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "sampul"}>
          <div className={`doc-inner ${docTab === "sampul" ? "" : "hidden"}`}>
            <KertasSkala>
              {modeSampul === "anime" ? (
                <SampulAnimePanel
                  formData={formData}
                  gambar={images.sampulAnime}
                  promptTersimpan={images.sampulAnimePrompt}
                  onChangeGambar={(url) => onImageChange("sampulAnime", url)}
                  onChangePrompt={(teks) => onImageChange("sampulAnimePrompt", teks)}
                />
              ) : (
                <ModulAjarCover data={coverData} showControls />
              )}
            </KertasSkala>
            {onSampulModeChange && (
              <div className="no-print mt-4 flex justify-center">
                <div className="inline-flex rounded-xl border border-garis bg-white p-1 shadow-sm">
                  <button
                    type="button"
                    onClick={() => onSampulModeChange("biasa")}
                    className={`rounded-lg px-4 py-2 text-xs font-extrabold transition ${
                      modeSampul !== "anime" ? "bg-utama text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Sampul Resmi (Biasa)
                  </button>
                  <button
                    type="button"
                    onClick={() => onSampulModeChange("anime")}
                    className={`rounded-lg px-4 py-2 text-xs font-extrabold transition ${
                      modeSampul === "anime" ? "bg-utama text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Sampul Anime AI
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Isi Modul Ajar — penuh bila sudah dibuat AI, kerangka bila belum */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "isi"}>
          <div className={`doc-inner ${docTab === "isi" ? "" : "hidden"}`}>
            <KertasSkala>
              {generated ? (
                <ModulAjarPreview
                  formData={formData}
                  profil={profil}
                  data={generated}
                  images={images}
                  onImageChange={onImageChange}
                  onEditText={onEditText}
                />
              ) : (
                <KerangkaDokumen formData={formData} profil={profil} />
              )}
            </KertasSkala>
          </div>
        </div>

        {/* Rangkuman Materi — hybrid, tidak butuh modul ter-generate */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "rangkuman"}>
          <div className={`doc-inner ${docTab === "rangkuman" ? "" : "hidden"}`}>
            <RangkumanPanel formData={formData} data={rangkuman} onChange={onRangkumanChange} />
          </div>
        </div>

        {/* Bank Soal Bergambar */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "soal"}>
          <div className={`doc-inner ${docTab === "soal" ? "" : "hidden"}`}>
            {generated ? (
              <SoalBergambarPanel formData={formData} soal={generated.soalBergambar ?? []} onChange={onSoalBergambarChange} />
            ) : (
              <PlaceholderBelumAda judul="Bank Soal Bergambar belum tersedia" />
            )}
          </div>
        </div>

        {/* Lembar Asesmen — hybrid, tidak butuh modul ter-generate */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "asesmen"}>
          <div className={`doc-inner ${docTab === "asesmen" ? "" : "hidden"}`}>
            <AsesmenPanel formData={formData} data={asesmen} onChange={onAsesmenChange} />
          </div>
        </div>

        {/* Modul Kokurikuler P5 — hybrid, tidak butuh modul ter-generate */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "kokurikuler"}>
          <div className={`doc-inner ${docTab === "kokurikuler" ? "" : "hidden"}`}>
            <KokurikulerPanel formData={formData} profil={profil} data={kokurikuler} onChange={onKokurikulerChange} />
          </div>
        </div>

        {/* Jurnal KAIH 7 Kebiasaan Anak Indonesia Hebat — hybrid */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "kaih"}>
          <div className={`doc-inner ${docTab === "kaih" ? "" : "hidden"}`}>
            <KaihPanel formData={formData} data={kaih} onChange={onKaihChange} />
          </div>
        </div>

        {/* Slide Presentasi — hybrid, tidak butuh modul ter-generate */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "slide"}>
          <div className={`doc-inner ${docTab === "slide" ? "" : "hidden"}`}>
            <SlidePanel
              formData={formData}
              deck={slideDeck}
              onChange={onSlideDeckChange}
              namaGuru={profil?.namaGuru ?? undefined}
            />
          </div>
        </div>

        {/* LKPD & Lampiran */}
        <div className="doc-wrap px-3 py-4" data-active={docTab === "lkpd"}>
          <div className={`doc-inner ${docTab === "lkpd" ? "" : "hidden"}`}>
            {generated ? (
              <div id="doc-lkpd">
                <LampiranLKPD
                  formData={formData}
                  profil={profil}
                  data={generated}
                  images={images}
                  onImageChange={onImageChange}
                  onEditText={onEditText}
                />
              </div>
            ) : (
              <PlaceholderBelumAda judul="LKPD & Lampiran belum tersedia" />
            )}
          </div>
        </div>
      </div>

      {/* ===== FLOATING ACTION BAR ===== */}
      <div className="no-print pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-3 pb-[env(safe-area-inset-bottom)]">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-garis bg-white/95 p-1.5 shadow-xl backdrop-blur">
          <button
            type="button"
            onClick={onDownloadDocx}
            disabled={!generated}
            title="Unduh berkas Word (.docx)"
            className="flex items-center gap-1.5 rounded-full bg-aksi px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-aksi-tua active:scale-95 disabled:opacity-40"
          >
            <Download size={15} /> <span className="hidden sm:inline">Unduh Word</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            disabled={!generated && docTab === "soal"}
            title="Cetak / simpan sebagai PDF"
            className="flex items-center gap-1.5 rounded-full border border-utama/40 bg-white px-4 py-2.5 text-xs font-extrabold text-utama transition hover:bg-utama-muda active:scale-95"
          >
            <Printer size={15} /> <span className="hidden sm:inline">Cetak PDF</span>
          </button>
          <button
            type="button"
            onClick={onShare}
            title="Salin / bagikan lewat aplikasi pesan"
            className="flex items-center gap-1.5 rounded-full border border-garis bg-white px-4 py-2.5 text-xs font-extrabold text-slate-600 transition hover:bg-slate-50 active:scale-95"
          >
            <Share2 size={15} /> <span className="hidden sm:inline">Bagikan</span>
          </button>
        </div>
      </div>
    </div>
  );
}

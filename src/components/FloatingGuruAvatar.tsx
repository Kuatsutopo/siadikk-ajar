"use client";

// ============================================================
// SIADIKK Ajar — Karakter Kartun Ibu Guru Berseragam Batik PGRI
// Melayang, terhubung langsung ke status Asisten Suara:
//   • Mulut lip-sync + tangan memberi arahan saat isSpeaking
//   • Cincin hijau toska (#0F766E) berdenyut + balon percakapan
//   • Kedip mata berkala tiap 3,6 detik
//   • Draggable lintas perangkat (Pointer Events + touch-action:none)
//   • Ketuk singkat = menu mini (Panduan / Ulangi / Bisu-Aktif);
//     geser = pindah posisi; auto-flip arah tangan menghadap tengah
//   • Tombol × menyembunyikan ke pojok; tombol kecil memunculkan
// Tidak menyentuh logika formulir maupun struktur halaman.
// ============================================================

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { History, Megaphone, Volume2, VolumeX, X } from "lucide-react";
import {
  ambilStatusSuara,
  langgananStatusSuara,
  ulangiTerakhir,
  type StatusSuara,
} from "@/lib/asisten-suara";

interface Props {
  /** status bisu dari useAsistenSuara (satu sumber kebenaran dengan header) */
  muted: boolean;
  /** kontrol suara yang sudah ada di halaman (tombol header) */
  onToggleMute: () => void;
  /** panduan suara yang sudah ada di halaman (tombol megafon) */
  onPanduan: () => void;
}

const STATUS_SERVER: StatusSuara = { isSpeaking: false, teks: "", mentah: "" };

/** Ikat posisi agar karakter tidak pernah keluar dari layar (100dvw x 100dvh). */
function jepitLayar(x: number, y: number, ukuran: number): { x: number; y: number } {
  const m = 6;
  const maksX = Math.max(window.innerWidth - ukuran - m, m);
  const maksY = Math.max(window.innerHeight - ukuran - m, m);
  return {
    x: Math.min(Math.max(x, m), maksX),
    y: Math.min(Math.max(y, m), maksY),
  };
}

export default function FloatingGuruAvatar({ muted, onToggleMute, onPanduan }: Props) {
  // ---------- status suara (satu sumber: lib/asisten-suara) ----------
  const status = useSyncExternalStore(langgananStatusSuara, ambilStatusSuara, () => STATUS_SERVER);
  const berbicara = status.isSpeaking;

  // ---------- posisi melayang ----------
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [ukuran, setUkuran] = useState(88); // 88px HP, 104px laptop
  const [sisiKiri, setSisiKiri] = useState(false); // avatar di separuh kiri layar?
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const [sembunyi, setSembunyi] = useState(false);
  const [bubbleTampil, setBubbleTampil] = useState(false);

  const akarRef = useRef<HTMLDivElement | null>(null);
  const bingkaiRef = useRef<HTMLDivElement | null>(null);
  const seret = useRef({ aktif: false, pindah: false, dx: 0, dy: 0 });

  // Inisialisasi + penyesuaian saat layar berubah (rotasi HP, resize jendela)
  useEffect(() => {
    const ukur = () => {
      const u = window.innerWidth >= 768 ? 104 : 88;
      setUkuran(u);
      setPos((p) => {
        if (!p) {
          // Default: kanan 16px, atas 96px dari bawah — bebas tabbar HP & tombol ekspor
          return { x: window.innerWidth - u - 16, y: window.innerHeight - 96 - u };
        }
        return jepitLayar(p.x, p.y, u);
      });
    };
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, []);

  // Auto-flip: avatar melewati titik tengah layar → tangan menunjuk ke tengah
  useEffect(() => {
    if (!pos) return;
    setSisiKiri(pos.x + ukuran / 2 < window.innerWidth / 2);
  }, [pos, ukuran]);

  // Balon tampil saat berbicara, menggantung sebentar agar selesai dibaca
  useEffect(() => {
    if (berbicara) {
      setBubbleTampil(true);
      return;
    }
    const t = window.setTimeout(() => setBubbleTampil(false), 1800);
    return () => window.clearTimeout(t);
  }, [berbicara]);

  // Ketuk di luar karakter → tutup menu mini
  useEffect(() => {
    if (!menuTerbuka) return;
    const tutup = (e: PointerEvent) => {
      if (akarRef.current && e.target instanceof Node && akarRef.current.contains(e.target)) return;
      setMenuTerbuka(false);
    };
    document.addEventListener("pointerdown", tutup, true);
    return () => document.removeEventListener("pointerdown", tutup, true);
  }, [menuTerbuka]);

  // ---------- gestur: geser (drag) vs ketuk (tap) ----------
  const mulaiSeret = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pos) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try {
      bingkaiRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* peramban lama — lanjut tanpa capture */
    }
    seret.current = { aktif: true, pindah: false, dx: e.clientX - pos.x, dy: e.clientY - pos.y };
  };

  const saatGerak = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = seret.current;
    if (!s.aktif || !pos) return;
    const nx = e.clientX - s.dx;
    const ny = e.clientY - s.dy;
    if (!s.pindah) {
      // ambang 5px membedakan gestur geser dari ketuk singkat
      if (Math.abs(nx - pos.x) < 5 && Math.abs(ny - pos.y) < 5) return;
      s.pindah = true;
      setMenuTerbuka(false);
    }
    setPos(jepitLayar(nx, ny, ukuran));
  };

  const akhirSeret = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = seret.current;
    if (!s.aktif) return;
    s.aktif = false;
    try {
      bingkaiRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* abaikan */
    }
    if (!s.pindah) setMenuTerbuka((v) => !v); // ketuk singkat → menu mini
  };

  // ---------- CSS animasi karakter ----------
  const css = `
    @keyframes guru-kedip {
      0%, 91%, 100% { transform: scaleY(1); }
      93.5%, 96.5% { transform: scaleY(0.08); }
    }
    .guru-mata {
      transform-box: fill-box;
      transform-origin: center;
      animation: guru-kedip 3.6s ease-in-out infinite;
    }
    @keyframes guru-bicara {
      0% { transform: scaleY(0.45); }
      30% { transform: scaleY(1); }
      55% { transform: scaleY(0.5); }
      80% { transform: scaleY(0.92); }
      100% { transform: scaleY(0.45); }
    }
    .guru-mulut-bicara {
      transform-box: fill-box;
      transform-origin: 50% 10%;
      animation: guru-bicara 0.3s ease-in-out infinite;
    }
    @keyframes guru-ayun {
      0%, 100% { transform: rotate(-6deg); }
      50% { transform: rotate(8deg); }
    }
    .guru-tangan-gerak {
      transform-box: view-box;
      transform-origin: 86px 96px; /* poros rotasi di bahu */
      animation: guru-ayun 1.4s ease-in-out infinite;
    }
    @keyframes guru-cincin {
      0% { box-shadow: 0 0 0 0 rgba(15, 118, 110, 0.45); }
      75% { box-shadow: 0 0 0 16px rgba(15, 118, 110, 0); }
      100% { box-shadow: 0 0 0 0 rgba(15, 118, 110, 0); }
    }
    .guru-cincin { animation: guru-cincin 1.6s ease-out infinite; }
    @keyframes guru-pop {
      from { transform: scale(0.55); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .guru-pop { animation: guru-pop 0.22s ease-out both; }
    @media (prefers-reduced-motion: reduce) {
      .guru-mata, .guru-mulut-bicara, .guru-tangan-gerak, .guru-cincin, .guru-pop { animation: none !important; }
    }
    @media print {
      .guru-tetap { display: none !important; }
    }
  `;

  // ---------- mode sembunyi: tombol kecil di pojok untuk memunculkan kembali ----------
  if (sembunyi) {
    return (
      <button
        type="button"
        onClick={() => setSembunyi(false)}
        style={{ right: 16, bottom: 96, width: 46, height: 46 }}
        className="guru-tetap no-print guru-pop fixed z-40 flex items-center justify-center rounded-full border border-slate-200 bg-white shadow-lg ring-1 ring-teal-100 transition hover:bg-teal-50"
        aria-label="Tampilkan kembali Ibu Guru asisten suara"
        title="Tampilkan kembali Ibu Guru"
      >
        <IbuGuruSVG ukuran={36} berbicara={false} sisiKiri={false} />
      </button>
    );
  }

  if (!pos) return null;

  const teksBalon = status.teks.trim();
  const balonMuncul = bubbleTampil && teksBalon.length > 0;
  const menuDariAtas = pos.y > 150; // cukup ruang di atas? menu di atas, jika tidak di bawah

  return (
    <div
      ref={akarRef}
      className="guru-tetap no-print fixed z-40 select-none"
      style={{ left: pos.x, top: pos.y, width: ukuran, height: ukuran }}
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {/* ===== BALON PERCAKAPAN — kalimat yang sedang dibacakan ===== */}
      <div
        aria-live="polite"
        className={`pointer-events-none absolute z-10 transition-all duration-300 ${
          balonMuncul ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"
        }`}
        style={
          sisiKiri
            ? { left: ukuran + 12, top: -4, width: "max-content", maxWidth: "min(250px, 62vw)" }
            : { right: ukuran + 12, top: -4, width: "max-content", maxWidth: "min(250px, 62vw)" }
        }
      >
        <div className="relative rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12px] font-medium leading-relaxed text-slate-700 shadow-lg">
          <span className="line-clamp-5">{teksBalon}</span>
          <span
            className={`absolute top-7 h-3 w-3 rotate-45 bg-white ${
              sisiKiri ? "-left-1 border-b border-l border-slate-200" : "-right-1 border-r border-t border-slate-200"
            }`}
          />
        </div>
      </div>

      {/* ===== MENU MINI (ketuk singkat) ===== */}
      {menuTerbuka && (
        <div
          className="guru-pop absolute z-30 w-56"
          style={
            menuDariAtas
              ? { bottom: ukuran + 12, left: sisiKiri ? 0 : undefined, right: sisiKiri ? undefined : 0 }
              : { top: ukuran + 12, left: sisiKiri ? 0 : undefined, right: sisiKiri ? undefined : 0 }
          }
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Menu Ibu Guru
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setMenuTerbuka(false);
                onPanduan();
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[12.5px] font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-800"
            >
              <Megaphone size={15} className="shrink-0 text-teal-700" /> Putar Panduan
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setMenuTerbuka(false);
                ulangiTerakhir();
              }}
              disabled={!status.mentah || muted}
              title={!status.mentah ? "Belum ada pesan" : muted ? "Aktifkan suara terlebih dahulu" : "Baca ulang pesan terakhir"}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[12.5px] font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
            >
              <History size={15} className="shrink-0 text-teal-700" /> Ulangi Pesan Terakhir
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setMenuTerbuka(false);
                onToggleMute();
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[12.5px] font-semibold text-slate-700 transition hover:bg-teal-50 hover:text-teal-800"
            >
              {muted ? (
                <Volume2 size={15} className="shrink-0 text-teal-700" />
              ) : (
                <VolumeX size={15} className="shrink-0 text-amber-500" />
              )}
              {muted ? "Aktifkan Suara" : "Matikan Suara"}
            </button>
          </div>
        </div>
      )}

      {/* ===== BINGKAI AVATAR — draggable ===== */}
      <div
        ref={bingkaiRef}
        onPointerDown={mulaiSeret}
        onPointerMove={saatGerak}
        onPointerUp={akhirSeret}
        onPointerCancel={akhirSeret}
        role="button"
        tabIndex={0}
        aria-label="Ibu Guru asisten suara — geser untuk memindah, ketuk untuk menu"
        title="Ibu Guru asisten suara — ketuk untuk menu, geser untuk memindah"
        className="guru-akar relative h-full w-full cursor-grab touch-none rounded-full border border-slate-100 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.22)] transition-shadow active:cursor-grabbing"
        style={{ width: ukuran, height: ukuran }}
      >
        {/* Cincin hijau toska berdenyut saat berbicara */}
        {berbicara && <span className="guru-cincin pointer-events-none absolute inset-0 rounded-full" />}

        {/* Ilustrasi kartun Ibu Guru Batik PGRI */}
        <IbuGuruSVG ukuran={ukuran} berbicara={berbicara} sisiKiri={sisiKiri} />

        {/* Tombol silang mungil — sembunyikan ke pojok */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            setSembunyi(true);
            setMenuTerbuka(false);
          }}
          className="absolute -right-1 -top-1 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-700"
          aria-label="Sembunyikan karakter Ibu Guru"
          title="Sembunyikan Ibu Guru"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Ilustrasi SVG — Ibu Guru Batik PGRI (setengah badan, kartun)
// Hijab abu-abu tua, kacamata tipis, senyum hangat, seragam
// batik motif Kusuma Bangsa hitam-putih-abu, lencana PGRI emas.
// ============================================================
function IbuGuruSVG({ ukuran, berbicara, sisiKiri }: { ukuran: number; berbicara: boolean; sisiKiri: boolean }) {
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 120 120"
      style={{ overflow: "visible" }}
      role="img"
      aria-label="Kartun ibu guru berseragam batik PGRI"
    >
      <defs>
        {/* Batik PGRI — motif Kusuma Bangsa hitam-putih-abu-abu, diagonal */}
        <pattern id="batikPGRI" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#23272F" />
          <circle cx="2.5" cy="2.5" r="1.35" fill="#E7E9EE" opacity="0.85" />
          <circle cx="7.5" cy="7.5" r="1.35" fill="#9CA3AF" opacity="0.85" />
          <rect x="4.7" y="4.7" width="2.6" height="0.9" rx="0.45" fill="#CBD5E1" opacity="0.7" />
        </pattern>
      </defs>

      {/* --- Torso seragam batik --- */}
      <path d="M18,120 L18,96 Q18,80 36,78 L84,78 Q102,80 102,96 L102,120 Z" fill="url(#batikPGRI)" />
      {/* Kerah rapi berpiping putih (V) */}
      <path d="M50,88 L60,104 L70,88" fill="none" stroke="#E5E7EB" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50,88 L70,88" fill="none" stroke="#E5E7EB" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
      {/* Lencana PGRI kecil di dada kiri (kanan penonton) */}
      <g>
        <rect x="77" y="101" width="14" height="10" rx="2" fill="#FCD34D" stroke="#B45309" strokeWidth="1" />
        <circle cx="84" cy="104.3" r="1.3" fill="#B45309" />
        <path d="M80.5,108.6 L84,106.4 L87.5,108.6" fill="none" stroke="#B45309" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* --- Hijab hitam/abu-abu tua rapi --- */}
      <path
        d="M60,6 C84,6 96,24 96,44 C96,58 92,68 98,84 C101,92 98,98 92,99 L28,99 C22,98 19,92 22,84 C28,68 24,58 24,44 C24,24 36,6 60,6 Z"
        fill="#454B59"
      />
      <path d="M40,32 Q60,23 80,32" fill="none" stroke="#3A3F4D" strokeWidth="4" strokeLinecap="round" opacity="0.55" />

      {/* --- Wajah --- */}
      <ellipse cx="60" cy="46" rx="24" ry="25" fill="#F6C9A2" />
      {/* Rona pipi hangat */}
      <circle cx="42" cy="54" r="3.2" fill="#F3A68B" opacity="0.5" />
      <circle cx="78" cy="54" r="3.2" fill="#F3A68B" opacity="0.5" />

      {/* --- Mata + kedip berkala --- */}
      <g className="guru-mata">
        <circle cx="50" cy="44" r="3.3" fill="#1F2937" />
        <circle cx="51.1" cy="42.9" r="1" fill="#FFFFFF" />
      </g>
      <g className="guru-mata">
        <circle cx="70" cy="44" r="3.3" fill="#1F2937" />
        <circle cx="71.1" cy="42.9" r="1" fill="#FFFFFF" />
      </g>
      {/* Kacamata tipis */}
      <g fill="none" stroke="#334155" strokeWidth="1.3" opacity="0.9" strokeLinecap="round">
        <circle cx="50" cy="44" r="7.4" />
        <circle cx="70" cy="44" r="7.4" />
        <path d="M57.4,44 L62.6,44" />
        <path d="M42.6,43 L36.5,41" />
        <path d="M77.4,43 L83.5,41" />
      </g>
      {/* Alis lembut */}
      <path d="M45,33.5 Q50,31 55,33.5" fill="none" stroke="#4B4237" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M65,33.5 Q70,31 75,33.5" fill="none" stroke="#4B4237" strokeWidth="1.6" strokeLinecap="round" />
      {/* Hidung mungil */}
      <path d="M60,47.5 Q61.6,51 60,52.5" fill="none" stroke="#DBA173" strokeWidth="1.5" strokeLinecap="round" />

      {/* --- Mulut: senyum tenang saat diam --- */}
      <g style={{ opacity: berbicara ? 0 : 1, transition: "opacity 0.15s" }}>
        <path d="M50,57.5 Q60,65.5 70,57.5" fill="none" stroke="#8C4A2F" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      {/* --- Mulut: lip-sync saat berbicara --- */}
      <g style={{ opacity: berbicara ? 1 : 0, transition: "opacity 0.12s" }}>
        <g className={berbicara ? "guru-mulut-bicara" : undefined}>
          <ellipse cx="60" cy="60" rx="7" ry="5.4" fill="#7A2E2E" />
          <ellipse cx="60" cy="63" rx="3.6" ry="2" fill="#C96A6A" />
        </g>
      </g>

      {/* --- Tangan tenang di depan saat diam --- */}
      <g style={{ opacity: berbicara ? 0 : 1, transition: "opacity 0.2s" }}>
        <line x1="30" y1="96" x2="52" y2="108" stroke="url(#batikPGRI)" strokeWidth="13" strokeLinecap="round" />
        <circle cx="58" cy="110" r="7" fill="#F6C9A2" />
      </g>

      {/* --- Tangan memberi arahan saat berbicara (#guru-hand-gesture) --- */}
      {/* Auto-flip: cermin terhadap pusat badan (x=60) agar selalu menunjuk tengah layar */}
      <g
        id="guru-hand-gesture"
        style={{
          transformBox: "view-box",
          transformOrigin: "60px 60px",
          transform: sisiKiri ? "scaleX(-1)" : "none",
          transition: "transform 0.35s ease",
        }}
      >
        <g
          className={berbicara ? "guru-tangan-gerak" : undefined}
          style={{ opacity: berbicara ? 1 : 0, transition: "opacity 0.2s" }}
        >
          {/* lengan atas dari bahu */}
          <line x1="86" y1="96" x2="70" y2="84" stroke="url(#batikPGRI)" strokeWidth="13" strokeLinecap="round" />
          {/* lengan bawah */}
          <line x1="70" y1="84" x2="58" y2="79" stroke="url(#batikPGRI)" strokeWidth="11.5" strokeLinecap="round" />
          {/* telapak terbuka mengarah ke area kerja */}
          <g fill="#F6C9A2">
            <circle cx="46" cy="78" r="7.6" />
            <line x1="39" y1="73.5" x2="32.5" y2="71.5" stroke="#F6C9A2" strokeWidth="4" strokeLinecap="round" />
            <line x1="37.5" y1="78.5" x2="31" y2="78" stroke="#F6C9A2" strokeWidth="4" strokeLinecap="round" />
            <line x1="38.5" y1="83" x2="32.5" y2="84.5" stroke="#F6C9A2" strokeWidth="4" strokeLinecap="round" />
            <line x1="48" y1="85.5" x2="45.5" y2="90" stroke="#F6C9A2" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
}

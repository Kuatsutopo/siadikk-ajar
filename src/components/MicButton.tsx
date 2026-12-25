"use client";

// ============================================================
// SIADIKK Ajar — Tombol Mikrofon Dikte (Web Speech Recognition)
// Dikte suara Bahasa Indonesia (id-ID) untuk kolom teks formulir.
//  • Sembunyikan otomatis bila peramban tidak mendukung
//    SpeechRecognition / webkitSpeechRecognition
//  • Tekan untuk mulai mendengarkan, tekan lagi untuk berhenti
//  • Hasil sementara (interim) langsung tampil di kolom
//  • Sebelum mendengarkan, ucapan asisten dihentikan agar
//    mikrofon tidak menangkap suaranya sendiri
// ============================================================

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { ATTR_DIKTE, speechSupported, stopSpeak } from "@/lib/asisten-suara";

// ---------- tipe minimal Web Speech Recognition (aman lintas TS) ----------
interface SRAlternative {
  transcript: string;
}
interface SRResult {
  isFinal: boolean;
  readonly length: number;
  [index: number]: SRAlternative;
}
interface SRResultList {
  readonly length: number;
  [index: number]: SRResult;
}
interface SREvent extends Event {
  resultIndex: number;
  results: SRResultList;
}
interface SRErrorEvent extends Event {
  error: string;
}
interface SRLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
}
type SRCtor = new () => SRLike;

function ambilEngine(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as SRCtor | undefined;
  return Ctor ?? null;
}

interface MicButtonProps {
  /** Nilai saat ini dari kolom terkait */
  getValue: () => string;
  /** Terima nilai kolom terbaru (dasar + hasil dikte) */
  onValue: (v: string) => void;
  /** Keterangan tombol (tooltip / aria-label) */
  label?: string;
  className?: string;
}

export default function MicButton({ getValue, onValue, label = "Dikte suara Bahasa Indonesia", className = "" }: MicButtonProps) {
  const [didukung, setDidukung] = useState(false);
  const [mendengar, setMendengar] = useState(false);
  const recRef = useRef<SRLike | null>(null);
  const dasarRef = useRef("");

  useEffect(() => {
    setDidukung(Boolean(ambilEngine()));
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        /* abaikan */
      }
    };
  }, []);

  const hentikan = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      /* abaikan */
    }
  }, []);

  const mulai = useCallback(() => {
    const Ctor = ambilEngine();
    if (!Ctor) return;
    stopSpeak(); // ucapan asisten dihentikan agar tidak ikut terekam
    const rec = new Ctor();
    recRef.current = rec;
    dasarRef.current = getValue() ?? "";
    rec.lang = "id-ID";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e: SREvent) => {
      let kata = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        kata += e.results[i]?.[0]?.transcript ?? "";
      }
      kata = kata.replace(/\s+/g, " ").trim();
      if (!kata) return;
      onValue(dasarRef.current ? `${dasarRef.current} ${kata}` : kata);
    };
    rec.onerror = () => setMendengar(false);
    rec.onend = () => {
      setMendengar(false);
      recRef.current = null;
    };
    try {
      rec.start();
      setMendengar(true);
    } catch {
      setMendengar(false);
    }
  }, [getValue, onValue]);

  if (!didukung) return null; // sembunyikan otomatis bila tidak didukung

  const teks = mendengar ? `${label} — sedang mendengarkan, ketuk untuk berhenti` : label;

  return (
    <button
      type="button"
      {...{ [ATTR_DIKTE]: "" }}
      onClick={() => (mendengar ? hentikan() : mulai())}
      title={teks}
      aria-label={teks}
      aria-pressed={mendengar}
      className={`flex h-8 w-8 flex-none items-center justify-center rounded-full transition ${
        mendengar
          ? "animate-pulse bg-red-50 text-red-600 ring-2 ring-red-300"
          : "text-slate-400 hover:bg-teal-50 hover:text-utama"
      } ${className}`}
    >
      <Mic size={16} />
    </button>
  );
}

"use client";

// ============================================================
// SIADIKK Ajar — Asisten Suara Proaktif (Web Speech API, client-side)
// Karakter: perempuan Bahasa Indonesia (id-ID) yang santun, hangat,
// berintonasi ramah layaknya customer service profesional.
//
//  • Pemilihan suara berurutan:
//      1) "Google Bahasa Indonesia"  (Chrome/Android — perempuan natural)
//      2) "Damayanti"                (Safari iOS/macOS — perempuan natural)
//      3) id-ID / id dengan kata kunci Female/Perempuan/Gadis/Wanita
//  • Intonasi  : rate 0.94, pitch 1.08, volume 1.0, lang id-ID
//  • Selalu speechSynthesis.cancel() sebelum ucapan baru (anti tumpuk)
//  • Status bisu tersimpan di localStorage
//  • Daftar suara dimuat via getVoices() + event voiceschanged
//    (wajib agar Chrome/Safari membaca daftar suara penuh)
// ============================================================

import { useCallback, useEffect, useState } from "react";

/** Kunci naskah ucapan bawaan asisten */
export type NaskahSuara =
  | "welcome"
  | "panduan"
  | "kunci"
  | "topik"
  | "proses"
  | "selesai"
  | "simpan"
  | "ekspor"
  | "aktif";

/**
 * Naskah Bahasa Indonesia santun dengan tanda koma dan titik yang tepat
 * agar sistem memberi jeda napas alami (natural pacing).
 */
export const NASKAH: Record<NaskahSuara, string> = {
  welcome:
    "Halo Bapak dan Ibu Guru. Selamat datang di SIADIKK Ajar, asisten penyusun perangkat ajar dan dokumen sekolah Anda. Ada yang bisa saya bantu hari ini?",
  panduan:
    "Baik, mari saya pandu langkah mudah menyusun modul ajar. Pertama, silakan ketuk tombol Pengaturan di pojok kanan atas untuk mengisi kunci AI Gemini serta identitas sekolah. Kedua, pilih jenjang, kelas, dan tuliskan topik materi pokok. Ketiga, silakan tekan tombol Buat Perangkat Ajar di bagian bawah, dan dokumen siap Anda unduh.",
  kunci:
    "Mohon maaf Bapak atau Ibu, kunci AI Gemini belum diatur. Silakan ketuk menu pengaturan di pojok kanan atas terlebih dahulu ya.",
  topik:
    "Mohon maaf, topik atau materi pokoknya belum diisi. Silakan lengkapi terlebih dahulu sebelum membuat perangkat ajar.",
  proses:
    "Baik, mohon ditunggu sebentar ya. Saya sedang menyusun perangkat ajar terbaik untuk kelas Anda.",
  selesai:
    "Alhamdulillah, perangkat ajar sudah selesai disusun. Silakan diperiksa kembali, lalu unduh dalam format Word atau cetak ke PDF.",
  simpan: "Dokumen Anda sudah berhasil disimpan dengan aman.",
  ekspor: "Baik, berkas dokumen sedang disiapkan untuk diunduh.",
  aktif: "Suara asisten diaktifkan kembali. Silakan lanjutkan, Bapak atau Ibu Guru.",
};

/** Kunci localStorage status bisu */
const KEY_MUTE = "siadikk_voice_muted";
/** Atribut penanda tombol dikte agar sapaan tidak bergerak saat mikrofon mulai */
export const ATTR_DIKTE = "data-dikte";

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

// ---------- status bisu (persisten) ----------

export function getMuted(): boolean {
  try {
    return window.localStorage.getItem(KEY_MUTE) === "1";
  } catch {
    return false;
  }
}

export function setMutedPersist(nilai: boolean): void {
  try {
    if (nilai) window.localStorage.setItem(KEY_MUTE, "1");
    else window.localStorage.removeItem(KEY_MUTE);
  } catch {
    /* penyimpanan tidak tersedia — abaikan */
  }
}

// ---------- pemilihan suara perempuan Indonesia terbaik ----------

let suaraTerpilih: SpeechSynthesisVoice | null = null;

function ujiID(v: SpeechSynthesisVoice): boolean {
  return /^id([_-]|$)/i.test(v.lang) || /indonesia/i.test(v.name);
}

/** Urutan prioritas sesuai spesifikasi: Google → Damayanti → id+Female */
function pilihTerbaik(daftar: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  // 1) Suara yang mengandung nama "Google Bahasa Indonesia" (Chrome/Android)
  const google = daftar.find((v) => /google/i.test(v.name) && /indonesia/i.test(v.name));
  if (google) return google;
  // 2) Suara yang mengandung nama "Damayanti" (Safari iOS/macOS)
  const damayanti = daftar.find((v) => /damayanti/i.test(v.name));
  if (damayanti) return damayanti;
  // 3) Suara id-ID / id dengan kata kunci perempuan
  const perempuan = daftar.find(
    (v) => ujiID(v) && /female|perempuan|gadis|wanita/i.test(v.name)
  );
  if (perempuan) return perempuan;
  // Cadangan: suara Bahasa Indonesia apa pun (masih lebih tepat daripada default)
  return daftar.find(ujiID) ?? null;
}

function segarkanSuara(): void {
  if (!speechSupported()) return;
  try {
    const daftar = window.speechSynthesis.getVoices();
    if (!daftar.length) return;
    suaraTerpilih = pilihTerbaik(daftar);
  } catch {
    /* abaikan */
  }
}

/**
 * Muat daftar suara sejak dini + dengarkan event `voiceschanged`
 * agar daftar terbaca penuh di Chrome dan Safari.
 */
export function initVoices(): void {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  segarkanSuara();
  // Chrome memuat daftar suara secara asinkron — event voiceschanged wajib
  try {
    synth.addEventListener("voiceschanged", segarkanSuara);
  } catch {
    /* Safari lama hanya punya properti onvoiceschanged */
  }
  synth.onvoiceschanged = segarkanSuara;
  // Pemanasan ganda (quirk Chrome: getVoices pertama sering kosong)
  window.setTimeout(segarkanSuara, 250);
  window.setTimeout(segarkanSuara, 1200);
}

/**
 * Normalisasi teks khusus untuk mesin suara — TIDAK mengubah teks di layar UI.
 * Tujuan: pelafalan fasih dan alami, tidak ada singkatan yang dieja per huruf.
 */
export function normalizeSpeechText(text: string): string {
  if (!text) return "";
  let hasil = text;

  // 0) Lindungi tautan/URL agar tidak ikut diubah menjadi "atau"
  const tautan: string[] = [];
  hasil = hasil.replace(/\b(?:https?|ftp):\/\/\S+/gi, (m) => {
    tautan.push(m);
    return `\u0000${tautan.length - 1}\u0000`;
  });

  // 1) Nama aplikasi: "SIADIKK" jangan dieja "S-I-A-D-I-K-K" — baca utuh "Siadik"
  hasil = hasil.replace(/\bSIADIKK\b/gi, "Siadik");

  // 2) Singkatan teknis yang cenderung dieja aneh / per huruf
  hasil = hasil.replace(/\bBYOK\b/gi, "kunci pribadi");
  hasil = hasil.replace(/\bLKPD\b/gi, "lembar kerja peserta didik");
  hasil = hasil.replace(/\bIFP\b/gi, "papan interaktif");

  // 3) Garis miring di antara kata ("Bapak/Ibu", "Word/PDF", "SD/MI") → "atau"
  hasil = hasil.replace(/([A-Za-z])\/([A-Za-z])/g, "$1 atau $2");

  // Kembalikan tautan utuh
  hasil = hasil.replace(/\u0000(\d+)\u0000/g, (_, i) => tautan[Number(i)] ?? "");
  return hasil;
}

/** Nomor urut ucapan — tiket untuk memilah event end/error antar ucapan. */
let tiketUcapan = 0;

/**
 * Ucapkan teks dengan suara perempuan Indonesia berintonasi ramah.
 * Selalu membatalkan ucapan sebelumnya agar suara tidak bertumpuk.
 * Teks dinormalisasi lebih dulu (Siadik Ajar, "atau", singkatan dijelaskan).
 */
export function speak(text: string): void {
  if (!speechSupported() || !text) return;
  const synth = window.speechSynthesis;
  try {
    synth.cancel(); // wajib sebelum memutar ucapan baru
  } catch {
    /* abaikan */
  }
  const tiket = ++tiketUcapan;
  const teksNorm = normalizeSpeechText(text);
  const u = new SpeechSynthesisUtterance(teksNorm);
  u.lang = "id-ID";
  u.rate = 0.94; // sedikit lebih tenang dan jelas, tidak terburu-buru
  u.pitch = 1.08; // sedikit lebih lembut dan hangat khas suara perempuan
  u.volume = 1.0;
  if (!suaraTerpilih) segarkanSuara();
  if (suaraTerpilih) u.voice = suaraTerpilih;
  // Status untuk karakter Ibu Guru: akhiri saat ucapan selesai/gagal.
  // Cek tiket mencegah event `end` dari ucapan lama yang di-cancel menurunkan
  // status ucapan baru.
  u.onend = () => {
    if (tiket === tiketUcapan) siarkanStatus({ isSpeaking: false, teks: teksNorm, mentah: text });
  };
  u.onerror = () => {
    if (tiket === tiketUcapan) siarkanStatus({ isSpeaking: false, teks: teksNorm, mentah: text });
  };
  // Mulai optimistik — sebagian peramban tidak menyalakan event `start`.
  siarkanStatus({ isSpeaking: true, teks: teksNorm, mentah: text });
  try {
    synth.speak(u);
  } catch {
    siarkanStatus({ isSpeaking: false, teks: teksNorm, mentah: text });
    return;
  }
  // Jaring pengaman: status tak boleh menggantung selamanya
  // (mis. peramban gagal memicu onend/onerror).
  window.setTimeout(() => {
    if (tiket === tiketUcapan) siarkanStatus({ isSpeaking: false, teks: teksNorm, mentah: text });
  }, 45000);
}

export function stopSpeak(): void {
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* abaikan */
  }
  siarkanStatus({ isSpeaking: false, teks: statusTerakhir.teks, mentah: statusTerakhir.mentah });
}

// ---------- status berbicara (untuk karakter Ibu Guru & balon percakapan) ----------

export interface StatusSuara {
  /** true saat mesin suara sedang membacakan teks */
  isSpeaking: boolean;
  /** kalimat yang dibacakan — sudah dinormalisasi, aman tampil di balon */
  teks: string;
  /** teks asli sebelum normalisasi (dipakai fitur "ulangi pesan terakhir") */
  mentah: string;
}

const STATUS_AWAL: StatusSuara = { isSpeaking: false, teks: "", mentah: "" };
let statusTerakhir: StatusSuara = STATUS_AWAL;
const pendengarStatus = new Set<(s: StatusSuara) => void>();

function siarkanStatus(berikut: StatusSuara): void {
  statusTerakhir = berikut;
  pendengarStatus.forEach((fn) => {
    try {
      fn(berikut);
    } catch {
      /* pendengar bermasalah — jangan ganggu yang lain */
    }
  });
}

/** Referensi status terkini (stabil untuk useSyncExternalStore). */
export function ambilStatusSuara(): StatusSuara {
  return statusTerakhir;
}

/** Berlangganan perubahan status suara; mengembalikan fungsi berhenti langganan. */
export function langgananStatusSuara(fn: (s: StatusSuara) => void): () => void {
  pendengarStatus.add(fn);
  return () => {
    pendengarStatus.delete(fn);
  };
}

/**
 * Ulangi pesan terakhir yang pernah dibacakan (diabaikan saat bisu
 * atau belum ada pesan sama sekali).
 */
export function ulangiTerakhir(): boolean {
  const mentah = statusTerakhir.mentah;
  if (!mentah || getMuted()) return false;
  speak(mentah);
  return true;
}

// ---------- hook React ----------

export interface AsistenSuara {
  /** true bila asisten dalam mode bisu */
  muted: boolean;
  /** Ubah status bisu (tersimpan di localStorage) */
  toggleMute: () => void;
  /** Ucapkan naskah bawaan berdasar kunci (diabaikan saat bisu) */
  bicara: (kunci: NaskahSuara) => void;
  /** Ucapkan teks bebas (diabaikan saat bisu) */
  bicaraTeks: (teks: string) => void;
}

/**
 * Hook asisten suara aplikasi:
 *  • inisialisasi daftar suara + status bisu saat mount
 *  • sapaan selamat datang otomatis pada klik/sentuhan pertama di layar
 *    (dilewati bila bisu atau sentuhan pertama tepat pada tombol dikte)
 */
export function useAsistenSuara(): AsistenSuara {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    initVoices();
    setMuted(getMuted());
    // Sapaan otomatis pada interaksi pertama (butuh gesture pengguna di mobile)
    const handler = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(`[${ATTR_DIKTE}]`)) return; // jangan menyapa saat guru mulai mendikte
      window.setTimeout(() => {
        if (!getMuted()) speak(NASKAH.welcome);
      }, 150);
    };
    document.addEventListener("pointerdown", handler, { once: true, capture: true });
    return () => document.removeEventListener("pointerdown", handler, { capture: true });
  }, []);

  const bicara = useCallback((kunci: NaskahSuara) => {
    if (getMuted()) return;
    speak(NASKAH[kunci]);
  }, []);

  const bicaraTeks = useCallback((teks: string) => {
    if (getMuted()) return;
    speak(teks);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !getMuted();
    setMutedPersist(next);
    setMuted(next);
    if (next) {
      stopSpeak(); // langsung hening saat dibisukan
    } else {
      window.setTimeout(() => speak(NASKAH.aktif), 60);
    }
  }, []);

  return { muted, toggleMute, bicara, bicaraTeks };
}

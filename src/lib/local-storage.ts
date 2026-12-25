// ============================================================
// SIADIKK Ajar — Helper Local-First (localStorage)
// Semua data guru tersimpan di perangkat masing-masing.
// ============================================================

import type { Draft, ImageSlot, ModulAjarFormState, SchoolProfile } from "@/types/modul-ajar";

export const LS_GEMINI_KEY = "siadikk_ajar_user_gemini_key";
export const LS_SCHOOL_PROFILE = "siadikk_ajar_school_profile";
export const LS_DRAFTS = "siadikk_ajar_drafts";
export const LS_ACTIVE_DRAFT = "siadikk_ajar_active_draft";
export const LS_SYNC_KEY = "siadikk_ajar_sync_key";

export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeGet(key: string): string | null {
  try {
    if (!isBrowser()) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (!isBrowser()) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Kuota penuh / mode privat — abaikan dengan senyap
  }
}

// ---------- API Key (BYOK — tidak pernah dikirim ke server manapun) ----------
export function getStoredApiKey(): string {
  return safeGet(LS_GEMINI_KEY) ?? "";
}

export function setStoredApiKey(key: string): void {
  safeSet(LS_GEMINI_KEY, key.trim());
}

export function clearStoredApiKey(): void {
  try {
    if (!isBrowser()) return;
    window.localStorage.removeItem(LS_GEMINI_KEY);
  } catch {
    /* noop */
  }
}

// ---------- Profil Satuan Pendidikan & Penyusun ----------
export function getSchoolProfile(): SchoolProfile | null {
  const raw = safeGet(LS_SCHOOL_PROFILE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SchoolProfile;
  } catch {
    return null;
  }
}

export function setSchoolProfile(profile: SchoolProfile): void {
  safeSet(LS_SCHOOL_PROFILE, JSON.stringify(profile));
}

// ---------- Draf (Auto-Save Lokal) ----------
export function getDrafts(): Draft[] {
  const raw = safeGet(LS_DRAFTS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Draft[]) : [];
  } catch {
    return [];
  }
}

export function saveDrafts(drafts: Draft[]): void {
  safeSet(LS_DRAFTS, JSON.stringify(drafts));
}

export function upsertDraft(draft: Draft): Draft[] {
  const drafts = getDrafts();
  const idx = drafts.findIndex((d) => d.id === draft.id);
  const stamped: Draft = { ...draft, updatedAt: new Date().toISOString() };
  if (idx >= 0) drafts[idx] = stamped;
  else drafts.unshift(stamped);
  saveDrafts(drafts.slice(0, 30)); // simpan maksimal 30 draf terakhir
  return drafts;
}

export function getActiveDraftId(): string | null {
  return safeGet(LS_ACTIVE_DRAFT);
}

export function setActiveDraftId(id: string): void {
  safeSet(LS_ACTIVE_DRAFT, id);
}

export function createDraft(formData: ModulAjarFormState): Draft {
  const now = new Date().toISOString();
  return {
    id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: `${formData.mataPelajaran || "Modul"} — ${formData.materiPokok || "Tanpa Topik"}`,
    createdAt: now,
    updatedAt: now,
    formData,
    generated: null,
    images: {},
  };
}

// ---------- Validasi URL gambar (anti injeksi scheme berbahaya) ----------
// SVG data URL diizinkan: dirender via <img> (secure static mode, script tidak dieksekusi)
// dan sudah dibersihkan sanitizeSvgText() sebelum masuk.
const SAFE_IMAGE_URL_RE = /^(https:\/\/|data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)(;charset=[\w-]+)?(;base64)?,)/i;

/** Kembalikan URL hanya bila scheme-nya aman (https atau data:image); selain itu undefined. */
export function safeImageUrl(url: string | undefined | null): string | undefined {
  const t = (url ?? "").trim();
  if (!t || t.length > 2_000_000) return undefined;
  return SAFE_IMAGE_URL_RE.test(t) ? t : undefined;
}

// ---------- Kompresi ringan gambar untuk slot materi ----------
export function compressImageFile(file: File, maxDim = 1280, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak dikenali."));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function imageNameToSlot(slot: keyof ImageSlot): string {
  if (slot === "ilustrasiMateri") return "Ilustrasi / Diagram Materi";
  if (slot === "ilustrasiLKPD") return "Ilustrasi / Media pada LKPD";
  return "Dokumentasi Kegiatan Pembelajaran";
}

"use client";

// ============================================================
// SIADIKK Ajar — Pengaturan Teknis (Sheet mobile / Panel desktop)
// Memindahkan kotak kunci AI (BYOK) dan formulir profil sekolah
// dari halaman depan ke panel geser yang muncul saat tombol
// status di pojok kanan atas diketik. Indikator titik hijau
// muncul bila kunci sudah tersimpan di penyimpanan lokal.
// ============================================================

import React, { useEffect, useState } from "react";
import {
  X,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  CheckCircle2,
  XCircle,
  School,
  Upload,
  ChevronDown,
} from "lucide-react";
import { Sheet, Panel } from "konsta/react";
import type { JenisNomor, SchoolProfile } from "@/types/modul-ajar";
import { clearStoredApiKey, compressImageFile, getSchoolProfile, getStoredApiKey, isBrowser, setSchoolProfile, setStoredApiKey } from "@/lib/local-storage";
import { GEMINI_API_BASE, resolveGeminiEndpoint } from "@/lib/gemini-byok";

interface SettingsSheetProps {
  opened: boolean;
  onClose: () => void;
  onKeyChange?: (key: string) => void;
  onProfileSaved: (p: SchoolProfile) => void;
}

const NOMOR_OPTIONS: JenisNomor[] = ["NIP", "NUPTK", "NIY"];

function todayISO(): string {
  return new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

const emptyProfile = (): SchoolProfile => ({
  instansiInduk: "",
  dinasTerkait: "",
  unitWilayah: "",
  namaSekolah: "",
  namaGuru: "",
  jenisNomorGuru: "NIP",
  nomorGuru: "",
  namaKepsek: "",
  jenisNomorKepsek: "NIP",
  nomorKepsek: "",
  kotaPenetapan: "",
  tanggalDokumen: todayISO(),
  tahunPelajaran: "2025/2026",
  logoUrl: "",
});

const inputCls =
  "w-full rounded-xl border border-garis bg-white px-3 py-2.5 text-base shadow-sm outline-none focus:border-utama focus:ring-2 focus:ring-utama/20";
const labelCls = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>
        {label} {required && <span className="text-red-500">*</span>}
        {!required && <span className="font-normal normal-case text-slate-400">(opsional)</span>}
      </span>
      {children}
    </label>
  );
}

export default function SettingsSheet({ opened, onClose, onKeyChange, onProfileSaved }: SettingsSheetProps) {
  // ---------- deteksi viewport: desktop → Panel kanan, mobile → Sheet bawah ----------
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // ---------- kunci AI ----------
  const [apiKey, setApiKey] = useState("");
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  // ---------- profil sekolah ----------
  const [profile, setProfile] = useState<SchoolProfile>(emptyProfile());
  const [savedFlash, setSavedFlash] = useState(false);

  // Inisialisasi setiap kali panel dibuka
  useEffect(() => {
    if (!opened) return;
    if (isBrowser()) {
      const k = getStoredApiKey();
      setApiKey(k);
      setSaved(Boolean(k));
      const stored = getSchoolProfile();
      setProfile(stored ? { ...emptyProfile(), ...stored } : { ...emptyProfile(), tanggalDokumen: todayISO() });
    }
    setTestResult(null);
    setSavedFlash(false);
  }, [opened]);

  const simpanKey = () => {
    const trimmed = apiKey.trim();
    setStoredApiKey(trimmed);
    setSaved(Boolean(trimmed));
    setTestResult(null);
    onKeyChange?.(trimmed);
    setSavedFlash(false);
  };

  const hapusKey = () => {
    clearStoredApiKey();
    setApiKey("");
    setSaved(false);
    onKeyChange?.("");
  };

  const handleTest = async () => {
    const key = apiKey.trim();
    if (!key) {
      setTestResult({ ok: false, text: "Kunci belum diisi — tempel dulu API Key Anda." });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(`${GEMINI_API_BASE}/v1beta/models?pageSize=200`, {
        headers: { "x-goog-api-key": key },
      });
      if (!res.ok) {
        const penjelasan: Record<number, string> = {
          400: "Kunci ditolak Google (HTTP 400) — kunci tidak valid/terpotong.",
          401: "Kunci ditolak Google (HTTP 401) — kunci tidak valid atau sudah dihapus.",
          403: "Kunci ditolak Google (HTTP 403) — kunci invalid/dibatasi. Buat kunci baru di aistudio.google.com/apikey.",
          429: "Kuota tercapai (HTTP 429) — tunggu ±1 menit lalu tes ulang.",
        };
        setTestResult({ ok: false, text: penjelasan[res.status] ?? `Google menjawab HTTP ${res.status}.` });
        return;
      }
      const data = (await res.json()) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
      const jumlah = (data.models ?? []).filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent")).length;
      const resolution = await resolveGeminiEndpoint(key);
      if (resolution.verified) {
        setTestResult({
          ok: true,
          text: `Kunci VALID. ${jumlah} model di daftar — uji generate NYATA berhasil via ${resolution.endpoint.model} (API ${resolution.endpoint.version}). Silakan buat perangkat ajar.`,
        });
      } else {
        setTestResult({
          ok: false,
          text: `Kunci terbaca (${jumlah} model di daftar), tetapi semua kandidat model gagal uji generate. Solusi tercepat: buat kunci baru di aistudio.google.com/apikey, lalu tempel dan tes ulang.`,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        text: "Gagal menghubungi Google dari peramban ini — biasanya jaringan/ekstensi memblokir. Coba mode Incognito atau ganti jaringan.",
      });
    } finally {
      setTesting(false);
    }
  };

  const update = <K extends keyof SchoolProfile>(field: K, value: SchoolProfile[K]) =>
    setProfile((p) => ({ ...p, [field]: value }));

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 320, 0.9);
    update("logoUrl", dataUrl);
  };

  const simpanProfil = () => {
    setSchoolProfile(profile);
    setSavedFlash(true);
    onProfileSaved(profile);
    window.setTimeout(() => onClose(), 450);
  };

  const keyValid = saved && apiKey.trim().length >= 10;

  // ---------- isi panel ----------
  const Isi = (
    <div className="flex h-full flex-col bg-kanvas">
      {/* Header */}
      <div className="flex-none border-b border-garis bg-white px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-utama text-white">
            <School size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold text-slate-800">Pengaturan Teknis</h3>
            <p className="text-[11px] text-slate-500">Kunci AI & profil sekolah — tersimpan di perangkat ini</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Tutup pengaturan">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="scroll-mandiri min-h-0 flex-1 space-y-4 px-4 py-4">
        {/* ===== BAGIAN 1: KUNCI AI GEMINI ===== */}
        <section className="rounded-2xl border border-garis bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-utama text-white">
              <KeyRound size={16} />
            </span>
            <h4 className="text-sm font-extrabold text-slate-800">Kunci AI Gemini (BYOK)</h4>
            <span
              className={`ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                keyValid ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${keyValid ? "bg-green-500" : "bg-slate-400"}`} />
              {keyValid ? "Siap" : "Belum Diatur"}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Kunci hanya tersimpan di penyimpanan lokal peramban Anda dan dikirim langsung ke Google saat membuat dokumen — tidak pernah melewati server SIADIKK.
          </p>

          <div className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Tempel API Key Gemini di sini"
                autoComplete="off"
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showKey ? "Sembunyikan kunci" : "Tampilkan kunci"}
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={simpanKey}
              className="rounded-xl bg-utama px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-utama-tua"
            >
              Simpan Key di Perangkat
            </button>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="flex items-center gap-1.5 rounded-xl border border-utama/40 bg-white px-4 py-2.5 text-xs font-bold text-utama shadow-sm transition hover:bg-utama-muda disabled:opacity-60"
            >
              {testing ? <Loader2 size={14} className="animate-spin" /> : <FlaskConical size={14} />}
              {testing ? "Menguji..." : "Tes Kunci & Model"}
            </button>
            {saved && (
              <button
                type="button"
                onClick={hapusKey}
                className="flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-xs font-bold text-red-600 shadow-sm transition hover:bg-red-50"
              >
                <Trash2 size={14} /> Hapus
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="flex items-center gap-1 rounded-xl border border-garis bg-white px-3 py-2.5 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              Cara Dapat Key Gratis <ChevronDown size={13} className={`transition ${showGuide ? "rotate-180" : ""}`} />
            </button>
          </div>

          {showGuide && (
            <ol className="mt-3 space-y-2 rounded-xl border border-garis bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
              <li>
                <b>1.</b> Buka{" "}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-bold text-utama underline">
                  aistudio.google.com/apikey
                </a>{" "}
                dengan akun Google Anda.
              </li>
              <li>
                <b>2.</b> Klik <b>Create API key</b> → pilih proyek (atau buat baru) → salin utuh kunci yang muncul.
              </li>
              <li>
                <b>3.</b> Tempel di kolom atas, klik <b>Simpan Key di Perangkat</b>, lalu mulai membuat perangkat ajar. Kuota gratis cukup untuk puluhan modul per hari.
              </li>
            </ol>
          )}

          {testResult && (
            <div
              className={`mt-3 flex items-start gap-1.5 rounded-xl border p-2.5 text-xs font-semibold ${
                testResult.ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {testResult.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
              <span className="leading-relaxed">{testResult.text}</span>
            </div>
          )}
        </section>

        {/* ===== BAGIAN 2: PROFIL SATUAN PENDIDIKAN ===== */}
        <section className="rounded-2xl border border-garis bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-aksi text-white">
              <School size={16} />
            </span>
            <h4 className="text-sm font-extrabold text-slate-800">Profil Satuan Pendidikan &amp; Penyusun</h4>
          </div>
          <p className="mt-2 text-xs text-slate-500">Isi sekali saja — otomatis menempel pada kop surat, sampul F4, dan blok pengesahan.</p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Instansi Induk">
              <input className={inputCls} value={profile.instansiInduk ?? ""} placeholder="PEMERINTAH KABUPATEN ... / YAYASAN ..." onChange={(e) => update("instansiInduk", e.target.value)} />
            </Field>
            <Field label="Dinas Terkait">
              <input className={inputCls} value={profile.dinasTerkait ?? ""} placeholder="DINAS PENDIDIKAN / KANTOR KEMENAG" onChange={(e) => update("dinasTerkait", e.target.value)} />
            </Field>
            <Field label="Unit Wilayah">
              <input className={inputCls} value={profile.unitWilayah ?? ""} placeholder="KORWILCAM DINDIK ... (kosongkan utk SMP/SMA/Swasta)" onChange={(e) => update("unitWilayah", e.target.value)} />
            </Field>
            <Field label="Nama Satuan Pendidikan" required>
              <input className={inputCls} value={profile.namaSekolah} placeholder="SD NEGERI ... / SMP NEGERI ..." onChange={(e) => update("namaSekolah", e.target.value)} />
            </Field>
            <Field label="Nama Guru" required>
              <input className={inputCls} value={profile.namaGuru} placeholder="Nama lengkap penyusun" onChange={(e) => update("namaGuru", e.target.value)} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Jenis Nomor">
                <select className={inputCls} value={profile.jenisNomorGuru ?? "NIP"} onChange={(e) => update("jenisNomorGuru", e.target.value as JenisNomor)}>
                  {NOMOR_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </Field>
              <div className="col-span-2">
                <Field label="Nomor Guru">
                  <input className={inputCls} value={profile.nomorGuru ?? ""} placeholder="Nomor / tanda pangkat" onChange={(e) => update("nomorGuru", e.target.value)} />
                </Field>
              </div>
            </div>
            <Field label="Nama Kepala Sekolah" required>
              <input className={inputCls} value={profile.namaKepsek} placeholder="Nama lengkap kepala sekolah" onChange={(e) => update("namaKepsek", e.target.value)} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Jenis Nomor">
                <select className={inputCls} value={profile.jenisNomorKepsek ?? "NIP"} onChange={(e) => update("jenisNomorKepsek", e.target.value as JenisNomor)}>
                  {NOMOR_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </Field>
              <div className="col-span-2">
                <Field label="Nomor Kepsek">
                  <input className={inputCls} value={profile.nomorKepsek ?? ""} placeholder="Nomor / tanda pangkat" onChange={(e) => update("nomorKepsek", e.target.value)} />
                </Field>
              </div>
            </div>
            <Field label="Kota Penetapan" required>
              <input className={inputCls} value={profile.kotaPenetapan} placeholder="Kota tempat dokumen ditetapkan" onChange={(e) => update("kotaPenetapan", e.target.value)} />
            </Field>
            <Field label="Tanggal Dokumen">
              <input className={inputCls} value={profile.tanggalDokumen} onChange={(e) => update("tanggalDokumen", e.target.value)} />
            </Field>
            <Field label="Tahun Pelajaran" required>
              <input className={inputCls} value={profile.tahunPelajaran} placeholder="2025/2026" onChange={(e) => update("tahunPelajaran", e.target.value)} />
            </Field>
            <Field label="Logo Instansi / Sekolah">
              <div className="flex items-center gap-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-utama/50 bg-utama-muda/60 px-3 py-2.5 text-xs font-bold text-utama hover:bg-utama-muda">
                  <Upload size={14} /> Unggah Logo
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
                </label>
                {profile.logoUrl && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={profile.logoUrl} alt="Logo" className="h-10 w-10 rounded-lg border border-garis object-contain" />
                    <button type="button" onClick={() => update("logoUrl", "")} className="text-xs font-bold text-red-500 hover:underline">
                      Hapus
                    </button>
                  </>
                )}
              </div>
            </Field>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold text-green-600">
              {savedFlash ? "Profil tersimpan di perangkat ini." : "Baris opsional yang dikosongkan otomatis disembunyikan di kop surat."}
            </span>
            <button
              type="button"
              onClick={simpanProfil}
              disabled={!profile.namaSekolah || !profile.namaGuru}
              className="rounded-xl bg-utama px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-utama-tua disabled:cursor-not-allowed disabled:opacity-40"
            >
              Simpan Profil
            </button>
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] text-slate-400">
          Kontribusi keamanan: kunci & profil tidak pernah dikirim ke server — seluruh proses berjalan di peramban Anda.
        </p>
      </div>
    </div>
  );

  // ---------- Mobile: Sheet bawah | Desktop: Panel kanan ----------
  if (isDesktop) {
    return (
      <Panel
        side="right"
        opened={opened}
        onBackdropClick={onClose}
        className="w-[440px]! max-w-[92vw]!"
      >
        {Isi}
      </Panel>
    );
  }
  return (
    <Sheet
      opened={opened}
      onBackdropClick={onClose}
      className="rounded-t-2xl!"
      style={{ height: "88dvh" }}
    >
      {Isi}
    </Sheet>
  );
}

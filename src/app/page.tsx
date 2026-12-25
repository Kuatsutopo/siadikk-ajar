"use client";

// ============================================================
// SIADIKK Ajar — Workspace Utama (Konsta UI Cross-Platform)
//  • Mobile  (<768px) : Top Navbar + satu layar aktif + Bottom Tabbar
//    (Susun | Pratinjau | Arsip) — rasa native Android/iOS.
//  • Desktop (≥768px) : Panel kiri 420px (formulir, scroll mandiri)
//    + Panel kanan kanvas pratinjau F4 (scroll mandiri) + tombol
//    cepat Simpan / Ekspor Word / Cetak PDF di navbar.
//  • Local-first (auto-save localStorage) + Cloud Sync (Ctrl+S/Cmd+S)
// ============================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Settings, Loader2, CloudOff, CheckCircle2, AlertTriangle, X, PencilLine, FileText, Archive, Save, Download, Printer, Volume2, VolumeX, Megaphone } from "lucide-react";
import { App, Tabbar, TabbarLink, Panel } from "konsta/react";

import SusunPanel from "@/components/SusunPanel";
import PreviewPanel, { type DocTab, type PaperSize } from "@/components/PreviewPanel";
import ArsipPanel from "@/components/ArsipPanel";
import SettingsSheet from "@/components/SettingsSheet";
import FloatingGuruAvatar from "@/components/FloatingGuruAvatar";
import SiteFooter from "@/components/SiteFooter";
import { coverDataFromSources } from "@/components/ModulAjarCover";
import type { SampulMode } from "@/types/modul-ajar";

import { generateModulAjar } from "@/lib/gemini-byok";
import { normalisasiGeneratedModul } from "@/lib/normalize";
import { decryptFromSync, encryptForSync, canUseSecureCrypto } from "@/lib/sync-crypto";
import {
  compressImageFile,
  createDraft,
  getActiveDraftId,
  getDrafts,
  getSchoolProfile,
  getStoredApiKey,
  isBrowser,
  saveDrafts,
  setActiveDraftId,
  upsertDraft,
} from "@/lib/local-storage";
import { exportModulAjarToDocx } from "@/lib/export-docx";
import { useAsistenSuara } from "@/lib/asisten-suara";
import type { Draft, GeneratedModul, ImageSlot, KaihData, KokurikulerData, LembarAsesmenData, ModulAjarFormState, RangkumanData, SchoolProfile, SlideDeckData, SoalBergambar } from "@/types/modul-ajar";
import AsesmenPanel, { lembarAsesmenKosong } from "@/components/AsesmenPanel";
import SlidePanel, { slideDeckKosong } from "@/components/SlidePanel";
import KokurikulerPanel, { kokurikulerKosong } from "@/components/KokurikulerPanel";
import KaihPanel, { kaihKosong } from "@/components/KaihPanel";
import RangkumanPanel, { rangkumanKosong } from "@/components/RangkumanPanel";

type AppTab = "susun" | "pratinjau" | "arsip";
type SaveStatus = { type: "ok" | "warn" | "error"; message: string } | null;

// ---------- util edit ----------
function stripNumbering(v: string): string {
  return v.replace(/^\s*\d+\.\s*/, "");
}

function setIn<T>(obj: T, path: (string | number)[], value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  const src = obj as Record<string | number, unknown>;
  const clone = Array.isArray(obj) ? [...(obj as unknown[])] : { ...(src as object) };
  (clone as Record<string | number, unknown>)[head] = setIn(src?.[head], rest, value);
  return clone as T;
}

/** Petakan path Editable di UI ke path asli pada objek GeneratedModul */
function translateEdit(path: string, rawValue: string): { realPath: (string | number)[]; value: string } | null {
  const seg = path.split(".");
  const value = rawValue;

  // List komposit dengan prefix
  if (seg[0] === "kegiatanIntiList") {
    const idx = Number(seg[1]);
    if (seg[2] === "langkah") {
      return {
        realPath: ["kegiatanInti", idx, "langkah", Number(seg[3])],
        value: value.replace(/^[a-z]\)\s*/, "").trim(),
      };
    }
    if (seg[2] === "durasi") {
      return {
        realPath: ["kegiatanInti", idx, "durasi"],
        value: value.replace(/^[()\s]+|[()\s]+$/g, ""),
      };
    }
    if (seg[2] === "nama") {
      return { realPath: ["kegiatanInti", idx, "fase"], value };
    }
    return null;
  }
  if (seg[0] === "diferensiasiList") {
    const field = (["konten", "proses", "produk"] as const)[Number(seg[1])] ?? "konten";
    return { realPath: ["diferensiasi", field], value: value.replace(/^Diferensiasi [A-Za-z]+:\s*/, "") };
  }
  if (seg[0] === "deepLearningList") {
    const field = (["mindful", "meaningful", "joyful"] as const)[Number(seg[1])] ?? "mindful";
    return { realPath: ["deepLearning", field], value: value.replace(/^(Mindful|Meaningful|Joyful) \([^)]*\):\s*/, "") };
  }
  if (seg[0] === "diagnostik") {
    return { realPath: ["asesmenDiagnostik", seg[1], Number(seg[2])], value };
  }

  // Soal bernomor
  if (seg[0] === "soalPG" && seg[2] === "pertanyaan") {
    return { realPath: ["asesmenSumatif", "soalPG", Number(seg[1]), "pertanyaan"], value: stripNumbering(value) };
  }
  if (seg[0] === "soalUraian" && seg[2] === "pertanyaan") {
    return { realPath: ["asesmenSumatif", "soalUraian", Number(seg[1]), "pertanyaan"], value: stripNumbering(value) };
  }
  if (seg[0] === "soalUraian" && seg[2] === "kunci") {
    return { realPath: ["asesmenSumatif", "soalUraian", Number(seg[1]), "kunci"], value: value.replace(/^Pedoman Jawaban:\s*/, "") };
  }

  // LKPD
  if (seg[0] === "lkpd" && seg[1] === "pertanyaanDiskusi") {
    const field = seg[3] === "kunciJawaban" ? "kunciJawaban" : "pertanyaan";
    return {
      realPath: ["lkpd", "pertanyaanDiskusi", Number(seg[2]), field],
      value: field === "pertanyaan" ? stripNumbering(value) : value,
    };
  }

  return { realPath: seg.map((s, i) => (/^\d+$/.test(s) && i > 0 ? Number(s) : s)), value };
}

const defaultForm: ModulAjarFormState = {
  jenjang: "SD / MI",
  fase: "C",
  kelas: "Kelas 5",
  mataPelajaran: "Matematika",
  materiPokok: "",
  semester: 1,
  alokasiWaktu: "2 x 35 menit",
  modelPembelajaran: "Problem Based Learning (PBL)",
  karakteristikSiswa: "",
  versi: "merdeka",
  metodeKhusus: "",
  mediaAjar: "",
  gameInteraktif: "",
  instruksiKhusus: "",
  sampulMode: "biasa",
};

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [profil, setProfil] = useState<SchoolProfile | null>(null);
  const [formData, setFormData] = useState<ModulAjarFormState>(defaultForm);
  const [generated, setGenerated] = useState<GeneratedModul | null>(null);
  const [images, setImages] = useState<ImageSlot>({});
  // Lembar asesmen & deck slide — hybrid, tersimpan pada draf (opsional utk draf lama)
  const [asesmen, setAsesmen] = useState<LembarAsesmenData>(lembarAsesmenKosong());
  const [slideDeck, setSlideDeck] = useState<SlideDeckData>(slideDeckKosong());
  // Modul kokurikuler P5, jurnal KAIH, rangkuman materi — hybrid (opsional utk draf lama)
  const [kokurikuler, setKokurikuler] = useState<KokurikulerData>(kokurikulerKosong());
  const [kaih, setKaih] = useState<KaihData>(kaihKosong());
  const [rangkuman, setRangkuman] = useState<RangkumanData>(rangkumanKosong());

  // Navigasi aplikasi
  const [appTab, setAppTab] = useState<AppTab>("susun");
  const [docTab, setDocTab] = useState<DocTab>("sampul");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [arsipOpen, setArsipOpen] = useState(false); // Panel arsip di desktop
  const [keyStored, setKeyStored] = useState("");

  const [paperSize, setPaperSize] = useState<PaperSize>("F4");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(null);
  const [draftId, setDraftId] = useState<string>("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [printAll, setPrintAll] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---------- Asisten Suara Proaktif (perempuan id-ID, santun) ----------
  const { muted, toggleMute, bicara } = useAsistenSuara();

  // ---------- init dari localStorage ----------
  useEffect(() => {
    if (!isBrowser()) return;
    setProfil(getSchoolProfile());
    setKeyStored(getStoredApiKey());
    const list = getDrafts();
    setDrafts(list);
    const activeId = getActiveDraftId();
    const active = list.find((d) => d.id === activeId) ?? list[0];
    if (active) {
      setDraftId(active.id);
      // Draf lama belum punya "versi" → dianggap Kurikulum Merdeka
      setFormData({ ...active.formData, versi: active.formData.versi ?? "merdeka" });
      // Normalisasi draf lama ke struktur array fase-langkah
      if (active.generated) setGenerated(normalisasiGeneratedModul(active.generated));
      if (active.images) setImages(active.images);
      setAsesmen(active.asesmen ?? lembarAsesmenKosong());
      setSlideDeck(active.slideDeck ?? slideDeckKosong());
      setKokurikuler(active.kokurikuler ?? kokurikulerKosong());
      setKaih(active.kaih ?? kaihKosong());
      setRangkuman(active.rangkuman ?? rangkumanKosong());
    }
    setMounted(true);
  }, []);

  // ---------- auto-save lokal (debounce) ----------
  useEffect(() => {
    if (!mounted || !draftId || generating) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      const draft: Draft = {
        id: draftId,
        title: `${formData.mataPelajaran} — ${formData.materiPokok || "Tanpa Topik"}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        formData,
        generated,
        images,
        asesmen,
        slideDeck,
        kokurikuler,
        kaih,
        rangkuman,
      };
      setDrafts(upsertDraft(draft));
      setActiveDraftId(draftId);
    }, 800);
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [mounted, draftId, formData, generated, images, asesmen, slideDeck, kokurikuler, kaih, rangkuman, generating]);

  const buildDraft = useCallback((): Draft => {
    return {
      id: draftId || `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: `${formData.mataPelajaran} — ${formData.materiPokok || "Tanpa Topik"}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      formData,
      generated,
      images,
      asesmen,
      slideDeck,
      kokurikuler,
      kaih,
      rangkuman,
    };
  }, [draftId, formData, generated, images, asesmen, slideDeck, kokurikuler, kaih, rangkuman]);

  // ---------- Simpan (Ctrl+S / Cmd+S / tombol navbar) ----------
  const handleSave = useCallback(async () => {
    if (!draftId && !generated) {
      setSaveStatus({ type: "warn", message: "Belum ada draf untuk disimpan. Buat perangkat ajar terlebih dahulu." });
      return;
    }
    setSaving(true);
    const draft = buildDraft();
    setDraftId(draft.id);
    setDrafts(upsertDraft(draft));
    setActiveDraftId(draft.id);
    bicara("simpan"); // tersimpan di perangkat (cloud menyusul)

    // Keamanan cloud sync: draft dienkripsi AES-GCM di browser SEBELUM dikirim.
    if (!canUseSecureCrypto()) {
      setSaveStatus({ type: "warn", message: "Tersimpan di perangkat. Sinkron cloud membutuhkan koneksi HTTPS." });
      setSaving(false);
      return;
    }
    try {
      const payload = await encryptForSync(draft);
      const res = await fetch("/api/modul-ajar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: draft.id, updatedAt: draft.updatedAt, payload }),
      });
      if (res.ok) {
        setSaveStatus({ type: "ok", message: "Tersimpan ke cloud (terenkripsi) — dapat disinkronkan lintas perangkat." });
      } else {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        setSaveStatus({ type: "warn", message: j?.error ?? "Tersimpan di perangkat. Cloud sync belum tersedia di server ini." });
      }
    } catch {
      setSaveStatus({ type: "warn", message: "Tersimpan di perangkat. Cloud tidak dapat dihubungi (periksa jaringan)." });
    } finally {
      setSaving(false);
    }
  }, [buildDraft, draftId, generated, bicara]);

  // ---------- Pintasan keyboard lintas OS: Ctrl+S (Windows/Linux) & Cmd+S (macOS) ----------
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleSave]);

  // ---------- restore dari cloud ----------
  const handleRestoreFromCloud = useCallback(async () => {
    if (!canUseSecureCrypto()) {
      setSaveStatus({ type: "warn", message: "Restore dari cloud membutuhkan koneksi HTTPS." });
      return;
    }
    setRestoring(true);
    try {
      const listRes = await fetch("/api/modul-ajar/sync", { cache: "no-store" });
      if (!listRes.ok) {
        setSaveStatus({ type: "warn", message: "Cloud sync belum tersedia di server ini." });
        return;
      }
      const listJson = (await listRes.json()) as { drafts?: { id: string; updatedAt: string }[]; storage?: string };
      const catatanPenyimpanan =
        listJson.storage === "ephemeral"
          ? " Catatan: penyimpanan cloud server ini sementara (serverless) — salinan utama tetap di perangkat."
          : "";
      const cloud = listJson.drafts ?? [];
      const local = getDrafts();
      let restored = 0;
      for (const item of cloud) {
        const localMatch = local.find((d) => d.id === item.id);
        if (localMatch && localMatch.updatedAt >= item.updatedAt) continue;
        const res = await fetch(`/api/modul-ajar/sync?id=${encodeURIComponent(item.id)}`, { cache: "no-store" });
        if (!res.ok) continue;
        const j = (await res.json()) as { draft?: { payload?: { iv: string; ct: string } } };
        if (!j.draft?.payload) continue;
        const draft = await decryptFromSync<Draft>(j.draft.payload);
        if (!draft?.id || !draft?.formData) continue;
        upsertDraft({ ...draft, generated: draft.generated ? normalisasiGeneratedModul(draft.generated) : null });
        restored++;
      }
      const merged = getDrafts();
      setDrafts(merged);
      setSaveStatus({
        type: "ok",
        message:
          restored > 0
            ? `${restored} draf diambil dari cloud (terdekripsi di perangkat ini).${catatanPenyimpanan}`
            : `Semua draf cloud sudah versi terbaru.${catatanPenyimpanan}`,
      });
    } catch {
      setSaveStatus({ type: "error", message: "Restore gagal. Pastikan kunci sinkronisasi perangkat ini sama dengan perangkat asal." });
    } finally {
      setRestoring(false);
    }
  }, []);

  // ---------- generate ----------
  const handleGenerate = useCallback(
    async (form: ModulAjarFormState) => {
      setFormData(form);
      const key = getStoredApiKey();
      if (!key) {
        setSaveStatus({ type: "error", message: "Kunci AI Gemini belum diatur. Buka Pengaturan (pojok kanan atas), tempel kunci, lalu coba lagi." });
        setSettingsOpen(true);
        bicara("kunci");
        return;
      }
      if (!form.materiPokok.trim()) {
        setSaveStatus({ type: "warn", message: "Topik / materi pokok belum diisi. Silakan lengkapi terlebih dahulu sebelum membuat perangkat ajar." });
        bicara("topik");
        return;
      }
      setGenerating(true);
      setAppTab("pratinjau");
      setDocTab("isi");
      setSaveStatus({ type: "warn", message: "Gemini sedang menyusun perangkat ajar — sesuai jenjang, mapel, dan sintaks terpilih." });
      bicara("proses");
      try {
        const result = await generateModulAjar(key, {
          jenjang: form.jenjang,
          fase: form.fase,
          kelas: form.kelas,
          mataPelajaran: form.mataPelajaran,
          materiPokok: form.materiPokok,
          modelPembelajaran: form.modelPembelajaran,
          alokasiWaktu: form.alokasiWaktu,
          semester: form.semester,
          karakteristikSiswa: form.karakteristikSiswa,
          versi: form.versi ?? "merdeka",
          metodeKhusus: form.metodeKhusus,
          mediaAjar: form.mediaAjar,
          gameInteraktif: form.gameInteraktif,
          instruksiKhusus: form.instruksiKhusus,
        });
        setGenerated(result);
        setImages({});
        const d = createDraft(form);
        setDraftId(d.id);
        setActiveDraftId(d.id);
        setSaveStatus({ type: "ok", message: "Perangkat ajar selesai dibuat. Data otomatis tersimpan di perangkat ini." });
        bicara("selesai");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Gagal membuat. Coba lagi.";
        setSaveStatus({ type: "error", message: msg });
      } finally {
        setGenerating(false);
      }
    },
    [bicara]
  );

  const handleGenerateClick = useCallback(() => {
    void handleGenerate(formData);
  }, [handleGenerate, formData]);

  // ---------- Panduan suara cara penggunaan ----------
  const handlePanduan = useCallback(() => {
    if (muted) {
      setSaveStatus({ type: "warn", message: "Asisten suara sedang bisu — ketuk ikon pengeras suara di kanan atas untuk mengaktifkan." });
      return;
    }
    bicara("panduan");
  }, [muted, bicara]);

  // ---------- aksi footer (mengikuti gaya siadikk.com) ----------
  const footerArsip = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 768) setArsipOpen(true);
    else setAppTab("arsip");
  }, []);

  // ---------- inline edit ----------
  const handleEditText = useCallback((path: string, value: string) => {
    setGenerated((prev) => {
      if (!prev) return prev;
      const t = translateEdit(path, value);
      if (!t) return prev;
      return setIn(prev, t.realPath, t.value);
    });
  }, []);

  const handleImageChange = useCallback((slot: keyof ImageSlot, dataUrl?: string) => {
    setImages((prev) => ({ ...prev, [slot]: dataUrl || undefined }));
  }, []);

  const handleSoalBergambarChange = useCallback((list: SoalBergambar[]) => {
    setGenerated((prev) => (prev ? { ...prev, soalBergambar: list } : prev));
  }, []);

  // ---------- pilihan gaya sampul (resmi / anime AI) — ikut draf ----------
  const handleSampulModeChange = useCallback((m: SampulMode) => {
    setFormData((prev) => ({ ...prev, sampulMode: m }));
  }, []);

  // ---------- ekspor & cetak ----------
  const handleDownloadDocx = useCallback(async () => {
    if (!generated) return;
    bicara("ekspor");
    const p = profil ?? {
      namaSekolah: "",
      namaGuru: "",
      namaKepsek: "",
      kotaPenetapan: "",
      tanggalDokumen: new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }),
      tahunPelajaran: "2025/2026",
    };
    const versi = formData.versi ?? "merdeka";
    const bagianMasukan: string[] = [];
    if (formData.metodeKhusus?.trim()) bagianMasukan.push(`Metode: ${formData.metodeKhusus.trim()}`);
    if (formData.mediaAjar?.trim()) bagianMasukan.push(`Media: ${formData.mediaAjar.trim()}`);
    if (formData.gameInteraktif?.trim()) bagianMasukan.push(`Game interaktif: ${formData.gameInteraktif.trim()}`);
    const metodeMediaKhusus = bagianMasukan.join(" | ");
    const masukanKhususGuru = formData.instruksiKhusus?.trim() ?? "";
    try {
      await exportModulAjarToDocx({
        profil: p,
        versi,
        metodeMediaKhusus,
        masukanKhususGuru,
        identitas: {
          jenjangKelasFase: `${formData.jenjang} / ${formData.kelas} / Fase ${formData.fase}`,
          mataPelajaran: formData.mataPelajaran,
          materiPokok: formData.materiPokok,
          semester: formData.semester,
          alokasiWaktu: formData.alokasiWaktu,
          modelPembelajaran: formData.modelPembelajaran,
          profilPelajarPancasila:
            "Beriman & Bertakwa, Berkebinekaan Global, Bergotong Royong, Mandiri, Bernalar Kritis, Kreatif (disesuaikan fokus materi)",
          saranaPrasarana: "Papan tulis, LCD/proyektor, alat peraga/media relevan mapel, LKPD, sumber belajar digital",
        },
        kontenAI: {
          capaianPembelajaran: generated.capaianPembelajaran,
          tujuanPembelajaran: generated.tujuanPembelajaran,
          pemahamanBermakna: generated.pemahamanBermakna,
          pertanyaanPemantik: generated.pertanyaanPemantik,
          pendahuluan: generated.pendahuluan,
          kegiatanInti: generated.kegiatanInti,
          diferensiasi: generated.diferensiasi,
          deepLearning: generated.deepLearning,
          asesmenDiagnostik: generated.asesmenDiagnostik,
          penutup: generated.penutup,
          asesmenSumatif: generated.asesmenSumatif,
          lkpd: generated.lkpd,
          glosarium: generated.glosarium,
          daftarPustaka: generated.daftarPustaka,
          dimensiProfilLulusan: generated.dimensiProfilLulusan,
          praktikPedagogis: generated.praktikPedagogis,
          kemitraanPembelajaran: generated.kemitraanPembelajaran,
          lingkunganPembelajaran: generated.lingkunganPembelajaran,
          pemanfaatanDigital: generated.pemanfaatanDigital,
          pengayaan: generated.pengayaan,
          remedial: generated.remedial,
          soalBergambar: generated.soalBergambar ?? [],
        },
        images: {
          ilustrasiMateri: images.ilustrasiMateri,
          ilustrasiLKPD: images.ilustrasiLKPD,
          dokumentasiKegiatan: images.dokumentasiKegiatan,
        },
        paperSize,
      });
      setSaveStatus({ type: "ok", message: `Berkas Word (.docx, kertas ${paperSize}) berhasil diunduh.` });
    } catch {
      setSaveStatus({ type: "error", message: "Gagal membuat file Word. Coba lagi." });
    }
  }, [generated, profil, formData, images, paperSize, bicara]);

  const handlePrint = useCallback(() => {
    bicara("ekspor");
    setPrintAll(true);
    setTimeout(() => {
      window.print();
      setPrintAll(false);
    }, 150);
  }, [bicara]);

  // ---------- bagikan (Web Share API + fallback salin) ----------
  const handleShare = useCallback(async () => {
    const judul = `Modul Ajar ${formData.mataPelajaran} — ${formData.materiPokok || "Tanpa Topik"}`;
    const url = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({ title: "SIADIKK Ajar", text: judul, url });
        return;
      }
      await navigator.clipboard.writeText(`${judul} — dibuat dengan SIADIKK Ajar: ${url}`);
      setSaveStatus({ type: "ok", message: "Tautan perangkat ajar disalin — tempel di aplikasi pesan untuk dibagikan." });
    } catch {
      setSaveStatus({ type: "warn", message: "Berbagi dibatalkan atau tidak didukung peramban ini." });
    }
  }, [formData.mataPelajaran, formData.materiPokok]);

  // ---------- arsip ----------
  const loadDraft = useCallback((d: Draft) => {
    setDraftId(d.id);
    setFormData({ ...d.formData, versi: d.formData.versi ?? "merdeka" });
    setGenerated(d.generated ? normalisasiGeneratedModul(d.generated) : null);
    setImages(d.images ?? {});
    setAsesmen(d.asesmen ?? lembarAsesmenKosong());
    setSlideDeck(d.slideDeck ?? slideDeckKosong());
    setKokurikuler(d.kokurikuler ?? kokurikulerKosong());
    setKaih(d.kaih ?? kaihKosong());
    setRangkuman(d.rangkuman ?? rangkumanKosong());
    setActiveDraftId(d.id);
    setDocTab(d.generated ? "isi" : "sampul");
    setAppTab("pratinjau");
    setArsipOpen(false);
    setSaveStatus({ type: "ok", message: `Draf "${d.title}" dimuat dari perangkat.` });
  }, []);

  const handleDeleteDraft = useCallback(
    (id: string) => {
      const sisa = getDrafts().filter((d) => d.id !== id);
      saveDrafts(sisa);
      setDrafts(sisa);
      if (id === draftId) {
        setDraftId("");
        setGenerated(null);
        setImages({});
        setAsesmen(lembarAsesmenKosong());
        setSlideDeck(slideDeckKosong());
        setKokurikuler(kokurikulerKosong());
        setKaih(kaihKosong());
        setRangkuman(rangkumanKosong());
        setFormData(defaultForm);
        setAppTab("susun");
        setSaveStatus({ type: "warn", message: "Draf dihapus. Menampilkan formulir kosong." });
      }
    },
    [draftId]
  );

  const handleNewDraft = useCallback(() => {
    setDraftId("");
    setFormData(defaultForm);
    setGenerated(null);
    setImages({});
    setAsesmen(lembarAsesmenKosong());
    setSlideDeck(slideDeckKosong());
    setKokurikuler(kokurikulerKosong());
    setKaih(kaihKosong());
    setRangkuman(rangkumanKosong());
    setDocTab("sampul");
    setAppTab("susun");
    setArsipOpen(false);
    setSaveStatus({ type: "warn", message: "Formulir dikosongkan — siap menyusun perangkat ajar baru." });
  }, []);

  const coverData = useMemo(() => coverDataFromSources(formData, profil), [formData, profil]);
  const keyReady = Boolean(keyStored);

  const printPageCss = useMemo(() => {
    const size = paperSize === "A4" && !printAll ? "210mm 297mm" : "215mm 330mm";
    return `
      @media print {
        @page { size: ${size}; margin: 10mm; }
        .doc-inner { display: block !important; }
        .doc-wrap { padding: 0 !important; }
        .doc-wrap[data-active="false"] { display: ${printAll ? "block" : "none"} !important; }
        /* Saat mencetak semua bagian, tiap bagian (kecuali pertama) mulai di halaman baru */
        ${printAll ? `.doc-wrap[data-active="false"]:not(:first-child) { break-before: page !important; }` : ""}
      }
    `;
  }, [paperSize, printAll]);

  return (
    <App theme="material" safeAreas dark={false} className="h-dvh bg-kanvas">
      <style dangerouslySetInnerHTML={{ __html: printPageCss }} />

      <div className="shell-root flex h-dvh flex-col overflow-hidden bg-kanvas">
        {/* ============================================================
            TOP NAVBAR — judul kiri; status kunci + pengaturan kanan;
            desktop ditambah tombol cepat Simpan/Word/PDF dan Arsip.
           ============================================================ */}
        <header className="no-print z-40 flex-none border-b border-garis bg-white shadow-sm">
          <div className="flex h-14 items-center gap-2 px-3 md:px-5">
            {/* Brand */}
            <button
              type="button"
              onClick={() => setAppTab("susun")}
              className="flex min-w-0 items-center gap-2.5 text-left"
              title="Buka panel Susun"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-siadikk-ajar.png" alt="Logo SIADIKK Ajar" className="h-9 w-auto object-contain" />
              <span className="hidden min-w-0 min-[420px]:block">
                <span className="block truncate text-[15px] font-black leading-tight text-utama-tua">SIADIKK Ajar</span>
                <span className="hidden truncate text-[10px] leading-tight text-slate-500 sm:block">
                  Studio Perangkat Ajar &amp; Dokumen Sekolah — AI Lokal (BYOK)
                </span>
              </span>
            </button>

            {/* Aksi desktop */}
            <div className="ml-auto hidden items-center gap-1.5 md:flex">
              <button
                type="button"
                onClick={() => setArsipOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-garis bg-white px-3 py-2 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50"
                title="Arsip perangkat ajar"
              >
                <Archive size={14} /> Arsip
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl bg-utama px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-utama-tua disabled:opacity-50"
                title="Simpan ke cloud & perangkat (Ctrl+S / Cmd+S)"
              >
                <Save size={14} /> {saving ? "Menyimpan..." : "Simpan"}
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadDocx()}
                disabled={!generated}
                className="flex items-center gap-1.5 rounded-xl bg-utama-tua px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-900 disabled:opacity-40"
                title="Unduh berkas Word (.docx)"
              >
                <Download size={14} /> Ekspor Word
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={!generated}
                className="flex items-center gap-1.5 rounded-xl bg-aksi px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-aksi-tua disabled:opacity-40"
                title="Cetak / simpan sebagai PDF"
              >
                <Printer size={14} /> Cetak PDF
              </button>
            </div>

            {/* Indikator status kunci AI + Pengaturan */}
            <div className="ml-auto flex items-center gap-1.5 md:ml-2">
              {/* Asisten suara: bisu/aktif (persisten di localStorage) */}
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? "Suara asisten bisu — ketuk untuk mengaktifkan" : "Suara asisten aktif — ketuk untuk bisu"}
                aria-label={muted ? "Aktifkan suara asisten" : "Bisukan suara asisten"}
                aria-pressed={muted}
                className={`rounded-xl border p-2 shadow-sm transition ${
                  muted
                    ? "border-garis bg-white text-slate-400 hover:bg-slate-50"
                    : "border-teal-200 bg-teal-50 text-utama hover:bg-teal-100"
                }`}
              >
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              {/* Panduan suara cara penggunaan */}
              <button
                type="button"
                onClick={handlePanduan}
                title="Panduan suara — cara menggunakan SIADIKK Ajar"
                aria-label="Putar panduan suara cara menggunakan SIADIKK Ajar"
                className="rounded-xl border border-garis bg-white p-2 text-slate-600 shadow-sm transition hover:bg-slate-50"
              >
                <Megaphone size={17} />
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="Pengaturan teknis: kunci AI & profil sekolah"
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-sm transition ${
                  keyReady
                    ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                    : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${keyReady ? "bg-green-500" : "bg-amber-500"}`} />
                {keyReady ? "Siap" : "Belum Diatur"}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-xl border border-garis bg-white p-2 text-slate-600 shadow-sm transition hover:bg-slate-50"
                title="Pengaturan sekolah & kunci AI"
                aria-label="Buka pengaturan"
              >
                <Settings size={17} />
              </button>
            </div>
          </div>
        </header>

        {/* ===== PITA STATUS SIMPAN ===== */}
        {saveStatus && (
          <div
            className={`no-print flex-none px-4 py-1.5 text-center text-xs font-semibold ${
              saveStatus.type === "ok"
                ? "bg-green-50 text-green-800"
                : saveStatus.type === "warn"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-red-50 text-red-700"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {saveStatus.type === "ok" ? (
                <CheckCircle2 size={13} />
              ) : saveStatus.type === "warn" ? (
                <AlertTriangle size={13} />
              ) : (
                <CloudOff size={13} />
              )}
              {saveStatus.message}
              <button
                type="button"
                onClick={() => setSaveStatus(null)}
                className="ml-1 rounded p-0.5 hover:bg-black/5"
                aria-label="Tutup pesan status"
              >
                <X size={12} />
              </button>
            </span>
          </div>
        )}

        {/* ============================================================
            BADAN APLIKASI — split-screen desktop / satu layar mobile
           ============================================================ */}
        <div className="shell-body flex min-h-0 flex-1">
          {/* Panel kiri desktop (420px, scroll mandiri) */}
          <aside className="no-print hidden w-[420px] flex-none border-r border-garis bg-white md:block">
            <div className="scroll-mandiri h-full pb-safe">
              <SusunPanel
                form={formData}
                onChange={setFormData}
                onGenerate={handleGenerateClick}
                generating={generating}
                keyReady={keyReady}
                onOpenSettings={() => setSettingsOpen(true)}
              />
              <SiteFooter
                onSusun={() => setAppTab("susun")}
                onPratinjau={() => setAppTab("pratinjau")}
                onArsip={footerArsip}
                onPengaturan={() => setSettingsOpen(true)}
                onPanduan={handlePanduan}
              />
            </div>
          </aside>

          {/* Konten utama */}
          <main className="relative min-w-0 flex-1">
            {/* Mobile — tab Susun */}
            <div className={`no-print h-full md:hidden ${appTab === "susun" ? "" : "hidden"}`}>
              <div className="scroll-mandiri h-full">
                <SusunPanel
                  form={formData}
                  onChange={setFormData}
                  onGenerate={handleGenerateClick}
                  generating={generating}
                  keyReady={keyReady}
                  onOpenSettings={() => setSettingsOpen(true)}
                />
                <SiteFooter
                  onSusun={() => setAppTab("susun")}
                  onPratinjau={() => setAppTab("pratinjau")}
                  onArsip={footerArsip}
                  onPengaturan={() => setSettingsOpen(true)}
                  onPanduan={handlePanduan}
                />
              </div>
            </div>

            {/* Pratinjau — desktop selalu tampil; mobile saat tab Pratinjau */}
            <div className={`h-full ${appTab === "pratinjau" ? "" : "hidden md:block"}`}>
              <PreviewPanel
                formData={formData}
                profil={profil}
                coverData={coverData}
                sampulMode={formData.sampulMode ?? "biasa"}
                onSampulModeChange={handleSampulModeChange}
                generated={generated}
                images={images}
                asesmen={asesmen}
                onAsesmenChange={setAsesmen}
                slideDeck={slideDeck}
                onSlideDeckChange={setSlideDeck}
                kokurikuler={kokurikuler}
                onKokurikulerChange={setKokurikuler}
                kaih={kaih}
                onKaihChange={setKaih}
                rangkuman={rangkuman}
                onRangkumanChange={setRangkuman}
                paperSize={paperSize}
                generating={generating}
                docTab={docTab}
                onDocTabChange={setDocTab}
                onEditText={handleEditText}
                onImageChange={handleImageChange}
                onSoalBergambarChange={handleSoalBergambarChange}
                onDownloadDocx={() => void handleDownloadDocx()}
                onPrint={handlePrint}
                onShare={() => void handleShare()}
              />
            </div>

            {/* Mobile — tab Arsip */}
            <div className={`no-print h-full md:hidden ${appTab === "arsip" ? "" : "hidden"}`}>
              <ArsipPanel
                drafts={drafts}
                draftId={draftId}
                onLoad={loadDraft}
                onDelete={handleDeleteDraft}
                onNew={handleNewDraft}
                onRestoreCloud={() => void handleRestoreFromCloud()}
                restoring={restoring}
              />
            </div>
          </main>
        </div>

        {/* ============================================================
            BOTTOM TABBAR (mobile) — disembunyikan otomatis di layar lebar
           ============================================================ */}
        <Tabbar className="no-print md:hidden pb-safe" labels={true} icons={true}>
          <TabbarLink
            active={appTab === "susun"}
            onClick={() => setAppTab("susun")}
            icon={<PencilLine size={22} />}
            label="Susun"
          />
          <TabbarLink
            active={appTab === "pratinjau"}
            onClick={() => setAppTab("pratinjau")}
            icon={<FileText size={22} />}
            label="Pratinjau"
          />
          <TabbarLink
            active={appTab === "arsip"}
            onClick={() => setAppTab("arsip")}
            icon={<Archive size={22} />}
            label="Arsip"
          />
        </Tabbar>
      </div>

      {/* Arsip sebagai Panel geser kanan di desktop */}
      <Panel
        side="right"
        opened={arsipOpen}
        onBackdropClick={() => setArsipOpen(false)}
        className="w-[460px]! max-w-[94vw]!"
      >
        <div className="relative h-full">
          <button
            type="button"
            onClick={() => setArsipOpen(false)}
            className="no-print absolute right-3 top-3 z-10 rounded-lg bg-white p-1.5 text-slate-400 shadow-sm hover:bg-slate-50"
            aria-label="Tutup arsip"
          >
            <X size={16} />
          </button>
          <ArsipPanel
            drafts={drafts}
            draftId={draftId}
            onLoad={loadDraft}
            onDelete={handleDeleteDraft}
            onNew={handleNewDraft}
            onRestoreCloud={() => void handleRestoreFromCloud()}
            restoring={restoring}
          />
        </div>
      </Panel>

      {/* Pengaturan teknis — Sheet (mobile) / Panel kanan (desktop) */}
      <SettingsSheet
        opened={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onKeyChange={setKeyStored}
        onProfileSaved={setProfil}
      />

      {/* Karakter Kartun Ibu Guru Batik PGRI melayang — terhubung status
          asisten suara (isSpeaking, balon teks, kontrol mute & panduan) */}
      {mounted && (
        <FloatingGuruAvatar muted={muted} onToggleMute={toggleMute} onPanduan={handlePanduan} />
      )}

      {/* Loader awal (mencegah SSR mismatch saat membaca localStorage) */}
      {!mounted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-kanvas">
          <Loader2 size={28} className="animate-spin text-utama" />
        </div>
      )}
    </App>
  );
}

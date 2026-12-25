"use client";

// ============================================================
// SIADIKK Ajar — Panel Susun (Tab 1)
// Formulir penyusunan perangkat ajar bergaya Konsta UI:
//  • Segmented  : struktur dokumen, jenjang, semester
//  • Inset List : mapel, fase/kelas, topik, alokasi waktu
//  • Chips      : model, metode, media (IFP), permainan kuis
//  • Kotak instruksi ringkas + tombol utama sticky
// Komponen ini dikendalikan penuh oleh state halaman (controlled)
// agar tetap sinkron antara panel kiri desktop dan tab mobile.
// ============================================================

import React from "react";
import { Loader2, Sparkles, KeyRound, Wand2 } from "lucide-react";
import MicButton from "@/components/MicButton";
import {
  Segmented,
  SegmentedButton,
  List,
  ListInput,
  Chip,
} from "konsta/react";
import {
  DAFTAR_JENJANG,
  DAFTAR_MAPEL,
  DAFTAR_MODEL,
  DAFTAR_METODE_KHUSUS,
  DAFTAR_MEDIA_KHUSUS,
  DAFTAR_GAME_INTERAKTIF,
  DAFTAR_VERSI,
  type ModulAjarFormState,
  type ModelPembelajaran,
  type VersiModulAjar,
} from "@/types/modul-ajar";

interface SusunPanelProps {
  form: ModulAjarFormState;
  onChange: (f: ModulAjarFormState) => void;
  onGenerate: () => void;
  generating: boolean;
  keyReady: boolean;
  onOpenSettings: () => void;
}

const MAPEL_LAIN = "Lainnya (tulis manual)";
const MODEL_LAIN = "Lainnya (tulis manual)";

/** Label pendek untuk Segmented Jenjang agar muat di layar sempit */
const LABEL_JENJANG_PENDEK: Record<string, string> = {
  PAUD: "PAUD",
  "SD / MI": "SD/MI",
  "SMP / MTs": "SMP",
  "SMA / MA": "SMA/MA",
  SMK: "SMK",
};

const labelCls = "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500";

export default function SusunPanel({ form, onChange, onGenerate, generating, keyReady, onOpenSettings }: SusunPanelProps) {
  const jenjangInfo = DAFTAR_JENJANG.find((j) => j.label === form.jenjang) ?? DAFTAR_JENJANG[1];
  const versiAktif = form.versi ?? "merdeka";
  const versiInfo = DAFTAR_VERSI.find((v) => v.value === versiAktif) ?? DAFTAR_VERSI[0];

  const update = <K extends keyof ModulAjarFormState>(field: K, value: ModulAjarFormState[K]) =>
    onChange({ ...form, [field]: value });

  // ---------- derivasi pilihan kustom (single source of truth: form state) ----------
  const mapelPreset = DAFTAR_MAPEL.includes(form.mataPelajaran) && form.mataPelajaran !== MAPEL_LAIN;
  const customMapel = !mapelPreset;
  const mapelLainnya = customMapel && form.mataPelajaran !== MAPEL_LAIN ? form.mataPelajaran : "";

  const modelPreset =
    (DAFTAR_MODEL as string[]).includes(form.modelPembelajaran) && form.modelPembelajaran !== MODEL_LAIN;
  const customModel = !modelPreset && form.modelPembelajaran !== "";
  const modelLainnya = customModel && form.modelPembelajaran !== MODEL_LAIN ? form.modelPembelajaran : "";

  // ---------- chip multi-pilih (teks dipisah koma) ----------
  const toggleChip = (field: "metodeKhusus" | "mediaAjar" | "gameInteraktif", value: string) => {
    const current = String(form[field] ?? "");
    const items = current.split(",").map((s) => s.trim()).filter(Boolean);
    const sudahAda = items.some((i) => i.toLowerCase() === value.toLowerCase());
    const next = sudahAda
      ? items.filter((i) => i.toLowerCase() !== value.toLowerCase())
      : [...items, value];
    update(field, next.join(", ") as never);
  };
  const chipAktif = (field: "metodeKhusus" | "mediaAjar" | "gameInteraktif", value: string) =>
    String(form[field] ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .includes(value.toLowerCase());

  const handleJenjangChange = (label: string) => {
    const info = DAFTAR_JENJANG.find((j) => j.label === label);
    if (!info) return;
    onChange({
      ...form,
      jenjang: label,
      fase: info.fase[info.fase.length - 1],
      kelas: info.kelas[0],
    });
  };

  const chipBase =
    "rounded-full px-3 py-1.5 text-xs font-semibold normal-case tracking-normal";
  const chipAktifCls = "bg-utama! text-white!";
  const chipNonaktifCls = "bg-white! text-utama! border border-utama/30!";

  return (
    <div className="no-print flex min-h-full flex-col bg-white">
      {/* ===== 1. STRUKTUR & JENJANG (Segmented) ===== */}
      <div className="px-4 pt-4">
        <span className={labelCls}>Struktur Dokumen</span>
        <Segmented className="mb-1.5">
          {DAFTAR_VERSI.map((v) => (
            <SegmentedButton
              key={v.value}
              active={versiAktif === v.value}
              onClick={() => update("versi", v.value as VersiModulAjar)}
            >
              {v.value === "merdeka" ? "Merdeka" : "Mendalam (Terbaru)"}
            </SegmentedButton>
          ))}
        </Segmented>
        <p className="mb-4 text-[11px] leading-relaxed text-slate-500">{versiInfo.detail}</p>

        <span className={labelCls}>Jenjang Pendidikan</span>
        <Segmented className="mb-4">
          {DAFTAR_JENJANG.map((j) => (
            <SegmentedButton
              key={j.label}
              active={form.jenjang === j.label}
              onClick={() => handleJenjangChange(j.label)}
            >
              {LABEL_JENJANG_PENDEK[j.label] ?? j.label}
            </SegmentedButton>
          ))}
        </Segmented>

        <span className={labelCls}>Semester</span>
        <Segmented>
          <SegmentedButton active={form.semester === 1} onClick={() => update("semester", 1)}>
            1 — Ganjil
          </SegmentedButton>
          <SegmentedButton active={form.semester === 2} onClick={() => update("semester", 2)}>
            2 — Genap
          </SegmentedButton>
        </Segmented>
      </div>

      {/* ===== 2. IDENTITAS & MATERI (Inset List) ===== */}
      <div className="mt-5 px-4">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-utama">Identitas & Materi</p>
        <List inset strong className="rounded-2xl border border-garis shadow-sm">
          <ListInput
            label="Mata Pelajaran"
            type="select"
            value={customMapel ? MAPEL_LAIN : form.mataPelajaran}
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              update("mataPelajaran", v);
            }}
          >
            {DAFTAR_MAPEL.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </ListInput>
          {customMapel && (
            <ListInput
              label="Tulis Nama Mapel"
              type="text"
              placeholder="Contoh: Matematika Terapan..."
              value={mapelLainnya}
              onChange={(e) => update("mataPelajaran", (e.target as HTMLInputElement).value)}
            />
          )}
          <ListInput
            label="Fase"
            type="select"
            value={form.fase}
            onChange={(e) => update("fase", (e.target as HTMLSelectElement).value)}
          >
            {jenjangInfo.fase.map((f) => (
              <option key={f} value={f}>
                Fase {f}
              </option>
            ))}
          </ListInput>
          <ListInput
            label="Kelas"
            type="select"
            value={form.kelas}
            onChange={(e) => update("kelas", (e.target as HTMLSelectElement).value)}
          >
            {jenjangInfo.kelas.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </ListInput>
          <ListInput
            label="Topik / Materi Pokok"
            type="text"
            placeholder="Contoh: Operasi Hitung Bilangan Bulat..."
            value={form.materiPokok}
            onChange={(e) => update("materiPokok", (e.target as HTMLInputElement).value)}
            media={
              <MicButton
                label="Dikte suara untuk Topik / Materi Pokok"
                getValue={() => form.materiPokok}
                onValue={(v) => update("materiPokok", v)}
              />
            }
          />
          <ListInput
            label="Alokasi Waktu"
            type="text"
            placeholder="Contoh: 2 x 35 menit"
            value={form.alokasiWaktu}
            onChange={(e) => update("alokasiWaktu", (e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Karakteristik Siswa (opsional)"
            type="text"
            placeholder="Contoh: 28 siswa heterogen, sebagian belum lancar membaca..."
            value={form.karakteristikSiswa ?? ""}
            onChange={(e) => update("karakteristikSiswa", (e.target as HTMLInputElement).value)}
            media={
              <MicButton
                label="Dikte suara untuk Karakteristik Siswa"
                getValue={() => form.karakteristikSiswa ?? ""}
                onValue={(v) => update("karakteristikSiswa", v)}
              />
            }
          />
        </List>
      </div>

      {/* ===== 3. MODEL, MEDIA & PERMAINAN (Chips) ===== */}
      <div className="mt-5 space-y-5 px-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-utama">Model & Media Belajar</p>

        {/* Model pembelajaran — pilih satu */}
        <div>
          <span className={labelCls}>Model / Sintaks Pembelajaran</span>
          <div className="flex flex-wrap gap-1.5">
            {DAFTAR_MODEL.map((m) => (
              <Chip
                key={m}
                component="button"
                onClick={() => !customModel && update("modelPembelajaran", m)}
                className={`${chipBase} ${
                  !customModel && form.modelPembelajaran === m ? chipAktifCls : chipNonaktifCls
                }`}
              >
                {m.replace(/ \(.*\)$/, "")}
              </Chip>
            ))}
            <Chip
              component="button"
              onClick={() => update("modelPembelajaran", customModel ? DAFTAR_MODEL[0] : MODEL_LAIN)}
              className={`${chipBase} ${customModel ? chipAktifCls : chipNonaktifCls}`}
            >
              Lainnya
            </Chip>
          </div>
          {customModel && (
            <input
              className="mt-2 w-full rounded-xl border border-garis bg-white px-3 py-2 text-base shadow-sm outline-none focus:border-utama focus:ring-2 focus:ring-utama/20"
              placeholder="Contoh: Inside-Outside Circle, Quantum Teaching..."
              value={modelLainnya === MODEL_LAIN ? "" : modelLainnya}
              onChange={(e) => update("modelPembelajaran", e.target.value)}
            />
          )}
        </div>

        {/* Metode tertentu — multi pilih */}
        <div>
          <span className={labelCls}>Metode Tertentu (boleh lebih dari satu)</span>
          <div className="flex flex-wrap gap-1.5">
            {DAFTAR_METODE_KHUSUS.map((m) => (
              <Chip
                key={m}
                component="button"
                onClick={() => toggleChip("metodeKhusus", m)}
                className={`${chipBase} ${chipAktif("metodeKhusus", m) ? chipAktifCls : chipNonaktifCls}`}
              >
                {m}
              </Chip>
            ))}
          </div>
        </div>

        {/* Media ajar — multi pilih (IFP) */}
        <div>
          <span className={labelCls}>Media Ajar — pilih IFP bila kelas memakai Interactive Flat Panel</span>
          <div className="flex flex-wrap gap-1.5">
            {DAFTAR_MEDIA_KHUSUS.map((m) => (
              <Chip
                key={m}
                component="button"
                onClick={() => toggleChip("mediaAjar", m)}
                className={`${chipBase} ${chipAktif("mediaAjar", m) ? chipAktifCls : chipNonaktifCls}`}
              >
                {m.includes("IFP") ? "IFP (Interactive Flat Panel)" : m}
              </Chip>
            ))}
          </div>
        </div>

        {/* Permainan kuis daring — multi pilih */}
        <div>
          <span className={labelCls}>Permainan Kuis Daring</span>
          <div className="flex flex-wrap gap-1.5">
            {DAFTAR_GAME_INTERAKTIF.map((g) => (
              <Chip
                key={g}
                component="button"
                onClick={() => toggleChip("gameInteraktif", g)}
                className={`${chipBase} ${chipAktif("gameInteraktif", g) ? chipAktifCls : chipNonaktifCls}`}
              >
                {g}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      {/* penutup konten agar sticky tidak menutupi butir terakhir */}
      <div className="h-6" />

      {/* ===== 4. INSTRUKSI RINGKAS + TOMBOL UTAMA (STICKY) ===== */}
      <div className="sticky bottom-0 z-20 mt-auto border-t border-garis bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <Wand2 size={13} className="text-aksi" /> Instruksi Tambahan (opsional)
        </label>
        <div className="relative mt-1.5">
          <textarea
            rows={2}
            className="w-full resize-none rounded-xl border border-garis bg-white py-2 pl-3 pr-12 text-base shadow-sm outline-none focus:border-utama focus:ring-2 focus:ring-utama/20"
            placeholder="Contoh: terapkan IFP + game interaktif saat kegiatan inti; siswa jadi tutor sebaya..."
            value={form.instruksiKhusus ?? ""}
            onChange={(e) => update("instruksiKhusus", e.target.value)}
          />
          <div className="absolute right-1.5 top-1.5">
            <MicButton
              label="Dikte suara untuk Instruksi Tambahan"
              getValue={() => form.instruksiKhusus ?? ""}
              onValue={(v) => update("instruksiKhusus", v)}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-aksi px-6 py-3.5 text-base font-extrabold text-white shadow-md transition hover:bg-aksi-tua active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {generating ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Menyusun... (30-60 detik)
            </>
          ) : (
            <>
              <Sparkles size={18} /> Buat Perangkat Ajar
            </>
          )}
        </button>
        {!form.materiPokok.trim() && !generating && (
          <p className="mt-1.5 text-center text-[11px] font-semibold text-slate-400">
            Isi Topik / Materi Pokok — asisten suara akan mengingatkan bila masih kosong.
          </p>
        )}
        {!keyReady && !generating && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 text-[11px] font-bold text-aksi-tua hover:underline"
          >
            <KeyRound size={12} /> Kunci AI belum diatur — ketuk untuk membuka Pengaturan
          </button>
        )}
      </div>
    </div>
  );
}

"use client";

// ============================================================
// SIADIKK Ajar — Panel Jurnal KAIH (tab "KAIH")
// Jurnal 7 Kebiasaan Anak Indonesia Hebat (Kemendikdasmen):
//  1. Lembar Harian — ceklis + uraian per kebiasaan, paraf
//     orang tua & guru, siap cetak (Cetak/PDF).
//  2. Rekap Mingguan/Bulanan — matriks konsistensi per kebiasaan
//     (Selalu/Sering/Jarang) + catatan refleksi wali kelas.
//  3. Versi digital — entri langsung di HP, tersimpan di draf;
//     AI Gemini (BYOK) menyusun tips kegiatan per kebiasaan.
// ============================================================

import React, { useMemo, useState } from "react";
import { Loader2, Sparkles, Printer, Trash2, CalendarDays, BarChart3 } from "lucide-react";
import type { KaihButirHarian, KaihData, KaihEntri, ModulAjarFormState } from "@/types/modul-ajar";
import { DAFTAR_KEBIASAAN_KAIH } from "@/types/modul-ajar";
import { generateKaihTips } from "@/lib/gemini-byok";
import { getStoredApiKey } from "@/lib/local-storage";

interface KaihPanelProps {
  formData: ModulAjarFormState;
  data: KaihData;
  onChange: (data: KaihData) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;

/** Jurnal KAIH kosong — struktur aman untuk draf lama / draf baru */
export function kaihKosong(): KaihData {
  return { namaSiswa: "", kelas: "", entri: [], catatanWaliKelas: "", tips: [] };
}

const hariIni = () => new Date().toISOString().slice(0, 10);

/** Butir kosong satu kebiasaan */
function butirKosong(): KaihButirHarian {
  return { ya: false };
}

/** Butir dengan nilai awal lengkap sesuai kebiasaan */
function butirBaru(id: string): KaihButirHarian {
  if (id === "bangunPagi") return { ya: false, jam: "05:30", catatan: "" };
  if (id === "tidurCepat") return { ya: false, jam: "20:30", catatan: "" };
  if (id === "makanSehat") return { ya: false, keterangan: "", sayur: false, buah: false, susu: false };
  if (id === "berolahraga") return { ya: false, keterangan: "", cara: "Mandiri" };
  return { ya: false, keterangan: "" };
}

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const tanggalPanjang = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return `${NAMA_HARI[d.getDay()]}, ${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`;
};

const singkatTanggal = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** Senin pada minggu tanggal tertentu */
function awalMinggu(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const geser = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - geser);
  return d.toISOString().slice(0, 10);
}

export default function KaihPanel({ formData, data, onChange }: KaihPanelProps) {
  const [mode, setMode] = useState<"harian" | "rekap">("harian");
  const [tanggal, setTanggal] = useState(hariIni());
  const [periode, setPeriode] = useState<"minggu" | "bulan" | "semua">("minggu");
  const [menyusun, setMenyusun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const patch = (p: Partial<KaihData>) => onChange({ ...data, ...p });
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";

  // ---------- entri hari aktif ----------
  const entriAktif: KaihEntri = useMemo(
    () => data.entri.find((e) => e.tanggal === tanggal) ?? { tanggal, butir: {}, parafOrangTua: "", parafGuru: "", catatanHari: "" },
    [data.entri, tanggal]
  );

  const simpanEntri = (next: KaihEntri) => {
    const lain = data.entri.filter((e) => e.tanggal !== next.tanggal);
    patch({ entri: [...lain, next].sort((a, b) => a.tanggal.localeCompare(b.tanggal)) });
  };

  const ubahButir = (id: string, p: Partial<KaihButirHarian>) => {
    const butir = { ...entriAktif.butir };
    butir[id] = { ...(butir[id] ?? butirBaru(id)), ...p };
    simpanEntri({ ...entriAktif, butir });
  };

  const nilaiButir = (id: string): KaihButirHarian => entriAktif.butir[id] ?? butirKosong();

  const hapusEntri = () => {
    patch({ entri: data.entri.filter((e) => e.tanggal !== tanggal) });
    setInfo(`Catatan ${tanggalPanjang(tanggal)} dihapus.`);
  };

  // ---------- Susun tips via AI ----------
  const handleTips = async () => {
    if (menyusun) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi (Pengaturan, kanan atas).");
      return;
    }
    setMenyusun(true);
    setError(null);
    try {
      const tips = await generateKaihTips(key, {
        jenjang: formData.jenjang,
        fase: formData.fase,
        kelas: formData.kelas,
        mataPelajaran: formData.mataPelajaran,
        materiPokok: formData.materiPokok,
        modelPembelajaran: formData.modelPembelajaran,
        alokasiWaktu: formData.alokasiWaktu,
        karakteristikSiswa: formData.karakteristikSiswa,
        versi: formData.versi,
        semester: formData.semester,
      });
      patch({ tips });
      setInfo("Tips kegiatan 7 kebiasaan sesuai jenjang siap — tampil di tiap kartu kebiasaan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun tips KAIH.");
    } finally {
      setMenyusun(false);
    }
  };

  // ---------- data rekap ----------
  const entriPeriode = useMemo(() => {
    if (periode === "semua") return data.entri;
    const dasar = tanggal;
    if (periode === "minggu") {
      const mulai = awalMinggu(dasar);
      const m = new Date(`${mulai}T00:00:00`);
      m.setDate(m.getDate() + 6);
      const akhir = m.toISOString().slice(0, 10);
      return data.entri.filter((e) => e.tanggal >= mulai && e.tanggal <= akhir);
    }
    // bulan ini (mengikuti bulan tanggal aktif)
    const pref = dasar.slice(0, 7);
    return data.entri.filter((e) => e.tanggal.startsWith(pref));
  }, [data.entri, periode, tanggal]);

  const daftarTanggal = entriPeriode.map((e) => e.tanggal);

  /** Pola konsistensi: Selalu ≥80%, Sering ≥40%, else Jarang */
  const pola = (id: string): string => {
    if (daftarTanggal.length === 0) return "—";
    const ya = entriPeriode.filter((e) => e.butir[id]?.ya).length;
    const rasio = ya / daftarTanggal.length;
    if (rasio >= 0.8) return "Selalu";
    if (rasio >= 0.4) return "Sering";
    return "Jarang";
  };

  const labelPeriode =
    periode === "minggu"
      ? `Minggu ${singkatTanggal(awalMinggu(tanggal))} — ${singkatTanggal(
          (() => {
            const m = new Date(`${awalMinggu(tanggal)}T00:00:00`);
            m.setDate(m.getDate() + 6);
            return m.toISOString().slice(0, 10);
          })()
        )}`
      : periode === "bulan"
        ? `${BULAN_ID[Number(tanggal.slice(5, 7)) - 1] ?? ""} ${tanggal.slice(0, 4)}`
        : `Semua Catatan (${data.entri.length} hari)`;

  // ---------- elemen umum ----------
  const inputKecil = "rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";

  return (
    <div>
      {/* ===== KONTROL (tidak tercetak) ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Jurnal KAIH — 7 Kebiasaan Anak Indonesia Hebat</h3>
          <span className="rounded-full bg-rose-100 px-3 py-1 text-[11px] font-bold text-rose-800">
            lembar harian • rekap mingguan/bulanan • paraf • siap cetak
          </span>
        </div>

        {/* identitas siswa + mode */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className={`${inputKecil} w-52`}
            value={data.namaSiswa}
            placeholder="Nama siswa…"
            onChange={(e) => patch({ namaSiswa: e.target.value })}
          />
          <input
            className={`${inputKecil} w-28`}
            value={data.kelas}
            placeholder="Kelas…"
            onChange={(e) => patch({ kelas: e.target.value })}
          />
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setMode("harian")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                mode === "harian" ? "bg-utama text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <CalendarDays size={13} /> Lembar Harian
            </button>
            <button
              type="button"
              onClick={() => setMode("rekap")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                mode === "rekap" ? "bg-utama text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BarChart3 size={13} /> Rekap Mingguan/Bulanan
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-utama/40 bg-white px-3 py-2 text-xs font-extrabold text-utama hover:bg-utama/5"
          >
            <Printer size={14} /> {mode === "harian" ? "Cetak Lembar Harian" : "Cetak Rekap"}
          </button>
          <button
            type="button"
            onClick={handleTips}
            disabled={menyusun}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {menyusun ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {menyusun ? "Menyusun Tips..." : "Susun Tips dengan AI"}
          </button>
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Entri digital langsung di sini (tersimpan otomatis di draf) atau cetak lembar harian untuk diisi tangan dan
          diparaf orang tua &amp; guru. Rekap menunjukkan pola konsistensi tiap kebiasaan: <b>Selalu</b> (≥80%),
          <b> Sering</b> (≥40%), <b>Jarang</b> (&lt;40%).
        </p>
        {(info || error) && (
          <p className={`mt-1.5 text-[11px] font-semibold ${error ? "text-red-600" : "text-emerald-700"}`}>
            {error ?? info}
          </p>
        )}
      </div>

      {/* ===== LEMBAR DOKUMEN (ikut tercetak) ===== */}
      <div className="print-area mx-auto max-w-[820px] bg-white px-[46px] py-[40px] shadow-xl text-black" style={SERIF}>
        {mode === "harian" ? (
          <>
            <h2 className="text-center text-[13pt] font-bold uppercase leading-snug">
              Jurnal 7 Kebiasaan Anak Indonesia Hebat
            </h2>
            <p className="mt-0.5 text-center text-[11pt] font-bold">Lembar Harian</p>

            {/* identitas */}
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-[11pt]">
              <span>
                Nama :{" "}
                <input
                  className={`${inputKecil} no-print w-56`}
                  value={data.namaSiswa}
                  placeholder="nama siswa…"
                  onChange={(e) => patch({ namaSiswa: e.target.value })}
                />
                <span className="hidden print:inline">{data.namaSiswa || "…………………………………"}</span>
              </span>
              <span>
                Kelas :{" "}
                <input
                  className={`${inputKecil} no-print w-24`}
                  value={data.kelas}
                  placeholder="kelas…"
                  onChange={(e) => patch({ kelas: e.target.value })}
                />
                <span className="hidden print:inline">{data.kelas || "………"}</span>
              </span>
              <span>
                Hari/Tanggal :{" "}
                <input
                  type="date"
                  className={`${inputKecil} no-print`}
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                />
                <span className="hidden print:inline font-bold">{tanggalPanjang(tanggal)}</span>
              </span>
            </div>

            {/* tabel 7 kebiasaan */}
            <table className="mt-4 w-full border-collapse text-[10pt]">
              <thead>
                <tr>
                  <th className="border border-slate-500 bg-slate-100 px-2 py-1 text-left w-[22%]">Kebiasaan</th>
                  <th className="border border-slate-500 bg-slate-100 px-1 py-1 w-[8%]">Ya/Tidak</th>
                  <th className="border border-slate-500 bg-slate-100 px-2 py-1 text-left">Uraian / Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {DAFTAR_KEBIASAAN_KAIH.map((k) => {
                  const b = nilaiButir(k.id);
                  const tipsK = data.tips?.find((t) => t.kebiasaan === k.label);
                  return (
                    <tr key={k.id}>
                      <td className="border border-slate-500 px-2 py-1 align-top">
                        <b>{k.label}</b>
                        <div className="text-[8.5pt] text-slate-500">{k.ket}</div>
                        {tipsK && tipsK.saran.length > 0 && (
                          <div className="no-print mt-1 rounded bg-blue-50 px-1.5 py-1 text-[8.5pt] italic text-slate-600">
                            {tipsK.saran.slice(0, 2).join(" • ")}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-500 px-1 py-1 text-center align-top">
                        <button
                          type="button"
                          onClick={() => ubahButir(k.id, { ya: !b.ya })}
                          className={`no-print rounded-md border px-2 py-0.5 text-[10pt] font-bold transition ${
                            b.ya ? "border-emerald-600 bg-emerald-500 text-white" : "border-slate-300 bg-white text-slate-400"
                          }`}
                          aria-label={`Tandai ${k.label}`}
                        >
                          {b.ya ? "Ya" : "—"}
                        </button>
                        <span className="hidden print:inline font-bold">{b.ya ? "Ya" : "Tidak"}</span>
                      </td>
                      <td className="border border-slate-500 px-2 py-1 align-top">
                        {(k.id === "bangunPagi" || k.id === "tidurCepat") && (
                          <div className="flex items-center gap-1">
                            <span className="text-[9.5pt]">{k.id === "bangunPagi" ? "Jam bangun:" : "Jam tidur:"}</span>
                            <input
                              type="time"
                              className={`${inputKecil} no-print w-24`}
                              value={b.jam ?? ""}
                              onChange={(e) => ubahButir(k.id, { jam: e.target.value })}
                            />
                            <span className="hidden print:inline">{b.jam || "…"}</span>
                          </div>
                        )}
                        {k.id === "berolahraga" && (
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="text-[9.5pt]">Cara:</span>
                            <select
                              className={`${inputKecil} no-print`}
                              value={b.cara ?? "Mandiri"}
                              onChange={(e) => ubahButir(k.id, { cara: e.target.value })}
                            >
                              <option>Mandiri</option>
                              <option>Kelompok</option>
                            </select>
                            <span className="hidden print:inline">{b.cara || "Mandiri"}</span>
                          </div>
                        )}
                        {k.id === "makanSehat" && (
                          <div className="no-print mt-1 flex flex-wrap items-center gap-3 text-[9.5pt]">
                            {(["sayur", "buah", "susu"] as const).map((g) => (
                              <label key={g} className="inline-flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={Boolean(b[g])}
                                  onChange={(e) => ubahButir(k.id, { [g]: e.target.checked })}
                                />
                                {g === "sayur" ? "Sayur" : g === "buah" ? "Buah" : "Susu"}
                              </label>
                            ))}
                          </div>
                        )}
                        {k.id === "makanSehat" && (
                          <div className="hidden print:flex items-center gap-2 text-[9.5pt]">
                            <span>Sayur: {b.sayur ? "✓" : "—"}</span>
                            <span>Buah: {b.buah ? "✓" : "—"}</span>
                            <span>Susu: {b.susu ? "✓" : "—"}</span>
                          </div>
                        )}
                        <textarea
                          className={`${inputKecil} no-print mt-1`}
                          rows={2}
                          value={b.keterangan ?? ""}
                          placeholder={
                            k.id === "beribadah"
                              ? "ibadah / bacaan yang dilakukan…"
                              : k.id === "berolahraga"
                                ? "jenis aktivitas fisik…"
                                : k.id === "makanSehat"
                                  ? "menu utama hari ini…"
                                  : k.id === "gemarBelajar"
                                    ? "mapel/topik yang dipelajari…"
                                    : k.id === "bermasyarakat"
                                      ? "kerja bakti/gotong royong/kegiatan sosial…"
                                      : "keterangan…"
                          }
                          onChange={(e) => ubahButir(k.id, { keterangan: e.target.value })}
                        />
                        <span className="hidden whitespace-pre-wrap print:block">{b.keterangan}</span>
                        {k.id === "bangunPagi" && (
                          <div className="mt-0.5 text-[9.5pt]">
                            <span className="hidden print:inline">Pendampingan: {b.catatan || "—"}</span>
                            <input
                              className={`${inputKecil} no-print mt-0.5 w-full`}
                              value={b.catatan ?? ""}
                              placeholder="keterangan pendampingan orang tua…"
                              onChange={(e) => ubahButir(k.id, { catatan: e.target.value })}
                            />
                          </div>
                        )}
                        {k.id === "tidurCepat" && (
                          <div className="mt-0.5 text-[9.5pt]">
                            <span className="hidden print:inline">Catatan: {b.catatan || "—"}</span>
                            <input
                              className={`${inputKecil} no-print mt-0.5 w-full`}
                              value={b.catatan ?? ""}
                              placeholder="catatan bila melewati batas waktu…"
                              onChange={(e) => ubahButir(k.id, { catatan: e.target.value })}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* catatan hari + paraf */}
            <p className="mt-3 text-[11pt]">
              <b>Catatan hari ini:</b>{" "}
              <input
                className={`${inputKecil} no-print min-w-[55%]`}
                value={entriAktif.catatanHari ?? ""}
                placeholder="catatan singkat…"
                onChange={(e) => simpanEntri({ ...entriAktif, catatanHari: e.target.value })}
              />
              <span className="hidden print:inline">{entriAktif.catatanHari || "—"}</span>
            </p>

            <div className="mt-6 grid grid-cols-2 gap-6 text-[11pt]">
              <div className="text-center">
                <p>Paraf Orang Tua / Wali</p>
                <input
                  className={`${inputKecil} no-print mx-auto mt-1 w-44`}
                  value={entriAktif.parafOrangTua ?? ""}
                  placeholder="nama orang tua (opsional)"
                  onChange={(e) => simpanEntri({ ...entriAktif, parafOrangTua: e.target.value })}
                />
                <div className="mx-auto mt-10 w-40 border-b border-black">
                  <span className="hidden print:inline text-[9.5pt]">{entriAktif.parafOrangTua}</span>
                </div>
              </div>
              <div className="text-center">
                <p>Paraf Guru / Wali Kelas</p>
                <input
                  className={`${inputKecil} no-print mx-auto mt-1 w-44`}
                  value={entriAktif.parafGuru ?? ""}
                  placeholder="nama guru (opsional)"
                  onChange={(e) => simpanEntri({ ...entriAktif, parafGuru: e.target.value })}
                />
                <div className="mx-auto mt-10 w-40 border-b border-black">
                  <span className="hidden print:inline text-[9.5pt]">{entriAktif.parafGuru}</span>
                </div>
              </div>
            </div>

            {entriPeriode.length > 0 && (
              <button
                type="button"
                onClick={hapusEntri}
                className="no-print mt-6 inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50"
              >
                <Trash2 size={12} /> Hapus catatan tanggal ini
              </button>
            )}
          </>
        ) : (
          <>
            <h2 className="text-center text-[13pt] font-bold uppercase leading-snug">
              Rekap Jurnal 7 Kebiasaan Anak Indonesia Hebat
            </h2>
            <p className="mt-0.5 text-center text-[11pt] font-bold">{labelPeriode}</p>

            <div className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-[11pt]">
              <span>Nama : {data.namaSiswa || "…………………………………"}</span>
              <span>Kelas : {data.kelas || "………"}</span>
            </div>

            {daftarTanggal.length === 0 ? (
              <p className="no-print mt-8 text-center text-[11pt] text-slate-400">
                Belum ada catatan pada periode ini — isi dulu pada mode <b>Lembar Harian</b> (ubah tanggal untuk
                mencatat hari lain), lalu kembali ke Rekap.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-[8.5pt]">
                  <thead>
                    <tr>
                      <th className="border border-slate-500 bg-slate-100 px-1 py-1 text-left">Kebiasaan</th>
                      {daftarTanggal.map((t) => (
                        <th key={t} className="border border-slate-500 bg-slate-100 px-0.5 py-0.5 text-center leading-tight">
                          {t.slice(8)}
                          <span className="block font-normal">{(NAMA_HARI[new Date(`${t}T00:00:00`).getDay()] ?? "?").slice(0, 2)}</span>
                        </th>
                      ))}
                      <th className="border border-slate-500 bg-slate-100 px-1 py-1">Konsistensi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DAFTAR_KEBIASAAN_KAIH.map((k) => (
                      <tr key={k.id}>
                        <td className="border border-slate-500 px-1.5 py-1 whitespace-nowrap">{k.label}</td>
                        {daftarTanggal.map((t) => {
                          const b = data.entri.find((e) => e.tanggal === t)?.butir[k.id];
                          return (
                            <td key={t} className="border border-slate-500 px-0.5 py-1 text-center">
                              {b?.ya ? "✓" : "·"}
                            </td>
                          );
                        })}
                        <td className="border border-slate-500 px-1.5 py-1 text-center font-bold">{pola(k.id)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-5 text-[11pt]">
              <b>Catatan Refleksi Wali Kelas:</b>
              <textarea
                className={`${inputKecil} no-print mt-1`}
                rows={3}
                value={data.catatanWaliKelas}
                placeholder="pola yang ditemukan, apresiasi, tindak lanjut bersama orang tua…"
                onChange={(e) => patch({ catatanWaliKelas: e.target.value })}
              />
              <span className="hidden whitespace-pre-wrap print:block">{data.catatanWaliKelas}</span>
            </p>

            <div className="mt-6 text-center text-[11pt]">
              <p>Paraf Guru / Wali Kelas</p>
              <div className="mx-auto mt-10 w-40 border-b border-black">&nbsp;</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

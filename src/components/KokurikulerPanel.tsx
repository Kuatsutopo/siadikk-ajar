"use client";

// ============================================================
// SIADIKK Ajar — Panel Modul Kokurikuler P5 (tab "Kokurikuler")
// Modul projek kokurikuler LENGKAP (Projek Penguatan Profil
// Pelajar Pancasila): Identifikasi → Desain (alur 5 fase) →
// Penilaian (rubrik 4 level) → Refleksi. Hybrid: AI Gemini (BYOK)
// menyusun sekaligus; tanpa kunci guru mengisi manual. Semua
// dapat disunting, tersimpan di draf, dan tercetak resmi.
// ============================================================

import React, { useState } from "react";
import { Loader2, Sparkles, Printer, PlusCircle, Trash2 } from "lucide-react";
import type { KokurikulerData, KokurikulerRubrik, KokurikulerTahapan, ModulAjarFormState, SchoolProfile } from "@/types/modul-ajar";
import { generateModulKokurikuler, TEMA_P5 } from "@/lib/gemini-byok";
import { getStoredApiKey } from "@/lib/local-storage";

interface KokurikulerPanelProps {
  formData: ModulAjarFormState;
  profil?: SchoolProfile | null;
  data: KokurikulerData;
  onChange: (data: KokurikulerData) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;

const DIMENSI_P5 = [
  "Beriman & Bertakwa",
  "Berkebinekaan Global",
  "Bergotong Royong",
  "Mandiri",
  "Bernalar Kritis",
  "Kreatif",
];

/** Modul kokurikuler kosong — struktur aman untuk draf lama / draf baru */
export function kokurikulerKosong(): KokurikulerData {
  return {
    tema: TEMA_P5[0],
    topikProjek: "",
    dimensiProfil: [],
    subElemen: [],
    capaian: "",
    tujuan: [],
    pertanyaanPemantik: [],
    prasyarat: [],
    alur: [],
    peranPartisipan: "",
    produk: "",
    kriteriaKarya: [],
    rubrik: [],
    teknikAsesmen: [],
    refleksi: [],
  };
}

/** Editor daftar teks kecil — tambah/hapus/sunting satu baris */
function DaftarEditor({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
}) {
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";
  return (
    <div className="space-y-1">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-4 shrink-0 text-[10pt] font-bold text-slate-400">{i + 1}.</span>
          <input
            className={`${baris} no-print flex-1`}
            value={it}
            placeholder={placeholder}
            onChange={(e) => {
              const nxt = [...items];
              nxt[i] = e.target.value;
              onChange(nxt);
            }}
          />
          <span className="hidden flex-1 whitespace-pre-wrap print:inline">{it}</span>
          <button
            type="button"
            aria-label="Hapus butir"
            className="no-print rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="no-print ml-5 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
        onClick={() => onChange([...items, ""])}
      >
        + tambah
      </button>
    </div>
  );
}

export default function KokurikulerPanel({ formData, profil, data, onChange }: KokurikulerPanelProps) {
  const [menyusun, setMenyusun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const patch = (p: Partial<KokurikulerData>) => onChange({ ...data, ...p });
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";
  const terisi = data.topikProjek.trim().length > 0;

  // ---------- Susun via AI (BYOK) ----------
  const handleSusun = async () => {
    if (menyusun) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi (Pengaturan, kanan atas) — atau isi modul manual di bawah.");
      return;
    }
    setMenyusun(true);
    setError(null);
    try {
      const hasil = await generateModulKokurikuler(
        key,
        {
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
        },
        data.tema
      );
      onChange(hasil);
      setInfo("Modul kokurikuler P5 lengkap siap — semua bagian bisa disunting guru.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun modul kokurikuler.");
    } finally {
      setMenyusun(false);
    }
  };

  // ---------- Alur kegiatan: fase ----------
  const patchFase = (idx: number, p: Partial<KokurikulerTahapan>) => {
    const alur = [...data.alur];
    alur[idx] = { ...alur[idx], ...p };
    patch({ alur });
  };

  const tambahFase = () =>
    patch({
      alur: [...data.alur, { fase: `Fase ${data.alur.length + 1} — Kegiatan`, kegiatan: [""] }],
    });

  // ---------- Rubrik ----------
  const patchRubrik = (idx: number, p: Partial<KokurikulerRubrik>) => {
    const rubrik = [...data.rubrik];
    rubrik[idx] = { ...rubrik[idx], ...p };
    patch({ rubrik });
  };

  const th = "border border-slate-400 bg-slate-100 px-1.5 py-1 text-[9.5pt] font-bold uppercase tracking-wide";
  const td = "border border-slate-400 px-1.5 py-1 align-top text-[9.5pt]";

  return (
    <div>
      {/* ===== KONTROL (tidak tercetak) ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Modul Kokurikuler P5</h3>
          <span className="rounded-full bg-teal-100 px-3 py-1 text-[11px] font-bold text-teal-800">
            identifikasi • desain 5 fase • rubrik • refleksi • siap cetak
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            Tema P5:
            <select
              value={TEMA_P5.includes(data.tema) ? data.tema : "__lain"}
              onChange={(e) =>
                patch({ tema: e.target.value === "__lain" ? "" : e.target.value })
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
            >
              {TEMA_P5.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="__lain">Lainnya / tulis manual</option>
            </select>
          </label>
          <button
            type="button"
            onClick={handleSusun}
            disabled={menyusun}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {menyusun ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {menyusun ? "Menyusun Modul..." : "Susun Modul dengan AI (Gemini)"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!terisi}
            className="inline-flex items-center gap-1.5 rounded-xl border border-utama/40 bg-white px-3 py-2 text-xs font-extrabold text-utama hover:bg-utama/5 disabled:opacity-40"
          >
            <Printer size={14} /> Cetak Modul
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Hybrid — dengan kunci Gemini di Pengaturan, AI menyusun modul P5 lengkap (identifikasi, alur 5 fase,
          rubrik 4 level, refleksi); tanpa kunci, guru mengisi manual. Klik teks pada dokumen untuk menyunting;
          klik <b>dimensi profil</b> untuk memilih.
        </p>
        {(info || error) && (
          <p className={`mt-1.5 text-[11px] font-semibold ${error ? "text-red-600" : "text-emerald-700"}`}>
            {error ?? info}
          </p>
        )}
      </div>

      {/* ===== DOKUMEN MODUL (ikut tercetak) ===== */}
      <div className="print-area mx-auto max-w-[820px] bg-white px-[46px] py-[40px] shadow-xl text-black" style={SERIF}>
        <h2 className="text-center text-[13pt] font-bold uppercase leading-snug">
          Modul Projek — Penguatan Profil Pelajar Pancasila
        </h2>
        <p className="mt-1 text-center text-[11pt] font-bold">
          {data.tema || "Tema P5"} — {data.topikProjek || "Topik Projek"}
        </p>
        <p className="mt-0.5 text-center text-[10.5pt]">
          {formData.jenjang} • {formData.kelas} • Fase {formData.fase}
        </p>

        {/* A. IDENTIFIKASI */}
        <h3 className="mt-5 border-b-2 border-black pb-0.5 text-[11.5pt] font-bold uppercase">A. Identifikasi</h3>
        <div className="mt-2 space-y-2 text-[11pt]">
          <p>
            <b>Tema:</b>{" "}
            <input
              className={`${baris} no-print min-w-[60%]`}
              value={data.tema}
              placeholder="tema P5…"
              onChange={(e) => patch({ tema: e.target.value })}
            />
            <span className="hidden print:inline">{data.tema}</span>
          </p>
          <p>
            <b>Topik Projek:</b>{" "}
            <input
              className={`${baris} no-print min-w-[60%]`}
              value={data.topikProjek}
              placeholder="judul projek…"
              onChange={(e) => patch({ topikProjek: e.target.value })}
            />
            <span className="hidden print:inline">{data.topikProjek}</span>
          </p>
          <div>
            <b>Dimensi Profil yang Dikembangkan:</b>
            <div className="no-print mt-1 flex flex-wrap gap-1.5">
              {DIMENSI_P5.map((d) => {
                const aktif = data.dimensiProfil.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      patch({
                        dimensiProfil: aktif
                          ? data.dimensiProfil.filter((x) => x !== d)
                          : [...data.dimensiProfil, d],
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                      aktif ? "border-utama bg-utama text-white" : "border-slate-300 bg-white text-slate-600 hover:border-utama"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="hidden print:block">
              <DaftarEditor items={data.dimensiProfil} onChange={(v) => patch({ dimensiProfil: v })} />
            </div>
          </div>
          <div>
            <b>Sub-Elemen Profil:</b>
            <DaftarEditor items={data.subElemen} onChange={(v) => patch({ subElemen: v })} placeholder="sub-elemen…" />
          </div>
          <p>
            <b>Capaian Pembelajaran / Ringkasan:</b>
            <textarea
              className={`${baris} no-print mt-0.5`}
              rows={3}
              value={data.capaian}
              placeholder="ringkasan capaian projek…"
              onChange={(e) => patch({ capaian: e.target.value })}
            />
            <span className="hidden whitespace-pre-wrap print:block">{data.capaian}</span>
          </p>
          <div>
            <b>Tujuan Projek:</b>
            <DaftarEditor items={data.tujuan} onChange={(v) => patch({ tujuan: v })} placeholder="tujuan spesifik…" />
          </div>
          <div>
            <b>Pertanyaan Pemantik:</b>
            <DaftarEditor
              items={data.pertanyaanPemantik}
              onChange={(v) => patch({ pertanyaanPemantik: v })}
              placeholder="pertanyaan memancing rasa ingin tahu…"
            />
          </div>
          <div>
            <b>Pengetahuan & Keterampilan Prasyarat:</b>
            <DaftarEditor items={data.prasyarat} onChange={(v) => patch({ prasyarat: v })} placeholder="kemampuan awal…" />
          </div>
        </div>

        {/* B. DESAIN */}
        <h3 className="mt-5 border-b-2 border-black pb-0.5 text-[11.5pt] font-bold uppercase">B. Desain Projek</h3>
        <p className="mt-1.5 text-[11pt] font-bold">Alur Kegiatan (5 Fase)</p>
        <div className="mt-1 space-y-2">
          {data.alur.map((t, i) => (
            <div key={i} className="break-inside-avoid rounded border border-slate-300 p-2">
              <div className="flex items-center gap-1.5">
                <input
                  className={`${baris} no-print w-56 font-bold`}
                  value={t.fase}
                  placeholder={`Fase ${i + 1}…`}
                  onChange={(e) => patchFase(i, { fase: e.target.value })}
                />
                <span className="hidden flex-1 font-bold print:inline">{t.fase}</span>
                <button
                  type="button"
                  aria-label="Hapus fase"
                  className="no-print rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                  onClick={() => patch({ alur: data.alur.filter((_, j) => j !== i) })}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p className="mt-1 text-[10pt]">
                <i>Pemantik:</i>{" "}
                <input
                  className={`${baris} no-print min-w-[55%]`}
                  value={t.pemantik ?? ""}
                  placeholder="pertanyaan fase…"
                  onChange={(e) => patchFase(i, { pemantik: e.target.value })}
                />
                <span className="hidden print:inline">{t.pemantik || "—"}</span>
              </p>
              <div className="mt-1">
                <DaftarEditor
                  items={t.kegiatan}
                  onChange={(v) => patchFase(i, { kegiatan: v })}
                  placeholder="kegiatan konkret…"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            className="no-print inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
            onClick={tambahFase}
          >
            <PlusCircle size={12} /> tambah fase
          </button>
        </div>

        <div className="mt-3 space-y-2 text-[11pt]">
          <p>
            <b>Pembagian Peran Partisipan:</b>
            <textarea
              className={`${baris} no-print mt-0.5`}
              rows={3}
              value={data.peranPartisipan}
              placeholder="peran murid, guru, orang tua, komunitas…"
              onChange={(e) => patch({ peranPartisipan: e.target.value })}
            />
            <span className="hidden whitespace-pre-wrap print:block">{data.peranPartisipan}</span>
          </p>
          <p>
            <b>Produk Akhir:</b>{" "}
            <input
              className={`${baris} no-print min-w-[55%]`}
              value={data.produk}
              placeholder="produk fisik/sosial/digital…"
              onChange={(e) => patch({ produk: e.target.value })}
            />
            <span className="hidden print:inline">{data.produk}</span>
          </p>
          <div>
            <b>Kriteria Keberhasilan Produk:</b>
            <DaftarEditor items={data.kriteriaKarya} onChange={(v) => patch({ kriteriaKarya: v })} placeholder="kriteria karya…" />
          </div>
        </div>

        {/* C. PENILAIAN */}
        <h3 className="mt-5 border-b-2 border-black pb-0.5 text-[11.5pt] font-bold uppercase">C. Penilaian Projek</h3>
        <div className="mt-1.5">
          <b className="text-[11pt]">Teknik & Instrumen:</b>
          <DaftarEditor items={data.teknikAsesmen} onChange={(v) => patch({ teknikAsesmen: v })} placeholder="mis. observasi, portofolio…" />
        </div>
        <p className="mt-2 text-[11pt] font-bold">Rubrik Penilaian</p>
        {data.rubrik.length > 0 && (
          <table className="mt-1 w-full border-collapse">
            <thead>
              <tr>
                <th className={`${th} w-[16%]`}>Aspek</th>
                <th className={th}>Sangat Baik</th>
                <th className={th}>Baik</th>
                <th className={th}>Cukup</th>
                <th className={th}>Perlu Bimbingan</th>
              </tr>
            </thead>
            <tbody>
              {data.rubrik.map((r, i) => (
                <tr key={i}>
                  <td className={td}>
                    <input
                      className={`${baris} no-print min-w-[110px] font-bold`}
                      value={r.aspek}
                      placeholder="aspek penilaian…"
                      onChange={(e) => patchRubrik(i, { aspek: e.target.value })}
                    />
                    <button
                      type="button"
                      aria-label="Hapus aspek"
                      className="no-print mt-1 rounded p-0.5 text-slate-300 hover:bg-red-50 hover:text-red-500"
                      onClick={() => patch({ rubrik: data.rubrik.filter((_, j) => j !== i) })}
                    >
                      <Trash2 size={13} />
                    </button>
                    <span className="hidden whitespace-pre-wrap font-bold print:inline">{r.aspek}</span>
                  </td>
                  {(["sangatBaik", "baik", "cukup", "perluBimbingan"] as const).map((k) => (
                    <td key={k} className={td}>
                      <textarea
                        className={`${baris} no-print min-h-[52px]`}
                        rows={2}
                        value={r[k]}
                        placeholder="deskriptor…"
                        onChange={(e) => patchRubrik(i, { [k]: e.target.value })}
                      />
                      <span className="hidden whitespace-pre-wrap print:inline">{r[k]}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button
          type="button"
          className="no-print mt-1.5 inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
          onClick={() =>
            patch({
              rubrik: [
                ...data.rubrik,
                { aspek: "", sangatBaik: "", baik: "", cukup: "", perluBimbingan: "" },
              ],
            })
          }
        >
          <PlusCircle size={12} /> tambah aspek rubrik
        </button>

        {/* D. REFLEKSI */}
        <h3 className="mt-5 border-b-2 border-black pb-0.5 text-[11.5pt] font-bold uppercase">D. Refleksi Guru & Murid</h3>
        <div className="mt-1.5">
          <DaftarEditor items={data.refleksi} onChange={(v) => patch({ refleksi: v })} placeholder="pertanyaan refleksi…" />
        </div>

        {/* Tanda tangan */}
        <div className="mt-6 flex justify-between text-[11pt]">
          <div className="text-center">
            <p>Mengetahui,</p>
            <p>Kepala Sekolah</p>
            <div className="mt-14 border-t border-black px-10">&nbsp;</div>
          </div>
          <div className="text-center">
            <p>{profil?.kotaPenetapan ? `${profil.kotaPenetapan}, ..............................` : ".........................., .............................."}</p>
            <p>Guru Pendamping Projek</p>
            <div className="mt-14 border-t border-black px-10">&nbsp;</div>
          </div>
        </div>
      </div>
    </div>
  );
}

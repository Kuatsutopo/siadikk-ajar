"use client";

// ============================================================
// SIADIKK Ajar — Panel Rangkuman Materi (tab "Rangkuman")
// Buku pegangan mini per materi: pengantar, sub-bab berparagraf
// lengkap, GAMBAR pendukung per bagian (cari foto nyata via
// Openverse/Wikimedia atau unggah), poin inti, istilah, TAUTAN
// sumber belajar, dan latihan mandiri. Hybrid AI/manual + cetak.
// ============================================================

import React, { useState } from "react";
import { Loader2, Sparkles, Printer, PlusCircle, Trash2, ImagePlus, Search, Upload, X } from "lucide-react";
import type { ModulAjarFormState, RangkumanBagian, RangkumanData } from "@/types/modul-ajar";
import { generateRangkuman } from "@/lib/gemini-byok";
import { compressImageFile, getStoredApiKey } from "@/lib/local-storage";

interface RangkumanPanelProps {
  formData: ModulAjarFormState;
  data: RangkumanData;
  onChange: (data: RangkumanData) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;

interface FotoWeb {
  url: string;
  caption: string;
  source: string;
}

/** Rangkuman kosong — struktur aman untuk draf lama / draf baru */
export function rangkumanKosong(): RangkumanData {
  return { pengantar: "", bagian: [], poinInti: [], istilah: [], sumber: [], latihan: [] };
}

/** Editor daftar teks kecil — satu baris per butir */
function DaftarEditor({
  items,
  onChange,
  placeholder,
  bernomor,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  bernomor?: boolean;
}) {
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";
  return (
    <div className="space-y-1">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 text-[10pt] font-bold text-slate-400">{bernomor ? `${i + 1}.` : "•"}</span>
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
        className="no-print ml-6 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
        onClick={() => onChange([...items, ""])}
      >
        + tambah
      </button>
    </div>
  );
}

export default function RangkumanPanel({ formData, data, onChange }: RangkumanPanelProps) {
  const [menyusun, setMenyusun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // pencarian gambar
  const [cariBuka, setCariBuka] = useState<number | null>(null);
  const [sedangCari, setSedangCari] = useState(false);
  const [hasilCari, setHasilCari] = useState<FotoWeb[]>([]);
  const [kataCari, setKataCari] = useState("");

  const patch = (p: Partial<RangkumanData>) => onChange({ ...data, ...p });
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";
  const terisi = data.bagian.length > 0;

  // ---------- Susun via AI (BYOK) ----------
  const handleSusun = async () => {
    if (menyusun) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi (Pengaturan, kanan atas) — atau tulis rangkuman manual di bawah.");
      return;
    }
    setMenyusun(true);
    setError(null);
    try {
      const hasil = await generateRangkuman(key, {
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
      });
      onChange(hasil);
      setInfo("Rangkuman materi lengkap siap — lengkapi gambar tiap bagian dengan Cari Gambar / Unggah.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun rangkuman materi.");
    } finally {
      setMenyusun(false);
    }
  };

  // ---------- bagian ----------
  const patchBagian = (idx: number, p: Partial<RangkumanBagian>) => {
    const bagian = [...data.bagian];
    bagian[idx] = { ...bagian[idx], ...p };
    patch({ bagian });
  };

  // ---------- pencarian gambar nyata (Openverse + Wikimedia) ----------
  const bukaCari = async (idx: number) => {
    setCariBuka(idx);
    const kueri =
      (data.bagian[idx].gambarPrompt || "").trim() ||
      `${data.bagian[idx].judul} ${formData.materiPokok}`.trim();
    setKataCari(kueri);
    await jalankanCari(kueri);
  };

  const jalankanCari = async (kueri: string) => {
    if (!kueri.trim()) return;
    setSedangCari(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/search-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: kueri.trim() }),
      });
      const j = (await res.json().catch(() => null)) as { results?: FotoWeb[] } | null;
      setHasilCari(j?.results ?? []);
      if (!j?.results?.length) setError(`Tidak ada foto ditemukan untuk "${kueri}" — coba kata kunci lain atau unggah gambar sendiri.`);
    } catch {
      setError("Pencarian gambar gagal — periksa koneksi atau unggah gambar dari perangkat.");
    } finally {
      setSedangCari(false);
    }
  };

  const unggahGambar = async (idx: number, file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 1280, 0.82);
      patchBagian(idx, { gambarUrl: dataUrl });
      setInfo("Gambar terungkap dan dikompres — ikut tersimpan di draf.");
    } catch {
      setError("Gagal memproses gambar (format tidak dikenali).");
    }
  };

  const inputKecil = "rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";

  return (
    <div>
      {/* ===== KONTROL (tidak tercetak) ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Rangkuman Materi Ajar</h3>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-bold text-indigo-800">
            materi lengkap • gambar • tautan belajar • siap cetak
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSusun}
            disabled={menyusun}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {menyusun ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {menyusun ? "Menyusun Rangkuman..." : "Susun Rangkuman dengan AI (Gemini)"}
          </button>
          <button
            type="button"
            onClick={() =>
              patch({
                bagian: [...data.bagian, { judul: "", paragraf: [""] }],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <PlusCircle size={14} /> Tambah Bagian Manual
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!terisi}
            className="inline-flex items-center gap-1.5 rounded-xl border border-utama/40 bg-white px-3 py-2 text-xs font-extrabold text-utama hover:bg-utama/5 disabled:opacity-40"
          >
            <Printer size={14} /> Cetak Rangkuman
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          AI menyusun sub-bab berparagraf lengkap, poin inti, istilah, tautan belajar, dan latihan. Tiap bagian bisa
          diberi <b>gambar nyata</b> (Cari Gambar dari Openverse/Wikimedia, atau Unggah) dan <b>tautan</b> yang guru
          sunting langsung. Tautan bisa diklik pada layar; pada cetak, URL ditulis utuh.
        </p>
        {(info || error) && (
          <p className={`mt-1.5 text-[11px] font-semibold ${error ? "text-red-600" : "text-emerald-700"}`}>
            {error ?? info}
          </p>
        )}
      </div>

      {/* ===== DOKUMEN (ikut tercetak) ===== */}
      <div className="print-area mx-auto max-w-[820px] bg-white px-[46px] py-[40px] shadow-xl text-black" style={SERIF}>
        <h2 className="text-center text-[13pt] font-bold uppercase">Rangkuman Materi</h2>
        <p className="mt-1 text-center text-[11pt] font-bold">
          {formData.mataPelajaran} — {formData.materiPokok || "Materi"}
        </p>
        <p className="mt-0.5 text-center text-[10.5pt]">
          {formData.kelas}, Fase {formData.fase} • Semester {formData.semester}
        </p>

        {/* Pengantar */}
        <p className="mt-4 text-[11pt] leading-relaxed">
          <textarea
            className={`${baris} no-print`}
            rows={3}
            value={data.pengantar}
            placeholder="pengantar materi…"
            onChange={(e) => patch({ pengantar: e.target.value })}
          />
          <span className="hidden whitespace-pre-wrap print:block">{data.pengantar}</span>
        </p>

        {/* Bagian-bagian */}
        {data.bagian.map((b, i) => (
          <div key={i} className="mt-5 break-inside-avoid">
            <div className="flex items-center gap-2">
              <h3 className="text-[12pt] font-bold">
                <span className="no-print text-slate-400">A.{i + 1} </span>
                <span className="hidden text-slate-400 print:inline">{i + 1}. </span>
                <input
                  className={`${baris} no-print w-2/3 font-bold`}
                  value={b.judul}
                  placeholder="judul sub-bab…"
                  onChange={(e) => patchBagian(i, { judul: e.target.value })}
                />
                <span className="hidden print:inline">{b.judul}</span>
              </h3>
              <button
                type="button"
                aria-label="Hapus bagian"
                className="no-print rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                onClick={() => patch({ bagian: data.bagian.filter((_, j) => j !== i) })}
              >
                <Trash2 size={13} />
              </button>
            </div>

            {/* paragraf */}
            {b.paragraf.map((pg, pi) => (
              <div key={pi} className="mt-1.5 text-[11pt] leading-relaxed">
                <textarea
                  className={`${baris} no-print`}
                  rows={4}
                  value={pg}
                  placeholder="paragraf penjelasan (3-5 kalimat)…"
                  onChange={(e) => {
                    const paragraf = [...b.paragraf];
                    paragraf[pi] = e.target.value;
                    patchBagian(i, { paragraf });
                  }}
                />
                <span className="hidden whitespace-pre-wrap print:block">{pg}</span>
              </div>
            ))}
            <button
              type="button"
              className="no-print mt-1 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
              onClick={() => patchBagian(i, { paragraf: [...b.paragraf, ""] })}
            >
              + paragraf
            </button>

            {/* gambar bagian */}
            {b.gambarUrl ? (
              <div className="mt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.gambarUrl}
                  alt={b.gambarCaption || b.judul}
                  className="mx-auto max-h-[240px] max-w-[85%] rounded-lg border border-slate-200 object-contain"
                />
                <div className="mt-1 text-center text-[9.5pt] italic">
                  <input
                    className={`${baris} no-print mx-auto w-2/3`}
                    value={b.gambarCaption ?? ""}
                    placeholder="keterangan gambar…"
                    onChange={(e) => patchBagian(i, { gambarCaption: e.target.value })}
                  />
                  <span className="hidden print:inline">Gambar {i + 1}. {b.gambarCaption || b.judul}</span>
                </div>
                <div className="no-print mt-1 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => bukaCari(i)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-utama hover:text-utama"
                  >
                    <Search size={11} /> Ganti
                  </button>
                  <button
                    type="button"
                    onClick={() => patchBagian(i, { gambarUrl: undefined })}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50"
                  >
                    <X size={11} /> Hapus Gambar
                  </button>
                </div>
              </div>
            ) : (
              <div className="no-print mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => bukaCari(i)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-utama/40 bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-utama hover:bg-utama/5"
                >
                  <ImagePlus size={12} /> Cari Gambar
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-slate-600 hover:bg-slate-50">
                  <Upload size={12} /> Unggah
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => unggahGambar(i, e.target.files?.[0])}
                  />
                </label>
                <input
                  className={`${baris} w-64`}
                  value={b.gambarPrompt ?? ""}
                  placeholder="deskripsi gambar (untuk pencarian)…"
                  onChange={(e) => patchBagian(i, { gambarPrompt: e.target.value })}
                />
              </div>
            )}

            {/* hasil pencarian */}
            {cariBuka === i && (
              <div className="no-print mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-1.5">
                  <input
                    className={`${baris} flex-1`}
                    value={kataCari}
                    placeholder="kata kunci gambar…"
                    onChange={(e) => setKataCari(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => jalankanCari(kataCari)}
                    disabled={sedangCari}
                    className="inline-flex items-center gap-1 rounded-lg bg-utama px-2.5 py-1.5 text-[10px] font-extrabold text-white hover:bg-utama-tua disabled:opacity-40"
                  >
                    {sedangCari ? <Loader2 size={11} className="animate-spin" /> : <Search size={11} />} Cari
                  </button>
                  <button
                    type="button"
                    onClick={() => setCariBuka(null)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-200"
                    aria-label="Tutup pencarian"
                  >
                    <X size={13} />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {hasilCari.map((f, fi) => (
                    <button
                      key={fi}
                      type="button"
                      onClick={() => {
                        patchBagian(i, {
                          gambarUrl: f.url,
                          gambarCaption: f.caption.slice(0, 120),
                        });
                        setCariBuka(null);
                        setInfo(`Gambar dari ${f.source} disematkan pada bagian ${i + 1}.`);
                      }}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-left hover:border-utama"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.url} alt={f.caption} className="h-20 w-full rounded object-cover" />
                      <span className="mt-1 block truncate text-[9px] text-slate-500">{f.caption || f.url}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Poin inti */}
        {data.poinInti.length > 0 && (
          <div className="mt-6">
            <h3 className="text-[12pt] font-bold uppercase">Poin-Poin Inti</h3>
            <div className="mt-1.5">
              <DaftarEditor items={data.poinInti} onChange={(v) => patch({ poinInti: v })} placeholder="poin kunci…" bernomor />
            </div>
          </div>
        )}

        {/* Istilah */}
        {data.istilah.length > 0 && (
          <div className="mt-5">
            <h3 className="text-[12pt] font-bold uppercase">Istilah Penting</h3>
            <table className="mt-1.5 w-full border-collapse text-[10.5pt]">
              <tbody>
                {data.istilah.map((it, i) => (
                  <tr key={i}>
                    <td className="border border-slate-400 bg-slate-50 px-2 py-1 align-top font-bold w-[28%]">
                      <input
                        className={`${baris} no-print font-bold`}
                        value={it.istilah}
                        placeholder="istilah…"
                        onChange={(e) => {
                          const istilah = [...data.istilah];
                          istilah[i] = { ...it, istilah: e.target.value };
                          patch({ istilah });
                        }}
                      />
                      <span className="hidden print:inline">{it.istilah}</span>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <input
                        className={`${baris} no-print`}
                        value={it.arti}
                        placeholder="arti/penjelasan…"
                        onChange={(e) => {
                          const istilah = [...data.istilah];
                          istilah[i] = { ...it, arti: e.target.value };
                          patch({ istilah });
                        }}
                      />
                      <span className="hidden print:inline">{it.arti}</span>
                    </td>
                    <td className="no-print w-8 text-center">
                      <button
                        type="button"
                        aria-label="Hapus istilah"
                        className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                        onClick={() => patch({ istilah: data.istilah.filter((_, j) => j !== i) })}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tautan sumber belajar */}
        <div className="mt-6">
          <h3 className="text-[12pt] font-bold uppercase">Tautan Sumber Belajar</h3>
          <div className="mt-1.5 space-y-1.5">
            {data.sumber.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center gap-1.5 text-[10.5pt]">
                <span className="no-print rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                  {s.jenis || "Bacaan"}
                </span>
                <input
                  className={`${baris} no-print w-36`}
                  value={s.jenis ?? ""}
                  placeholder="jenis…"
                  onChange={(e) => {
                    const sumber = [...data.sumber];
                    sumber[i] = { ...s, jenis: e.target.value };
                    patch({ sumber });
                  }}
                />
                <input
                  className={`${baris} no-print w-56`}
                  value={s.judul}
                  placeholder="judul sumber…"
                  onChange={(e) => {
                    const sumber = [...data.sumber];
                    sumber[i] = { ...s, judul: e.target.value };
                    patch({ sumber });
                  }}
                />
                <input
                  className={`${baris} no-print w-72`}
                  value={s.url}
                  placeholder="https://…"
                  onChange={(e) => {
                    const sumber = [...data.sumber];
                    sumber[i] = { ...s, url: e.target.value };
                    patch({ sumber });
                  }}
                />
                <span className="hidden print:inline">
                  [{s.jenis || "Bacaan"}] <b>{s.judul}</b> — {s.url}
                </span>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="no-print rounded border border-utama/40 px-1.5 py-0.5 text-[9px] font-bold text-utama hover:bg-utama/5"
                >
                  Buka
                </a>
                <button
                  type="button"
                  aria-label="Hapus sumber"
                  className="no-print rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                  onClick={() => patch({ sumber: data.sumber.filter((_, j) => j !== i) })}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="no-print mt-1 inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-[10px] font-bold text-slate-500 hover:border-utama hover:text-utama"
            onClick={() => patch({ sumber: [...data.sumber, { judul: "", url: "https://", jenis: "Bacaan" }] })}
          >
            <PlusCircle size={12} /> tambah tautan
          </button>
        </div>

        {/* Latihan */}
        {data.latihan.length > 0 && (
          <div className="mt-6">
            <h3 className="text-[12pt] font-bold uppercase">Latihan Mandiri</h3>
            <div className="mt-1.5">
              <DaftarEditor items={data.latihan} onChange={(v) => patch({ latihan: v })} placeholder="pertanyaan latihan…" bernomor />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

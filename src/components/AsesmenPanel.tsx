"use client";

// ============================================================
// SIADIKK Ajar — Panel Lembar Asesmen (tab "Asesmen")
// Macam-macam bentuk asesmen: Pilihan Ganda (juga diekspor
// menjadi KUIS INTERAKTIF HTML untuk siswa), Uraian, Observasi/
// Jurnal Sikap, dan Refleksi. Hybrid: AI Gemini (BYOK) menyusun
// butir bila kunci ada; tanpa kunci guru tetap bisa mengisi
// manual. Semua butir dapat disunting, tersimpan di draf, dan
// tercetak rapi ala dokumen sekolah.
// ============================================================

import React, { useState } from "react";
import { Loader2, Sparkles, Printer, PlusCircle, MonitorSmartphone, Trash2 } from "lucide-react";
import type { JenisLembarAsesmen, LembarAsesmenData, ModulAjarFormState } from "@/types/modul-ajar";
import { generateLembarAsesmen } from "@/lib/gemini-byok";
import { getStoredApiKey } from "@/lib/local-storage";
import { buatHtmlKuis, unduhBerkas, namaBerkasAman } from "@/lib/kuis-html";

interface AsesmenPanelProps {
  formData: ModulAjarFormState;
  data: LembarAsesmenData;
  onChange: (data: LembarAsesmenData) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;
const HURUF = ["A", "B", "C", "D"];

const JENIS: { id: JenisLembarAsesmen; label: string; ket: string }[] = [
  { id: "pg", label: "Pilihan Ganda", ket: "lembar cetak + kuis interaktif siswa" },
  { id: "uraian", label: "Uraian / Essay", ket: "soal terbuka + rubrik guru" },
  { id: "observasi", label: "Observasi / Jurnal Sikap", ket: "rubrik pengamatan kelas" },
  { id: "refleksi", label: "Refleksi Siswa", ket: "perasaan & pemahaman diri" },
];

/** Lembar kosong — struktur aman untuk draf lama / draf baru */
export function lembarAsesmenKosong(jenis: JenisLembarAsesmen = "pg"): LembarAsesmenData {
  return {
    jenis,
    petunjuk: "",
    pg: [],
    uraian: [],
    observasi: [],
    refleksi: [],
  };
}

export default function AsesmenPanel({ formData, data, onChange }: AsesmenPanelProps) {
  const [jumlah, setJumlah] = useState(5);
  const [menyusun, setMenyusun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const jenisAktif = JENIS.find((j) => j.id === data.jenis) ?? JENIS[0];

  const patch = (p: Partial<LembarAsesmenData>) => onChange({ ...data, ...p });

  // ---------- Susun via AI (BYOK) ----------
  const handleSusun = async () => {
    if (menyusun) return;
    const key = getStoredApiKey();
    if (!key) {
      setError("API Key Gemini belum diisi (Pengaturan, kanan atas) — atau tambah butir manual di bawah.");
      return;
    }
    setMenyusun(true);
    setError(null);
    try {
      const hasil = await generateLembarAsesmen(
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
        data.jenis,
        jumlah
      );
      onChange(hasil);
      setInfo(`Lembar ${jenisAktif.label.toLowerCase()} siap — semua butir bisa disunting guru.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun lembar asesmen.");
    } finally {
      setMenyusun(false);
    }
  };

  // ---------- Tambah butir manual (tanpa AI) ----------
  const tambahButir = () => {
    if (data.jenis === "pg") {
      patch({ pg: [...data.pg, { pertanyaan: "", pilihan: ["", "", "", ""], kunci: "A" }] });
    } else if (data.jenis === "uraian") {
      patch({ uraian: [...data.uraian, { pertanyaan: "", kunciRubrik: "" }] });
    } else if (data.jenis === "observasi") {
      patch({ observasi: [...data.observasi, { aspek: "", indikator: [""] }] });
    } else {
      patch({ refleksi: [...data.refleksi, { pertanyaan: "" }] });
    }
  };

  const jumlahButir =
    data.jenis === "pg" ? data.pg.length
    : data.jenis === "uraian" ? data.uraian.length
    : data.jenis === "observasi" ? data.observasi.length
    : data.refleksi.length;

  // ---------- Unduh kuis interaktif HTML (jenis PG) ----------
  const handleUnduhKuis = () => {
    const soal = data.pg.filter((s) => s.pertanyaan.trim() && s.pilihan.some((p) => p.trim()));
    const terlewat = data.pg.length - soal.length;
    if (!soal.length) {
      setError("Butir pilihan ganda masih kosong — susun dulu lewat AI atau tambah manual (pertanyaan + minimal satu opsi).");
      return;
    }
    const html = buatHtmlKuis({
      judul: `Kuis ${formData.mataPelajaran} — ${formData.materiPokok || "Latihan"}`,
      mapel: formData.mataPelajaran,
      kelas: `${formData.kelas}, Fase ${formData.fase}`,
      petunjuk: data.petunjuk,
      soal,
    });
    unduhBerkas(
      namaBerkasAman(`kuis-${formData.materiPokok || formData.mataPelajaran}`, "html"),
      html
    );
    setInfo(
      `Kuis HTML terunduh (${soal.length} soal${terlewat > 0 ? `, ${terlewat} butir dilewati karena opsinya masih kosong` : ""}) — kirim berkas itu ke siswa (WhatsApp/grup kelas), langsung bisa dikerjakan di HP.`
    );
  };

  // ---------- Editor kecil ----------
  const baris = "w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11pt] outline-none focus:border-utama";

  return (
    <div>
      {/* ===== KONTROL (tidak tercetak) ===== */}
      <div className="no-print mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0f294a]">Lembar Asesmen</h3>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
            4 bentuk • kuis siswa HTML • siap cetak
          </span>
        </div>

        {/* Pilihan bentuk lembar */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {JENIS.map((j) => (
            <button
              key={j.id}
              type="button"
              onClick={() => {
                patch({ jenis: j.id });
                setError(null);
                setInfo(null);
              }}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                data.jenis === j.id
                  ? "border-utama bg-utama/5 shadow-sm"
                  : "border-slate-200 bg-white hover:border-utama/50"
              }`}
            >
              <span className={`block text-xs font-extrabold ${data.jenis === j.id ? "text-utama" : "text-slate-700"}`}>
                {j.label}
              </span>
              <span className="mt-0.5 block text-[10px] leading-snug text-slate-400">{j.ket}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            Jumlah butir:
            <select
              value={jumlah}
              onChange={(e) => setJumlah(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
            >
              {[3, 5, 8, 10, 15, 20].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleSusun}
            disabled={menyusun}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1d4ed8] to-blue-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-blue-800 disabled:opacity-40"
          >
            {menyusun ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {menyusun ? "Menyusun Lembar..." : "Susun dengan AI (Gemini)"}
          </button>
          <button
            type="button"
            onClick={tambahButir}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <PlusCircle size={14} /> Tambah Butir Manual
          </button>
          {data.jenis === "pg" && (
            <button
              type="button"
              onClick={handleUnduhKuis}
              disabled={data.pg.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
            >
              <MonitorSmartphone size={14} /> Unduh Kuis Interaktif (HTML)
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            disabled={jumlahButir === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-utama/40 bg-white px-3 py-2 text-xs font-extrabold text-utama hover:bg-utama/5 disabled:opacity-40"
          >
            <Printer size={14} /> Cetak Lembar
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Hybrid — dengan kunci Gemini di Pengaturan, AI menyusun butir sekaligus; tanpa kunci, guru tetap bisa menambah
          &amp; mengisi butir manual. Kuis interaktif adalah <b>berkas HTML mandiri</b> (tanpa internet) yang bisa
          dibagikan ke HP siswa; skor muncul otomatis di akhir.
          {data.jenis === "pg" && " Kunci jawaban ikut tercetak di halaman terakhir."}
        </p>
        {(info || error) && (
          <p className={`mt-1.5 text-[11px] font-semibold ${error ? "text-red-600" : "text-emerald-700"}`}>
            {error ?? info}
          </p>
        )}
      </div>

      {/* ===== LEMBAR DOKUMEN (ikut tercetak) ===== */}
      <div className="print-area mx-auto max-w-[210mm] bg-white px-[18mm] py-[16mm] shadow-xl text-black" style={SERIF}>
        <h2 className="text-center text-[13pt] font-bold uppercase">
          Lembar {jenisAktif.label}
        </h2>
        <p className="mt-1 text-center text-[11pt] font-bold">
          {formData.mataPelajaran} — {formData.materiPokok || "Materi"} ({formData.kelas}, Fase {formData.fase}, Semester {formData.semester})
        </p>

        {/* Kop identitas siswa */}
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-[11pt]">
          <span>Nama : ...................................</span>
          <span>Kelas : .....................</span>
          <span>Hari/Tanggal : .....................</span>
        </div>

        <p className="mt-3 text-[11pt]">
          <b>Petunjuk:</b>{" "}
          <input
            className="no-print min-w-[50%] flex-1 border-0 border-b border-dashed border-slate-400 bg-transparent px-1 outline-none"
            value={data.petunjuk}
            placeholder="tulis petunjuk pengerjaan…"
            onChange={(e) => patch({ petunjuk: e.target.value })}
          />
          <span className="hidden print:inline">{data.petunjuk || "…"}</span>
        </p>

        {/* ===== BENTUK 1: PILIHAN GANDA ===== */}
        {data.jenis === "pg" && (
          <div className="mt-5">
            {data.pg.length === 0 && (
              <p className="no-print mt-6 text-center text-[11pt] text-slate-400">
                Belum ada butir — klik <b>Susun dengan AI</b> atau <b>Tambah Butir Manual</b>.
              </p>
            )}
            {data.pg.map((b, i) => (
              <div key={i} className="mb-5 break-inside-avoid">
                <div className="flex items-start gap-2">
                  <span className="font-bold">{i + 1}.</span>
                  <input
                    className={`${baris} no-print flex-1 font-bold`}
                    value={b.pertanyaan}
                    placeholder="tulis pertanyaan soal…"
                    onChange={(e) => {
                      const pg = [...data.pg];
                      pg[i] = { ...b, pertanyaan: e.target.value };
                      patch({ pg });
                    }}
                  />
                  <span className="hidden whitespace-pre-wrap font-bold print:inline">{b.pertanyaan}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-1 gap-x-8 gap-y-1 pl-6 sm:grid-cols-2">
                  {b.pilihan.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-1.5">
                      <span className="font-bold">{HURUF[oi]}.</span>
                      <input
                        className={`${baris} no-print py-0.5 text-[10.5pt]`}
                        value={opt}
                        placeholder={`opsi ${HURUF[oi]}…`}
                        onChange={(e) => {
                          const pg = [...data.pg];
                          const pilihan = [...b.pilihan];
                          pilihan[oi] = e.target.value;
                          pg[i] = { ...b, pilihan };
                          patch({ pg });
                        }}
                      />
                      <span className="hidden whitespace-pre-wrap print:inline">{opt}</span>
                    </div>
                  ))}
                </div>
                {/* Kontrol kunci & hapus (tidak tercetak) */}
                <div className="no-print mt-1.5 flex items-center gap-3 pl-6">
                  <label className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                    Kunci:
                    <select
                      value={b.kunci}
                      onChange={(e) => {
                        const pg = [...data.pg];
                        pg[i] = { ...b, kunci: e.target.value };
                        patch({ pg });
                      }}
                      className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-bold"
                    >
                      {HURUF.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </label>
                  {b.pembahasan !== undefined && (
                    <input
                      className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5pt] italic outline-none"
                      value={b.pembahasan ?? ""}
                      placeholder="pembahasan singkat (tampil pada kuis siswa)…"
                      onChange={(e) => {
                        const pg = [...data.pg];
                        pg[i] = { ...b, pembahasan: e.target.value };
                        patch({ pg });
                      }}
                    />
                  )}
                  {b.pembahasan === undefined && (
                    <button
                      type="button"
                      onClick={() => {
                        const pg = [...data.pg];
                        pg[i] = { ...b, pembahasan: "" };
                        patch({ pg });
                      }}
                      className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-50"
                    >
                      + Pembahasan Kuis
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => patch({ pg: data.pg.filter((_, idx) => idx !== i) })}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={11} /> Hapus
                  </button>
                </div>
              </div>
            ))}

            {/* Kunci jawaban — halaman terakhir saat cetak */}
            {data.pg.some((b) => b.pertanyaan) && (
              <div className="mt-8 break-before-page border-t-2 border-dashed border-slate-300 pt-5">
                <p className="text-[12pt] font-bold underline">KUNCI JAWABAN (untuk guru)</p>
                <p className="mt-2 text-[11pt] leading-relaxed">
                  {data.pg
                    .map((b, i) => `${i + 1}.${b.kunci}`)
                    .join("   ")}
                </p>
                {data.pg.some((b) => b.pembahasan?.trim()) && (
                  <div className="mt-3 text-[10.5pt] leading-relaxed">
                    <b>Pembahasan singkat:</b>
                    <ol className="ml-6 list-decimal">
                      {data.pg.map((b, i) =>
                        b.pembahasan?.trim() ? (
                          <li key={i} className="mb-0.5">{b.pembahasan}</li>
                        ) : null
                      )}
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== BENTUK 2: URAIAN ===== */}
        {data.jenis === "uraian" && (
          <div className="mt-5">
            {data.uraian.length === 0 && (
              <p className="no-print mt-6 text-center text-[11pt] text-slate-400">
                Belum ada butir — klik <b>Susun dengan AI</b> atau <b>Tambah Butir Manual</b>.
              </p>
            )}
            {data.uraian.map((b, i) => (
              <div key={i} className="mb-6 break-inside-avoid">
                <div className="flex items-start gap-2">
                  <span className="font-bold">{i + 1}.</span>
                  <input
                    className={`${baris} no-print flex-1 font-bold`}
                    value={b.pertanyaan}
                    placeholder="tulis soal uraian…"
                    onChange={(e) => {
                      const uraian = [...data.uraian];
                      uraian[i] = { ...b, pertanyaan: e.target.value };
                      patch({ uraian });
                    }}
                  />
                  <span className="hidden whitespace-pre-wrap font-bold print:inline">{b.pertanyaan}</span>
                </div>
                <div className="ml-6 mt-1 space-y-[10mm]">
                  <div className="border-b border-dotted border-slate-500"></div>
                  <div className="border-b border-dotted border-slate-500"></div>
                  <div className="border-b border-dotted border-slate-500"></div>
                  <div className="border-b border-dotted border-slate-500"></div>
                </div>
                <div className="no-print mt-1.5 flex items-center gap-2 pl-6">
                  <input
                    className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5pt] italic outline-none"
                    value={b.kunciRubrik ?? ""}
                    placeholder="kunci/rubrik untuk guru (tidak tercetak)…"
                    onChange={(e) => {
                      const uraian = [...data.uraian];
                      uraian[i] = { ...b, kunciRubrik: e.target.value };
                      patch({ uraian });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => patch({ uraian: data.uraian.filter((_, idx) => idx !== i) })}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={11} /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ===== BENTUK 3: OBSERVASI / JURNAL SIKAP ===== */}
        {data.jenis === "observasi" && (
          <div className="mt-5">
            {data.observasi.length === 0 && (
              <p className="no-print mt-6 text-center text-[11pt] text-slate-400">
                Belum ada aspek — klik <b>Susun dengan AI</b> atau <b>Tambah Butir Manual</b>.
              </p>
            )}
            <table className="mt-2 w-full border-collapse text-[10.5pt]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-2 py-1 w-8">No</th>
                  <th className="border border-slate-400 px-2 py-1 text-left">Aspek yang Diamati &amp; Indikator</th>
                  <th className="border border-slate-400 px-1 py-1 w-24">Skor 1–4</th>
                  <th className="no-print border border-slate-400 px-1 py-1 w-10"></th>
                </tr>
              </thead>
              <tbody>
                {data.observasi.map((a, i) => (
                  <tr key={i} className="break-inside-avoid">
                    <td className="border border-slate-400 px-2 py-1 text-center">{i + 1}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <input
                        className={`${baris} no-print py-0.5 font-bold`}
                        value={a.aspek}
                        placeholder="aspek sikap/keterampilan…"
                        onChange={(e) => {
                          const observasi = [...data.observasi];
                          observasi[i] = { ...a, aspek: e.target.value };
                          patch({ observasi });
                        }}
                      />
                      <span className="hidden font-bold print:inline">{a.aspek}</span>
                      <div className="mt-1 space-y-1">
                        {a.indikator.map((ind, ii) => (
                          <div key={ii} className="flex items-center gap-1.5">
                            <span className="text-slate-500">–</span>
                            <input
                              className={`${baris} no-print py-0.5 text-[10pt]`}
                              value={ind}
                              placeholder="indikator perilaku…"
                              onChange={(e) => {
                                const observasi = [...data.observasi];
                                const indikator = [...a.indikator];
                                indikator[ii] = e.target.value;
                                observasi[i] = { ...a, indikator };
                                patch({ observasi });
                              }}
                            />
                            <span className="hidden whitespace-pre-wrap print:inline">{ind}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const observasi = [...data.observasi];
                                observasi[i] = { ...a, indikator: a.indikator.filter((_, x) => x !== ii) };
                                patch({ observasi });
                              }}
                              className="no-print text-[10px] font-bold text-red-400 hover:text-red-600"
                              title="Hapus indikator"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const observasi = [...data.observasi];
                          observasi[i] = { ...a, indikator: [...a.indikator, ""] };
                          patch({ observasi });
                        }}
                        className="no-print mt-1 text-[10px] font-bold text-blue-600 hover:underline"
                      >
                        + indikator
                      </button>
                    </td>
                    <td className="border border-slate-400 px-1 py-1 text-center align-middle">
                      <span className="tracking-[6px]">1 2 3 4</span>
                    </td>
                    <td className="no-print border border-slate-400 px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => patch({ observasi: data.observasi.filter((_, idx) => idx !== i) })}
                        className="text-red-500 hover:text-red-700"
                        title="Hapus aspek"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[10pt] italic text-slate-600">
              Skor: 1 = belum tampak · 2 = mulai tampak · 3 = tampak · 4 = sangat konsisten. Nama siswa diisi per baris
              saat dipakai (bisa difotokopi).
            </p>
          </div>
        )}

        {/* ===== BENTUK 4: REFLEKSI ===== */}
        {data.jenis === "refleksi" && (
          <div className="mt-5">
            {data.refleksi.length === 0 && (
              <p className="no-print mt-6 text-center text-[11pt] text-slate-400">
                Belum ada pertanyaan refleksi — klik <b>Susun dengan AI</b> atau <b>Tambah Butir Manual</b>.
              </p>
            )}
            {data.refleksi.map((b, i) => (
              <div key={i} className="mb-6 break-inside-avoid">
                <div className="flex items-start gap-2">
                  <span className="font-bold">{i + 1}.</span>
                  <input
                    className={`${baris} no-print flex-1 font-bold`}
                    value={b.pertanyaan}
                    placeholder="pertanyaan refleksi…"
                    onChange={(e) => {
                      const refleksi = [...data.refleksi];
                      refleksi[i] = { pertanyaan: e.target.value };
                      patch({ refleksi });
                    }}
                  />
                  <span className="hidden whitespace-pre-wrap font-bold print:inline">{b.pertanyaan}</span>
                  <button
                    type="button"
                    onClick={() => patch({ refleksi: data.refleksi.filter((_, idx) => idx !== i) })}
                    className="no-print text-red-500 hover:text-red-700"
                    title="Hapus pertanyaan"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div className="ml-6 mt-1 space-y-[8mm]">
                  <div className="border-b border-dotted border-slate-500"></div>
                  <div className="border-b border-dotted border-slate-500"></div>
                </div>
              </div>
            ))}
            <p className="mt-4 text-[11pt]">
              Yang paling berkesan hari ini: ......................................................
              <br />
              Hal yang masih sulit: ......................................................
            </p>
          </div>
        )}

        {/* Tanda tangan */}
        {jumlahButir > 0 && (
          <div className="mt-10 flex justify-end">
            <div className="text-center text-[11pt]">
              <p>{formData.kelas ? "Guru Kelas" : "Guru Mata Pelajaran"}</p>
              <div className="h-[18mm]"></div>
              <p className="underline">.............................................</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

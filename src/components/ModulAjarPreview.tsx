"use client";

// ============================================================
// SIADIKK Ajar — Tampilan Dokumen Modul Ajar
// Pratinjau meniru hasil .docx: Times New Roman, teks hitam
// polos, penomoran hierarki (A. / 1. / a. / 1) / a)) tanpa
// warna khas template AI. Kop surat dinamis + live inline edit.
// ============================================================

import React from "react";
import { Upload, Link2, ImagePlus } from "lucide-react";
import type { GeneratedModul, ModulAjarFormState, SchoolProfile, ImageSlot } from "@/types/modul-ajar";
import { compressImageFile, safeImageUrl } from "@/lib/local-storage";
import FreeEduImageGenerator from "@/components/FreeEduImageGenerator";

interface ModulAjarPreviewProps {
  formData: ModulAjarFormState;
  profil: SchoolProfile | null;
  data: GeneratedModul;
  images: ImageSlot;
  onImageChange: (slot: keyof ImageSlot, dataUrl?: string) => void;
  onEditText: (path: string, value: string) => void;
}

const SERIF = { fontFamily: '"Times New Roman", Times, Georgia, serif' } as const;

/** Teks yang bisa diedit langsung (live inline edit) */
function Editable({
  value,
  path,
  onEditText,
  className,
}: {
  value: string;
  path: string;
  onEditText: (path: string, value: string) => void;
  className?: string;
}) {
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      data-placeholder="Klik untuk mengedit..."
      className={`editable cursor-text ${className ?? ""}`}
      onBlur={(e) => {
        const next = e.currentTarget.innerText.replace(/\u00a0/g, " ").trim();
        if (next !== value) onEditText(path, next);
        e.currentTarget.innerText = next || value;
      }}
    >
      {value}
    </span>
  );
}

/** Daftar bernomor polos "1) 2) 3)" — angka statis di luar area edit */
function EditableList({
  items,
  basePath,
  onEditText,
  marker = "angka",
  className = "",
}: {
  items: string[];
  basePath: string;
  onEditText: (path: string, value: string) => void;
  marker?: "angka" | "huruf" | "bullet";
  className?: string;
}) {
  const tanda = (i: number) =>
    marker === "angka"
      ? `${i + 1})`
      : marker === "huruf"
        ? `${String.fromCharCode(97 + (i % 26))})`
        : "–";
  return (
    <ol className="list-none space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className={`flex gap-2 text-justify ${className}`}>
          <span className="shrink-0">{tanda(i)}</span>
          <Editable value={item} path={`${basePath}.${i}`} onEditText={onEditText} className="flex-1" />
        </li>
      ))}
    </ol>
  );
}

function SectionTitle({ no, children }: { no: string; children: React.ReactNode }) {
  return (
    <h3 className="mt-7 mb-3 text-[13pt] font-bold uppercase text-black">
      {no}. {children}
    </h3>
  );
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="mt-5 mb-2 text-[12pt] font-bold text-black">{children}</h4>;
}

function AnakTitle({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 mb-1.5 pl-6 text-[12pt] font-bold text-black">{children}</p>;
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex border-b border-slate-300 py-1.5 text-[11pt] last:border-0">
      <span className="w-40 sm:w-60 shrink-0 font-bold text-black">{label}</span>
      <span className="w-6 shrink-0 text-black">:</span>
      <span className="min-w-0 flex-1 text-black">{value}</span>
    </div>
  );
}

/** Slot gambar opsional di dalam dokumen */
function ImageSlotBox({
  label,
  src,
  onPick,
  onClear,
  onUrl,
}: {
  label: string;
  src?: string;
  onPick: (file: File) => void;
  onClear: () => void;
  onUrl: () => void;
}) {
  return (
    <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
          <ImagePlus size={14} /> {label}
        </span>
        <span className="flex gap-1.5 no-print">
          <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
            <Upload size={12} /> Unggah
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPick(f);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={onUrl}
            className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
          >
            <Link2 size={12} /> URL
          </button>
          {src && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            >
              Hapus
            </button>
          )}
        </span>
      </div>
      {src ? (
        <img src={safeImageUrl(src) ?? undefined} alt={label} className="max-h-[90mm] w-full rounded-lg border border-slate-200 object-contain" />
      ) : (
        <div className="flex h-[45mm] items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-400">
          Slot gambar (opsional) — akan ikut tercetak &amp; tersimpan di draf
        </div>
      )}
    </div>
  );
}

export default function ModulAjarPreview({
  formData,
  profil,
  data,
  images,
  onImageChange,
  onEditText,
}: ModulAjarPreviewProps) {
  const nomorGuru = profil?.nomorGuru || "-";
  const isMendalam = (formData.versi ?? "merdeka") === "mendalam";
  const pilihUrl = (slot: keyof ImageSlot) => {
    const url = window.prompt("Tempel tautan URL gambar (https):\nContoh: https://contoh.org/diagram.jpg");
    if (!url) return;
    const clean = safeImageUrl(url);
    if (!clean) {
      window.alert("URL tidak diizinkan. Gunakan tautan https:// langsung ke berkas gambar.");
      return;
    }
    onImageChange(slot, clean);
  };

  return (
    <div
      className="print-area mx-auto max-w-[210mm] bg-white px-[18mm] py-[16mm] shadow-xl text-black"
      style={SERIF}
    >
      {/* ===== KOP SURAT DINAMIS ===== */}
      <header className="border-b-4 border-double border-black pb-3 text-center">
        {profil?.logoUrl && (
          <img src={safeImageUrl(profil.logoUrl) ?? undefined} alt="Logo" className="mx-auto mb-2 h-[18mm] w-[18mm] object-contain" />
        )}
        {profil?.instansiInduk?.trim() && (
          <p className="text-[11pt] font-bold tracking-wide text-black uppercase">{profil.instansiInduk}</p>
        )}
        {profil?.dinasTerkait?.trim() && (
          <p className="text-[11pt] font-bold tracking-wide text-black uppercase">{profil.dinasTerkait}</p>
        )}
        {profil?.unitWilayah?.trim() && (
          <p className="text-[11pt] font-bold tracking-wide text-black uppercase">{profil.unitWilayah}</p>
        )}
        <h2 className="mt-1 text-[14pt] font-bold tracking-wide text-black uppercase">
          {profil?.namaSekolah?.trim() || "NAMA SATUAN PENDIDIKAN"}
        </h2>
      </header>

      <div className="mt-4 text-center">
        <h1 className="text-[13pt] font-bold text-black">
          {isMendalam ? "MODUL AJAR PEMBELAJARAN MENDALAM (DEEP LEARNING)" : "MODUL AJAR KURIKULUM MERDEKA & DEEP LEARNING"}
        </h1>
        <p className="mt-1 text-[12pt] font-bold text-black uppercase">
          {formData.mataPelajaran} — {formData.materiPokok}
        </p>
      </div>

      {/* ===== A. INFORMASI UMUM ===== */}
      <SectionTitle no="A">INFORMASI UMUM</SectionTitle>
      <div id="doc-identitas" className="border border-slate-400 px-4 py-2">
        <InfoRow label="Nama Satuan Pendidikan" value={profil?.namaSekolah || "-"} />
        <InfoRow
          label="Penyusun / Guru"
          value={`${profil?.namaGuru || "-"} (${profil?.jenisNomorGuru || "NIP"}: ${nomorGuru})`}
        />
        <InfoRow label="Jenjang / Kelas / Fase" value={`${formData.jenjang} / ${formData.kelas} / Fase ${formData.fase}`} />
        <InfoRow label="Mata Pelajaran" value={formData.mataPelajaran} />
        <InfoRow label="Topik / Materi Pokok" value={formData.materiPokok} />
        <InfoRow
          label="Semester / Tahun Pelajaran"
          value={`Semester ${formData.semester} (${formData.semester === 1 ? "Ganjil" : "Genap"}) / ${profil?.tahunPelajaran || "-"}`}
        />
        <InfoRow label="Alokasi Waktu" value={formData.alokasiWaktu} />
        <InfoRow label="Model Pembelajaran" value={formData.modelPembelajaran} />
        {(formData.metodeKhusus?.trim() || formData.mediaAjar?.trim() || formData.gameInteraktif?.trim()) && (
          <InfoRow
            label="Metode / Media & Game Khusus"
            value={
              [
                formData.metodeKhusus?.trim() ? `Metode: ${formData.metodeKhusus.trim()}` : "",
                formData.mediaAjar?.trim() ? `Media: ${formData.mediaAjar.trim()}` : "",
                formData.gameInteraktif?.trim() ? `Game interaktif: ${formData.gameInteraktif.trim()}` : "",
              ]
                .filter(Boolean)
                .join(" | ")
            }
          />
        )}
        {formData.instruksiKhusus?.trim() && (
          <InfoRow label="Masukan Khusus Guru" value={formData.instruksiKhusus.trim()} />
        )}
        {isMendalam ? (
          <InfoRow
            label="Dimensi Profil Lulusan (8 Dimensi)"
            value={
              (data.dimensiProfilLulusan ?? []).length > 0
                ? data.dimensiProfilLulusan!.join("; ")
                : "Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi (dipilih sesuai fokus materi)"
            }
          />
        ) : (
          <InfoRow
            label="Dimensi Profil Pelajar Pancasila"
            value="Beriman & Bertakwa, Berkebinekaan Global, Bergotong Royong, Mandiri, Bernalar Kritis, Kreatif (disesuaikan fokus materi)"
          />
        )}
        <InfoRow label="Sarana & Prasarana" value="Papan tulis, LCD/proyektor, alat peraga/media relevan mapel, LKPD, sumber belajar digital" />
      </div>

      {/* ===== B. KOMPONEN INTI ===== */}
      <SectionTitle no="B">KOMPONEN INTI</SectionTitle>

      <SubTitle>1. Capaian Pembelajaran (CP)</SubTitle>
      <p className="text-justify leading-relaxed text-black">
        <Editable value={data.capaianPembelajaran} path="capaianPembelajaran" onEditText={onEditText} />
      </p>

      <SubTitle>2. Tujuan Pembelajaran (TP)</SubTitle>
      <EditableList items={data.tujuanPembelajaran} basePath="tujuanPembelajaran" onEditText={onEditText} />

      <SubTitle>3. Pemahaman Bermakna</SubTitle>
      <EditableList items={data.pemahamanBermakna} basePath="pemahamanBermakna" onEditText={onEditText} />

      <SubTitle>4. Pertanyaan Pemantik</SubTitle>
      <EditableList items={data.pertanyaanPemantik} basePath="pertanyaanPemantik" onEditText={onEditText} />

      <div id="doc-kegiatan">
      <SubTitle>5. Langkah-Langkah Kegiatan Pembelajaran</SubTitle>
      <AnakTitle>a. Kegiatan Pendahuluan</AnakTitle>
      <EditableList items={data.pendahuluan} basePath="pendahuluan" onEditText={onEditText} />

      <AnakTitle>
        {isMendalam
          ? "b. Kegiatan Inti (Kerangka Memahami — Mengaplikasi — Merefleksi)"
          : `b. Kegiatan Inti (${formData.modelPembelajaran})`}
      </AnakTitle>
      <div className="space-y-2">
        {data.kegiatanInti.map((fase, fi) => (
          <div key={fi}>
            <p className="pl-6 font-bold">
              {fi + 1}){" "}
              <Editable value={fase.fase} path={`kegiatanIntiList.${fi}.nama`} onEditText={onEditText} />
              {fase.durasi?.trim() ? (
                <>
                  {" "}
                  <Editable
                    value={`(${fase.durasi.trim()})`}
                    path={`kegiatanIntiList.${fi}.durasi`}
                    onEditText={onEditText}
                  />
                </>
              ) : null}
            </p>
            <EditableList
              items={fase.langkah ?? []}
              basePath={`kegiatanIntiList.${fi}.langkah`}
              onEditText={onEditText}
              marker="huruf"
              className="pl-10"
            />
          </div>
        ))}
      </div>

      {/* Slot gambar: Ilustrasi / Diagram Materi — generator AI gratis (SVG vektor / ilustrasi) + unggah + URL */}
      <FreeEduImageGenerator
        labelSlot="Ilustrasi / Diagram Materi (Materi Bergambar)"
        mapel={formData.mataPelajaran}
        topik={formData.materiPokok}
        kelas={`${formData.kelas}, Fase ${formData.fase}`}
        value={images.ilustrasiMateri}
        onChange={(url) => onImageChange("ilustrasiMateri", url)}
      />

      <AnakTitle>c. Kegiatan Penutup</AnakTitle>
      <EditableList items={data.penutup} basePath="penutup" onEditText={onEditText} />
      </div>

      <SubTitle>6. Asesmen Awal (Diagnostik)</SubTitle>
      <EditableList
        items={data.asesmenDiagnostik.kognitif}
        basePath="diagnostik.kognitif"
        onEditText={onEditText}
        marker="huruf"
      />
      <p className="mt-2 text-[11pt] text-black">
        <b>Pemetaan non-kognitif:</b>
      </p>
      <EditableList
        items={data.asesmenDiagnostik.nonKognitif}
        basePath="diagnostik.nonKognitif"
        onEditText={onEditText}
        marker="bullet"
      />
      <p className="mt-2 text-justify text-black">
        <b>Tindak lanjut:</b>{" "}
        <Editable value={data.asesmenDiagnostik.tindakLanjut} path="asesmenDiagnostik.tindakLanjut" onEditText={onEditText} />
      </p>

      <SubTitle>7. Fokus Pembelajaran Berdiferensiasi</SubTitle>
      <EditableList
        items={[
          `Diferensiasi Konten: ${data.diferensiasi.konten}`,
          `Diferensiasi Proses: ${data.diferensiasi.proses}`,
          `Diferensiasi Produk: ${data.diferensiasi.produk}`,
        ]}
        basePath="diferensiasiList"
        onEditText={onEditText}
        marker="huruf"
      />

      <SubTitle>
        {isMendalam
          ? "8. Prinsip Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)"
          : "8. Integrasi Tiga Pilar Deep Learning"}
      </SubTitle>
      <EditableList
        items={
          isMendalam
            ? [
                `Berkesadaran / Mindful: ${data.deepLearning.mindful}`,
                `Bermakna / Meaningful: ${data.deepLearning.meaningful}`,
                `Menggembirakan / Joyful: ${data.deepLearning.joyful}`,
              ]
            : [
                `Mindful (Berkesadaran): ${data.deepLearning.mindful}`,
                `Meaningful (Bermakna): ${data.deepLearning.meaningful}`,
                `Joyful (Menggembirakan): ${data.deepLearning.joyful}`,
              ]
        }
        basePath="deepLearningList"
        onEditText={onEditText}
        marker="huruf"
      />

      {/* Khusus versi terbaru Pembelajaran Mendalam: Empat Komponen PM */}
      {isMendalam && (
        <>
          <SubTitle>9. Empat Komponen Pembelajaran Mendalam</SubTitle>
          {[
            ["a. Praktik Pedagogis: ", data.praktikPedagogis, "praktikPedagogis"],
            ["b. Kemitraan Pembelajaran: ", data.kemitraanPembelajaran, "kemitraanPembelajaran"],
            ["c. Lingkungan Pembelajaran: ", data.lingkunganPembelajaran, "lingkunganPembelajaran"],
            ["d. Pemanfaatan Digital: ", data.pemanfaatanDigital, "pemanfaatanDigital"],
          ].map(([label, nilai, path]) => (
            <p key={path as string} className="mt-1.5 text-justify text-black">
              <b>{label}</b>
              <Editable value={(nilai as string) || "-"} path={path as string} onEditText={onEditText} />
            </p>
          ))}
        </>
      )}

      {/* ===== C. ASESMEN ===== */}
      <div id="doc-asesmen">
      <SectionTitle no="C">ASESMEN</SectionTitle>
      <SubTitle>1. Rubrik Penilaian Formatif (4 Kriteria Skala)</SubTitle>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[10pt]">
          <thead>
            <tr>
              {["Aspek Penilaian", "Sangat Baik (4)", "Baik (3)", "Cukup (2)", "Perlu Bimbingan (1)"].map((h, i) => (
                <th
                  key={i}
                  className={`border border-black px-2 py-1.5 text-black ${i === 0 ? "text-left" : "text-center"} font-bold`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [
                "Pemahaman Konsep",
                "Menjelaskan konsep secara akurat, mendalam, dan memberi contoh kontekstual tepat.",
                "Menjelaskan konsep dengan benar namun contoh masih bersifat standar buku teks.",
                "Memahami sebagian konsep utama, masih ada kekeliruan kecil saat analisis.",
                "Belum memahami konsep dasar dan memerlukan pendampingan intensif guru.",
              ],
              [
                "Kolaborasi & Sikap",
                "Sangat aktif berbagi tugas, menghargai pendapat teman, dan santun berdiskusi.",
                "Aktif berpartisipasi dalam kelompok dan menyelesaikan tugas bagiannya dengan baik.",
                "Cukup berpartisipasi namun terkadang pasif jika tidak diingatkan rekan.",
                "Belum terlibat aktif dalam kerja kelompok dan memerlukan bimbingan.",
              ],
              [
                "Komunikasi & Karya",
                "Menyajikan hasil runut, percaya diri, jelas, serta mampu menjawab pertanyaan.",
                "Menyajikan hasil dengan jelas dan percaya diri, masih dominan membaca catatan.",
                "Menyajikan hasil kurang terstruktur namun inti pesan masih dapat dipahami.",
                "Ragu-ragu menyampaikan pendapat dan membutuhkan dorongan penuh guru.",
              ],
            ].map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td
                    key={j}
                    className={`border border-black px-2 py-1.5 align-top text-black ${j === 0 ? "font-bold" : ""}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SubTitle>2. Asesmen Sumatif — Soal Pilihan Ganda</SubTitle>
      {data.asesmenSumatif.soalPG.map((q, i) => (
        <div key={i} className="mb-4">
          <p className="text-justify font-bold">
            <Editable value={`${i + 1}. ${q.pertanyaan}`} path={`soalPG.${i}.pertanyaan`} onEditText={onEditText} />
          </p>
          <div className="mt-1 grid grid-cols-1 gap-1 pl-12 sm:grid-cols-2">
            {q.pilihan.map((opt, j) => (
              <p key={j} className="text-black">
                <Editable value={opt} path={`soalPG.${i}.pilihan.${j}`} onEditText={onEditText} />
              </p>
            ))}
          </div>
          <p className="pl-12 italic text-black">Kunci Jawaban: {q.kunci}</p>
        </div>
      ))}

      <SubTitle>3. Asesmen Sumatif — Soal Uraian</SubTitle>
      {data.asesmenSumatif.soalUraian.map((q, i) => (
        <div key={i} className="mb-4">
          <p className="text-justify font-bold">
            <Editable value={`${i + 1}. ${q.pertanyaan}`} path={`soalUraian.${i}.pertanyaan`} onEditText={onEditText} />
          </p>
          <p className="pl-12 italic text-black">
            <Editable value={`Pedoman Jawaban: ${q.kunci}`} path={`soalUraian.${i}.kunci`} onEditText={onEditText} />
          </p>
        </div>
      ))}

      <SubTitle>4. Pedoman Penskoran</SubTitle>
      <p className="text-justify text-black">
        Skor akhir = (Skor Perolehan / Skor Maksimal) × 100. Ketuntasan individu ditetapkan pada KKTP = 75;
        peserta didik yang belum mencapai KKTP mengikuti remedial, dan yang telah mencapainya diberi pengayaan.
      </p>

      <SubTitle>5. Pengayaan dan Remedial</SubTitle>
      <p className="mt-1 text-justify text-black">
        <b>Pengayaan: </b>
        <Editable value={data.pengayaan || "-"} path="pengayaan" onEditText={onEditText} />
      </p>
      <p className="mt-1 text-justify text-black">
        <b>Remedial: </b>
        <Editable value={data.remedial || "-"} path="remedial" onEditText={onEditText} />
      </p>
      </div>

      {/* Slot gambar: Dokumentasi Kegiatan */}
      <ImageSlotBox
        label="Dokumentasi Kegiatan Pembelajaran"
        src={images.dokumentasiKegiatan}
        onPick={async (f) => onImageChange("dokumentasiKegiatan", await compressImageFile(f))}
        onClear={() => onImageChange("dokumentasiKegiatan", undefined)}
        onUrl={() => pilihUrl("dokumentasiKegiatan")}
      />

      {/* ===== BLOK PENGESAHAN ===== */}
      <div className="mt-10 grid grid-cols-2 gap-4 text-[12pt] text-black">
        <div>
          <p>Mengetahui,</p>
          <p className="font-bold">Kepala Sekolah,</p>
          <div className="h-16" />
          <p className="font-bold underline">{profil?.namaKepsek || "........................."}</p>
          <p>
            {profil?.jenisNomorKepsek || "NIP"}. {profil?.nomorKepsek || "-"}
          </p>
        </div>
        <div>
          <p>
            {profil?.kotaPenetapan || "................"}, {profil?.tanggalDokumen || "..."}
          </p>
          <p className="font-bold">Guru Mata Pelajaran,</p>
          <div className="h-16" />
          <p className="font-bold underline">{profil?.namaGuru || "........................."}</p>
          <p>
            {profil?.jenisNomorGuru || "NIP"}. {nomorGuru}
          </p>
        </div>
      </div>
    </div>
  );
}

"use client";

// ============================================================
// SIADIKK Ajar — Generator Gambar Edukasi Gratis (Materi Bergambar & LKPD)
// Mode 1: Diagram Bagan SVG vektor via Gemini (model aktif BYOK, free tier text)
// Mode 2: Ilustrasi raster via Pollinations.ai (tanpa API key)
// Mode 3: AI Premium via server skill z-ai (tanpa API key, kualitas tinggi)
// Mode 4: Foto Nyata dari web via Openverse/Wikimedia (server, tanpa CLI)
// Mode 5: Unggah file dari perangkat guru (offline)
// Kunci Gemini dibaca dari localStorage guru & dikirim langsung ke Google.
// ============================================================

import React, { useEffect, useRef, useState } from "react";
import { getStoredApiKey, safeImageUrl } from "@/lib/local-storage";
import { buatGambarAiDenganFallback, premiumAiTersedia } from "@/lib/buat-gambar-ai";
import { sanitizeSvgText } from "@/lib/image-utils";
import { GEMINI_API_BASE, resolveGeminiEndpoint } from "@/lib/gemini-byok";

type ModeGambar = "diagram" | "ilustrasi" | "premium" | "foto";

interface HasilFotoWeb {
  url: string;
  caption: string;
  source: string;
}

interface FreeEduImageGeneratorProps {
  mapel: string;
  topik: string;
  kelas: string;
  labelSlot: string;
  value?: string; // Data URL (data:image/svg+xml... / data:image/png...) atau URL gambar
  onChange: (imageUrl: string) => void; // "" = hapus
  /** Ukuran gambar AI premium — default 1344x768 (landscape) */
  sizePremium?: string;
}

export default function FreeEduImageGenerator({
  mapel,
  topik,
  kelas,
  labelSlot,
  value,
  onChange,
  sizePremium = "1344x768",
}: FreeEduImageGeneratorProps) {
  const [mode, setMode] = useState<ModeGambar>("diagram");
  const autoPrompt = `Ilustrasi edukasi ${mapel} tentang ${topik || "materi pembelajaran"} untuk siswa ${kelas}`;
  const [customPrompt, setCustomPrompt] = useState(autoPrompt);
  const [customEdited, setCustomEdited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hasilFoto, setHasilFoto] = useState<HasilFotoWeb[] | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  // Prefill deskripsi otomatis saat konteks modul berubah (tidak menimpa hasil editan guru)
  useEffect(() => {
    if (!customEdited) setCustomPrompt(autoPrompt);
  }, [autoPrompt, customEdited]);

  // Mode 1: Diagram vektor SVG via model Gemini aktif (teks -> SVG, free tier)
  const generateFreeSvgDiagram = async () => {
    const userKey = getStoredApiKey();
    if (!userKey) {
      throw new Error(
        "Masukkan Gemini API Key gratis Anda di panel atas untuk membuat Diagram SVG, atau pilih mode AI Premium / Ilustrasi Gratis."
      );
    }

    // Kombinasi versi API × model dideteksi dengan uji generate nyata
    const ep = await resolveGeminiEndpoint(userKey);
    const endpoint = `${GEMINI_API_BASE}/${ep.endpoint.version}/models/${ep.endpoint.model}:generateContent`;

    const prompt = `Buatkan kode SVG edukatif yang bersih, cerah, dan mudah dipahami anak sekolah untuk materi:
- Mata Pelajaran: ${mapel}
- Topik: ${topik}
- Jenjang: ${kelas}
- Deskripsi: ${customPrompt}

Aturan Wajib:
1. Keluarkan HANYA kode <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">...</svg> tanpa markdown \`\`\`xml atau teks penjelasan apapun.
2. Gunakan latar belakang putih (#ffffff), warna edukatif yang kontras, bentuk geometris/ikon rapi, dan label teks Bahasa Indonesia yang jelas terbaca (font-family="sans-serif").
3. Pastikan tidak ada teks yang bertumpuk atau terpotong keluar dari viewBox 800x450.`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": userKey.trim(),
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
      }),
    });

    if (!res.ok) {
      if (res.status === 400 || res.status === 403) {
        throw new Error("API Key Gemini tidak valid/diblokir. Periksa panel API Key di atas.");
      }
      if (res.status === 429) {
        throw new Error("Kuota Gemini Anda sedang habis. Tunggu beberapa lalu coba lagi.");
      }
      throw new Error("Gagal membuat diagram SVG. Periksa kuota Gemini Anda.");
    }

    const data = await res.json();
    let svgText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    // Bersihkan markdown wrapper bila ada
    svgText = svgText
      .replace(/```(?:xml|svg|html)?/gi, "")
      .replace(/```/g, "")
      .trim();

    const svgMatch = svgText.match(/<svg[\s\S]*<\/svg>/i);
    if (!svgMatch) {
      throw new Error("Format diagram tidak valid, silakan klik ulang.");
    }

    // Sanitasi defense-in-depth sebelum disimpan & dirender
    const cleanSvg = sanitizeSvgText(svgMatch[0]);
    const encodedSvg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`;
    onChange(encodedSvg);
  };

  // Mode 2: Ilustrasi raster gratis tanpa API key via Pollinations.ai
  const generateFreeIllustration = async () => {
    const cleanTopic = encodeURIComponent(
      `clean educational textbook illustration, flat vector style, child friendly, white background, ${customPrompt}`
    );
    const seed = Math.floor(Math.random() * 100000);
    const url = `https://image.pollinations.ai/prompt/${cleanTopic}?width=800&height=450&nologo=true&seed=${seed}`;

    // Preload gambar agar loading state akurat sebelum tampil
    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () =>
        reject(
          new Error("Server gambar gratis sedang antre. Tunggu 30 detik lalu coba lagi.")
        );
      img.src = url;
    });

    onChange(url);
  };

  // Mode 3: AI Premium via server skill z-ai (tanpa API key guru)
  const generatePremiumAi = async () => {
    // Probe sekali dulu — bila layanan tidak tersedia di environment ini,
    // beri pesan ramah TANPA mengirim request yang pasti gagal (no console spam).
    if (!(await premiumAiTersedia())) {
      throw new Error(
        "AI Premium belum tersedia di server ini. Silakan pakai mode 'Ilustrasi Gratis' atau 'Diagram' — hasilnya tetap bagus."
      );
    }
    const res = await fetch("/api/ai/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: `${customPrompt}, clean educational flat vector illustration, child friendly, bright colors, high quality`,
        size: sizePremium,
      }),
    });
    const data = (await res.json().catch(() => null)) as { dataUrl?: string; error?: string } | null;
    if (!res.ok || !data?.dataUrl) {
      throw new Error(data?.error || "Server gambar AI premium gagal dipanggil. Coba mode lain.");
    }
    onChange(data.dataUrl);
  };

  // Mode 4: Foto nyata dari web via server skill z-ai image-search
  const cariFotoWeb = async () => {
    const res = await fetch("/api/ai/search-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: customPrompt, count: 4 }),
    });
    const data = (await res.json().catch(() => null)) as
      | { results?: HasilFotoWeb[]; error?: string; fallback?: string }
      | null;
    if (!res.ok || !data?.results) {
      // Server hosting (mis. serverless) tanpa layanan pencarian foto →
      // jatuh OTOMATIS ke Ilustrasi AI gratis dengan deskripsi yang sama,
      // tanpa menggagalkan aksi guru (501 + fallback flag dari route).
      if (res.status === 501 || data?.fallback === "ilustrasi-gratis") {
        setLoadingLabel("Foto web tidak tersedia — membuat ilustrasi AI gratis...");
        const url = await buatGambarAiDenganFallback(customPrompt);
        onChange(url);
        return;
      }
      throw new Error(data?.error || "Pencarian foto web gagal. Coba lagi.");
    }
    if (!data.results.length) {
      throw new Error(
        data?.error || "Tidak ada foto ditemukan untuk deskripsi itu. Ubah deskripsi lalu coba lagi."
      );
    }
    setHasilFoto(data.results);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setHasilFoto(null);
    try {
      if (mode === "diagram") {
        setLoadingLabel("Membuat diagram SVG...");
        await generateFreeSvgDiagram();
      } else if (mode === "ilustrasi") {
        setLoadingLabel("Membuat ilustrasi gratis...");
        await generateFreeIllustration();
      } else if (mode === "premium") {
        setLoadingLabel("Membuat gambar AI premium (±10-30 detik)...");
        await generatePremiumAi();
      } else {
        setLoadingLabel("Mencari foto nyata di web...");
        await cariFotoWeb();
        setLoading(false);
        setLoadingLabel("");
        return; // picker foto ditampilkan, belum memilih
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghasilkan gambar.");
    } finally {
      setLoading(false);
      setLoadingLabel("");
    }
  };

  // Unggah manual dari perangkat guru (100% offline/lokal)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    setError(null);
    try {
      if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
        const text = await file.text();
        onChange(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitizeSvgText(text))}`);
        return;
      }
      const { compressImageFile } = await import("@/lib/local-storage");
      onChange(await compressImageFile(file));
    } catch {
      setError("Gagal memproses file gambar.");
    }
  };

  // Tempel URL gambar https langsung (fitur lama tetap tersedia)
  const handleImageUrl = () => {
    const url = window.prompt("Tempel tautan URL gambar (https):\nContoh: https://contoh.org/diagram.jpg");
    if (!url) return;
    const clean = safeImageUrl(url);
    if (!clean) {
      setError("URL tidak diizinkan. Gunakan tautan https:// langsung ke berkas gambar.");
      return;
    }
    setError(null);
    onChange(clean);
  };

  const shownValue = safeImageUrl(value);

  const MODES: { id: ModeGambar; label: string }[] = [
    { id: "diagram", label: "📊 Diagram Bagan (Gemini)" },
    { id: "ilustrasi", label: "🎨 Ilustrasi Gratis" },
    { id: "premium", label: "✨ AI Premium (Tanpa Key)" },
    { id: "foto", label: "📷 Foto Nyata (Web)" },
  ];

  const PESAN_MODE: Record<ModeGambar, string> = {
    diagram:
      "Diagram/bagan vektor SVG — teks label Bahasa Indonesia tajam saat dicetak F4/PDF. Memakai API Key Gemini pribadi Anda (kunci tidak pernah keluar dari perangkat).",
    ilustrasi:
      "Ilustrasi AI gratis tanpa API Key (Pollinations.ai). Kualitas artistik, teks dalam gambar bisa kurang akurat.",
    premium:
      "Gambar AI kualitas tinggi via server (skill tersemat) — TANPA API Key. Cocok untuk ilustrasi soal bergambar & LKPD menarik.",
    foto:
      "Cari FOTO nyata dari web (Openverse & Wikimedia) — pilih salah satu dari hasil. Bila tak ketemu, gunakan mode Ilustrasi Gratis.",
  };

  return (
    <div className="my-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <p className="mb-2 text-xs font-bold text-slate-700">{labelSlot}</p>

      {/* Preview Gambar jika sudah ada */}
      {shownValue ? (
        <div className="mb-3 flex flex-col items-center">
          <img
            src={shownValue}
            alt={labelSlot}
            className="max-h-72 w-auto rounded-lg border border-slate-300 bg-white object-contain shadow-sm"
          />
          <button
            type="button"
            onClick={() => {
              setError(null);
              onChange("");
            }}
            className="mt-2 text-xs font-semibold text-red-600 hover:underline print:hidden"
          >
            Hapus / Ganti Gambar
          </button>
        </div>
      ) : (
        <div className="mb-3 flex h-32 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white text-center text-xs text-slate-400 print:hidden">
          Belum ada gambar — buat gratis dengan AI, cari foto web, atau unggah di bawah
        </div>
      )}

      {/* Kontrol Generator Gratis (Sembunyi saat Cetak) */}
      <div className="space-y-2 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setHasilFoto(null);
              }}
              className={`rounded-md px-2.5 py-1 font-semibold ${
                mode === m.id ? "bg-blue-700 text-white" : "border border-slate-300 bg-white text-slate-600"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] leading-snug text-slate-500">{PESAN_MODE[mode]}</p>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => {
              setCustomPrompt(e.target.value);
              setCustomEdited(true);
            }}
            placeholder={mode === "foto" ? "Deskripsi foto yang dicari..." : "Deskripsi gambar yang diinginkan..."}
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading
              ? loadingLabel || "Memproses..."
              : mode === "foto"
                ? "🔍 Cari Foto"
                : "✨ Buat Gambar Gratis"}
          </button>
          <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            📁 Unggah File
            <input type="file" accept="image/*,.svg" onChange={handleFileUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleImageUrl}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            🔗 URL
          </button>
        </div>

        {/* Pemilih hasil foto web */}
        {mode === "foto" && hasilFoto && hasilFoto.length > 0 && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:grid-cols-4">
            {hasilFoto.map((f) => (
              <button
                key={f.url}
                type="button"
                onClick={() => {
                  setHasilFoto(null);
                  onChange(f.url);
                }}
                title={f.caption || f.url}
                className="group overflow-hidden rounded-lg border border-slate-200 hover:border-blue-500"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={f.url}
                  alt={f.caption || "Hasil foto web"}
                  className="h-24 w-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span className="block truncate px-1 py-0.5 text-[10px] text-slate-500">
                  {f.source || "web"}
                </span>
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      </div>
    </div>
  );
}

// ============================================================
// SIADIKK Ajar — API Pencarian Foto Nyata dari Web (SERVERLESS-SAFE)
// Sumber: Openverse API (CC) + Wikimedia Commons — murni HTTP fetch
// TANPA binary/CLI (jalur lama spawn `z-ai` dihapus: binary itu hanya
// ada di sandbox, tidak ada di serverless Vercel → dulu 500 ENOENT).
// Hasil URL https siap disematkan pada soal bergambar & LKPD.
// ============================================================

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

interface FotoWeb {
  url: string;
  caption: string;
  source: string;
}

const UA = "SIADIKK-Ajar/1.0 (aplikasi edukasi guru; https://siadikk.com)";

/** fetch JSON dengan timeout — null bila gagal (jangan biarkan route 500 mentah) */
async function fetchJson(url: string, timeoutMs = 15000): Promise<unknown> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Peta hasil Openverse → FotoWeb (hanya URL https) */
function dariOpenverse(data: unknown, count: number): FotoWeb[] {
  const results = (data as { results?: unknown[] } | null)?.results ?? [];
  const out: FotoWeb[] = [];
  for (const raw of results) {
    const r = (raw ?? {}) as {
      url?: unknown;
      title?: unknown;
      creator?: unknown;
      source?: unknown;
    };
    const url = typeof r.url === "string" ? r.url : "";
    if (!url.startsWith("https://")) continue;
    const judul = typeof r.title === "string" ? r.title : "";
    const pembuat = typeof r.creator === "string" && r.creator ? `oleh ${r.creator}` : "";
    out.push({
      url,
      caption: [judul, pembuat].filter(Boolean).join(" — "),
      source: typeof r.source === "string" && r.source ? r.source : "Openverse",
    });
    if (out.length >= count) break;
  }
  return out;
}

/** Peta hasil Wikimedia Commons → FotoWeb (hanya URL https) */
function dariWikimedia(data: unknown, count: number): FotoWeb[] {
  const pages = (data as { query?: { pages?: Record<string, unknown> } } | null)?.query?.pages;
  if (!pages || typeof pages !== "object") return [];
  const out: FotoWeb[] = [];
  for (const raw of Object.values(pages)) {
    const p = (raw ?? {}) as {
      title?: unknown;
      imageinfo?: { thumburl?: unknown; url?: unknown }[];
    };
    const info = Array.isArray(p.imageinfo) ? p.imageinfo[0] : undefined;
    const url = typeof info?.thumburl === "string" ? info.thumburl : typeof info?.url === "string" ? info.url : "";
    if (!url.startsWith("https://")) continue;
    out.push({
      url,
      caption: typeof p.title === "string" ? p.title.replace(/^File:/, "").replace(/_/g, " ") : "",
      source: "Wikimedia Commons",
    });
    if (out.length >= count) break;
  }
  return out;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { query?: string; count?: number } | null;
    const query = (body?.query ?? "").trim();
    const count = Math.min(Math.max(1, Math.floor(body?.count ?? 4)), 10);

    if (!query) {
      return NextResponse.json({ error: "Kata kunci pencarian gambar wajib diisi." }, { status: 400 });
    }

    const hasil: FotoWeb[] = [];

    // Sumber 1 — Openverse (foto bebas lisensi CC, tanpa API key utk penggunaan ringan)
    const q = encodeURIComponent(query);
    const ov = await fetchJson(
      `https://api.openverse.org/v1/images/?q=${q}&page_size=${count * 3}&mature=false&license_type=all-cc`
    );
    if (ov) hasil.push(...dariOpenverse(ov, count));

    // Sumber 2 — Wikimedia Commons (fallback bila Openverse kosong/gagal)
    if (!hasil.length) {
      const gsr = encodeURIComponent(`${query} filetype:bitmap|drawing`);
      const wm = await fetchJson(
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${gsr}&gsrlimit=${count * 3}&prop=imageinfo&iiprop=url&iiurlwidth=900&format=json&origin=*`
      );
      if (wm) hasil.push(...dariWikimedia(wm, count));
    }

    if (!hasil.length) {
      // 200 + results kosong agar klien bisa menampilkan pesan ramah,
      // bukan 500 yang menggagalkan aksi guru.
      return NextResponse.json(
        {
          results: [],
          error:
            "Tidak ada foto web yang cocok untuk deskripsi itu. Sederhanakan kata kunci (mis. 'daun', 'tata surya'), atau gunakan mode Ilustrasi Gratis.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ results: hasil });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Pencarian gambar gagal.";
    return NextResponse.json({ error: `Pencarian gambar gagal: ${msg}` }, { status: 500 });
  }
}

// ============================================================
// SIADIKK Ajar — API Gambar AI Premium (tanpa API key guru)
// Skill tersemat: z-ai-web-dev-sdk (image-generation) — SERVER-ONLY.
// Guru tidak perlu punya kunci: server menghasilkan gambar ilustratif
// untuk soal bergambar / LKPD / materi. Payload dikembalikan sebagai
// data URL PNG siap semat di dokumen.
// ============================================================

import { NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";

export const runtime = "nodejs";
export const maxDuration = 120;

const SUPPORTED_SIZES = new Set([
  "1024x1024",
  "768x1344",
  "864x1152",
  "1344x768",
  "1152x864",
  "1440x720",
  "720x1440",
]);

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as
      | { prompt?: string; size?: string }
      | null;
    const prompt = (body?.prompt ?? "").trim();
    const size = (body?.size ?? "1024x1024").trim();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt gambar wajib diisi." }, { status: 400 });
    }
    if (!SUPPORTED_SIZES.has(size)) {
      return NextResponse.json(
        { error: `Ukuran tidak didukung. Gunakan salah satu dari: ${[...SUPPORTED_SIZES].join(", ")}` },
        { status: 400 }
      );
    }

    let response;
    try {
      const zai = await ZAI.create();
      response = await zai.images.generations.create({
        prompt,
        size: size as "1024x1024" | "768x1344" | "864x1152" | "1344x768" | "1152x864" | "1440x720" | "720x1440",
      });
    } catch (zaiErr) {
      // Kredensial/layanan SDK tidak tersedia di environment ini (mis. Vercel
      // tanpa kunci Z.ai). Tandai tidak tersedia agar klien langsung memakai
      // jalur gratis Pollinations tanpa mencoba premium berulang kali.
      premiumBroken = true;
      const msg = zaiErr instanceof Error ? zaiErr.message : "layanan tidak tersedia";
      return NextResponse.json(
        { error: `AI Premium tidak tersedia di server ini (${msg}). Gunakan mode gambar gratis.`, available: false },
        { status: 503 }
      );
    }
    const base64 = response?.data?.[0]?.base64;
    if (!base64) {
      return NextResponse.json(
        { error: "Layanan gambar AI tidak mengembalikan hasil. Coba lagi beberapa saat." },
        { status: 502 }
      );
    }

    return NextResponse.json({ dataUrl: `data:image/png;base64,${base64}` });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal membuat gambar AI.";
    return NextResponse.json({ error: `Gagal membuat gambar AI: ${msg}` }, { status: 500 });
  }
}

// Probe ketersediaan layanan premium — klien memanggil SEKALI (GET) agar
// tidak menimbulkan spam error konsol di environment tanpa kredensial SDK.
let premiumBroken = false;
let probeCache: { available: boolean; at: number } | null = null;

export async function GET() {
  if (premiumBroken) {
    return NextResponse.json({ available: false });
  }
  if (probeCache && Date.now() - probeCache.at < 60_000) {
    return NextResponse.json({ available: probeCache.available });
  }
  try {
    await ZAI.create();
    probeCache = { available: true, at: Date.now() };
    return NextResponse.json({ available: true });
  } catch {
    premiumBroken = true;
    probeCache = { available: false, at: Date.now() };
    return NextResponse.json({ available: false });
  }
}

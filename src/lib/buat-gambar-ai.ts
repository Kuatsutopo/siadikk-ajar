// ============================================================
// SIADIKK Ajar — Util pembuatan gambar AI sisi klien
// Dipakai SoalBergambarPanel: AI premium (server skill z-ai) dulu,
// lalu fallback Pollinations bila server tidak tersedia.
// Hasil data URL dikompres agar aman di localStorage & cloud sync.
// ============================================================

/** Probe SEKALI: apakah layanan AI premium server tersedia di environment ini.
 * GET selalu 200 sehingga tidak menimbulkan error konsol. */
let premiumTersediaCache: boolean | null = null;
export async function premiumAiTersedia(): Promise<boolean> {
  if (premiumTersediaCache !== null) return premiumTersediaCache;
  try {
    const res = await fetch("/api/ai/image", { method: "GET", cache: "no-store" });
    const j = (await res.json().catch(() => null)) as { available?: boolean } | null;
    premiumTersediaCache = Boolean(res.ok && j?.available);
  } catch {
    premiumTersediaCache = false;
  }
  return premiumTersediaCache;
}

/** Buat gambar via API server AI premium; bila gagal → Pollinations gratis */
export async function buatGambarAiDenganFallback(prompt: string, size = "1024x1024"): Promise<string> {
  if (await premiumAiTersedia()) {
    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${prompt}, clean educational flat vector illustration, white background, child friendly, no text`,
          size,
        }),
      });
      const data = (await res.json().catch(() => null)) as { dataUrl?: string } | null;
      if (res.ok && data?.dataUrl) return data.dataUrl;
      if (res.status === 503) premiumTersediaCache = false; // layanan mati → fallback permanen sesi ini
    } catch {
      // server tidak tersedia (mis. deploy statis) → jatuh ke Pollinations
    }
  }
  const cleanTopic = encodeURIComponent(
    `clean educational textbook illustration, flat vector style, child friendly, white background, ${prompt}`
  );
  // Pollinations tier gratis kadang membalas 402/429 bila diminta terlalu rapat.
  // Coba maksimal 3 seed dengan verifikasi gambar benar-benar termuat, lalu
  // kembalikan URL terakhir (masih punya peluang termuat oleh <img> belakangan).
  let urlTerakhir = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const seed = Math.floor(Math.random() * 100000);
    urlTerakhir = `https://image.pollinations.ai/prompt/${cleanTopic}?width=800&height=450&nologo=true&seed=${seed}`;
    if (attempt < 2 && (await tungguGambarSiap(urlTerakhir, 45000))) return urlTerakhir;
    if (attempt < 2) await tunggu(1500); // jeda singkat sebelum seed berikutnya
  }
  return urlTerakhir;
}

/** Muat URL gambar via Image() (tanpa CORS) — resolve true bila termuat sebelum timeout */
function tungguGambarSiap(url: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      img.src = "";
      resolve(false);
    }, timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

/** Kompres data URL gambar ke JPEG (maks maxDim px) agar hemat localStorage */
export function kompresDataUrlGambar(dataUrl: string, maxDim = 640, quality = 0.8): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl.startsWith("data:image/")) {
      resolve(dataUrl); // URL https biarkan apa adanya (tidak memakan kuota)
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** Tunggu ±ms (jarak antar request gambar agar tidak diblokir layanan) */
export function tunggu(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Buat gambar SAMPUL ANIME AI (rasio vertikal 3:4 — 960x1280) via Pollinations
 * tanpa API key. Prompt hasil Art Director Gemini dipakai APA ADANYA (tanpa
 * imbuhan "flat vector educational" yang justru merusak gaya anime cover).
 * Retry maksimal 3 seed dengan verifikasi gambar benar-benar termuat.
 */
export async function buatGambarSampulAnime(prompt: string): Promise<string> {
  const clean = encodeURIComponent(prompt);
  let urlTerakhir = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const seed = Math.floor(Math.random() * 1000000);
    urlTerakhir = `https://image.pollinations.ai/prompt/${clean}?width=960&height=1280&nologo=true&seed=${seed}`;
    if (attempt < 2 && (await tungguGambarSiap(urlTerakhir, 90000))) return urlTerakhir;
    if (attempt < 2) await tunggu(1800); // jeda antar seed agar tidak diblokir antrean gratis
  }
  return urlTerakhir;
}

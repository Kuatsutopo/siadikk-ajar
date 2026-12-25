// ============================================================
// SIADIKK Ajar — Util Gambar Aman (SVG / DataURL / Remote)
// Dipakai FreeEduImageGenerator + ekspor .docx
// ============================================================

/**
 * Bersihkan teks SVG dari konten aktif (defense-in-depth).
 * SVG dirender via <img> (secure static mode: script tidak jalan),
 * namun tetap dibersihkan sebelum disimpan ke draf / diekspor.
 */
export function sanitizeSvgText(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*\/?>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/javascript\s*:/gi, "");
}

/** True bila string adalah data URL SVG. */
export function isSvgDataUrl(url: string): boolean {
  return /^data:image\/svg\+xml(;charset=[\w-]+)?(,|;base64,)/i.test(url.trim());
}

/** Konversi data URL / https URL ke bitmap via <img> + canvas. */
function loadToCanvas(src: string, crossOrigin: boolean, scale = 2): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => {
      const w = Math.max(1, img.naturalWidth || 800);
      const h = Math.max(1, img.naturalHeight || 450);
      const s = Math.min(scale, 2048 / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas tidak tersedia."));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error("Gambar gagal dimuat."));
    img.src = src;
  });
}

/** SVG data URL -> PNG data URL (dipakai untuk unggahan SVG yang butuh raster). */
export async function svgDataUrlToPngDataUrl(svgUrl: string): Promise<string> {
  const canvas = await loadToCanvas(svgUrl, false, 2);
  return canvas.toDataURL("image/png");
}

export interface DocxImage {
  bytes: Uint8Array;
  widthPx: number; // lebar natural (setelah raster 2x)
  heightPx: number;
}

/**
 * Siapkan gambar apa pun (SVG data URL, data URL raster, https URL) menjadi
 * byte PNG untuk disematkan di .docx. Kembalikan null bila gagal (mis. CORS).
 */
export async function resolveImageForDocx(src?: string): Promise<DocxImage | null> {
  if (!src) return null;
  try {
    let canvas: HTMLCanvasElement;
    if (src.startsWith("data:")) {
      canvas = await loadToCanvas(src, false, 2);
    } else if (/^https:\/\//i.test(src)) {
      try {
        const res = await fetch(src, { mode: "cors" });
        if (!res.ok) return null;
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        try {
          canvas = await loadToCanvas(objectUrl, false, 2);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        // Fallback tanpa fetch (harus CORS pada server gambar)
        canvas = await loadToCanvas(src, true, 2);
      }
    } else {
      return null;
    }
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) return null;
    const buf = new Uint8Array(await blob.arrayBuffer());
    return { bytes: buf, widthPx: canvas.width, heightPx: canvas.height };
  } catch {
    return null;
  }
}

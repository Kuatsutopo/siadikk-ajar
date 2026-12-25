import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================
// SIADIKK Ajar — Endpoint Sinkronisasi Cloud (Ctrl+S) — HARDENED
// Server HANYA menyimpan ciphertext (AES-GCM client-side).
// Server tidak pernah melihat: nama guru, NIP, nama sekolah,
// isi modul, maupun judul draf.
// Siap ditukar ke Supabase / Prisma / Neon tanpa mengubah client.
// ============================================================

const DATA_DIR_PRIMARY = path.join(process.cwd(), ".data", "sync");
const DATA_DIR_TMP = path.join(os.tmpdir(), "siadikk-ajar-sync");

// Serverless (mis. Vercel) punya filesystem read-only kecuali /tmp.
// Resolusi direktori: persistent (cwd/.data) → ephemeral (/tmp) → unavailable.
type StorageMode = "persistent" | "ephemeral" | "unavailable";
let resolvedDir: string | null = null;
let storageMode: StorageMode = "unavailable";

async function resolveDataDir(): Promise<string> {
  if (resolvedDir) return resolvedDir;
  const kandidat: Array<{ dir: string; mode: StorageMode }> = [
    { dir: DATA_DIR_PRIMARY, mode: "persistent" },
    { dir: DATA_DIR_TMP, mode: "ephemeral" },
  ];
  for (const { dir, mode } of kandidat) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.access(dir, fs.constants.W_OK);
      // Uji tulis nyata — beberapa sandbox melapor W_OK tapi gagal saat writeFile
      const probe = path.join(dir, ".write-probe");
      await fs.writeFile(probe, "1", "utf-8");
      await fs.rm(probe, { force: true });
      resolvedDir = dir;
      storageMode = mode;
      return resolvedDir;
    } catch {
      // lanjut kandidat berikutnya
    }
  }
  resolvedDir = DATA_DIR_PRIMARY;
  storageMode = "unavailable";
  return resolvedDir;
}
const MAX_BODY_BYTES = 3_000_000; // 3 MB total request
const MAX_CT_CHARS = 2_600_000; // ciphertext maksimum
const MAX_DRAFT_FILES = 500; // anti disk-fill: batasi jumlah file
const RATE_LIMIT = 30; // permintaan per jendela waktu
const RATE_WINDOW_MS = 60_000;
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const B64_RE = /^[A-Za-z0-9+/=_-]+$/;

// Rate limiter in-memory per IP (cukup untuk instance tunggal;
// untuk skala besar gunakan Upstash Redis / middleware edge).
const hits = new Map<string, number[]>();

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 60);
  return request.headers.get("x-real-ip")?.slice(0, 60) ?? "local";
}

function rateLimited(request: Request): boolean {
  const ip = clientIp(request);
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_LIMIT) {
    hits.set(ip, arr);
    return true;
  }
  arr.push(now);
  hits.set(ip, arr);
  return false;
}

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function pruneIfOverflow(): Promise<void> {
  const dir = await resolveDataDir();
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  if (files.length <= MAX_DRAFT_FILES) return;
  const withMtime = await Promise.all(
    files.map(async (f) => {
      const st = await fs.stat(path.join(dir, f));
      return { f, mtime: st.mtimeMs };
    })
  );
  withMtime.sort((a, b) => a.mtime - b.mtime);
  const excess = withMtime.length - MAX_DRAFT_FILES;
  for (let i = 0; i < excess; i++) {
    await fs.rm(path.join(dir, withMtime[i].f), { force: true });
  }
}

export async function POST(request: Request) {
  if (rateLimited(request)) {
    return jsonNoStore({ ok: false, error: "Terlalu banyak permintaan. Coba lagi sebentar." }, 429);
  }

  // Anti disk-fill: tolak body besar sebelum diproses
  const declared = Number(request.headers.get("content-length") || "0");
  if (declared > MAX_BODY_BYTES) {
    return jsonNoStore({ ok: false, error: "Ukuran draf melebihi batas (maks 3 MB)." }, 413);
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      updatedAt?: string;
      payload?: { iv?: string; ct?: string };
    };

    const id = typeof body.id === "string" ? body.id : "";
    const updatedAt =
      typeof body.updatedAt === "string" && body.updatedAt.length <= 40 ? body.updatedAt : "";
    const iv = typeof body.payload?.iv === "string" ? body.payload.iv : "";
    const ct = typeof body.payload?.ct === "string" ? body.payload.ct : "";

    if (!ID_RE.test(id)) {
      return jsonNoStore({ ok: false, error: "Id draf tidak valid." }, 400);
    }
    if (!updatedAt) {
      return jsonNoStore({ ok: false, error: "Timestamp draf tidak valid." }, 400);
    }
    if (!B64_RE.test(iv) || iv.length > 100 || !B64_RE.test(ct) || ct.length > MAX_CT_CHARS) {
      return jsonNoStore({ ok: false, error: "Payload terenkripsi tidak valid." }, 400);
    }

    // Simpan HANYA field tervalidasi (extra fields di body diabaikan)
    const record = { id, updatedAt, payload: { iv, ct }, storedAt: new Date().toISOString() };

    const dir = await resolveDataDir();
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, `${id}.json`), JSON.stringify(record), "utf-8");
    void pruneIfOverflow().catch(() => undefined);

    return jsonNoStore({ ok: true, syncedAt: record.storedAt, storage: storageMode });
  } catch {
    // Filesystem read-only (mis. serverless tanpa storage) atau body bukan JSON
    return jsonNoStore(
      { ok: false, error: "Cloud sync belum tersedia di server ini. Draf tetap aman di perangkat." },
      501
    );
  }
}

export async function GET(request: Request) {
  if (rateLimited(request)) {
    return jsonNoStore({ ok: false, error: "Terlalu banyak permintaan. Coba lagi sebentar." }, 429);
  }
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";

  try {
    const dir = await resolveDataDir();
    await fs.mkdir(dir, { recursive: true });

    // Ambil satu draf terenkripsi (untuk restore lintas perangkat)
    if (id) {
      if (!ID_RE.test(id)) {
        return jsonNoStore({ ok: false, error: "Id draf tidak valid." }, 400);
      }
      const raw = await fs.readFile(path.join(dir, `${id}.json`), "utf-8");
      const rec = JSON.parse(raw) as { id?: string; updatedAt?: string; payload?: unknown };
      return jsonNoStore({
        ok: true,
        draft: { id: rec.id, updatedAt: rec.updatedAt, payload: rec.payload },
        storage: storageMode,
      });
    }

    // Daftar: HANYA id + updatedAt (judul/metadata sensitif tidak dikirim)
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
    const drafts = await Promise.all(
      files.map(async (f) => {
        try {
          const raw = await fs.readFile(path.join(dir, f), "utf-8");
          const j = JSON.parse(raw) as { id?: string; updatedAt?: string };
          if (!j.id || !ID_RE.test(j.id)) return null;
          return { id: j.id, updatedAt: j.updatedAt };
        } catch {
          return null;
        }
      })
    );
    return jsonNoStore({ ok: true, drafts: drafts.filter(Boolean), storage: storageMode });
  } catch {
    // Bukan 501 — klien tetap dapat respons 200 yang bisa diberi catatan ramah
    return jsonNoStore({ ok: false, drafts: [], storage: storageMode, error: "Penyimpanan server tidak tersedia." });
  }
}

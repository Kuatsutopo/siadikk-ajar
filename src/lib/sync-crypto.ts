// ============================================================
// SIADIKK Ajar — Enkripsi Client-Side untuk Sinkronisasi Cloud
// AES-GCM 256 (WebCrypto). Kunci sinkronisasi dibuat acak di
// perangkat dan TIDAK PERNAH dikirim ke server — server hanya
// menyimpan ciphertext. Kompromi server tidak membocorkan data
// profil guru (nama, NIP, nama sekolah).
// ============================================================

import { LS_SYNC_KEY } from "./local-storage";

export class SyncCryptoError extends Error {}

export function canUseSecureCrypto(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.crypto !== "undefined" &&
    typeof window.crypto.subtle !== "undefined" &&
    window.isSecureContext
  );
}

function bytesToB64(bytes: Uint8Array<ArrayBuffer>): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getSyncKeyObject(): Promise<CryptoKey> {
  let b64 = window.localStorage.getItem(LS_SYNC_KEY);
  if (!b64 || b64.length < 40) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    b64 = bytesToB64(raw);
    window.localStorage.setItem(LS_SYNC_KEY, b64);
  }
  return crypto.subtle.importKey("raw", b64ToBytes(b64), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export interface EncryptedPayload {
  iv: string;
  ct: string;
}

export async function encryptForSync(obj: unknown): Promise<EncryptedPayload> {
  if (!canUseSecureCrypto()) {
    throw new SyncCryptoError("Konteks tidak aman (butuh HTTPS) untuk enkripsi cloud sync.");
  }
  const key = await getSyncKeyObject();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(obj));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return { iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
}

export async function decryptFromSync<T>(payload: EncryptedPayload): Promise<T> {
  if (!canUseSecureCrypto()) {
    throw new SyncCryptoError("Konteks tidak aman (butuh HTTPS) untuk dekripsi cloud sync.");
  }
  const key = await getSyncKeyObject();
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(payload.iv) },
    key,
    b64ToBytes(payload.ct)
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

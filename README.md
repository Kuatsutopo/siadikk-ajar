# SIADIKK Ajar

**Generator Modul Ajar & RPP Kurikulum Merdeka berbasis Deep Learning AI**
Bagian dari ekosistem **SI ADIKK** (https://siadikk.com)

SIADIKK Ajar membantu guru SD/MI, SMP/MTs, SMA/SMK/MA, dan PAUD (negeri maupun swasta) menyusun
Modul Ajar lengkap secara otomatis: Sampul Resmi F4, Komponen Inti, Pembelajaran Berdiferensiasi,
3 Pilar Deep Learning (Mindful, Meaningful, Joyful), Asesmen 3 Lapis, LKPD, Glosarium, dan
Daftar Pustaka — semuanya siap diekspor ke Word (.docx) atau dicetak ke PDF.

## Fitur Utama

| Fitur | Keterangan |
| --- | --- |
| BYOK Gemini 2.5 Flash | API Key milik guru sendiri, disimpan hanya di `localStorage` (`siadikk_ajar_user_gemini_key`). Format kunci bebas (AIzaSy..., AK..., dll — tidak disaring dari awalan). Tidak pernah dikirim ke server. Biaya server Rp 0. |
| Strict JSON Output | `responseMimeType: application/json` + `responseSchema` ketat — hasil AI langsung terpetakan ke preview, rubrik, dan ekspor. |
| Anti-Template Generik | System instruction menyesuaikan KKO Taksonomi Bloom, alat peraga, aktivitas, dan asesmen 100% dengan jenjang/fase & karakteristik mapel. |
| Sampul Resmi F4 | Halaman sampul 215mm x 330mm otomatis terisi dari Profil Sekolah & form; pilihan Semester 1 (Ganjil) / 2 (Genap). |
| Kop Surat Dinamis | `instansiInduk`, `dinasTerkait`, `unitWilayah` opsional — baris yang dikosongkan otomatis disembunyikan (rapi untuk sekolah swasta/SMP/SMA). |
| Local-First + Ctrl+S | Auto-save draf ke `localStorage` (`siadikk_ajar_drafts`); `Ctrl+S`/`Cmd+S` atau tombol Simpan mengirim draf aktif ke endpoint cloud sinkronisasi. |
| Live Inline Edit | Klik teks mana pun pada preview untuk mengedit; perubahan otomatis tersimpan di draf. |
| Slot Gambar Opsional | 3 slot: Ilustrasi/Diagram Materi, Ilustrasi/Media LKPD, & Dokumentasi Kegiatan — generator AI gratis, unggah (kompresi ringan otomatis), atau URL. |
| Generator Gambar Gratis | Komponen `FreeEduImageGenerator`: (1) Diagram Bagan SVG vektor via Gemini 2.5 Flash (BYOK, free tier text — teks label Bahasa Indonesia tajam saat dicetak); (2) Ilustrasi raster gratis tanpa API key via Pollinations.ai; (3) unggah file offline. SVG dibersihkan `sanitizeSvgText()` dan dirender via `<img>` (secure static mode). Saat ekspor .docx, gambar (termasuk SVG) otomatis diraster 2x ke PNG dan disematkan ke dokumen Word. |
| Ekspor .DOCX F4/A4 | Pustaka `docx` resmi: kop surat, tabel identitas, rubrik 4 skala, soal + kunci, LKPD, blok pengesahan. |
| Cetak Bersih | `Ctrl+P` menyembunyikan navbar/panel key/banner; mendukung cetak gabungan Sampul F4 + Isi + LKPD. |

## Audit Keamanan (BYOK Hardened)

| Area | Status | Detail |
| --- | --- | --- |
| API Key Gemini | Dikirim via header `x-goog-api-key` langsung ke Google — **tidak pernah** melewati server SIADIKK dan tidak pernah di-URL-query | Anti-bocor via log/Referer |
| Cloud sync | Payload **dienkripsi AES-GCM 256 di browser** (WebCrypto); server hanya menyimpan ciphertext | Server tidak bisa membaca nama guru, NIP, sekolah, isi modul |
| Endpoint sync | Rate limit 30 req/menit/IP, maks 3 MB, validasi ketat id & payload, batas 500 file, `Cache-Control: no-store`, GET daftar tanpa judul draf | Anti disk-fill & anti kebocoran metadata |
| Security headers | CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS | Di `next.config.ts` |
| Dependensi | `npm audit` bersih — 0 vulnerabilities (Next.js ≥ 16.5.3) | Perbarui berkala |
| XSS | Semua teks hasil AI/ekspor dirender React (auto-escape); tidak ada `eval`; `dangerouslySetInnerHTML` hanya CSS statis | Aman |
| URL gambar | Slot gambar & logo hanya menerima `https://` atau `data:image/...` | Anti injeksi scheme |
| Risiko inheren BYOK | API Key di `localStorage` hanya terekspos bila perangkat/browser pengguna sendiri terkompromi (ekstensi jahat/malware) — risiko model BYOK; panduan di aplikasi menyarankan revoke kunci bila tercecer | Diterima & didokumentasikan |

### Kunci enkripsi sinkronisasi (`siadikk_ajar_sync_key`)
Kunci AES dibuat acak per perangkat dan tersimpan di localStorage. Untuk sinkron lintas
perangkat, salin nilai key ini ke perangkat kedua (mis. melalui penyimpanan kata sandi pribadi).
Tanpa kunci yang sama, ciphertext di cloud tidak dapat dibuka perangkat lain (by design).

## Jalankan di Lokal

```bash
npm install
npm run dev
# buka http://localhost:3000
```

Tidak ada environment variable yang wajib diisi — AI dipanggil langsung dari browser
menggunakan API Key masing-masing pengguna.

## Deploy (Vercel / Hosting Node.js)

1. Push folder ini ke repositori Git Anda.
2. Import di Vercel (framework Next.js terdeteksi otomatis) → Deploy.
3. Selesai. Tidak perlu mengatur API key server maupun database.

### Catatan Cloud Sync

`src/app/api/modul-ajar/sync/route.ts` adalah endpoint sinkronisasi siap-tukar:
- Secara default menyimpan salinan draf ke folder `.data/sync/` (cocok untuk VPS/Node hosting).
- Pada platform serverless tanpa storage persist (mis. Vercel), endpoint mengembalikan 501 dan
  aplikasi menampilkan status *"Tersimpan di perangkat; cloud sync belum tersedia"* — data guru
  tetap aman di `localStorage`. Untuk sinkron lintas perangkat penuh, hubungkan endpoint ini ke
  Supabase / Prisma / Neon tanpa mengubah kode client.

## Struktur Proyek

```
src/
  app/
    layout.tsx                    # Metadata SEO SIADIKK Ajar
    page.tsx                      # Workspace utama (Tab: Sampul F4 | Isi Modul Ajar | LKPD)
    api/modul-ajar/sync/route.ts  # Endpoint sinkronisasi cloud (Ctrl+S)
  components/
    GeminiKeyBar.tsx              # Input & penyimpanan BYOK Gemini API Key di localStorage
    SchoolProfileModal.tsx        # Form identitas sekolah & guru dinamis (universal)
    ModulAjarForm.tsx             # Input jenjang, fase, mapel, topik, sintaks, alokasi waktu
    ModulAjarCover.tsx            # Sampul Resmi Ukuran F4 dinamis (Semester 1 / 2)
    ModulAjarPreview.tsx          # Tampilan dokumen lengkap + live inline edit + kop dinamis
    LampiranLKPD.tsx              # LKPD, Glosarium & Daftar Pustaka
    ExportToolbar.tsx             # Tombol Simpan (Ctrl+S), Unduh .DOCX (F4/A4), & Cetak PDF
  lib/
    gemini-byok.ts                # Client-side fetch Gemini 2.5 Flash + Strict JSON Schema
    local-storage.ts              # Helper auto-save draf lokal & profil sekolah
    export-docx.ts                # Generator file .docx tabel resmi F4/A4
  types/
    modul-ajar.ts                 # Kontrak data AI, form, profil, draf & ekspor
```

## Kunci Data di localStorage

| Key | Isi |
| --- | --- |
| `siadikk_ajar_user_gemini_key` | API Key Gemini pribadi guru |
| `siadikk_ajar_school_profile` | Profil satuan pendidikan & penyusun |
| `siadikk_ajar_drafts` | Daftar draf modul ajar (auto-save lokal) |
| `siadikk_ajar_active_draft` | Id draf yang sedang aktif |

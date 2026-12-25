// ============================================================
// SIADIKK Ajar — Kuis Interaktif Siswa (berkas HTML mandiri)
// Guru mengekspor kuis PG menjadi SATU berkas .html tanpa
// dependensi eksternal (bisa dibagikan via WhatsApp/email; siswa
// membuka di HP/browser mana pun, bahkan luring).
// Tema biru siadikk: #1d4ed8 + aksen emas #f59e0b.
// ============================================================

import type { ButirAsesmenPG } from "@/types/modul-ajar";

/** Escape teks menjadi aman di HTML/JS string */
function esc(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** JSON-string aman utk disuntik dalam <script> (hindari </script> & U+2028/2029) */
function jsonAman(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export interface DataKuis {
  judul: string;
  mapel: string;
  kelas: string;
  petunjuk?: string;
  soal: ButirAsesmenPG[];
}

/** Predikat berdasarkan persentase skor */
export function predikatSkor(persen: number): string {
  if (persen >= 90) return "Luar Biasa";
  if (persen >= 75) return "Hebat";
  if (persen >= 60) return "Baik";
  return "Ayo Belajar Lagi";
}

/** Bangun isi berkas kuis .html yang mandiri (inline CSS + JS) */
export function buatHtmlKuis(data: DataKuis): string {
  const soalBersih = data.soal
    .map((s) => ({
      pertanyaan: (s.pertanyaan ?? "").trim(),
      pilihan: (s.pilihan ?? []).map((p) => (p ?? "").trim()),
      kunci: ["A", "B", "C", "D"].includes((s.kunci ?? "").toUpperCase())
        ? s.kunci.toUpperCase()
        : "A",
      pembahasan: (s.pembahasan ?? "").trim(),
    }))
    .filter((s) => s.pertanyaan && s.pilihan.some(Boolean));

  const judul = data.judul?.trim() || "Kuis Interaktif";
  const subjudul = [data.mapel, data.kelas].filter(Boolean).join(" — ");
  const petunjuk =
    data.petunjuk?.trim() ||
    "Pilih jawaban yang paling tepat untuk setiap soal. Skor muncul di akhir kuis.";

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(judul)}</title>
<style>
  :root { --biru: #1d4ed8; --biru-tua: #0f294a; --emas: #f59e0b; --hijau: #16a34a; --merah: #dc2626; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #eef2f7; color: #1e293b; min-height: 100vh; }
  .pala { background: linear-gradient(135deg, var(--biru-tua), var(--biru)); color: #fff; padding: 26px 18px 22px; text-align: center; }
  .pala .jenis { display: inline-block; background: var(--emas); color: #7c2d12; font-weight: 800; font-size: 11px; letter-spacing: .12em; padding: 4px 14px; border-radius: 999px; margin-bottom: 10px; }
  .pala h1 { font-size: 20px; font-weight: 800; line-height: 1.3; }
  .pala p { margin-top: 6px; font-size: 12.5px; opacity: .85; }
  main { max-width: 640px; margin: 0 auto; padding: 18px 14px 60px; }
  .kartu { background: #fff; border-radius: 16px; box-shadow: 0 6px 18px rgba(15,41,74,.08); padding: 20px; margin-top: 16px; }
  .progres { height: 8px; background: #dbeafe; border-radius: 999px; overflow: hidden; margin-bottom: 4px; }
  .progres > div { height: 100%; background: linear-gradient(90deg, var(--biru), #60a5fa); width: 0; transition: width .3s; }
  .nomor { font-size: 11.5px; font-weight: 800; color: var(--biru); margin: 8px 0 6px; }
  .tanya { font-size: 15.5px; font-weight: 700; line-height: 1.5; }
  .opsi { display: block; width: 100%; text-align: left; margin-top: 10px; padding: 12px 14px; border: 1.5px solid #e2e8f0; border-radius: 12px; background: #fff; font-size: 14px; cursor: pointer; transition: all .15s; line-height: 1.45; }
  .opsi b { color: var(--biru); margin-right: 8px; }
  .opsi:hover:enabled { border-color: var(--biru); background: #f0f6ff; }
  .opsi.benar { border-color: var(--hijau); background: #f0fdf4; }
  .opsi.salah { border-color: var(--merah); background: #fef2f2; }
  .opsi:disabled { cursor: default; opacity: .92; }
  .bahasan { margin-top: 12px; padding: 10px 14px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; font-size: 12.5px; line-height: 1.5; color: #78350f; display: none; }
  .aksi { display: none; width: 100%; margin-top: 14px; padding: 13px; border: 0; border-radius: 12px; background: var(--biru); color: #fff; font-size: 14.5px; font-weight: 800; cursor: pointer; }
  .aksi:hover { background: #1e40af; }
  .tombol-besar { display: inline-block; margin-top: 18px; padding: 14px 34px; border: 0; border-radius: 999px; background: var(--emas); color: #7c2d12; font-size: 15px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 12px rgba(245,158,11,.4); }
  .pusat { text-align: center; }
  .skor-angka { font-size: 44px; font-weight: 900; color: var(--biru); }
  .predikat { display: inline-block; margin-top: 6px; background: #dcfce7; color: #166534; font-weight: 800; padding: 6px 18px; border-radius: 999px; font-size: 14px; }
  .rincian { text-align: left; margin-top: 14px; font-size: 13px; }
  .rincian li { margin: 6px 0 6px 18px; }
  .rincian .b { color: var(--hijau); font-weight: 700; }
  .rincian .s { color: var(--merah); font-weight: 700; }
  .petunjuk-kotak { background: #f0f6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 12px 16px; font-size: 13.5px; line-height: 1.6; text-align: left; margin-top: 14px; }
  .sembunyi { display: none !important; }
</style>
</head>
<body>
<header class="pala">
  <span class="jenis">KUIS INTERAKTIF</span>
  <h1>${esc(judul)}</h1>
  <p>${esc(subjudul)}</p>
</header>
<main>
  <section id="layar-awal" class="kartu pusat">
    <div class="petunjuk-kotak">${esc(petunjuk)}</div>
    <p style="margin-top:12px;font-size:13px;color:#64748b;">Jumlah soal: <b>${soalBersih.length}</b></p>
    <button class="tombol-besar" onclick="mulai()">MULAI KUIS</button>
  </section>

  <section id="layar-kuis" class="sembunyi">
    <div class="kartu">
      <div class="progres"><div id="bar"></div></div>
      <p class="nomor" id="nomor"></p>
      <p class="tanya" id="tanya"></p>
      <div id="wadah-opsi"></div>
      <div class="bahasan" id="bahasan"></div>
      <button class="aksi" id="tomb-lanjut" onclick="lanjut()">LANJUT</button>
    </div>
  </section>

  <section id="layar-akhir" class="sembunyi">
    <div class="kartu pusat">
      <p style="font-size:13px;font-weight:700;color:#64748b;letter-spacing:.1em;">SKOR KAMU</p>
      <p class="skor-angka" id="angka"></p>
      <p style="font-size:14px;color:#475569;margin-top:2px;" id="ket"></p>
      <span class="predikat" id="predikat"></span>
      <ul class="rincian" id="rincian"></ul>
      <button class="tombol-besar" onclick="location.reload()">ULANGI KUIS</button>
    </div>
  </section>
</main>

<script>
var SOAL = ${jsonAman(soalBersih)};
var JUDUL = ${jsonAman(judul)};
var index = -1;
var benar = 0;
var terjawab = [];

function mulai() {
  document.getElementById("layar-awal").classList.add("sembunyi");
  document.getElementById("layar-kuis").classList.remove("sembunyi");
  index = -1; benar = 0; terjawab = [];
  tampilkan();
}

function tampilkan() {
  index++;
  var s = SOAL[index];
  document.getElementById("bar").style.width = Math.round((index / SOAL.length) * 100) + "%";
  document.getElementById("nomor").textContent = "SOAL " + (index + 1) + " DARI " + SOAL.length;
  document.getElementById("tanya").textContent = s.pertanyaan;
  var w = document.getElementById("wadah-opsi");
  w.innerHTML = "";
  var huruf = ["A", "B", "C", "D"];
  for (var i = 0; i < s.pilihan.length; i++) {
    if (!s.pilihan[i]) continue;
    var btn = document.createElement("button");
    btn.className = "opsi";
    btn.setAttribute("data-i", i);
    btn.innerHTML = "<b>" + huruf[i] + ".</b> " + s.pilihan[i];
    btn.onclick = function () { jawab(parseInt(this.getAttribute("data-i"), 10), this); };
    w.appendChild(btn);
  }
  document.getElementById("bahasan").style.display = "none";
  document.getElementById("tomb-lanjut").style.display = "none";
}

function jawab(i, el) {
  var s = SOAL[index];
  var tomb = document.querySelectorAll("#wadah-opsi .opsi");
  for (var k = 0; k < tomb.length; k++) tomb[k].disabled = true;
  var huruf = ["A", "B", "C", "D"];
  var tepat = huruf[i] === s.kunci;
  if (tepat) benar++;
  terjawab.push({ tanya: s.pertanyaan, tepat: tepat, kunci: s.kunci });
  for (var k2 = 0; k2 < tomb.length; k2++) {
    var idx = parseInt(tomb[k2].getAttribute("data-i"), 10);
    if (huruf[idx] === s.kunci) tomb[k2].classList.add("benar");
    else if (idx === i) tomb[k2].classList.add("salah");
  }
  var b = document.getElementById("bahasan");
  if (s.pembahasan) {
    b.textContent = (tepat ? "Tepat! " : "Belum tepat. ") + s.pembahasan;
    b.style.display = "block";
  } else {
    b.textContent = tepat ? "Tepat, hebat!" : "Belum tepat — jawaban benar: " + s.kunci + ".";
    b.style.display = "block";
  }
  document.getElementById("tomb-lanjut").textContent =
    index + 1 >= SOAL.length ? "LIHAT SKOR" : "LANJUT";
  document.getElementById("tomb-lanjut").style.display = "block";
}

function lanjut() {
  if (index + 1 >= SOAL.length) { selesai(); return; }
  tampilkan();
}

function selesai() {
  document.getElementById("layar-kuis").classList.add("sembunyi");
  document.getElementById("layar-akhir").classList.remove("sembunyi");
  var persen = Math.round((benar / SOAL.length) * 100);
  var p;
  if (persen >= 90) p = "Luar Biasa";
  else if (persen >= 75) p = "Hebat";
  else if (persen >= 60) p = "Baik";
  else p = "Ayo Belajar Lagi";
  document.getElementById("angka").textContent = persen;
  document.getElementById("ket").textContent = benar + " benar dari " + SOAL.length + " soal — " + JUDUL;
  document.getElementById("predikat").textContent = p;
  var ul = document.getElementById("rincian");
  ul.innerHTML = "";
  for (var i = 0; i < terjawab.length; i++) {
    var li = document.createElement("li");
    li.innerHTML = (terjawab[i].tepat ? '<span class="b">Benar</span>' : '<span class="s">Salah</span>') + " — " + terjawab[i].tanya + (terjawab[i].tepat ? "" : " (kunci: " + terjawab[i].kunci + ")");
    ul.appendChild(li);
  }
  document.getElementById("bar").style.width = "100%";
}
</script>
</body>
</html>`;
}

/** Unduh berkas teks di browser (Blob + anchor) */
export function unduhBerkas(namaFile: string, isi: string, mime = "text/html;charset=utf-8"): void {
  const blob = new Blob([isi], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Nama berkas aman dari judul (huruf/angka/tanda hubung) */
export function namaBerkasAman(teks: string, ekstensi: string): string {
  const dasar =
    (teks || "dokumen")
      .toLowerCase()
      .replace(/[^a-z0-9\u00c0-\u024f]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "dokumen";
  return `${dasar}.${ekstensi}`;
}

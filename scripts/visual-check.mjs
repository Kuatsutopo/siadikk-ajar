// ============================================================
// SIADIKK Ajar — Uji visual & kompatibilitas builder docx
// Dijalankan: node scripts/visual-check.mjs  (dari folder siadikk-ajar)
// Node >= 23 (type stripping) — mengimpor src/lib/docx-builder.ts asli
// sehingga yang diverifikasi PERSIS logika produksi.
// ============================================================

import { Packer } from "docx";
import { writeFileSync } from "node:fs";
import { buildModulAjarDocument } from "../src/lib/docx-builder.ts";
import { normalisasiGeneratedModul, pecahLangkah } from "../src/lib/normalize.ts";

// ---------- 1) Uji normalisasi draf lama ----------
const drafLama = {
  capaianPembelajaran: "CP lama",
  kegiatanInti: {
    fase1: "Guru membuka pembelajaran dengan salam dan doa.\n1) Peserta didik menyiapkan alat tulis.\n2) Guru menyampaikan tujuan.",
    fase2: "Guru membagi peserta didik menjadi kelompok kecil; setiap kelompok menerima LKPD; guru menjelaskan aturan diskusi.",
    fase3: "Peserta didik menyelidiki masalah pecahan senilai dengan benda konkret; Guru membimbing dengan pertanyaan penggali.",
    fase4: "Setiap kelompok menyajikan hasilnya di depan kelas dan menjawab pertanyaan kelompok lain.",
    fase5: "Guru bersama peserta didik menyimpulkan konsep dan merefleksikan proses belajar.",
  },
};
const hasilNorm = normalisasiGeneratedModul(drafLama);
console.log("== Uji normalisasi draf lama ==");
hasilNorm.kegiatanInti.forEach((f, i) => {
  console.log(`Fase ${i + 1}: "${f.fase}" durasi="${f.durasi}" langkah=${f.langkah.length}`);
  f.langkah.forEach((l, j) => console.log(`   ${String.fromCharCode(97 + j)}) ${l.slice(0, 70)}`));
});
console.log("pecahLangkah inline:", pecahLangkah("1) Guru X. 2) Peserta didik Y. 3) Kelompok Z."));

// ---------- 2) Payload contoh lengkap (struktur BARU) ----------
const contohKegiatanInti = [
  {
    fase: "Orientasi Masalah",
    durasi: "± 15 menit",
    langkah: [
      "Guru membuka pembelajaran dengan salam, doa, dan menanyakan kabar serta kesiapan belajar peserta didik.",
      "Guru mengaitkan materi pecahan senilai dengan pengalaman membagi kue saat ulang tahun di rumah.",
      "Guru menyampaikan tujuan pembelajaran dan langkah kegiatan yang akan dilakukan hari ini.",
      "Guru menayangkan gambar dua potong kue berukuran sama yang terbagi 2/4 dan 1/2, lalu mengajukan pertanyaan pemantik: \"Apakah kedua bagian itu sama banyak? Mengapa?\"",
      "Peserta didik menanggapi pertanyaan secara bebas dan guru menampung semua dugaan tanpa menghakimi.",
    ],
  },
  {
    fase: "Mengorganisasikan Peserta Didik untuk Belajar",
    durasi: "± 10 menit",
    langkah: [
      "Guru membagi kelas menjadi 5 kelompok heterogen berisi 5-6 peserta didik.",
      "Guru membagikan LKPD, kertas karton, gunting, dan lingkaran kertas sebagai alat peraga.",
      "Guru menjelaskan langkah kerja LKPD dan aturan berdiskusi (bergantian bicara, menghargai pendapat).",
      "Setiap kelompok memilih ketua dan notulis, lalu menentukan pembagian tugas anggota.",
    ],
  },
  {
    fase: "Membimbing Penyelidikan/Eksplorasi",
    durasi: "± 25 menit",
    langkah: [
      "Setiap kelompok melipat dan menggunting lingkaran kertas menjadi potongan 1/2, 2/4, dan 4/8 sesuai petunjuk LKPD.",
      "Peserta didik membandingkan hasil guntingan untuk menemukan pola kesamaan nilai pecahan.",
      "Guru berkeliling membimbing dengan pertanyaan penggali: \"Bagaimana kamu bisa menuliskan hubungan 1/2 dan 2/4 dengan tanda =?\"",
      "Guru mengamati kelompok yang kesulitan dan memberikan scaffolding tanpa langsung memberi jawaban.",
      "Notulis setiap kelompok mencatat temuan dan alasan yang mendasarinya.",
    ],
  },
  {
    fase: "Mengembangkan dan Menyajikan Hasil",
    durasi: "± 20 menit",
    langkah: [
      "Setiap kelompok menuliskan temuan pada karton dan menyiapkan cara menyajikannya.",
      "Perwakilan kelompok mempresentasikan hasil diskusi di depan kelas secara bergiliran.",
      "Kelompok lain menanggapi presentasi dengan bertanya atau menambahkan pendapat.",
      "Guru mengelola diskusi kelas agar berfokus pada konsep pecahan senilai dan mengoreksi miskonsepsi.",
    ],
  },
  {
    fase: "Menganalisis dan Mengevaluasi",
    durasi: "± 10 menit",
    langkah: [
      "Guru bersama peserta didik menyimpulkan konsep pecahan senilai berdasarkan seluruh temuan kelompok.",
      "Guru mengaitkan temuan dengan operasi pecahan senilai pada kehidupan sehari-hari.",
      "Peserta didik mengerjakan tiga soal reflektif singkat di buku tulis sebagai asesmen formatif.",
      "Guru memberikan umpan balik, penguatan, dan menyampaikan rencana pertemuan berikutnya.",
    ],
  },
];

const payload = {
  profil: {
    instansiInduk: "PEMERINTAH KABUPATEN CONTOH",
    dinasTerkait: "DINAS PENDIDIKAN",
    unitWilayah: "KORWILCAMDIK KECAMATAN CONTOH",
    namaSekolah: "SD NEGERI 1 CONTOH MAKMUR",
    namaGuru: "Budi Santoso, S.Pd.",
    jenisNomorGuru: "NIP",
    nomorGuru: "198504122010011005",
    namaKepsek: "Sri Wahyuni, M.Pd.",
    jenisNomorKepsek: "NIP",
    nomorKepsek: "197509202006042002",
    kotaPenetapan: "Contoh Makmur",
    tanggalDokumen: "22 Desember 2026",
    tahunPelajaran: "2026/2027",
  },
  identitas: {
    jenjangKelasFase: "SD / MI / Kelas 5 / Fase C",
    mataPelajaran: "Matematika",
    materiPokok: "Pecahan Senilai",
    semester: 1,
    alokasiWaktu: "2 x 35 menit",
    modelPembelajaran: "Problem Based Learning (PBL)",
    profilPelajarPancasila: "Bernalar Kritis, Bergotong Royong, Mandiri",
    saranaPrasarana: "Papan tulis, LCD/proyektor, lingkaran kertas, LKPD, karton",
  },
  kontenAI: {
    capaianPembelajaran:
      "Pada akhir Fase C, peserta didik dapat memahami, mengomunikasikan, dan menerapkan pengetahuan bilangan (pecahan) serta sifat-sifatnya dalam menyelesaikan masalah kontekstual sehari-hari dengan penalaran yang runtut.",
    tujuanPembelajaran: [
      "Peserta didik mampu mengidentifikasi pecahan senilai menggunakan benda konkret dengan tepat.",
      "Peserta didik mampu menentukan hubungan kesamaan nilai antara dua pecahan melalui pengamatan hasil guntingan kertas.",
      "Peserta didik mampu menyelesaikan masalah kontekstual yang berkaitan dengan pecahan senilai secara runtut dan percaya diri.",
    ],
    pemahamanBermakna: [
      "Pecahan senilai membantu kita membagi sesuatu secara adil meskipun bentuk bagian berbeda-beda.",
    ],
    pertanyaanPemantik: [
      "Pernahkah kamu membagi kue menjadi dua potong yang berbeda bentuk tetapi jumlahnya sama banyak?",
      "Mengapa 1/2 dapat sama dengan 2/4?",
    ],
    pendahuluan: [
      "Guru membuka pembelajaran dengan salam, doa, dan presensi.",
      "Guru menanyakan kesiapan belajar dan mengaitkan materi dengan kegiatan sehari-hari.",
      "Guru menyampaikan tujuan dan langkah kegiatan pembelajaran.",
    ],
    kegiatanInti: contohKegiatanInti,
    diferensiasi: {
      konten: "Materi disajikan melalui cerita kontekstual, gambar, dan benda konkret lingkaran kertas.",
      proses: "Peserta didik bekerja dalam kelompok heterogen; guru memberi scaffolding bertingkat sesuai kesiapan.",
      produk: "Hasil dapat berupa lisan saat presentasi, catatan bergambar, atau poster kelompok.",
    },
    deepLearning: {
      mindful: "Peserta didik memulai dengan refleksi singkat dan menetapkan target kelompok sebelum diskusi.",
      meaningful: "Masalah membagi kue secara adil diambil langsung dari pengalaman keseharian peserta didik.",
      joyful: "Aktivitas menggunting, bermain peran, dan presentasi memberi suasana belajar yang menggembirakan.",
    },
    penutup: [
      "Guru bersama peserta didik menyimpulkan pembelajaran.",
      "Guru menyampaikan materi pertemuan berikutnya dan salam penutup.",
    ],
    asesmenDiagnostik: {
      kognitif: [
        "Peserta didik dapat menyebutkan pembilang dan penyebut suatu pecahan.",
        "Peserta didik dapat mewarnai bagian pecahan pada gambar.",
      ],
      nonKognitif: ["Mengetahui latar belakang peserta didik.", "Mengetahui minat dan kebiasaan belajar."],
      tindakLanjut: "Peserta didik yang belum paham dasar pecahan diberi pendampingan dalam kelompok heterogen.",
    },
    asesmenSumatif: {
      soalPG: [
        {
          pertanyaan:
            "Ibu membagi sebuah kue bulat menjadi 8 potong sama besar. Andi mendapat 4 potong. Pecahan yang menyatakan bagian Andi senilai dengan 1/2 adalah ....",
          pilihan: ["2/8", "4/8", "6/8", "8/4"],
          kunci: "B",
        },
        {
          pertanyaan: "Pasangan pecahan senilai berikut yang benar adalah ....",
          pilihan: ["1/3 dan 2/3", "2/5 dan 4/10", "3/4 dan 4/3", "1/2 dan 3/4"],
          kunci: "B",
        },
        {
          pertanyaan: "Nilai x yang membuat persamaan 3/5 = x/20 benar adalah ....",
          pilihan: ["9", "10", "12", "15"],
          kunci: "C",
        },
        {
          pertanyaan: "Pecahan yang tepat untuk mengisi titik-titik pada 2/6 = .../3 adalah ....",
          pilihan: ["1", "2", "3", "6"],
          kunci: "A",
        },
        {
          pertanyaan:
            "Dari lima kelompok berikut, yang menunjukkan urutan pecahan senilai dengan 3/4 adalah ....",
          pilihan: ["6/8", "4/5", "3/8", "5/6"],
          kunci: "A",
        },
      ],
      soalUraian: [
        {
          pertanyaan:
            "Sebuah pita sepanjang 1 meter dipotong menjadi 4 bagian sama panjang. Buah menerima 2 potong. Berapa bagian pita (dalam pecahan sederhana) yang diterima Buah? Jelaskan alasanmu.",
          kunci:
            "Buah menerima 2/4 pita yang senilai dengan 1/2 meter. Skor: pembagian 4 bagian benar (1), menuliskan 2/4 (1), menyederhanakan menjadi 1/2 dengan alasan (1). Skor Maksimal = 3, Skor = (Skor Perolehan/3) x 100, KKTP = 75.",
        },
        {
          pertanyaan:
            "Tunjukkan dengan gambar atau alasan matematis bahwa 1/2, 2/4, dan 4/8 merupakan pecahan senilai, kemudian berikan satu contoh masalah sehari-hari yang memanfaatkan konsep tersebut.",
          kunci:
            "Peserta didik menggambar satu lingkaran dengan cara pemotongan berbeda yang menghasilkan luas bagian sama (1), menuliskan hubungan = antar pecahan (1), menyebutkan contoh kontekstual yang relevan (1). Skor Maksimal = 3, Skor = (Skor Perolehan/3) x 100, KKTP = 75.",
        },
      ],
    },
    lkpd: {
      judulEksplorasi: "Mencari Pasangan Pecahan Senilai dengan Lingkaran Kertas",
      petunjuk: [
        "Bacalah setiap langkah kerja dengan cermat sebelum mulai.",
        "Kerjakan bersama kelompokmu dan catat setiap temuan.",
        "Tanyakan pada gurumu bila ada langkah yang belum jelas.",
      ],
      langkahKegiatan: [
        "Gunting lingkaran kertas menjadi 2 bagian sama besar, warnai satu bagian.",
        "Gunting lingkaran kertas kedua menjadi 4 bagian sama besar, warnai dua bagian.",
        "Bandingkan luas bagian yang diwarnai pada kedua lingkaran, tuliskan kesimpulanmu.",
        "Ulangi dengan lingkaran ketiga yang dibagi 8, lalu lengkapi tabel LKPD.",
        "Presentasikan temuan kelompokmu di depan kelas.",
      ],
      pertanyaanDiskusi: [
        {
          pertanyaan: "Mengapa bagian yang diwarnai pada lingkaran 1/2 dan 2/4 memiliki ukuran yang sama?",
          kunciJawaban:
            "Karena kedua lingkaran sama besar; 2/4 adalah 1/2 yang bagian-bagiannya dipecah lagi dua, sehingga nilainya senilai.",
        },
        {
          pertanyaan: "Tuliskan tiga pasang pecahan senilai lain yang kamu temukan dari tabel kegiatan.",
          kunciJawaban:
            "Contoh jawaban: 1/3 = 2/6, 2/5 = 4/10, 3/4 = 6/8 (sesuai tabel hasil guntingan kelompok).",
        },
        {
          pertanyaan: "Bagaimana cara menentukan pecahan senilai tanpa benda konkret? Beri contoh.",
          kunciJawaban:
            "Dengan mengalikan atau membagi pembilang dan penyebut dengan bilangan yang sama; contoh 1/2 x 3/3 = 3/6.",
        },
      ],
    },
    glosarium: [
      { istilah: "Pecahan senilai", arti: "Dua pecahan berbeda bentuk yang nilainya sama." },
      { istilah: "Pembilang", arti: "Bilangan di atas garis pecahan yang menyatakan banyak bagian diambil." },
      { istilah: "Penyebut", arti: "Bilangan di bawah garis pecahan yang menyatakan banyak bagian seluruhnya." },
      { istilah: "Penyederhanaan", arti: "Proses mengubah pecahan menjadi bentuk paling sederhana." },
    ],
    daftarPustaka: [
      "Wahyudin. (2021). Matematika untuk SD Kelas V. Jakarta: Pusat Perbukuan, Kemendikbudristek.",
      "Tim Guru Penggerak. (2022). Panduan Pembelajaran dan Asesmen. Jakarta: Kemendikbudristek.",
      "Kemendikbudristek. (2021). Buku Panduan Guru Kurikulum Merdeka. Jakarta: Pusat Perbukuan.",
    ],
  },
  images: undefined,
  paperSize: "F4",
};

const doc = buildModulAjarDocument(payload, undefined);
const blob = await Packer.toBuffer(doc);
const out = "/home/z/my-project/download/Contoh_Modul_Ajar_SiadikkAjar.docx";
writeFileSync(out, blob);
console.log("\nDocx contoh tersimpan:", out, `(${blob.length} bytes)`);

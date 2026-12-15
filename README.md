# Let Me See: Sisop · Latihan Kuis & Modul

Web latihan soal dengan kunci jawaban dan pembaca modul PDF. Progres tersimpan di browser (localStorage).
Static site, tanpa dependency saat deploy.

## Fitur
Tema terang/gelap (ikut setelan sistem, bisa diganti manual), progres per browser (localStorage), sinkron antar tab, pembaca modul PDF.
- Hak cipta: © 2026 Simon (footer dan sidebar).

## Struktur
```
public/index.html          <- hasil build, ini yang di-deploy Vercel
public/modul/*.pdf         <- file modul (PDF) yang bisa dibaca di menu "Modul"
public/vendor/pdfjs/       <- pdf.js (pembaca PDF, sudah dibundel, tanpa CDN)
src/template.html          <- tampilan (HTML/CSS/JS)
src/data.py                <- soal, opsi, kunci jawaban
src/imgs.json              <- gambar soal (base64, kunci = id kuis + nomor soal)
build.py                   <- gabungkan src/ -> public/index.html (daftar kuis & modul diatur di sini)
vercel.json                <- config Vercel (serve folder public/)
```

## Isi
- Computer Networking Introduction (Part 1): 18 soal
- Computer Networking Introduction (Part 2): 28 soal
- Prediksi EAS (grup tersendiri di sidebar & beranda, total 217 soal):
  - EAS Bab 1 (48 soal): Computer Networks and the Internet.
  - EAS Bab 2 (68 soal): Application Layer.
  - EAS Bab 3 (61 soal): Transport Layer (mengikuti slide Chapter 3 Kurose & Ross; modul PDF-nya belum ada).
  - EAS Campuran (40 soal): campuran Chapter 1 & 2; panel modul pindah ke Chapter 2 mulai soal 16.
  - Soal per bab ada di `src/eas_bank.py`. Tandai kuis dengan `group="eas"` di `build.py` agar masuk grup Prediksi EAS.
- Application Layer (Part 2): 26 soal (DNS, video streaming & CDN, P2P, socket programming); modul Chapter 2 (476 slide). Part 1 menyusul.
- [E13] Transport Layer: 47 soal
- Transport Layer: TCP: 60 soal
- Modul: Chapter 1 (slide Kurose & Ross v9.0, 302 halaman): baca, cari kata, zoom, layar penuh, unduh

## Deploy pertama kali (Vercel)
1. Buat repo kosong di GitHub, lalu dari folder ini:
   ```bash
   git remote add origin https://github.com/<username>/<nama-repo>.git
   git push -u origin main
   ```
2. Buka https://vercel.com/new → **Import** repo tersebut → **Deploy**.
   Tidak perlu ubah setting apa pun (tanpa build command, output = `public`).

## Cara update
**Ubah soal / kunci jawaban / tampilan:**
```bash
# edit src/data.py atau src/template.html
python3 build.py
git add -A && git commit -m "update soal" && git push
```
Vercel otomatis deploy ulang setiap push ke `main` (hasil ada di link yang sama).

**Penampil modul:** default memakai penampil Google (pilih "Bawaan" di Pengaturan untuk pembaca PDF sendiri dengan lompat halaman, zoom, dan pencarian). Kalau entri modul di `build.py` punya `drive="<ID file Google Drive>"`, modul ditampilkan lewat Google Drive (`drive.google.com/file/d/<ID>/preview`; file harus dibagikan "Siapa saja yang memiliki link"). Tanpa `drive`, dipakai Google Docs Viewer dengan URL PDF di situs ini (hanya berfungsi di situs yang sudah online, bukan di localhost).

**Pengaturan lain:** tema terang/gelap dan animasi (aktif/mati) di menu ⚙ topbar atau bagian Pengaturan di sidebar; tersimpan per browser (`sjk-theme`, `sjk-anim`, `sjk-viewer`).

**Tambah modul PDF baru:** taruh file di `public/modul/`, tambahkan satu entri di daftar `MODULES` dalam `build.py`
(`id`, `title`, `desc`, `file`, `pages`, dan `quiz`/`quiz2` kalau ingin ada tombol ke kuis terkait), lalu `python3 build.py` dan push.

**Tambah kuis baru:** buat list soal di `src/data.py` (helper `S/M/T/MA/O/E`), tambahkan entri di `D` pada `build.py`,
dan simpan gambar soalnya di `src/imgs.json` dengan kunci `<id kuis><nomor soal>` (mis. `net11`, `net112`).

**Edit cepat langsung di `public/index.html`:** boleh, tapi perubahan itu akan ditimpa
kalau nanti menjalankan `build.py`, jadi lebih baik ubah di `src/`.

## Tes lokal
```bash
python3 -m http.server -d public 8000   # buka http://localhost:8000
```

## Deploy via CLI (alternatif)
```bash
npm i -g vercel
vercel        # preview
vercel --prod # production
```

## Catatan progres pengguna
Progres disimpan di `localStorage` browser masing-masing pengunjung (kunci `sjk-state`, `sjk-mod`, `sjk-theme`).
Tidak ada server/database, jadi tombol "Reset progres saya" hanya menghapus data di browser orang yang menekannya.
Kalau isi soal sebuah kuis diubah (soal ditambah/diubah), progres lama kuis itu otomatis direset agar tidak tercampur.

## Mode fokus & gambar soal EAS
- **Mode fokus** (tombol di atas soal atau tekan `F`): layar penuh tanpa sidebar/topbar. `←/→` pindah soal, `A–D`/`1–8` memilih opsi, `Esc` keluar. Tombol modul, tema, dan grid soal ada di bar atas.
- **Gambar soal EAS**: soal EAS Bab 1 & 2 yang membutuhkan gambar memakai halaman slide dari PDF modul (kunci `eas1<n>` / `eas2<n>` di `src/imgs.json`). Bab 3 belum bergambar karena PDF Chapter 3 belum ada.

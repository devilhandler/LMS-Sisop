# Latihan Kuis Transport Layer

Web latihan soal (E13 Transport Layer — 47 soal, Transport Layer: TCP — 60 soal) dengan kunci jawaban,
progress tersimpan di browser (localStorage). Static site, tanpa dependency.

## Struktur
```
public/index.html   <- hasil build, ini yang di-deploy Vercel
src/template.html   <- tampilan (HTML/CSS/JS)
src/data.py         <- soal, opsi, kunci jawaban
src/imgs.json       <- gambar soal (base64)
build.py            <- gabungkan src/ -> public/index.html
vercel.json         <- config Vercel (serve folder public/)
```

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

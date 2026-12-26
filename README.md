# AutoClip AI

Auto clipper berbasis AI untuk kreator Indonesia: ubah video panjang menjadi **clip vertikal 9:16 berpotensi FYP**.

AI menganalisa transkrip audio (ASR), visual video (Vision LLM), lalu menilai potensi viral tiap segmen (skor FYP 0-100) lengkap dengan analisa hook 3 detik, alasan viral, caption + hashtag siap pakai, rekomendasi platform, dan jam posting terbaik WIB. Clip terbaik otomatis dipotong ke format 1080x1920 (background blur) dengan ffmpeg dan siap diunduh.

> Landing page + demo: <https://betgg.github.io>

## Fitur

- Dua cara input: upload file video (MP4/MOV/WebM/MKV, maks 200 MB) atau link YouTube / URL video langsung
- Transkripsi audio otomatis per 25 detik (batas API ASR: 30 detik per file)
- Analisa visual: model vision "menonton" salinan video ringan lalu mendeskripsikan momen paling mencuri perhatian
- Penilaian potensi FYP 0-100 per segmen + alasan viral + analisa hook 3 detik
- Caption siap pakai + hashtag campuran tag besar Indonesia dan tag niche
- Rekomendasi platform (TikTok / Reels / Shorts) dan hari + jam posting WIB beserta alasannya
- Auto potong clip vertikal 1080x1920 dengan latar blur, H.264 + AAC, siap unduh
- Halaman progress real-time (6 tahap pipeline) + riwayat analisa
- Antrean job berurutan agar tidak kena rate limit API, dengan retry otomatis

## Teknologi

- **Next.js 16** (App Router, Turbopack) + React 19 + Tailwind CSS 4
- **z-ai-web-dev-sdk**: ASR (`audio.asr.create`), Vision (`chat.completions.createVision`), LLM (`chat.completions.create`)
- **ffmpeg / ffprobe**: chunk audio WAV 16kHz, salinan analisa ringan (360p, fps 10), filter vertikal blur+overlay, thumbnail
- **yt-dlp** (opsional): unduh video YouTube
- **jsonrepair**: menoleransi JSON rusak dari output LLM

## Cara Menjalankan (Lokal)

Prasyarat:

- Node.js 18+
- `ffmpeg` dan `ffprobe` tersedia di PATH
- `yt-dlp` (opsional, hanya jika ingin input link YouTube)

```bash
git clone https://github.com/betgg/autoclip-ai.git
cd autoclip-ai
npm install
npm run dev
```

Buka <http://localhost:3000>.

Kredensial `z-ai-web-dev-sdk` dibaca dari environment. Jika berjalan di luar sandbox Z.ai, sediakan kredensial SDK sesuai dokumentasinya.

## Alur Pipeline

1. **Unduh** — file upload disalin, atau YouTube (yt-dlp) / URL video langsung diunduh
2. **Probe** — ffprobe membaca durasi, resolusi, fps, keberadaan audio
3. **Transkripsi** — audio diekstrak per 25 detik ke WAV mono 16kHz lalu ditranskripsi ASR
4. **Vision** — salinan video ringan dikirim ke model vision (base64) untuk deskripsi visual
5. **Analisa LLM** — transkrip + deskripsi visual digabung, LLM memilih segmen terbaik dengan skor FYP
6. **Potong** — ffmpeg memotong tiap segmen ke 1080x1920 blur-pad + thumbnail

## Catatan Deploy

Aplikasi ini **butuh backend Node.js** (API routes, spawn ffmpeg/yt-dlp, penyimpanan file di disk), sehingga **tidak bisa jalan di GitHub Pages** (hanya file statis). Opsi hosting:

- **Railway / Render / Fly.io** — paling mudah: container Node + install ffmpeg di image (Dockerfile)
- **VPS sendiri** — jalankan `npm run build && npm start` di belakang reverse proxy
- **Vercel** — bisa untuk UI, tapi API route perlu penyesuaian karena ffmpeg tidak tersedia di serverless

Landing page + demo interaktif ada di repo [betgg.github.io](https://github.com/betgg/betgg.github.io).

## Struktur

```
src/
  app/
    api/jobs/            POST buat job (upload/URL), GET list
    api/jobs/[id]/       GET status job, DELETE
    api/jobs/[id]/media/ stream source/clip/thumbnail + Range + download
    hasil/[id]/          halaman hasil (progress + hasil analisa)
    page.tsx             beranda (hero, form, cara kerja, riwayat)
  components/            UploadForm, ProgressView, ResultView, ClipCard, ScoreRing, HasilClient, JobList
  lib/
    types.ts             tipe Job/ClipResult/Analysis + label status Indonesia
    store.ts             penyimpanan job (file + cache memori)
    ffprobe.ts           wrapper ffmpeg/ffprobe
    analyzer.ts          ASR + Vision + analisa viral LLM (JSON repair + retry)
    pipeline.ts          pipeline 6 tahap + antrean job
    format.ts            helper format durasi/ukuran/skor
```

## Lisensi

MIT

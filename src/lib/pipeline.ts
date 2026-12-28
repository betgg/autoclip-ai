import fs from 'fs';
import { spawn } from 'child_process';
import { Job, ClipResult } from './types';
import { saveJob, jobDir, sourceFile, clipFile, thumbFile } from './store';
import { ffprobe, extractAudioChunks, makeAnalysisCopy, cutVerticalClip, makeThumb } from './ffprobe';
import { transcribeChunks, analyzeVisual, analyzeViralPotential } from './analyzer';

function update(job: Job, patch: Partial<Job>) {
  Object.assign(job, patch);
  job.updatedAt = new Date().toISOString();
  saveJob(job);
}

function downloadTo(url: string, out: string, headers: Record<string, string> = {}): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', ...headers } });
      if (!res.ok || !res.body) {
        reject(new Error(`Gagal mengunduh dari URL (HTTP ${res.status}). Pastikan link menuju file video langsung (.mp4/.webm) dan dapat diakses publik.`));
        return;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 50000) {
        reject(new Error('File yang diunduh terlalu kecil — sepertinya bukan file video. Pastikan link adalah file video langsung.'));
        return;
      }
      fs.writeFileSync(out, buf);
      resolve();
    } catch (e: any) {
      reject(new Error(`Gagal mengunduh dari URL: ${String(e?.message || e).slice(0, 120)}`));
    }
  });
}

function ytDlp(url: string, out: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn('yt-dlp', [
      '--js-runtimes', 'node',
      '--no-playlist',
      '--max-filesize', '500M',
      '-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[ext=mp4]',
      '--merge-output-format', 'mp4',
      '-o', out,
      url,
    ]);
    let err = '';
    p.stderr.on('data', (d) => (err += d.toString()));
    p.stdout.on('data', () => {});
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      reject(new Error('unduhan terlalu lama (timeout)'));
    }, 300000);
    p.on('error', () => {
      clearTimeout(timer);
      reject(new Error('yt-dlp tidak tersedia'));
    });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(out)) resolve();
      else {
        const bot = err.includes('Sign in to confirm') || err.includes("you're not a bot");
        reject(
          new Error(
            bot
              ? 'YouTube menolak akses dari server ini (proteksi bot). Silakan unduh videonya secara manual lalu upload filenya langsung.'
              : 'gagal mengunduh dari YouTube: ' + err.split('\n').filter(Boolean).slice(-1)[0]?.slice(0, 160)
          )
        );
      }
    });
  });
}

async function processJob(job: Job) {
  const dir = jobDir(job.id);
  fs.mkdirSync(dir, { recursive: true });
  const src = sourceFile(job.id);

  // 1. Dapatkan video
  if (job.sourceType === 'upload') {
    // file sudah disalin saat POST
    if (!fs.existsSync(src)) throw new Error('file upload tidak ditemukan');
  } else if (job.sourceType === 'youtube') {
    update(job, { status: 'downloading', progress: 4, stepLabel: 'Mengunduh video dari YouTube...' });
    await ytDlp(job.sourceUrl!, src);
  } else {
    update(job, { status: 'downloading', progress: 4, stepLabel: 'Mengunduh video dari URL...' });
    await downloadTo(job.sourceUrl!, src);
  }

  // 2. Probe
  update(job, { status: 'probing', progress: 10, stepLabel: 'Membaca metadata video...' });
  const meta = await ffprobe(src);
  if (meta.duration < 15) throw new Error('Video terlalu pendek (minimal 15 detik) untuk dianalisa.');
  if (meta.duration > 3600) throw new Error('Video terlalu panjang (maksimal 60 menit).');
  update(job, {
    video: { ...meta, sizeBytes: fs.statSync(src).size },
    progress: 15,
  });

  // 3. Transkripsi ASR
  let transcript: { start: number; end: number; text: string }[] = [];
  if (meta.hasAudio) {
    update(job, { status: 'transcribing', progress: 18, stepLabel: 'Mentranskripsi audio (ASR)...' });
    const chunkSec = 25; // batas API ASR: maksimal 30 detik per file
    const chunks = await extractAudioChunks(src, `${dir}/audio`, meta.duration, chunkSec);
    transcript = await transcribeChunks(chunks, (done, total) => {
      update(job, {
        progress: Math.round(18 + (done / total) * 27),
        stepLabel: `Mentranskripsi audio... (${done}/${total} bagian)`,
      });
    });
  } else {
    update(job, { status: 'transcribing', progress: 45, stepLabel: 'Video tanpa audio — lewati transkripsi' });
  }

  // 4. Vision
  update(job, { status: 'visioning', progress: 48, stepLabel: 'AI menganalisa visual video...' });
  let visualDesc = '';
  try {
    const analysisCopy = `${dir}/analysis.mp4`;
    const { timeRanges } = await makeAnalysisCopy(src, analysisCopy, meta.duration);
    visualDesc = await analyzeVisual(analysisCopy, meta.duration, timeRanges);
  } catch (e) {
    console.error('[vision] gagal, lanjut tanpa visual', e);
  }

  // 5. LLM analisa
  update(job, { status: 'analyzing', progress: 60, stepLabel: 'AI menilai potensi FYP tiap segmen...' });
  const maxClips = 5;
  const { analysis, clips } = await analyzeViralPotential({
    duration: meta.duration,
    width: meta.width,
    height: meta.height,
    hasAudio: meta.hasAudio,
    transcript,
    visualDesc,
    maxClips,
  });
  update(job, {
    analysis,
    clips: clips.map((c) => ({ ...c, ready: false })),
    progress: 68,
    stepLabel: `Ditemukan ${clips.length} segmen berpotensi viral!`,
  });

  // 6. Potong clip
  update(job, { status: 'cutting', progress: 70, stepLabel: 'Memotong clip vertikal 9:16...' });
  const done: ClipResult[] = [];
  for (let i = 0; i < clips.length; i++) {
    const c = clips[i];
    update(job, {
      progress: Math.round(70 + (i / clips.length) * 28),
      stepLabel: `Memotong clip ${i + 1}/${clips.length}...`,
    });
    try {
      const size = await cutVerticalClip(src, clipFile(job.id, c.id), c.start, c.end);
      await makeThumb(src, thumbFile(job.id, c.id), c.start + Math.min(2, c.duration / 2));
      done.push({ ...c, ready: true, fileSize: size });
    } catch (e) {
      console.error('[cut] gagal', c.id, e);
      done.push({ ...c, ready: false });
    }
    update(job, { clips: [...done, ...clips.slice(i + 1)] });
  }

  const okCount = done.filter((c) => c.ready).length;
  update(job, {
    status: 'done',
    progress: 100,
    stepLabel: `Selesai! ${okCount} clip vertikal siap diunduh.`,
    clips: done,
  });
}

let queue: Promise<void> = Promise.resolve();

/** Jalankan job secara berurutan agar tidak kena rate limit */
export function enqueueJob(job: Job) {
  queue = queue.then(async () => {
    try {
      await processJob(job);
    } catch (e: any) {
      update(job, {
        status: 'error',
        stepLabel: 'Gagal diproses',
        error: String(e?.message || e).slice(0, 400),
      });
    }
  });
  return queue;
}

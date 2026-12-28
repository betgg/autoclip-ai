import { spawn } from 'child_process';
import fs from 'fs';

export interface ProbeResult {
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
}

function run(cmd: string, args: string[], timeoutMs = 120000): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      reject(new Error(`timeout: ${cmd}`));
    }, timeoutMs);
    p.stdout.on('data', (d) => (stdout += d.toString()));
    p.stderr.on('data', (d) => (stderr += d.toString()));
    p.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

export async function ffprobe(file: string): Promise<ProbeResult> {
  const { stdout } = await run('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    file,
  ]);
  const data = JSON.parse(stdout);
  const vStream = (data.streams || []).find((s: any) => s.codec_type === 'video');
  const aStream = (data.streams || []).find((s: any) => s.codec_type === 'audio');
  if (!vStream) throw new Error('File ini tidak berisi track video.');
  let fps = 30;
  if (vStream.r_frame_rate && vStream.r_frame_rate.includes('/')) {
    const [a, b] = vStream.r_frame_rate.split('/').map(Number);
    if (b > 0 && a > 0) fps = Math.round((a / b) * 100) / 100;
  }
  return {
    duration: Math.round(parseFloat(data.format?.duration || vStream.duration || '0')),
    width: vStream.width || 1280,
    height: vStream.height || 720,
    fps,
    hasAudio: !!aStream,
  };
}

/** Ekstrak audio mono 16kHz WAV per chunk untuk ASR (maks 30 detik per chunk — batas API) */
export async function extractAudioChunks(
  file: string,
  outDir: string,
  duration: number,
  chunkSec = 25
): Promise<{ file: string; start: number; end: number }[]> {
  fs.mkdirSync(outDir, { recursive: true });
  const chunks: { file: string; start: number; end: number }[] = [];
  const chunkCount = Math.max(1, Math.ceil(duration / chunkSec));
  for (let i = 0; i < chunkCount; i++) {
    const start = i * chunkSec;
    const end = Math.min(duration, (i + 1) * chunkSec);
    const out = `${outDir}/chunk-${i}.wav`;
    const { code } = await run('ffmpeg', [
      '-y', '-ss', String(start), '-t', String(end - start),
      '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', out,
    ]);
    if (code === 0 && fs.existsSync(out) && fs.statSync(out).size > 1000) {
      chunks.push({ file: out, start, end });
    }
  }
  return chunks;
}

/**
 * Buat salinan video kecil untuk analisa vision (tanpa audio).
 * Jika video panjang, ambil segmen sampel merata lalu gabungkan.
 */
export async function makeAnalysisCopy(file: string, outFile: string, duration: number): Promise<{ timeRanges: string }> {
  fs.mkdirSync(outFile.substring(0, outFile.lastIndexOf('/')), { recursive: true });
  const maxWhole = 240; // detik: video <= 4 menit dianalisa utuh
  let timeRanges = '00:00 - selesai';

  if (duration <= maxWhole) {
    await run('ffmpeg', [
      '-y', '-i', file,
      '-vf', 'scale=360:-2,fps=10',
      '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32',
      outFile,
    ]);
    return { timeRanges };
  }

  // sampling: hingga 6 segmen x 40 detik
  const segCount = Math.min(6, Math.max(2, Math.floor(duration / 120)));
  const segLen = 40;
  const segDir = outFile.replace('.mp4', '_segs');
  fs.mkdirSync(segDir, { recursive: true });
  const segFiles: string[] = [];
  const ranges: { s: number; e: number }[] = [];
  for (let i = 0; i < segCount; i++) {
    const s = Math.min(Math.floor((duration * i) / segCount), Math.max(0, duration - segLen));
    const e = Math.min(duration, s + segLen);
    const seg = `${segDir}/seg-${i}.mp4`;
    const { code } = await run('ffmpeg', [
      '-y', '-ss', String(s), '-t', String(e - s), '-i', file,
      '-vf', 'scale=360:-2,fps=10', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32',
      seg,
    ]);
    if (code === 0 && fs.existsSync(seg)) {
      segFiles.push(seg);
      ranges.push({ s, e });
    }
  }
  if (segFiles.length === 0) throw new Error('gagal membuat salinan analisa');

  const listFile = `${segDir}/list.txt`;
  fs.writeFileSync(listFile, segFiles.map((f) => `file '${f}'`).join('\n'));
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outFile]);

  const fmt = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  timeRanges = ranges.map((r) => `${fmt(r.s)}-${fmt(r.e)}`).join(', ');
  return { timeRanges };
}

/** Filter vertikal 9:16: background blur + foreground center (aman untuk semua rasio) */
function verticalFilter(): string {
  return [
    '[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=24,eq=brightness=-0.05[bg]',
    '[0:v]scale=1080:1920:force_original_aspect_ratio=decrease[fg]',
    '[bg][fg]overlay=(W-w)/2:(H-h)/2',
  ].join(';');
}

export async function cutVerticalClip(
  source: string,
  out: string,
  start: number,
  end: number
): Promise<number> {
  fs.mkdirSync(out.substring(0, out.lastIndexOf('/')), { recursive: true });
  const dur = Math.max(1, end - start);
  const { code } = await run(
    'ffmpeg',
    [
      '-y', '-ss', String(Math.max(0, start)), '-t', String(dur), '-i', source,
      '-filter_complex', verticalFilter(),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-r', '30',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
      out,
    ],
    300000
  );
  if (code !== 0 || !fs.existsSync(out)) throw new Error(`gagal memotong clip ${start}-${end}`);
  return fs.statSync(out).size;
}

export async function makeThumb(source: string, out: string, atSec: number): Promise<void> {
  fs.mkdirSync(out.substring(0, out.lastIndexOf('/')), { recursive: true });
  await run('ffmpeg', [
    '-y', '-ss', String(Math.max(0, atSec)), '-i', source,
    '-frames:v', '1',
    '-vf', 'scale=360:-2',
    out,
  ]);
}

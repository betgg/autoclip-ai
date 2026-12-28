import fs from 'fs';
import ZAI from 'z-ai-web-dev-sdk';
import { jsonrepair } from 'jsonrepair';
import { TranscriptChunk, ClipResult, Analysis } from './types';

let zaiInstance: Awaited<ReturnType<typeof ZAI.create>> | null = null;

async function getZAI() {
  if (!zaiInstance) {
    zaiInstance = await ZAI.create();
  }
  return zaiInstance;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, retries = 3, delayMs = 2500): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastErr = e;
      const msg = String(e?.message || '');
      const is429 = msg.includes('429') || msg.toLowerCase().includes('too many');
      if (is429 && i < retries - 1) {
        await sleep(delayMs * (i + 1));
        continue;
      }
      if (i < retries - 1) {
        await sleep(1200);
        continue;
      }
    }
  }
  throw lastErr;
}

/** Transkripsi batch per chunk WAV dengan retry; kembalikan chunks yang berhasil */
export async function transcribeChunks(
  chunks: { file: string; start: number; end: number }[],
  onProgress?: (done: number, total: number) => void
): Promise<TranscriptChunk[]> {
  const zai = await getZAI();
  const out: TranscriptChunk[] = [];
  let done = 0;
  for (const c of chunks) {
    try {
      const b64 = fs.readFileSync(c.file).toString('base64');
      const res = await withRetry(() =>
        zai.audio.asr.create({ file_base64: b64 })
      );
      const text = (res?.text || '').trim();
      if (text) out.push({ start: c.start, end: c.end, text });
    } catch (e) {
      console.error('[asr] chunk gagal', c.start, e);
    }
    done++;
    onProgress?.(done, chunks.length);
    await sleep(800); // hindari rate limit
  }
  return out;
}

/** Analisa visual video (base64 data URL) */
export async function analyzeVisual(analysisCopyPath: string, duration: number, timeRanges: string): Promise<string> {
  const zai = await getZAI();
  const b64 = fs.readFileSync(analysisCopyPath).toString('base64');
  const res = await withRetry(() =>
    zai.chat.completions.createVision({
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Kamu analis konten video. Video ini durasi total ${duration} detik. Cuplikan yang kamu lihat mewakili rentang waktu: ${timeRanges}. Jelaskan dalam Bahasa Indonesia (maksimal 250 kata): 1) jenis konten dan setting/lokasi, 2) siapa saja yang tampil dan aktivitas utamanya, 3) momen-momen visual paling menarik/perhatian (dengan perkiraan menit:detik relatif terhadap video asli bila bisa), 4) gaya editing/visual, 5) elemen visual yang berpotensi menarik penonton TikTok/Reels.`,
            },
            { type: 'video_url', video_url: { url: `data:video/mp4;base64,${b64}` } },
          ],
        },
      ],
      thinking: { type: 'disabled' },
    } as any)
  );
  return res.choices[0]?.message?.content?.trim() || '';
}

function repairJson(t: string): string {
  // perbaiki masalah umum: koma buntut, hashtag tanpa kutip, komentar
  let s = t;
  s = s.replace(/,\s*([}\]])/g, '$1'); // trailing comma
  s = s.replace(/([(,[])\s*#([\w\u00c0-\u024f]+)/g, '$1"#$2"'); // item array tanpa kutip: , #tag
  s = s.replace(/"\s*,\s*#([\w\u00c0-\u024f]+)\s*"/g, '", "#$1"'); // "x", #tag"
  s = s.replace(/(^|[^"])#(?=[\w\u00c0-\u024f]+"\s*[\],}])/g, '$1"#');
  return s;
}

function parseJsonLoose(text: string): any {
  let t = text.trim();
  t = t.replace(/```json/gi, '```');
  const fence = t.indexOf('```');
  if (fence >= 0) {
    const end = t.indexOf('```', fence + 3);
    if (end > fence) t = t.substring(fence + 3, end);
  }
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s >= 0 && e > s) t = t.substring(s, e + 1);
  try {
    return JSON.parse(t);
  } catch {
    try {
      return JSON.parse(repairJson(t));
    } catch {
      return JSON.parse(jsonrepair(t));
    }
  }
}

export interface AnalyzeInput {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  transcript: TranscriptChunk[];
  visualDesc: string;
  maxClips: number;
}

export async function analyzeViralPotential(input: AnalyzeInput): Promise<{ analysis: Analysis; clips: ClipResult[] }> {
  const zai = await getZAI();

  const fmt = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const transcriptText = input.transcript.length
    ? input.transcript.map((c) => `[${fmt(c.start)}-${fmt(c.end)}] ${c.text}`).join('\n')
    : '(tidak ada transkripsi — video tanpa ucapan atau transkripsi gagal)';

  const system = `Kamu adalah strategis konten short-form senior dengan 10 tahun pengalaman membuat konten viral di TikTok, Instagram Reels, dan YouTube Shorts untuk audiens Indonesia. Kamu memahami algoritma FYP: hook 3 detik pertama, retensi, loop, emosi, relatabilitas, dan tren.

Balas HANYA dengan JSON valid (tanpa teks lain) dengan struktur:
{
  "summary": "ringkasan isi video 1-2 kalimat",
  "niche": "niche konten (mis. edukasi keuangan, gaming, vlog kuliner)",
  "audience": "target audiens utama",
  "language": "bahasa utama video",
  "contentMood": "mood konten (lucu, inspiratif, tegang, santai, dll)",
  "clips": [
    {
      "start": detik integer,
      "end": detik integer,
      "fypScore": 0-100,
      "title": "judul hook maksimal 60 karakter, attention-grabbing",
      "hookAnalysis": "analisa kenapa 3 detik pertama clip ini membuat orang berhenti scroll (1-2 kalimat)",
      "viralReasons": ["alasan 1", "alasan 2", "alasan 3"],
      "caption": "caption siap pakai: hook + isi singkat + CTA",
      "hashtags": ["#tag1", ...],
      "platform": "TikTok / Instagram Reels / YouTube Shorts (pilih terbaik)",
      "postingTime": "rekomendasi hari & jam posting WIB dengan alasan singkat",
      "quote": "kalimat/momen kunci dari segmen ini"
    }
  ]
}

ATURAN PENTING:
- Pilih ${input.maxClips} segmen TERBAIK dan BERBEDA dari video (boleh lebih sedikit jika videonya pendek).
- Durasi tiap clip 15-60 detik. start >= 0, end <= ${input.duration}. Segmen tidak boleh tumpang tindih.
- fypScore jujur: 85+ hanya untuk momen benar-benar kuat (emosi tinggi, twist, humor relatable, insight tajam).
- Timestamp HARUS berada di momen yang benar-benar dibahas pada transkrip/deskripsi di rentang itu.
- hashtag 6-10 buah: campur tag besar Indonesia (#fyp #fypindonesia #viral) dan tag niche.
- Semua teks dalam Bahasa Indonesia yang natural.`;

  const user = `DATA VIDEO:
- Durasi: ${input.duration} detik (${fmt(input.duration)})
- Resolusi: ${input.width}x${input.height}
- Punya audio/ucapan: ${input.hasAudio ? 'ya' : 'tidak'}

TRANSKRIP (per segmen waktu):
${transcriptText}

DESKRIPSI VISUAL DARI AI VISION:
${input.visualDesc || '(tidak tersedia)'}

Tugas: tentukan segmen-segmen dengan potensi FYP/views terbesar sesuai aturan di atas.`;

  let parsed: any = null;
  let lastParseErr: unknown = null;
  for (let attempt = 0; attempt < 3 && !parsed?.clips?.length; attempt++) {
    const strictNote =
      attempt > 0
        ? `\n\nPERINGATAN: percobaan sebelumnya menghasilkan JSON TIDAK VALID (${
            lastParseErr ? String((lastParseErr as any)?.message || '').slice(0, 80) : 'format salah'
          }). Kali ini pastikan output 100% valid JSON: semua string pakai tanda kutip ganda, tidak ada komentar, tidak ada koma buntut, hashtag ditulis "#tag" dalam tanda kutip.`
        : '';
    try {
      const res = await withRetry(() =>
        zai.chat.completions.create({
          messages: [
            { role: 'assistant', content: system + strictNote },
            { role: 'user', content: user },
          ],
          thinking: { type: 'disabled' },
        })
      );
      const raw = res.choices[0]?.message?.content || '';
      parsed = parseJsonLoose(raw);
    } catch (e) {
      lastParseErr = e;
      parsed = null;
      console.error('[analyze] percobaan', attempt + 1, 'gagal parse:', e);
    }
  }
  if (!parsed?.clips?.length) {
    throw new Error('AI mengembalikan format yang tidak bisa dibaca. Silakan coba lagi.');
  }

  const analysis: Analysis = {
    summary: parsed.summary || 'Video berhasil dianalisa.',
    niche: parsed.niche || 'Umum',
    audience: parsed.audience || 'Umum',
    language: parsed.language || 'Indonesia',
    contentMood: parsed.contentMood || '',
    transcriptUsed: input.transcript.length > 0,
    visionUsed: !!input.visualDesc,
  };

  const clips: ClipResult[] = (parsed.clips || [])
    .map((c: any, i: number) => {
      let start = Math.max(0, Math.floor(Number(c.start) || 0));
      let end = Math.floor(Number(c.end) || 0);
      end = Math.min(end, input.duration);
      if (end - start < 8) end = Math.min(input.duration, start + 15);
      if (end - start > 75) end = start + 60;
      if (end <= start) return null;
      return {
        id: `clip-${i + 1}`,
        index: i + 1,
        start,
        end,
        duration: end - start,
        fypScore: Math.max(1, Math.min(100, Math.round(Number(c.fypScore) || 50))),
        title: String(c.title || `Clip ${i + 1}`).slice(0, 90),
        hookAnalysis: String(c.hookAnalysis || ''),
        viralReasons: (Array.isArray(c.viralReasons) ? c.viralReasons : []).slice(0, 4).map(String),
        caption: String(c.caption || ''),
        hashtags: (Array.isArray(c.hashtags) ? c.hashtags : []).slice(0, 12).map((h: string) => (h.startsWith('#') ? h : `#${h}`)),
        platform: String(c.platform || 'TikTok'),
        postingTime: String(c.postingTime || ''),
        quote: String(c.quote || ''),
        ready: false,
      } as ClipResult;
    })
    .filter(Boolean)
    .sort((a: any, b: any) => b.fypScore - a.fypScore)
    .slice(0, input.maxClips) as ClipResult[];

  clips.forEach((c, i) => {
    c.index = i + 1;
    c.id = `clip-${i + 1}`;
  });

  if (!clips.length) throw new Error('AI tidak menemukan segmen yang layak. Coba video lain.');

  return { analysis, clips };
}

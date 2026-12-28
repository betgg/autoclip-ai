import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { Job, SourceType } from '@/lib/types';
import { saveJob, jobDir, sourceFile, listJobs, safeJobForClient } from '@/lib/store';
import { enqueueJob } from '@/lib/pipeline';


export async function GET() {
  const jobs = listJobs(12).map(safeJobForClient);
  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  try {
    let job: Job;

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('file') as File | null;
      if (!file || typeof file === 'string') {
        return NextResponse.json({ error: 'File video tidak ditemukan.' }, { status: 400 });
      }
      const name = file.name || 'video.mp4';
      if (!/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(name)) {
        return NextResponse.json({ error: 'Format tidak didukung. Gunakan MP4, MOV, WebM, MKV, atau AVI.' }, { status: 400 });
      }
      if (file.size > 200 * 1024 * 1024) {
        return NextResponse.json({ error: 'File terlalu besar (maksimal 200 MB).' }, { status: 400 });
      }

      const id = newId();
      fs.mkdirSync(jobDir(id), { recursive: true });
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(sourceFile(id), buf);

      job = baseJob(id, 'upload', name);
    } else {
      const body = await req.json().catch(() => null);
      const url = String(body?.url || '').trim();
      if (!/^https?:\/\/.+/i.test(url)) {
        return NextResponse.json({ error: 'URL tidak valid. Tempel link YouTube atau URL video langsung (http/https).' }, { status: 400 });
      }
      const isYT = /(?:youtube\.com|youtu\.be)/i.test(url);
      const sourceType: SourceType = isYT ? 'youtube' : 'url';
      const name = isYT ? 'Video YouTube' : url.split('/').pop()?.split('?')[0] || 'video';
      job = baseJob(newId(), sourceType, decodeURIComponent(name.slice(0, 80)));
      job.sourceUrl = url;
    }

    saveJob(job);
    enqueueJob(job);
    return NextResponse.json({ job: safeJobForClient(job) }, { status: 201 });
  } catch (e: any) {
    console.error('[POST /api/jobs]', e);
    return NextResponse.json({ error: 'Gagal memproses permintaan: ' + String(e?.message || e).slice(0, 200) }, { status: 500 });
  }
}

function baseJob(id: string, sourceType: SourceType, name: string): Job {
  return {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourceType,
    sourceName: name,
    status: 'queued',
    progress: 2,
    stepLabel: 'Masuk antrean...',
    stepsDone: [],
    clips: [],
  };
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { loadJob, sourceFile, clipFile, thumbFile } from '@/lib/store';

/**
 * GET /api/jobs/[id]/media?type=source|clip|thumb&clip=clip-1&download=1
 * Mendukung Range untuk playback video.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = loadJob(id);
  if (!job) return new NextResponse('Job tidak ditemukan', { status: 404 });

  const sp = req.nextUrl.searchParams;
  const type = sp.get('type') || 'source';
  const clipId = (sp.get('clip') || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const isDownload = sp.get('download') === '1';

  let file: string | null = null;
  let mime = 'video/mp4';
  let filename = 'video.mp4';

  if (type === 'source') {
    file = sourceFile(id);
    filename = `${job.sourceName.replace(/\.[^.]+$/, '') || 'video'}.mp4`;
  } else if (type === 'clip') {
    if (!clipId) return new NextResponse('clip wajib diisi', { status: 400 });
    file = clipFile(id, clipId);
    const clip = job.clips.find((c) => c.id === clipId);
    const safeName = (clip?.title || clipId).replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60);
    filename = `autoclip_${clipId}${safeName ? `_${safeName}` : ''}.mp4`;
  } else if (type === 'thumb') {
    if (!clipId) return new NextResponse('clip wajib diisi', { status: 400 });
    file = thumbFile(id, clipId);
    mime = 'image/jpeg';
    filename = `${clipId}.jpg`;
  } else {
    return new NextResponse('tipe tidak dikenal', { status: 400 });
  }

  if (!file || !fs.existsSync(file)) return new NextResponse('File tidak ditemukan', { status: 404 });

  const stat = fs.statSync(file);
  const range = req.headers.get('range');

  const headers: Record<string, string> = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  };
  if (isDownload) {
    headers['Content-Disposition'] = `attachment; filename="${encodeURIComponent(filename)}"`;
  }

  if (range && mime === 'video/mp4') {
    const m = range.match(/bytes=(\d+)-(\d*)/);
    if (m) {
      const start = parseInt(m[1], 10);
      const end = m[2] ? parseInt(m[2], 10) : Math.min(start + 4 * 1024 * 1024, stat.size - 1);
      if (start < stat.size) {
        const stream = fs.createReadStream(file, { start, end });
        return new NextResponse(stream as any, {
          status: 206,
          headers: {
            ...headers,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Content-Length': String(end - start + 1),
          },
        });
      }
    }
  }

  const stream = fs.createReadStream(file);
  headers['Content-Length'] = String(stat.size);
  return new NextResponse(stream as any, { status: 200, headers });
}

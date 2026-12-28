import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { loadJob, jobDir, safeJobForClient } from '@/lib/store';


export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = loadJob(id);
  if (!job) return NextResponse.json({ error: 'Job tidak ditemukan.' }, { status: 404 });
  return NextResponse.json({ job: safeJobForClient(job) });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = loadJob(id);
  if (!job) return NextResponse.json({ error: 'Job tidak ditemukan.' }, { status: 404 });
  try {
    fs.rmSync(jobDir(id), { recursive: true, force: true });
  } catch {}
  return NextResponse.json({ ok: true });
}

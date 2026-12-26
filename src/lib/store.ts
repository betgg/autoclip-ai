import fs from 'fs';
import path from 'path';
import { Job } from './types';

export const DATA_ROOT = process.env.AUTOCLIP_DATA_DIR || path.join(process.cwd(), 'data', 'jobs');

export function jobDir(id: string) {
  return path.join(DATA_ROOT, id);
}

export function jobFile(id: string) {
  return path.join(jobDir(id), 'job.json');
}

export function sourceFile(id: string) {
  return path.join(jobDir(id), 'source.mp4');
}

export function clipsDir(id: string) {
  return path.join(jobDir(id), 'clips');
}

export function thumbsDir(id: string) {
  return path.join(jobDir(id), 'thumbs');
}

export function clipFile(id: string, clipId: string) {
  return path.join(clipsDir(id), `${clipId}.mp4`);
}

export function thumbFile(id: string, clipId: string) {
  return path.join(thumbsDir(id), `${clipId}.jpg`);
}

const memory = new Map<string, Job>();

export function saveJob(job: Job) {
  job.updatedAt = new Date().toISOString();
  memory.set(job.id, job);
  try {
    fs.mkdirSync(jobDir(job.id), { recursive: true });
    fs.writeFileSync(jobFile(job.id), JSON.stringify(job, null, 2));
  } catch (e) {
    console.error('[store] gagal simpan job', job.id, e);
  }
}

export function loadJob(id: string): Job | null {
  const cached = memory.get(id);
  if (cached) return cached;
  try {
    if (!fs.existsSync(jobFile(id))) return null;
    const raw = fs.readFileSync(jobFile(id), 'utf-8');
    const job = JSON.parse(raw) as Job;
    memory.set(id, job);
    return job;
  } catch {
    return null;
  }
}

export function listJobs(limit = 12): Job[] {
  try {
    if (!fs.existsSync(DATA_ROOT)) return [];
    const ids = fs
      .readdirSync(DATA_ROOT)
      .filter((d) => fs.existsSync(jobFile(d)));
    const jobs = ids
      .map((id) => {
        try {
          return JSON.parse(fs.readFileSync(jobFile(id), 'utf-8')) as Job;
        } catch {
          return null;
        }
      })
      .filter(Boolean) as Job[];
    jobs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return jobs.slice(0, limit);
  } catch {
    return [];
  }
}

export function safeJobForClient(job: Job): Job {
  const { ...rest } = job;
  return rest;
}

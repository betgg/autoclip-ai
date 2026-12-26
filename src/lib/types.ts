export type JobStatus =
  | 'queued'
  | 'downloading'
  | 'probing'
  | 'transcribing'
  | 'visioning'
  | 'analyzing'
  | 'cutting'
  | 'done'
  | 'error';

export type SourceType = 'upload' | 'youtube' | 'url';

export interface TranscriptChunk {
  start: number;
  end: number;
  text: string;
}

export interface ClipResult {
  id: string;
  index: number;
  start: number;
  end: number;
  duration: number;
  fypScore: number;
  title: string;
  hookAnalysis: string;
  viralReasons: string[];
  caption: string;
  hashtags: string[];
  platform: string;
  postingTime: string;
  quote: string;
  ready: boolean;
  fileSize?: number;
}

export interface Analysis {
  summary: string;
  niche: string;
  audience: string;
  language: string;
  contentMood?: string;
  transcriptUsed: boolean;
  visionUsed: boolean;
}

export interface VideoMeta {
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  sizeBytes: number;
}

export interface Job {
  id: string;
  createdAt: string;
  updatedAt: string;
  sourceType: SourceType;
  sourceName: string;
  sourceUrl?: string;
  status: JobStatus;
  progress: number;
  stepLabel: string;
  stepsDone: string[];
  error?: string;
  video?: VideoMeta;
  analysis?: Analysis;
  clips: ClipResult[];
  deleted?: boolean;
}

export const STATUS_LABELS: Record<JobStatus, string> = {
  queued: 'Dalam antrean',
  downloading: 'Mengunduh video',
  probing: 'Membaca metadata',
  transcribing: 'Transkripsi audio',
  visioning: 'Analisa visual AI',
  analyzing: 'Analisa potensi viral',
  cutting: 'Memotong clip',
  done: 'Selesai',
  error: 'Gagal',
};

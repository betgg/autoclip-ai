"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Sparkles, Users, Tag, Film, ArrowLeft, Scissors, ChevronDown, ChevronUp, MicOff, Mic, EyeOff, Eye,
} from "lucide-react";
import { Job } from "@/lib/types";
import { fmtDur } from "@/lib/format";
import ClipCard from "./ClipCard";
import ScoreRing from "./ScoreRing";

export default function ResultView({ job }: { job: Job }) {
  const [showSource, setShowSource] = useState(false);
  const best = job.clips[0];
  const avgScore = job.clips.length
    ? Math.round(job.clips.reduce((a, c) => a + c.fypScore, 0) / job.clips.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Tombol kembali */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition"
        >
          <ArrowLeft size={16} /> Analisa video lain
        </Link>
        <span className="glass px-4 py-2 text-xs text-zinc-300 flex items-center gap-2">
          <Film size={13} className="text-violet-300" />
          {job.sourceName} • {job.video ? fmtDur(job.video.duration) : "-"} •{" "}
          {job.video ? `${job.video.width}x${job.video.height}` : ""}
        </span>
      </div>

      {/* Ringkasan */}
      <div className="glass ring-gradient p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <ScoreRing score={avgScore} size={110} stroke={10} />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-violet-300 flex items-center gap-1.5 mb-2">
              <Sparkles size={12} /> Ringkasan AI
            </p>
            <p className="text-zinc-200 leading-relaxed">{job.analysis?.summary}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <span className="text-xs px-3 py-1.5 rounded-full bg-violet-500/15 border border-violet-500/25 text-violet-200 flex items-center gap-1.5">
                <Tag size={12} /> {job.analysis?.niche}
              </span>
              <span className="text-xs px-3 py-1.5 rounded-full bg-cyan-500/15 border border-cyan-500/25 text-cyan-200 flex items-center gap-1.5">
                <Users size={12} /> {job.analysis?.audience}
              </span>
              {job.analysis?.contentMood && (
                <span className="text-xs px-3 py-1.5 rounded-full bg-fuchsia-500/15 border border-fuchsia-500/25 text-fuchsia-200">
                  {job.analysis.contentMood}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Info metode analisa */}
        <div className="mt-5 pt-5 border-t border-white/[0.07] flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            {job.analysis?.transcriptUsed ? (
              <><Mic size={12} className="text-emerald-400" /> Transkrip ASR aktif</>
            ) : (
              <><MicOff size={12} /> Tanpa transkrip (analisa visual)</>
            )}
          </span>
          <span className="flex items-center gap-1.5">
            {job.analysis?.visionUsed ? (
              <><Eye size={12} className="text-emerald-400" /> Analisa visual AI aktif</>
            ) : (
              <><EyeOff size={12} /> Analisa visual tidak tersedia</>
            )}
          </span>
          <span className="flex items-center gap-1.5">
            <Scissors size={12} /> {job.clips.filter((c) => c.ready).length}/{job.clips.length} clip berhasil dipotong
          </span>
        </div>
      </div>

      {/* Timeline */}
      {job.video && job.clips.length > 0 && (
        <div className="glass p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 mb-4">
            Peta Momen Viral di Sepanjang Video
          </p>
          <div className="relative h-12 rounded-xl bg-white/[0.04] border border-white/10 overflow-hidden">
            {job.clips.map((c) => {
              const left = (c.start / job.video!.duration) * 100;
              const width = Math.max(3, ((c.end - c.start) / job.video!.duration) * 100);
              return (
                <div
                  key={c.id}
                  className="absolute top-0 h-full flex items-center justify-center border-l border-r border-violet-400/30"
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                    background: `linear-gradient(180deg, rgba(168,85,247,${0.25 + (c.fypScore / 100) * 0.4}), rgba(99,102,241,${0.2 + (c.fypScore / 100) * 0.35}))`,
                  }}
                  title={`${c.title} (skor ${c.fypScore})`}
                >
                  <span className="text-[10px] font-bold text-white/90 drop-shadow">#{c.index}</span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-zinc-500 mt-2">
            <span>0:00</span>
            <span>{fmtDur(job.video.duration / 2)}</span>
            <span>{fmtDur(job.video.duration)}</span>
          </div>
        </div>
      )}

      {/* Preview video sumber */}
      <div className="glass overflow-hidden">
        <button
          onClick={() => setShowSource(!showSource)}
          className="w-full flex items-center justify-between px-6 py-4 text-sm font-medium text-zinc-300 hover:text-white transition"
        >
          <span>Lihat video asli</span>
          {showSource ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showSource && (
          <div className="px-6 pb-6">
            <video
              src={`/api/jobs/${job.id}/media?type=source`}
              controls
              playsInline
              className="w-full max-h-[460px] rounded-xl bg-black"
            />
          </div>
        )}
      </div>

      {/* Grid clip */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Scissors size={18} className="text-violet-300" /> Clip Berpotensi FYP
          </h2>
          <span className="text-xs text-zinc-500">diurutkan dari skor tertinggi</span>
        </div>
        {best && (
          <p className="text-sm text-zinc-400 mb-5 leading-relaxed">
            Clip terbaik: <span className="text-white font-medium">{best.title}</span> dengan skor FYP{" "}
            <span className="text-violet-300 font-bold">{best.fypScore}/100</span>.
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {job.clips.map((clip) => (
            <ClipCard key={clip.id} jobId={job.id} clip={clip} />
          ))}
        </div>
      </div>
    </div>
  );
}

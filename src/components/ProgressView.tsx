"use client";

import { Check, Loader2, Download, FileVideo, Mic, Eye, Brain, Scissors } from "lucide-react";
import { Job } from "@/lib/types";

const STEPS = [
  { key: "downloading", label: "Menyiapkan video", icon: Download },
  { key: "probing", label: "Membaca metadata", icon: FileVideo },
  { key: "transcribing", label: "Transkripsi audio (ASR)", icon: Mic },
  { key: "visioning", label: "Analisa visual AI", icon: Eye },
  { key: "analyzing", label: "Analisa potensi viral", icon: Brain },
  { key: "cutting", label: "Memotong clip 9:16", icon: Scissors },
];

export default function ProgressView({ job }: { job: Job }) {
  const currentIdx = STEPS.findIndex((s) => s.key === job.status);
  const stepInfo =
    job.status === "done"
      ? STEPS.map((s) => ({ ...s, state: "done" as const }))
      : job.status === "error"
      ? STEPS.map((s, i) => ({ ...s, state: i < Math.max(0, currentIdx) ? ("done" as const) : ("idle" as const) }))
      : STEPS.map((s, i) => ({
          ...s,
          state: i < currentIdx ? ("done" as const) : i === currentIdx ? ("active" as const) : ("idle" as const),
        }));

  return (
    <div className="glass p-6 sm:p-10 max-w-2xl mx-auto w-full">
      <div className="flex items-center gap-4 mb-6">
        <div className="relative w-20 h-20 shrink-0">
          <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
            <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
            <circle
              cx="40" cy="40" r="34" fill="none" stroke="url(#pg)" strokeWidth="7" strokeLinecap="round"
              strokeDasharray={`${(job.progress / 100) * 2 * Math.PI * 34} ${2 * Math.PI * 34}`}
              style={{ transition: "stroke-dasharray 0.6s ease" }}
            />
            <defs>
              <linearGradient id="pg" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-lg font-bold text-white">{job.progress}%</span>
          </div>
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-white flex items-center gap-2 truncate">
            {job.sourceName}
          </h2>
          <p className="text-sm text-violet-300 mt-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-violet-400 dot-pulse inline-block" />
            {job.stepLabel}
          </p>
        </div>
      </div>

      <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden mb-8">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-400 shimmer"
          style={{ width: `${Math.max(3, job.progress)}%`, transition: "width 0.6s ease" }}
        />
      </div>

      <div className="space-y-1">
        {stepInfo.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.key}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 transition ${
                s.state === "active" ? "bg-violet-500/10 border border-violet-500/30" : ""
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  s.state === "done"
                    ? "bg-emerald-500/20 text-emerald-400"
                    : s.state === "active"
                    ? "bg-violet-500/25 text-violet-300"
                    : "bg-white/[0.05] text-zinc-600"
                }`}
              >
                {s.state === "done" ? (
                  <Check size={15} />
                ) : s.state === "active" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Icon size={15} />
                )}
              </div>
              <span
                className={`text-sm ${
                  s.state === "done" ? "text-zinc-500" : s.state === "active" ? "text-white font-medium" : "text-zinc-600"
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-xs text-zinc-500 leading-relaxed">
        Halaman ini otomatis diperbarui — proses biasanya 1-4 menit tergantung durasi video.
        Jangan tutup tab ini.
      </p>
    </div>
  );
}

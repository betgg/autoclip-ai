"use client";

import { useState } from "react";
import {
  Play, Download, Copy, Check, Clock, Target, Zap, Flame,
  CalendarClock, Smartphone, Quote, AlertTriangle,
} from "lucide-react";
import { ClipResult } from "@/lib/types";
import { fmtDur, fmtBytes } from "@/lib/format";
import ScoreRing from "./ScoreRing";

export default function ClipCard({ jobId, clip }: { jobId: string; clip: ClipResult }) {
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(null), 1600);
    } catch {}
  };

  const captionFull = `${clip.caption}\n\n${clip.hashtags.join(" ")}`;

  return (
    <div className="glass overflow-hidden flex flex-col">
      {/* Media 9:16 */}
      <div className="relative bg-black/60">
        <div className="aspect-[9/16] max-h-[420px] w-full mx-auto" style={{ maxWidth: "min(100%, 236px)" }}>
          {playing ? (
            <video
              src={`/api/jobs/${jobId}/media?type=clip&clip=${clip.id}`}
              controls
              autoPlay
              playsInline
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <button
              onClick={() => setPlaying(true)}
              className="group relative w-full h-full block"
              aria-label="Putar clip"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/jobs/${jobId}/media?type=thumb&clip=${clip.id}`}
                alt={clip.title}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 flex items-center justify-center">
                <span className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center group-hover:scale-110 group-hover:bg-violet-500/40 transition">
                  <Play size={24} className="text-white ml-1" fill="white" />
                </span>
              </div>
              <span className="absolute top-2 left-2 text-[11px] font-bold px-2 py-1 rounded-md bg-black/60 text-white flex items-center gap-1">
                #{clip.index} • {fmtDur(clip.duration)}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Isi */}
      <div className="p-5 flex flex-col gap-4 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-white leading-snug">{clip.title}</h3>
            <p className="mt-1 text-xs text-zinc-400 flex items-center gap-1.5">
              <Clock size={12} /> {fmtDur(clip.start)} – {fmtDur(clip.end)} • {fmtDur(clip.duration)} detik
              {clip.fileSize ? ` • ${fmtBytes(clip.fileSize)}` : ""}
            </p>
          </div>
          <ScoreRing score={clip.fypScore} size={76} stroke={7} />
        </div>

        {/* Hook 3 detik */}
        {clip.hookAnalysis && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-400 flex items-center gap-1.5 mb-1.5">
              <Zap size={12} /> Analisa Hook 3 Detik
            </p>
            <p className="text-sm text-zinc-300 leading-relaxed">{clip.hookAnalysis}</p>
          </div>
        )}

        {/* Alasan viral */}
        {clip.viralReasons.length > 0 && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-violet-300 flex items-center gap-1.5 mb-2">
              <Flame size={12} /> Kenapa Berpotensi FYP
            </p>
            <ul className="space-y-1.5">
              {clip.viralReasons.map((r, i) => (
                <li key={i} className="text-sm text-zinc-300 flex gap-2 leading-relaxed">
                  <span className="text-violet-400 mt-0.5 shrink-0">▸</span> {r}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Quote */}
        {clip.quote && (
          <div className="flex gap-2.5 rounded-xl bg-white/[0.04] border border-white/10 p-3.5">
            <Quote size={15} className="text-zinc-500 shrink-0 mt-0.5" />
            <p className="text-sm text-zinc-400 italic leading-relaxed">{clip.quote}</p>
          </div>
        )}

        {/* Caption + hashtag */}
        {clip.caption && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-cyan-300">Caption Siap Pakai</p>
              <button
                onClick={() => copy(captionFull, "caption")}
                className="text-[11px] flex items-center gap-1 text-zinc-400 hover:text-white transition"
              >
                {copied === "caption" ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copied === "caption" ? "Tersalin!" : "Salin"}
              </button>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{clip.caption}</p>
            {clip.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {clip.hashtags.map((h) => (
                  <span
                    key={h}
                    className="text-[11px] px-2 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/25"
                  >
                    {h}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Rekomendasi posting */}
        <div className="grid grid-cols-1 gap-2 text-sm">
          {clip.platform && (
            <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
              <Smartphone size={15} className="text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] uppercase tracking-wide text-zinc-500 font-bold">Platform Terbaik</p>
                <p className="text-zinc-300">{clip.platform}</p>
              </div>
            </div>
          )}
          {clip.postingTime && (
            <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3">
              <CalendarClock size={15} className="text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] uppercase tracking-wide text-zinc-500 font-bold">Waktu Posting (WIB)</p>
                <p className="text-zinc-300">{clip.postingTime}</p>
              </div>
            </div>
          )}
        </div>

        {/* Tombol */}
        {clip.ready ? (
          <a
            href={`/api/jobs/${jobId}/media?type=clip&clip=${clip.id}&download=1`}
            className="btn-gradient mt-auto flex items-center justify-center gap-2 rounded-xl py-3 font-semibold text-white text-sm"
          >
            <Download size={16} /> Unduh Clip Vertikal (MP4)
          </a>
        ) : (
          <div className="mt-auto flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 py-3 text-sm text-amber-300">
            <AlertTriangle size={15} /> Clip tidak bisa dipotong (segmen di luar video)
          </div>
        )}
      </div>
    </div>
  );
}

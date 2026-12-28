"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, Clock, Scissors, AlertTriangle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Job } from "@/lib/types";
import { fmtDate, fmtDur } from "@/lib/format";

export default function JobList({ refreshKey }: { refreshKey?: number }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const res = await fetch("/api/jobs", { cache: "no-store" });
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch {}
    setLoading(false);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [refreshKey]);

  async function remove(id: string) {
    setJobs((j) => j.filter((x) => x.id !== id));
    await fetch(`/api/jobs/${id}`, { method: "DELETE" }).catch(() => {});
  }

  if (loading) {
    return (
      <div className="glass p-6 text-sm text-zinc-500 flex items-center gap-2">
        <Loader2 size={15} className="animate-spin" /> Memuat riwayat...
      </div>
    );
  }

  if (!jobs.length) {
    return (
      <div className="glass p-8 text-center">
        <History size={26} className="mx-auto text-zinc-600 mb-2" />
        <p className="text-sm text-zinc-500">Belum ada video yang dianalisa. Mulai dari form di atas!</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {jobs.map((job) => (
        <div key={job.id} className="glass p-4 flex items-center gap-4 hover:border-violet-500/30 transition group">
          <Link href={`/hasil/${job.id}`} className="flex items-center gap-4 flex-1 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                job.status === "done"
                  ? "bg-emerald-500/15 text-emerald-400"
                  : job.status === "error"
                  ? "bg-red-500/15 text-red-400"
                  : "bg-violet-500/15 text-violet-300"
              }`}
            >
              {job.status === "done" ? (
                <CheckCircle2 size={19} />
              ) : job.status === "error" ? (
                <AlertTriangle size={19} />
              ) : (
                <Loader2 size={19} className="animate-spin" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-white text-sm truncate">{job.sourceName}</p>
              <p className="text-xs text-zinc-500 flex items-center gap-2 mt-0.5">
                <Clock size={11} /> {fmtDate(job.createdAt)}
                {job.video && <> • {fmtDur(job.video.duration)}</>}
                {job.status === "done" && job.clips.length > 0 && (
                  <span className="text-violet-300">• {job.clips.length} clip</span>
                )}
              </p>
            </div>
          </Link>
          <span
            className={`hidden sm:block text-[11px] px-2.5 py-1 rounded-full border shrink-0 ${
              job.status === "done"
                ? "border-emerald-500/30 text-emerald-300 bg-emerald-500/10"
                : job.status === "error"
                ? "border-red-500/30 text-red-300 bg-red-500/10"
                : "border-violet-500/30 text-violet-300 bg-violet-500/10"
            }`}
          >
            {job.status === "done" ? "Selesai" : job.status === "error" ? "Gagal" : `${job.progress}%`}
          </span>
          <button
            onClick={() => remove(job.id)}
            className="opacity-0 group-hover:opacity-100 transition text-zinc-500 hover:text-red-400 shrink-0"
            aria-label="Hapus"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

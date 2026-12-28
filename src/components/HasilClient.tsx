"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import { Job } from "@/lib/types";
import ProgressView from "@/components/ProgressView";
import ResultView from "@/components/ResultView";

export default function HasilClient({ id }: { id: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadErr, setLoadErr] = useState("");

  useEffect(() => {
    if (!id) return;
    let stop = false;

    async function poll() {
      try {
        const res = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!stop) setNotFound(true);
          return;
        }
        const data = await res.json();
        if (stop) return;
        setJob(data.job);
        setLoadErr("");
      } catch {
        if (!stop) setLoadErr("Koneksi terputus, mencoba lagi...");
      }
    }

    poll();
    const t = setInterval(poll, 2500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id, job?.status]);

  if (notFound) {
    return (
      <main className="flex-1 flex items-center justify-center px-5 py-24">
        <div className="glass p-10 text-center max-w-md">
          <AlertTriangle size={30} className="mx-auto text-amber-400 mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Hasil tidak ditemukan</h1>
          <p className="text-sm text-zinc-400 mb-6">
            Job analisa ini sudah dihapus atau tidak pernah ada.
          </p>
          <Link href="/" className="btn-gradient inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-sm text-white">
            <ArrowLeft size={15} /> Kembali ke Beranda
          </Link>
        </div>
      </main>
    );
  }

  if (!job) {
    return (
      <main className="flex-1 flex items-center justify-center px-5 py-24">
        <div className="flex items-center gap-3 text-zinc-400">
          <Loader2 size={20} className="animate-spin" /> {loadErr || "Memuat hasil analisa..."}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1">
      <div className="max-w-6xl mx-auto px-5 py-8 sm:py-12">
        {job.status === "error" ? (
          <div className="glass p-8 sm:p-10 max-w-xl mx-auto text-center">
            <AlertTriangle size={32} className="mx-auto text-red-400 mb-4" />
            <h1 className="text-xl font-bold text-white mb-2">Analisa Gagal</h1>
            <p className="text-sm text-zinc-400 leading-relaxed mb-6">{job.error}</p>
            <Link href="/" className="btn-gradient inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-sm text-white">
              <ArrowLeft size={15} /> Coba Video Lain
            </Link>
          </div>
        ) : job.status === "done" ? (
          <ResultView job={job} />
        ) : (
          <ProgressView job={job} />
        )}
      </div>
    </main>
  );
}

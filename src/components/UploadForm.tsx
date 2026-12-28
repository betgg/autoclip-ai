"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, Link2, Scissors, Loader2, MonitorPlay, FileVideo } from "lucide-react";

type Tab = "file" | "link";

export default function UploadForm() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("file");
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit() {
    setError("");
    if (tab === "file") {
      if (!file) {
        setError("Pilih file video dulu (MP4/MOV/WebM, maks 200 MB).");
        return;
      }
      setBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/jobs", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal mengunggah.");
        router.push(`/hasil/${data.job.id}`);
      } catch (e: any) {
        setError(e.message);
        setBusy(false);
      }
    } else {
      if (!/^https?:\/\/.+/.test(url.trim())) {
        setError("Tempel link YouTube atau URL video langsung (http/https).");
        return;
      }
      setBusy(true);
      try {
        const res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: url.trim() }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal memproses link.");
        router.push(`/hasil/${data.job.id}`);
      } catch (e: any) {
        setError(e.message);
        setBusy(false);
      }
    }
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) {
      if (f.size > 200 * 1024 * 1024) {
        setError("File terlalu besar (maksimal 200 MB).");
        return;
      }
      setFile(f);
      setError("");
    }
  };

  return (
    <div className="glass ring-gradient p-6 sm:p-8 w-full max-w-2xl mx-auto">
      {/* Tabs */}
      <div className="flex gap-2 p-1 rounded-xl bg-white/5 border border-white/10 w-full sm:w-fit mb-6">
        <button
          onClick={() => setTab("file")}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition ${
            tab === "file" ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg" : "text-zinc-400 hover:text-white"
          }`}
        >
          <UploadCloud size={16} /> Upload File
        </button>
        <button
          onClick={() => setTab("link")}
          className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition ${
            tab === "link" ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Link2 size={16} /> Link Video
        </button>
      </div>

      {tab === "file" ? (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition ${
            dragging
              ? "border-violet-400 bg-violet-500/10"
              : file
              ? "border-emerald-500/50 bg-emerald-500/5"
              : "border-white/15 hover:border-violet-400/60 hover:bg-white/[0.03]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mp4,.mov,.webm,.mkv,.avi,.m4v"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                setError("");
              }
            }}
          />
          {file ? (
            <div className="flex flex-col items-center gap-2">
              <FileVideo size={38} className="text-emerald-400" />
              <p className="font-semibold text-white">{file.name}</p>
              <p className="text-xs text-zinc-400">{(file.size / (1024 * 1024)).toFixed(1)} MB — klik untuk ganti</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-500/20 flex items-center justify-center float-slow">
                <UploadCloud size={30} className="text-violet-300" />
              </div>
              <div>
                <p className="font-semibold text-white">Tarik & lepas video di sini</p>
                <p className="text-sm text-zinc-400 mt-1">
                  atau klik untuk pilih file — MP4, MOV, WebM, MKV (maks 200 MB)
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 focus-within:border-violet-400/60 transition">
            <MonitorPlay size={20} className="text-red-400 shrink-0" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !busy && submit()}
              placeholder="https://youtube.com/watch?v=... atau URL video .mp4 langsung"
              className="w-full bg-transparent py-4 text-sm outline-none placeholder:text-zinc-500"
            />
          </div>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Link YouTube diproses otomatis (jika YouTube memblokir server, unduh videonya lalu upload
            filenya). URL file video langsung (.mp4/.webm) juga didukung.
          </p>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <button
        onClick={submit}
        disabled={busy}
        className="btn-gradient mt-6 w-full flex items-center justify-center gap-2 rounded-xl py-4 font-semibold text-white text-base"
      >
        {busy ? (
          <>
            <Loader2 size={19} className="animate-spin" /> Memproses...
          </>
        ) : (
          <>
            <Scissors size={19} /> Analisa & Potong Clip Sekarang
          </>
        )}
      </button>
      <p className="mt-3 text-center text-xs text-zinc-500">
        AI menganalisa transkrip + visual, memberi skor FYP 0-100, lalu memotong clip vertikal 9:16
      </p>
    </div>
  );
}

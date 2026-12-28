import { Scissors, Brain, Eye, Mic, Flame, Target, TrendingUp, Sparkles } from "lucide-react";
import UploadForm from "@/components/UploadForm";
import JobList from "@/components/JobList";

export default function Home() {
  return (
    <main className="flex-1">
      {/* Hero + Form */}
      <section className="max-w-5xl mx-auto px-5 pt-14 pb-10 sm:pt-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 glass px-4 py-1.5 rounded-full text-xs text-violet-200 mb-6">
            <Sparkles size={13} className="text-violet-300" />
            AI Auto Clipper — alternatif Opus Clip yang jalan lokal
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Ubah Video Panjang Jadi{" "}
            <span className="text-gradient">Clip Berpotensi FYP</span>
          </h1>
          <p className="mt-5 text-zinc-400 max-w-xl mx-auto leading-relaxed text-[15px]">
            Unggah video atau tempel link. AI mentranskripsi audio, membaca visual, menilai potensi
            viral tiap segmen dengan <span className="text-white font-medium">skor FYP 0-100</span>,
            lalu memotong clip vertikal 9:16 siap posting — lengkap dengan caption, hashtag, dan
            jam posting terbaik.
          </p>
        </div>

        <UploadForm />

        {/* Badges */}
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {[
            { icon: Mic, label: "Transkripsi ASR" },
            { icon: Eye, label: "Analisa Visual AI" },
            { icon: Brain, label: "Skor Viral LLM" },
            { icon: Scissors, label: "Auto Potong 9:16" },
          ].map((b) => (
            <span
              key={b.label}
              className="glass px-3.5 py-2 text-xs text-zinc-300 flex items-center gap-2"
            >
              <b.icon size={13} className="text-violet-300" /> {b.label}
            </span>
          ))}
        </div>
      </section>

      {/* Cara kerja */}
      <section className="max-w-5xl mx-auto px-5 py-10">
        <h2 className="text-center text-xl font-bold mb-8">Bagaimana AI Menilai Potensi FYP?</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Mic,
              title: "1. Transkripsi Audio",
              desc: "Audio ditranskripsi per menit dengan ASR, lalu dipetakan berdasarkan waktu.",
            },
            {
              icon: Eye,
              title: "2. Analisa Visual",
              desc: "Model vision menonton cuplikan video: momen apa yang paling mencuri perhatian.",
            },
            {
              icon: Brain,
              title: "3. Penilaian Viral",
              desc: "LLM menggabungkan semuanya: hook 3 detik, emosi, relatabilitas, dan tren.",
            },
            {
              icon: Flame,
              title: "4. Skor FYP",
              desc: "Tiap segmen diberi skor 0-100 plus alasan kenapa layak (atau tidak) diunggah.",
            },
            {
              icon: Scissors,
              title: "5. Potong Otomatis",
              desc: "ffmpeg memotong clip 15-60 detik ke format vertikal 1080x1920 dengan latar blur.",
            },
            {
              icon: TrendingUp,
              title: "6. Siap Posting",
              desc: "Dapatkan caption, hashtag, platform terbaik, dan rekomendasi jam posting WIB.",
            },
          ].map((s) => (
            <div key={s.title} className="glass p-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/25 to-cyan-500/15 flex items-center justify-center mb-3">
                <s.icon size={18} className="text-violet-300" />
              </div>
              <h3 className="font-semibold text-white text-sm mb-1.5">{s.title}</h3>
              <p className="text-[13px] text-zinc-400 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Riwayat */}
      <section className="max-w-3xl mx-auto px-5 py-10 pb-20">
        <h2 className="flex items-center gap-2 text-lg font-bold mb-5">
          <Target size={18} className="text-violet-300" /> Riwayat Analisa
        </h2>
        <JobList />
      </section>

      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-zinc-600">
        AutoClip AI — dibuat dengan Next.js, ASR + Vision + LLM, dan ffmpeg. Skor viral adalah
        estimasi AI, bukan jaminan views.
      </footer>
    </main>
  );
}

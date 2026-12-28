import { Suspense } from "react";
import HasilClient from "@/components/HasilClient";
import { Loader2 } from "lucide-react";

export default function HasilPage({ params }: PageProps<"/hasil/[id]">) {
  return (
    <Suspense
      fallback={
        <main className="flex-1 flex items-center justify-center py-24">
          <div className="flex items-center gap-3 text-zinc-400">
            <Loader2 size={20} className="animate-spin" /> Memuat hasil analisa...
          </div>
        </main>
      }
    >
      <HasilInner params={params} />
    </Suspense>
  );
}

async function HasilInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HasilClient id={id} />;
}

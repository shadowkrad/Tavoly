"use client";

// Ponte verso la grafica Classica (1.3.1): sceglie un'immagine dalla Galleria AI e la passa come file,
// così i tre sfondi del vecchio editor (fronte, retro, buono) si compilano come se fosse stata caricata a mano.
import { useState } from "react";

interface Voce { id: string; richiesta: string; tipo: string }

export default function ScegliDaGalleriaAi({ onScelta }: { onScelta: (file: File) => void }) {
  const [aperto, setAperto] = useState(false);
  const [voci, setVoci] = useState<Voce[] | null>(null);
  const [errore, setErrore] = useState("");

  async function apri() {
    setAperto(true);
    setErrore("");
    const r = await fetch("/api/galleria-ai", { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (r?.ok) setVoci(r.voci);
    else setErrore("Non riesco a leggere la galleria.");
  }

  async function scegli(v: Voce) {
    try {
      const blob = await fetch(`/api/galleria-ai/${v.id}/immagine`).then((x) => x.blob());
      onScelta(new File([blob], `galleria-${v.id.slice(-6)}.webp`, { type: blob.type || "image/webp" }));
      setAperto(false);
    } catch {
      setErrore("Non riesco a prendere questa immagine.");
    }
  }

  return (
    <>
      <button type="button" onClick={apri} className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 hover:border-slate-500 text-xs font-semibold text-slate-700 cursor-pointer">
        🖼️ Scegli dalla Galleria AI
      </button>
      {aperto && (
        <div role="dialog" aria-modal="true" onClick={() => setAperto(false)} className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-3">
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-4 max-w-2xl w-full max-h-[90vh] overflow-auto space-y-3">
            <div className="flex justify-between items-center">
              <b className="text-slate-900">Galleria AI</b>
              <button type="button" onClick={() => setAperto(false)} className="text-sm text-slate-600">Chiudi</button>
            </div>
            {errore && <p className="text-sm text-rose-600">{errore}</p>}
            {voci && voci.length === 0 && <p className="text-sm text-slate-500">La galleria è vuota. Crea uno sfondo da «Galleria AI» nel menu, o carica una foto dal nuovo editor dello stile.</p>}
            <div className="grid grid-cols-3 gap-2">
              {voci?.map((v) => (
                <button key={v.id} type="button" onClick={() => scegli(v)} title={v.richiesta} className="rounded-lg overflow-hidden border border-slate-200 p-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/galleria-ai/${v.id}/immagine?mini=1`} alt={v.richiesta} className="w-full aspect-[3/2] object-cover block bg-slate-100" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

function decodifica(sorgente: CanvasImageSource, w: number, h: number): string | null {
  if (!w || !h) return null;
  const scala = Math.min(1, 1000 / Math.max(w, h));
  const tela = document.createElement("canvas");
  tela.width = Math.round(w * scala);
  tela.height = Math.round(h * scala);
  const disegno = tela.getContext("2d", { willReadFrequently: true });
  if (!disegno) return null;
  disegno.drawImage(sorgente, 0, 0, tela.width, tela.height);
  return jsQR(disegno.getImageData(0, 0, tela.width, tela.height).data, tela.width, tela.height)?.data || null;
}

/** Legge un codice QR con la fotocamera (o da una foto, se la fotocamera non si può usare). */
export default function LettoreQr({ onCodice }: { onCodice: (codice: string) => void }) {
  const [aperto, setAperto] = useState(false);
  const [errore, setErrore] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const consegna = useRef(onCodice);
  consegna.current = onCodice;

  const trovato = (codice: string) => {
    setAperto(false);
    consegna.current(codice.trim());
  };

  useEffect(() => {
    if (!aperto) return;
    let chiuso = false;
    let flusso: MediaStream | null = null;
    let giro: ReturnType<typeof setInterval> | undefined;
    setErrore("");
    (async () => {
      try {
        flusso = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current;
        if (chiuso || !v) return flusso.getTracks().forEach((t) => t.stop());
        v.srcObject = flusso;
        await v.play();
        giro = setInterval(() => {
          const codice = decodifica(v, v.videoWidth, v.videoHeight);
          if (codice) {
            clearInterval(giro);
            trovato(codice);
          }
        }, 250);
      } catch {
        setErrore("Fotocamera non disponibile: consenti l'accesso dal browser oppure usa una foto del codice.");
      }
    })();
    return () => {
      chiuso = true;
      clearInterval(giro);
      flusso?.getTracks().forEach((t) => t.stop());
    };
  }, [aperto]);

  const daFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const foto = new Image();
    foto.src = URL.createObjectURL(file);
    await foto.decode().catch(() => null);
    const codice = decodifica(foto, foto.naturalWidth, foto.naturalHeight);
    URL.revokeObjectURL(foto.src);
    if (codice) trovato(codice);
    else setErrore("Nella foto non trovo un codice QR leggibile.");
  };

  return (
    <>
      <button type="button" onClick={() => setAperto(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold cursor-pointer">
        📷 Scansiona QR
      </button>
      {aperto && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-label="Lettore QR">
          <div className="w-full max-w-sm bg-white rounded-2xl p-4 space-y-3 text-center text-slate-900">
            <h3 className="font-bold">Inquadra il codice QR</h3>
            <video ref={video} playsInline muted className="w-full aspect-square object-cover rounded-xl bg-slate-900" />
            {errore && <p className="text-xs font-semibold text-rose-700">{errore}</p>}
            <label className="block text-xs underline cursor-pointer text-slate-600">
              Usa una foto del codice
              <input type="file" accept="image/*" onChange={daFoto} className="hidden" />
            </label>
            <button type="button" onClick={() => setAperto(false)} className="w-full py-2 rounded-lg border border-slate-300 text-sm font-semibold cursor-pointer">Chiudi</button>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useEffect, useState } from "react";

// La scheda si crea solo premendo il tasto: i controlli antivirus della posta aprono i link da soli.
export default function Conferma() {
  const [t, setT] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);

  useEffect(() => {
    setT(new URLSearchParams(window.location.search).get("t") || "");
  }, []);

  const conferma = async () => {
    setAttesa(true);
    const r = await fetch("/api/tessera/conferma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setAttesa(false);
      return setErrore(d.error || "Conferma non riuscita");
    }
    window.location.replace(d.link);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl border border-slate-100 shadow-xl p-6 space-y-4 text-center text-slate-900">
        <h1 className="text-xl font-black">Attiva la tua tessera</h1>
        {errore ? (
          <p className="text-sm bg-rose-50 border border-rose-200 rounded-xl p-4">{errore}</p>
        ) : (
          <button onClick={conferma} disabled={attesa || !t} className="w-full bg-slate-900 text-white font-bold py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer">Conferma e attiva la tessera</button>
        )}
        <p className="text-xs"><a href="/carta-fedelta" className="text-slate-500 underline">Rifai la richiesta</a></p>
      </div>
    </div>
  );
}

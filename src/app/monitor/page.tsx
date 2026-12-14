"use client";

import { useEffect, useState } from "react";
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { ChefHat } from "lucide-react";

type Fase = "attendi" | "codice" | "proteggi" | "sblocca";

async function chiedi(corpo: object) {
  const r = await fetch("/api/monitor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Operazione non riuscita");
  return d;
}

export default function Monitor() {
  const [fase, setFase] = useState<Fase>("attendi");
  const [codice, setCodice] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);
  const apri = () => window.location.replace("/cucina");

  useEffect(() => {
    fetch("/api/monitor", { cache: "no-store" })
      .then((r) => r.json())
      .then((s) => {
        if (s.aperto) return apri();
        setFase(s.sblocco ? "sblocca" : "codice");
        setCodice(new URLSearchParams(window.location.search).get("c") || "");
      })
      .catch(() => setFase("codice"));
  }, []);

  const esegui = async (lavoro: () => Promise<void>) => {
    setAttesa(true);
    setErrore("");
    try {
      await lavoro();
    } catch (e: any) {
      setErrore(e?.name === "NotAllowedError" ? "Operazione annullata." : e?.message || "Operazione non riuscita");
    }
    setAttesa(false);
  };

  const collega = (e: React.FormEvent) => {
    e.preventDefault();
    esegui(async () => {
      await chiedi({ azione: "collega", codice });
      if (browserSupportsWebAuthn()) setFase("proteggi");
      else apri();
    });
  };

  const proteggi = () =>
    esegui(async () => {
      const optionsJSON = await chiedi({ azione: "opzioni-protezione" });
      await chiedi({ azione: "proteggi", risposta: await startRegistration({ optionsJSON }) });
      apri();
    });

  const sblocca = () =>
    esegui(async () => {
      const optionsJSON = await chiedi({ azione: "opzioni-sblocco" });
      await chiedi({ azione: "sblocca", risposta: await startAuthentication({ optionsJSON }) });
      apri();
    });

  const tasto = "w-full py-3.5 rounded-xl text-sm font-black bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer";
  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-sm text-center space-y-4 bg-slate-900 border border-slate-800 p-7 rounded-3xl">
        <ChefHat className="w-11 h-11 text-amber-500 mx-auto" />
        <h1 className="text-xl font-black">Monitor di cucina</h1>
        {errore && <p className="text-xs font-semibold text-rose-200 bg-rose-950 border border-rose-800 rounded-xl p-3">{errore}</p>}
        {fase === "codice" && (
          <form onSubmit={collega} className="space-y-3">
            <p className="text-sm text-slate-400">Il titolare genera il codice in Impostazioni → Dispositivi. Scrivilo qui.</p>
            <input required autoFocus autoCapitalize="characters" autoComplete="off" placeholder="XXXX-XXXX" value={codice} onChange={(e) => setCodice(e.target.value.toUpperCase())} className="w-full text-center tracking-[0.3em] text-2xl font-mono font-bold rounded-xl bg-slate-950 border border-slate-700 py-3 text-white" />
            <button disabled={attesa} className={tasto}>Collega questo schermo</button>
          </form>
        )}
        {fase === "proteggi" && (
          <div className="space-y-3">
            <p className="text-sm text-slate-400">Schermo collegato. Proteggilo con il PIN o l&apos;impronta di questo dispositivo: te lo chiederà una volta al giorno.</p>
            <button onClick={proteggi} disabled={attesa} className={tasto}>Proteggi con il PIN del dispositivo</button>
            <button onClick={apri} className="text-xs text-slate-400 underline cursor-pointer">Continua senza protezione</button>
          </div>
        )}
        {fase === "sblocca" && (
          <div className="space-y-3">
            <p className="text-sm text-slate-400">Sblocca con il PIN o l&apos;impronta di questo dispositivo.</p>
            <button onClick={sblocca} disabled={attesa} className={tasto}>Sblocca il monitor</button>
            <button onClick={() => setFase("codice")} className="text-xs text-slate-400 underline cursor-pointer">Ho un nuovo codice</button>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";

export default function ModuloTessera({ attivita }: { attivita: string }) {
  const [v, setV] = useState({ nome: "", cognome: "", email: "", telefono: "", sito: "" });
  const [privacy, setPrivacy] = useState(false);
  const [promozioni, setPromozioni] = useState(false);
  const [esito, setEsito] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);

  const invia = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttesa(true);
    setErrore("");
    const r = await fetch("/api/tessera/richiesta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, privacy, promozioni }) });
    const d = await r.json().catch(() => ({}));
    setAttesa(false);
    if (!r.ok) return setErrore(d.error || "Richiesta non riuscita");
    setEsito(d.esito);
  };

  const campo = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-white";
  const metti = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-100 shadow-xl p-6 space-y-4 text-slate-900">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-black">La tua carta fedeltà</h1>
          <p className="text-sm text-slate-500">{attivita}</p>
        </div>

        {esito === "inviata" && <p className="text-sm bg-emerald-50 border border-emerald-200 rounded-xl p-4">Controlla la posta: ti abbiamo scritto a <strong>{v.email}</strong>. Se non la vedi, guarda anche nello spam.</p>}
        {esito === "esistente" && <p className="text-sm bg-amber-50 border border-amber-200 rounded-xl p-4">I dati inseriti fanno riferimento a una tessera già attiva. Per cambiare email, numero o altri dati rivolgiti a {attivita}.</p>}

        {!esito && (
          <form onSubmit={invia} className="space-y-3">
            {errore && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{errore}</p>}
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Nome" autoComplete="given-name" value={v.nome} onChange={metti("nome")} className={campo} />
              <input required placeholder="Cognome" autoComplete="family-name" value={v.cognome} onChange={metti("cognome")} className={campo} />
            </div>
            <input required type="email" placeholder="Email" autoComplete="email" value={v.email} onChange={metti("email")} className={campo} />
            <input required type="tel" placeholder="Telefono" autoComplete="tel" value={v.telefono} onChange={metti("telefono")} className={campo} />
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={v.sito} onChange={metti("sito")} className="hidden" />
            <label className="flex gap-2 text-xs text-slate-600">
              <input type="checkbox" required checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
              <span>Ho letto l&apos;informativa: {attivita} usa nome, email e telefono solo per la mia tessera punti. Posso chiedere in ogni momento di vederli, correggerli o cancellarli.</span>
            </label>
            <label className="flex gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={promozioni} onChange={(e) => setPromozioni(e.target.checked)} />
              <span>Voglio ricevere anche promozioni e auguri (facoltativo).</span>
            </label>
            <button disabled={attesa} className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer">Richiedi la carta</button>
          </form>
        )}
        <p className="text-center text-xs"><a href="/" className="text-slate-500 underline">Torna al sito</a></p>
      </div>
    </div>
  );
}

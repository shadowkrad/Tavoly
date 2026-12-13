"use client";

import { useEffect, useState } from "react";
import { Users, Copy } from "lucide-react";

type Riga = { id: string; nome: string; email: string | null; ruolo: string; protetto: boolean; stato: "invitato" | "attivo" | "scollegato"; ultimoAccesso: string | null };

export default function CollaboratoriCard() {
  const [righe, setRighe] = useState<Riga[]>([]);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [schermo, setSchermo] = useState("");
  const [codice, setCodice] = useState<{ codice: string; indirizzo: string } | null>(null);
  const [link, setLink] = useState("");
  const [messaggio, setMessaggio] = useState("");

  const carica = async () => {
    const r = await fetch("/api/collaboratori");
    if (r.ok) setRighe((await r.json()).collaboratori);
  };
  useEffect(() => {
    carica();
  }, []);

  const invia = async (corpo: object) => {
    setMessaggio("");
    const r = await fetch("/api/collaboratori", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setMessaggio(d.error || "Operazione non riuscita");
    setLink(d.link || "");
    setCodice(d.codice ? d : null);
    await carica();
    return true;
  };

  const aggiungi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await invia({ nome, email })) {
      setNome("");
      setEmail("");
    }
  };

  const campo = "border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 bg-white";
  const tasto = "text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer";
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-600" /> Accessi dei collaboratori
        </h3>
        <p className="text-xs text-slate-500 mt-1">Ogni persona ha il suo accesso, senza PIN condivisi. Vede solo il lavoro di tutti i giorni: impostazioni e dati dell&apos;attività restano a te.</p>
      </div>

      <form onSubmit={aggiungi} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input required placeholder="Nome" value={nome} onChange={(e) => setNome(e.target.value)} className={campo} />
        <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
        <button className="bg-slate-900 hover:bg-black text-white font-bold text-sm rounded-xl px-4 py-2 cursor-pointer">Aggiungi</button>
      </form>

      {messaggio && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{messaggio}</p>}
      {link && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2">
          <p className="text-xs text-emerald-900 font-semibold">Manda questo link alla persona (vale 48 ore e una volta sola):</p>
          <p className="text-[11px] font-mono break-all text-slate-700">{link}</p>
          <button onClick={() => navigator.clipboard.writeText(link)} className={tasto + " inline-flex items-center gap-1.5 bg-white"}>
            <Copy className="w-3.5 h-3.5" /> Copia il link
          </button>
        </div>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await invia({ azione: "monitor", nome: schermo })) setSchermo("");
        }}
        className="flex flex-col sm:flex-row gap-2 border-t border-slate-100 pt-4"
      >
        <input required placeholder="Schermo in cucina (es. Cucina)" value={schermo} onChange={(e) => setSchermo(e.target.value)} className={campo + " flex-1"} />
        <button className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl px-4 py-2 cursor-pointer">Collega un monitor cucina</button>
      </form>

      {codice && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1 text-center">
          <p className="text-xs text-amber-900 font-semibold">Sullo schermo in cucina apri {codice.indirizzo} e scrivi questo codice (vale 10 minuti, una volta sola):</p>
          <p className="text-2xl font-mono font-black tracking-widest text-slate-900">{codice.codice}</p>
        </div>
      )}

      <ul className="divide-y divide-slate-100">
        {righe.map((c) => (
          <li key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{c.nome}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {c.ruolo === "CUCINA" ? `monitor cucina · ${c.stato === "attivo" ? (c.protetto ? "collegato e protetto" : "collegato senza protezione") : c.stato === "invitato" ? "in attesa del codice" : "scollegato"}` : `${c.email} · collaboratore · ${c.stato}`}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => confirm(c.ruolo === "CUCINA" ? `Nuovo codice per ${c.nome}? Lo schermo collegato ora si scollega.` : `Creare un nuovo link per ${c.nome}? La password attuale non varrà più.`) && invia({ azione: "invito", id: c.id })} className={tasto}>{c.ruolo === "CUCINA" ? "Nuovo codice" : "Nuovo link"}</button>
              {c.stato !== "scollegato" && (
                <button onClick={() => confirm(`Scollegare ${c.nome} da tutti i dispositivi?`) && invia({ azione: "scollega", id: c.id })} className={tasto}>Scollega</button>
              )}
              <button onClick={() => confirm(`Eliminare ${c.nome}?`) && invia({ azione: "elimina", id: c.id })} className={tasto + " text-rose-700"}>Elimina</button>
            </div>
          </li>
        ))}
        {!righe.length && <li className="py-3 text-xs text-slate-400">Nessun collaboratore.</li>}
      </ul>
    </div>
  );
}

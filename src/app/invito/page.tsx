"use client";

import { useEffect, useState } from "react";
import { UserCheck } from "lucide-react";

export default function Invito() {
  const [invito, setInvito] = useState("");
  const [password, setPassword] = useState("");
  const [conferma, setConferma] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);

  useEffect(() => {
    setInvito(new URLSearchParams(window.location.search).get("c") || "");
  }, []);

  const invia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== conferma) return setErrore("Le due password non coincidono.");
    setAttesa(true);
    setErrore("");
    const r = await fetch("/api/collaboratori/accedi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invito, password }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setAttesa(false);
      return setErrore(d.error || "Operazione non riuscita");
    }
    window.location.href = d.cucina ? "/cucina" : "/dashboard";
  };

  const campo = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900";
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form onSubmit={invia} className="w-full max-w-sm bg-white rounded-3xl border border-slate-100 shadow-xl p-6 space-y-3">
        <div className="text-center space-y-1">
          <UserCheck className="w-9 h-9 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-black text-slate-900">Attiva il tuo accesso</h1>
          <p className="text-sm text-slate-500">Scegli la tua password: la conosci solo tu. Questo dispositivo resterà collegato per 30 giorni.</p>
        </div>
        {errore && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{errore}</p>}
        <input type="password" required minLength={8} autoComplete="new-password" placeholder="Nuova password (almeno 8 caratteri)" value={password} onChange={(e) => setPassword(e.target.value)} className={campo} />
        <input type="password" required minLength={8} autoComplete="new-password" placeholder="Ripeti la password" value={conferma} onChange={(e) => setConferma(e.target.value)} className={campo} />
        <button disabled={attesa || !invito} className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer">Attiva ed entra</button>
      </form>
    </div>
  );
}

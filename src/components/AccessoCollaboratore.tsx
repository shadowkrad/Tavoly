"use client";

import { useState } from "react";

export default function AccessoCollaboratore() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);

  const entra = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttesa(true);
    setErrore("");
    const r = await fetch("/api/collaboratori/accedi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setAttesa(false);
      return setErrore(d.error || "Accesso non riuscito");
    }
    window.location.href = d.cucina ? "/cucina" : "/dashboard";
  };

  const campo = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-white";
  return (
    <form onSubmit={entra} className="space-y-3">
      {errore && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{errore}</p>}
      <input type="email" required autoComplete="username" placeholder="La tua email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} />
      <input type="password" required autoComplete="current-password" placeholder="La tua password" value={password} onChange={(e) => setPassword(e.target.value)} className={campo} />
      <button disabled={attesa} className="w-full bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer">Entra</button>
      <p className="text-[11px] text-slate-400 text-center">Il primo accesso si fa dal link che ti manda il titolare.</p>
      <p className="text-[11px] text-center">
        <a href="/monitor" className="text-slate-500 underline">Collega uno schermo da cucina</a>
      </p>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Fingerprint, KeyRound, ShieldCheck } from "lucide-react";
import { startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";

type Setup = { secret: string; qrCodeDataUrl: string; backupCodes: string[] };

export default function ConfiguraSicurezza() {
  const [errore, setErrore] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codice, setCodice] = useState("");
  const [salvati, setSalvati] = useState(false);

  const json = async (url: string, corpo?: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Operazione non riuscita");
    return d;
  };

  const entra = async () => {
    await json("/api/admin/security/completa");
    window.location.href = "/dashboard";
  };

  const esegui = async (azione: () => Promise<void>) => {
    setAttesa(true);
    setErrore(null);
    try {
      await azione();
    } catch (e: any) {
      setErrore(e?.name === "NotAllowedError" ? "Registrazione annullata." : e?.message || "Operazione non riuscita");
    } finally {
      setAttesa(false);
    }
  };

  const passkey = () =>
    esegui(async () => {
      if (!browserSupportsWebAuthn()) throw new Error("Questo browser non supporta le passkey: usa il codice dell'app.");
      const opzioni = await json("/api/auth/device/register-options");
      const risposta = await startRegistration({ optionsJSON: opzioni });
      await json("/api/auth/device/register-verify", { response: risposta });
      await entra();
    });

  const mostraCodice = () =>
    esegui(async () => {
      const r = await fetch("/api/admin/security/mfa");
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Operazione non riuscita");
      setSetup(d);
    });

  const attivaCodice = () =>
    esegui(async () => {
      await json("/api/admin/security/mfa", { action: "ENABLE", secret: setup!.secret, code: codice, backupCodes: setup!.backupCodes });
      await entra();
    });

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-100 shadow-xl p-6 space-y-4">
        <div className="text-center space-y-1">
          <ShieldCheck className="w-9 h-9 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-black text-slate-900">Proteggi il tuo accesso</h1>
          <p className="text-sm text-slate-500">La password non basta più: scegli un secondo modo per dimostrare che sei tu. Si fa una volta sola.</p>
        </div>
        {errore && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{errore}</p>}

        {!setup ? (
          <>
            <button onClick={passkey} disabled={attesa} className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-black text-white font-bold py-3 rounded-xl text-sm disabled:opacity-60 cursor-pointer">
              <Fingerprint className="w-4 h-4 text-emerald-400" /> Usa impronta, volto o PIN di questo dispositivo
            </button>
            <button onClick={mostraCodice} disabled={attesa} className="w-full flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-xl text-sm disabled:opacity-60 cursor-pointer">
              <KeyRound className="w-4 h-4" /> Preferisco il codice di un&apos;app (Google Authenticator e simili)
            </button>
            <p className="text-[11px] text-slate-400 text-center">Consiglio: registra poi un secondo dispositivo dalle Impostazioni, così non resti fuori se ne perdi uno.</p>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">1. Inquadra il quadrato con la tua app di autenticazione.</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qrCodeDataUrl} alt="Codice da inquadrare" className="w-44 h-44 mx-auto" />
            <p className="text-[11px] text-slate-500 text-center break-all">Oppure inserisci a mano: <span className="font-mono">{setup.secret}</span></p>
            <p className="text-xs text-slate-600">2. Salva questi codici di recupero: servono se perdi il telefono.</p>
            <div className="grid grid-cols-2 gap-1 font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
              {setup.backupCodes.map((c) => <span key={c}>{c}</span>)}
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={salvati} onChange={(e) => setSalvati(e.target.checked)} /> Ho salvato i codici di recupero</label>
            <p className="text-xs text-slate-600">3. Scrivi il codice a 6 cifre che vedi nell&apos;app.</p>
            <input inputMode="numeric" maxLength={6} value={codice} onChange={(e) => setCodice(e.target.value.replace(/\D/g, ""))} className="w-full text-center tracking-[0.4em] text-lg font-bold border border-slate-300 rounded-xl py-2.5" />
            <button onClick={attivaCodice} disabled={attesa || !salvati || codice.length !== 6} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer">Attiva ed entra</button>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Mail, Send, CheckCircle2, AlertCircle, ExternalLink, ShieldCheck } from "lucide-react";

interface ScelteEmail {
  provider: "TAAAAC" | "SMTP" | "RESEND";
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpFrom: string;
  hasSmtpPassword: boolean;
  hasResendApiKey: boolean;
  resendApiKeyMasked: string;
}

export default function EmailSettingsCard() {
  const [scelte, setScelte] = useState<ScelteEmail | null>(null);
  const [smtpPassword, setSmtpPassword] = useState("");
  const [resendApiKey, setResendApiKey] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [esitoSalva, setEsitoSalva] = useState<{ ok: boolean; message: string } | null>(null);

  const [tipi, setTipi] = useState<{ key: string; titolo: string; desc: string }[]>([]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [erroreTipi, setErroreTipi] = useState(false);

  useEffect(() => {
    fetch("/api/impostazioni/email-prefs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setTipi(d.tipi);
          setPrefs(d.prefs);
        }
      })
      .catch(() => {});
  }, []);

  async function cambiaTipo(key: string, valore: boolean) {
    const prima = prefs;
    setPrefs({ ...prefs, [key]: valore });
    setErroreTipi(false);
    try {
      const res = await fetch("/api/impostazioni/email-prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: valore }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setPrefs(prima);
      setErroreTipi(true);
    }
  }

  useEffect(() => {
    fetch("/api/impostazioni/email")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setScelte(d))
      .catch(() => {});
  }, []);

  const aggiorna = (patch: Partial<ScelteEmail>) => setScelte((prev) => (prev ? { ...prev, ...patch } : prev));

  async function salvaScelte() {
    if (!scelte) return;
    setSalvando(true);
    setEsitoSalva(null);
    try {
      const res = await fetch("/api/impostazioni/email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...scelte, smtpPassword, resendApiKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setEsitoSalva({ ok: true, message: "Scelte salvate. Ora puoi mandare un'email di prova." });
        setSmtpPassword("");
        setResendApiKey("");
        const r = await fetch("/api/impostazioni/email");
        if (r.ok) setScelte(await r.json());
      } else {
        setEsitoSalva({ ok: false, message: data.error || "Non sono riuscito a salvare." });
      }
    } catch {
      setEsitoSalva({ ok: false, message: "Non sono riuscito a salvare: riprova." });
    } finally {
      setSalvando(false);
    }
  }

  const [testEmail, setTestEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleTest() {
    if (!testEmail) return;
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/impostazioni/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testEmail }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setResult({ ok: true, message: data.message });
      } else {
        setResult({ ok: false, message: data.error || "Errore durante l'invio del test" });
      }
    } catch (err: any) {
      setResult({ ok: false, message: err?.message || "Errore di connessione" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-3 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <Mail className="w-4 h-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">Email ai clienti</h2>
        </div>
        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
          Attivo
        </span>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        Le conferme dei tavoli e gli avvisi di annullamento arrivano ai clienti in automatico, da un indirizzo sicuro e riconosciuto: non devi configurare nulla.
      </p>

      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
        <div className="flex justify-between items-center text-slate-500">
          <span>Indirizzo da cui scrivi:</span>
          <span className="font-mono text-emerald-700 font-semibold">noreply@tavoly.taaaac.eu</span>
        </div>
        <div className="flex justify-between items-center text-slate-500">
          <span>Invio email:</span>
          <span className="text-emerald-700 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Attivo
          </span>
        </div>
      </div>


      {/* Quali email partono: ogni tipo si accende o si spegne (si salva subito) */}
      {tipi.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900">Quali email partono</h3>
          <p className="text-xs text-slate-500">Spegni quelle che non vuoi mandare ai tuoi clienti. La scelta si salva subito.</p>
          <ul className="space-y-2">
            {tipi.map((t) => (
              <li key={t.key}>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer min-h-[56px]">
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-slate-900">{t.titolo}</span>
                    <span className="block text-xs text-slate-500">{t.desc}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs[t.key] !== false}
                    onChange={(e) => cambiaTipo(t.key, e.target.checked)}
                    className="shrink-0 w-6 h-6 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </li>
            ))}
          </ul>
          {erroreTipi && <p className="text-xs font-medium text-rose-600">Non sono riuscito a salvare la scelta: riprova.</p>}
        </div>
      )}

      {/* Opzioni avanzate: chiuse di default */}
      {scelte && (
        <details open={scelte.provider !== "TAAAAC" ? true : undefined} className="group rounded-2xl border border-slate-200 bg-slate-50/50">
          <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-sm font-bold text-slate-800 [&::-webkit-details-marker]:hidden">
            <span>⚙️ Impostazioni avanzate dell&apos;invio</span>
            <span className="text-xs font-semibold text-slate-500 group-open:hidden whitespace-nowrap shrink-0">
              {scelte.provider === "TAAAAC" ? "Automatico ▾" : "Personalizzato ▾"}
            </span>
            <span className="text-xs font-semibold text-slate-500 hidden group-open:inline whitespace-nowrap shrink-0">Chiudi ▴</span>
          </summary>
          <div className="px-3 pb-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Come inviare le email</label>
                <select
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm font-medium bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  value={scelte.provider}
                  onChange={(e) => aggiorna({ provider: e.target.value as ScelteEmail["provider"] })}
                >
                  <option value="TAAAAC">Automatico (consigliato, nessuna configurazione)</option>
                  <option value="SMTP">Server di posta personale</option>
                  <option value="RESEND">Servizio esterno Resend (per esperti)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Indirizzo mittente</label>
                <input
                  type="text"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                  value={scelte.smtpFrom}
                  onChange={(e) => aggiorna({ smtpFrom: e.target.value })}
                  disabled={scelte.provider === "TAAAAC"}
                  placeholder={scelte.provider === "TAAAAC" ? "Gestito in automatico" : "prenotazioni@tuodominio.it"}
                />
              </div>
            </div>

            {scelte.provider === "TAAAAC" && (
              <p className="text-xs text-slate-600 leading-relaxed">
                Con l&apos;invio automatico non devi fare niente: le email partono da un indirizzo sicuro e arrivano nella posta dei clienti, non nello spam.
              </p>
            )}

            {scelte.provider === "RESEND" && (
              <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 space-y-2">
                <label className="block text-xs font-bold text-slate-800">Chiave del servizio</label>
                {scelte.hasResendApiKey && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    ✓ Chiave salvata: <code className="bg-slate-50 px-1.5 py-0.5 rounded border text-slate-700 font-mono text-[11px]">{scelte.resendApiKeyMasked}</code>
                  </p>
                )}
                <input
                  type="password"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm bg-white font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  value={resendApiKey}
                  onChange={(e) => setResendApiKey(e.target.value)}
                  placeholder={scelte.hasResendApiKey ? "Già salvata: scrivi solo se vuoi cambiarla" : "re_123456789..."}
                />
                <p className="text-[11px] text-slate-500">
                  Se non hai ancora verificato il tuo dominio sul servizio, come mittente scrivi onboarding@resend.dev.
                </p>
              </div>
            )}

            {scelte.provider === "SMTP" && (
              <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-800">Dati del tuo server di posta</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Server</label>
                    <input type="text" className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white" placeholder="mail.tuodominio.it" value={scelte.smtpHost} onChange={(e) => aggiorna({ smtpHost: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Porta</label>
                    <input type="number" inputMode="numeric" className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white" placeholder="587" value={scelte.smtpPort} onChange={(e) => aggiorna({ smtpPort: parseInt(e.target.value, 10) || 587 })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Utente</label>
                    <input type="text" autoComplete="off" className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white" placeholder="prenotazioni@tuodominio.it" value={scelte.smtpUser} onChange={(e) => aggiorna({ smtpUser: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Password {scelte.hasSmtpPassword && <span className="text-emerald-700 font-semibold">(già salvata)</span>}</label>
                    <input type="password" autoComplete="new-password" className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white" placeholder={scelte.hasSmtpPassword ? "Scrivi solo se vuoi cambiarla" : "Password della casella"} value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <button
                type="button"
                onClick={salvaScelte}
                disabled={salvando}
                className="min-h-[44px] px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {salvando ? "Salvo..." : "Salva queste scelte"}
              </button>
              {esitoSalva && (
                <span className={`text-xs font-medium ${esitoSalva.ok ? "text-emerald-700" : "text-rose-600"}`}>{esitoSalva.message}</span>
              )}
            </div>
          </div>
        </details>
      )}

      {/* Test invio rapido */}
      <div className="pt-1 space-y-2">
        <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
          Invia email di prova
        </label>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="latuaemail@esempio.com"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={handleTest}
            disabled={loading || !testEmail}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white rounded-xl text-xs font-bold transition disabled:opacity-50 flex items-center gap-1 cursor-pointer"
          >
            {loading ? "Invio..." : <><Send className="w-3 h-3" /> Test</>}
          </button>
        </div>

        {result && (
          <div
            className={`p-2.5 rounded-xl text-[11px] font-medium flex items-center gap-1.5 ${
              result.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {result.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />}
            <span>{result.message}</span>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-500">Vuoi usare un tuo indirizzo email?</span>
        <a
          href="https://taaaac.eu/portal#domain"
          target="_blank"
          rel="noreferrer"
          className="text-emerald-700 hover:text-emerald-900 underline font-bold inline-flex items-center gap-1"
        >
          Apri il portale <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Ban, Trash2, X } from "lucide-react";

export interface Blocco {
  id: string;
  data: string;
  oraInizio: string | null;
  oraFine: string | null;
  motivo: string | null;
  operatoreId: string | null;
}

const MOTIVI_RAPIDI = ["Pausa", "Commissione", "Formazione", "Imprevisto"];

function oggiLocale(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function formattaData(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });
}

/**
 * «Blocca orario» (1.3.3): chiude una fascia oraria o un'intera giornata, così nessuno può prenotare
 * (pausa, commissione, imprevisto). Non è un appuntamento: non compare in statistiche o promemoria.
 */
export default function BlocchiOrario({
  etichetta = "Blocca orario",
  spiegazione = "Nessuno potrà prenotare nel periodo bloccato.",
  operatori,
  onCambiato,
}: {
  etichetta?: string;
  spiegazione?: string;
  operatori?: Array<{ id: string; nome: string }>;
  onCambiato?: () => void;
}) {
  const [aperto, setAperto] = useState(false);
  const [blocchi, setBlocchi] = useState<Blocco[]>([]);
  const [dataInizio, setDataInizio] = useState(oggiLocale());
  const [dataFine, setDataFine] = useState(oggiLocale());
  const [tuttoGiorno, setTuttoGiorno] = useState(false);
  const [oraInizio, setOraInizio] = useState("13:00");
  const [oraFine, setOraFine] = useState("14:00");
  const [motivo, setMotivo] = useState("Pausa");
  const [operatoreId, setOperatoreId] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [salvataggio, setSalvataggio] = useState(false);

  const carica = useCallback(() => {
    fetch("/api/blocchi-orario", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setBlocchi(d?.blocchi || []))
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (aperto) carica();
  }, [aperto, carica]);

  const salva = async () => {
    setErrore(null);
    setSalvataggio(true);
    try {
      const res = await fetch("/api/blocchi-orario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataInizio,
          dataFine: dataFine || null,
          oraInizio: tuttoGiorno ? null : oraInizio,
          oraFine: tuttoGiorno ? null : oraFine,
          motivo,
          operatoreId: operatoreId || null,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrore(d?.error || "Non sono riuscito a salvare il blocco.");
      } else {
        carica();
        onCambiato?.();
      }
    } catch {
      setErrore("Non sono riuscito a salvare il blocco.");
    } finally {
      setSalvataggio(false);
    }
  };

  const elimina = async (id: string) => {
    const res = await fetch(`/api/blocchi-orario?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) {
      setBlocchi((prev) => prev.filter((b) => b.id !== id));
      onCambiato?.();
    }
  };

  const nomeOperatore = (id: string | null) => operatori?.find((o) => o.id === id)?.nome;

  return (
    <>
      <button
        type="button"
        onClick={() => setAperto(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-xs cursor-pointer"
      >
        <Ban className="w-3.5 h-3.5" />
        {etichetta}
      </button>

      {aperto && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50" onClick={() => setAperto(false)}>
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">{etichetta}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{spiegazione}</p>
              </div>
              <button type="button" onClick={() => setAperto(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Chiudi">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700 space-y-1">
                  <span>Dal giorno</span>
                  <input type="date" value={dataInizio} onChange={(e) => { const v = e.target.value; setDataInizio(v); if (!dataFine || dataFine < v || dataFine === dataInizio) setDataFine(v); }} className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm" />
                </label>
                <label className="text-xs font-semibold text-slate-700 space-y-1">
                  <span>Al giorno</span>
                  <input type="date" value={dataFine} min={dataInizio} onChange={(e) => setDataFine(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm" />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                <input type="checkbox" checked={tuttoGiorno} onChange={(e) => setTuttoGiorno(e.target.checked)} className="w-4 h-4 accent-slate-800" />
                Blocca tutta la giornata
              </label>

              {!tuttoGiorno && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-slate-700 space-y-1">
                    <span>Dalle</span>
                    <input type="time" value={oraInizio} onChange={(e) => setOraInizio(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700 space-y-1">
                    <span>Alle</span>
                    <input type="time" value={oraFine} onChange={(e) => setOraFine(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm" />
                  </label>
                </div>
              )}

              {operatori && operatori.length > 1 && (
                <label className="block text-xs font-semibold text-slate-700 space-y-1">
                  <span>Per chi</span>
                  <select value={operatoreId} onChange={(e) => setOperatoreId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white">
                    <option value="">Per tutti</option>
                    {operatori.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nome}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Motivo (resta solo per te)</span>
                <div className="flex flex-wrap gap-1.5">
                  {MOTIVI_RAPIDI.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMotivo(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${motivo === m ? "bg-slate-800 text-white border-slate-800" : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input type="text" value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} placeholder="Scrivi un motivo" className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-sm" />
              </div>

              {errore && <p className="text-xs font-semibold text-red-700">{errore}</p>}

              <button
                type="button"
                onClick={salva}
                disabled={salvataggio}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {salvataggio ? "Salvo…" : "Blocca"}
              </button>
            </div>

            <div className="p-5 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Blocchi in arrivo</p>
              {blocchi.length === 0 ? (
                <p className="text-xs text-slate-400">Nessun blocco nei prossimi 60 giorni.</p>
              ) : (
                blocchi.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-slate-900">
                        {formattaData(b.data)} · {b.oraInizio && b.oraFine ? `${b.oraInizio}–${b.oraFine}` : "tutto il giorno"}
                      </p>
                      <p className="text-slate-500 truncate">
                        {[b.motivo, nomeOperatore(b.operatoreId)].filter(Boolean).join(" · ") || "Senza motivo"}
                      </p>
                    </div>
                    <button type="button" onClick={() => elimina(b.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" aria-label="Togli il blocco" title="Togli il blocco">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function dataStr(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function minuti(hhmm: string | null, predefinito: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : predefinito;
}

/** Blocchi orario da oggi (e le ultime due settimane) ai prossimi 6 mesi, per disegnarli nel calendario. */
export function useBlocchiVisibili(): [Blocco[], () => void] {
  const [blocchi, setBlocchi] = useState<Blocco[]>([]);
  const ricarica = useCallback(() => {
    const da = new Date();
    da.setDate(da.getDate() - 14);
    const a = new Date();
    a.setDate(a.getDate() + 180);
    fetch(`/api/blocchi-orario?da=${dataStr(da)}&a=${dataStr(a)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setBlocchi(d?.blocchi || []))
      .catch(() => null);
  }, []);
  useEffect(() => {
    ricarica();
  }, [ricarica]);
  return [blocchi, ricarica];
}

/** Riquadri a righe grigie da mettere dentro la colonna di un giorno della griglia oraria (la colonna deve essere "relative"). */
export function BlocchiSovrapposti({
  blocchi,
  giorno,
  startHour,
  endHour,
  hourHeight,
  operatoreId,
}: {
  blocchi: Blocco[];
  giorno: Date;
  startHour: number;
  endHour: number;
  hourHeight: number;
  operatoreId?: string;
}) {
  const g = dataStr(giorno);
  return (
    <>
      {blocchi
        .filter((b) => b.data === g && (!operatoreId || !b.operatoreId || b.operatoreId === operatoreId))
        .map((b) => {
          const ini = Math.max(minuti(b.oraInizio, 0), startHour * 60);
          const fin = Math.min(minuti(b.oraFine, 24 * 60), endHour * 60);
          if (fin <= ini) return null;
          const top = ((ini - startHour * 60) / 60) * hourHeight;
          const height = ((fin - ini) / 60) * hourHeight;
          return (
            <div
              key={b.id}
              className="absolute left-0 right-0 z-10 pointer-events-none border-y border-slate-400/60 flex items-start justify-center overflow-hidden"
              style={{
                top: `${top}px`,
                height: `${height}px`,
                backgroundImage: "repeating-linear-gradient(135deg, rgba(100,116,139,0.18) 0, rgba(100,116,139,0.18) 6px, rgba(255,255,255,0.35) 6px, rgba(255,255,255,0.35) 12px)",
              }}
              title={`Bloccato${b.motivo ? `: ${b.motivo}` : ""}`}
            >
              <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-700/85 text-white text-[10px] font-bold truncate max-w-[92%]">
                ⛔ {b.motivo || "Bloccato"}
              </span>
            </div>
          );
        })}
    </>
  );
}

/** Striscia con i blocchi di un giorno (per le viste a elenco). */
export function BlocchiDelGiorno({ blocchi, giorno }: { blocchi: Blocco[]; giorno: Date }) {
  const g = dataStr(giorno);
  const del = blocchi.filter((b) => b.data === g);
  if (del.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {del.map((b) => (
        <span key={b.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700">
          ⛔ {b.oraInizio && b.oraFine ? `${b.oraInizio}–${b.oraFine}` : "Tutto il giorno"}
          {b.motivo ? ` · ${b.motivo}` : ""}
        </span>
      ))}
    </div>
  );
}

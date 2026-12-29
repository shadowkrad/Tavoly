"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [dataInizio, setDataInizio] = useState(oggiLocale());
  const [dataFine, setDataFine] = useState(oggiLocale());
  const [tuttoGiorno, setTuttoGiorno] = useState(false);
  const [oraInizio, setOraInizio] = useState("13:00");
  const [oraFine, setOraFine] = useState("14:00");
  const [motivo, setMotivo] = useState("Pausa");
  const [operatoreId, setOperatoreId] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [salvataggio, setSalvataggio] = useState(false);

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
        // fatto: il modulo si chiude da solo e il blocco compare nel calendario
        setAperto(false);
        setTuttoGiorno(false);
        setMotivo("Pausa");
        onCambiato?.();
      }
    } catch {
      setErrore("Non sono riuscito a salvare il blocco.");
    } finally {
      setSalvataggio(false);
    }
  };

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
    // i blocchi messi da un altro telefono o tablet compaiono senza ricaricare la pagina
    const timer = setInterval(ricarica, 45000);
    const alRitorno = () => { if (document.visibilityState === "visible") ricarica(); };
    document.addEventListener("visibilitychange", alRitorno);
    window.addEventListener("focus", ricarica);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", alRitorno);
      window.removeEventListener("focus", ricarica);
    };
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
  onSelect,
}: {
  blocchi: Blocco[];
  giorno: Date;
  startHour: number;
  endHour: number;
  hourHeight: number;
  operatoreId?: string;
  onSelect?: (b: Blocco) => void;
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
              role="button"
              tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onSelect?.(b); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onSelect?.(b); } }}
              className="absolute left-0 right-0 z-10 cursor-pointer border-y border-slate-400/60 flex items-start justify-center overflow-hidden"
              style={{
                top: `${top}px`,
                height: `${height}px`,
                backgroundImage: "repeating-linear-gradient(135deg, rgba(100,116,139,0.18) 0, rgba(100,116,139,0.18) 6px, rgba(255,255,255,0.35) 6px, rgba(255,255,255,0.35) 12px)",
              }}
              title={`Bloccato${b.motivo ? `: ${b.motivo}` : ""} — tocca per modificare o togliere`}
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
export function BlocchiDelGiorno({ blocchi, giorno, onSelect }: { blocchi: Blocco[]; giorno: Date; onSelect?: (b: Blocco) => void }) {
  const g = dataStr(giorno);
  const del = blocchi.filter((b) => b.data === g);
  if (del.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {del.map((b) => (
        <button
          type="button"
          key={b.id}
          onClick={() => onSelect?.(b)}
          disabled={!onSelect}
          title={onSelect ? "Tocca per modificare o togliere il blocco" : undefined}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 ${onSelect ? "cursor-pointer hover:bg-slate-200" : ""}`}
        >
          ⛔ {b.oraInizio && b.oraFine ? `${b.oraInizio}–${b.oraFine}` : "Tutto il giorno"}
          {b.motivo ? ` · ${b.motivo}` : ""}
        </button>
      ))}
    </div>
  );
}

/** Fascia a righe grigie dentro la riga di un'ora della vista giornaliera. Si tocca per modificare o togliere il blocco. */
export function BloccoNellaRiga({
  blocchi,
  giorno,
  ora,
  operatoreId,
  onSelect,
}: {
  blocchi: Blocco[];
  giorno: Date;
  ora: number;
  operatoreId?: string;
  onSelect: (b: Blocco) => void;
}) {
  const g = dataStr(giorno);
  const inizioRiga = ora * 60;
  const fineRiga = inizioRiga + 60;
  return (
    <>
      {blocchi
        .filter((b) => b.data === g && (!operatoreId || !b.operatoreId || b.operatoreId === operatoreId))
        .map((b) => {
          const ini = Math.max(minuti(b.oraInizio, 0), inizioRiga);
          const fin = Math.min(minuti(b.oraFine, 24 * 60), fineRiga);
          if (fin <= ini) return null;
          const primaRiga = minuti(b.oraInizio, 0) >= inizioRiga || ora === Math.floor(minuti(b.oraInizio, 0) / 60) || !b.oraInizio;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelect(b)}
              className="absolute left-0 right-0 z-10 cursor-pointer border-y border-slate-400/60 flex items-center justify-center overflow-hidden text-left"
              style={{
                top: `${((ini - inizioRiga) / 60) * 100}%`,
                height: `${((fin - ini) / 60) * 100}%`,
                backgroundImage: "repeating-linear-gradient(135deg, rgba(100,116,139,0.18) 0, rgba(100,116,139,0.18) 6px, rgba(255,255,255,0.35) 6px, rgba(255,255,255,0.35) 12px)",
              }}
              title="Tocca per modificare o togliere il blocco"
            >
              {primaRiga && (
                <span className="px-2 py-0.5 rounded bg-slate-700/85 text-white text-[11px] font-bold truncate max-w-[92%]">
                  ⛔ {b.oraInizio && b.oraFine ? `${b.oraInizio}–${b.oraFine}` : "Tutto il giorno"}
                  {b.motivo ? ` · ${b.motivo}` : ""}
                </span>
              )}
            </button>
          );
        })}
    </>
  );
}

/** Finestra che si apre toccando un blocco nel calendario: si cambia (giorno, ore, motivo, per chi) o si toglie. */
export function DettaglioBlocco({
  blocco,
  operatori,
  onChiudi,
  onCambiato,
}: {
  blocco: Blocco;
  operatori?: Array<{ id: string; nome: string }>;
  onChiudi: () => void;
  onCambiato: () => void;
}) {
  const [data, setData] = useState(blocco.data);
  const [tuttoGiorno, setTuttoGiorno] = useState(!blocco.oraInizio || !blocco.oraFine);
  const [oraInizio, setOraInizio] = useState(blocco.oraInizio || "13:00");
  const [oraFine, setOraFine] = useState(blocco.oraFine || "14:00");
  const [motivo, setMotivo] = useState(blocco.motivo || "");
  const [operatoreId, setOperatoreId] = useState(blocco.operatoreId || "");
  const [errore, setErrore] = useState<string | null>(null);
  const [occupato, setOccupato] = useState(false);
  const [confermaElimina, setConfermaElimina] = useState(false);

  const campo = "block w-full min-w-0 max-w-full box-border appearance-none [-webkit-appearance:none] h-11 sm:h-10 bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-base sm:text-sm";

  const salva = async () => {
    setErrore(null);
    setOccupato(true);
    try {
      const res = await fetch("/api/blocchi-orario", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: blocco.id,
          data,
          oraInizio: tuttoGiorno ? null : oraInizio,
          oraFine: tuttoGiorno ? null : oraFine,
          motivo,
          operatoreId: operatoreId || null,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setErrore(d?.error || "Non sono riuscito a salvare.");
      else { onCambiato(); onChiudi(); }
    } catch {
      setErrore("Non sono riuscito a salvare.");
    } finally {
      setOccupato(false);
    }
  };

  const elimina = async () => {
    setOccupato(true);
    const res = await fetch(`/api/blocchi-orario?id=${encodeURIComponent(blocco.id)}`, { method: "DELETE" }).catch(() => null);
    setOccupato(false);
    if (res?.ok) { onCambiato(); onChiudi(); }
    else setErrore("Non sono riuscito a togliere il blocco.");
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50" onClick={onChiudi}>
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">⛔ Orario bloccato</h3>
            <p className="text-xs text-slate-500 mt-0.5">{formattaData(blocco.data)} · {blocco.oraInizio && blocco.oraFine ? `${blocco.oraInizio}–${blocco.oraFine}` : "tutto il giorno"}</p>
          </div>
          <button type="button" onClick={onChiudi} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer" aria-label="Chiudi">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-5 space-y-3">
          <label className="block min-w-0 text-xs font-semibold text-slate-700 space-y-1">
            <span>Giorno</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} className={campo} />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
            <input type="checkbox" checked={tuttoGiorno} onChange={(e) => setTuttoGiorno(e.target.checked)} className="w-4 h-4 accent-slate-800" />
            Tutta la giornata
          </label>
          {!tuttoGiorno && (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:gap-3">
              <label className="block min-w-0 text-xs font-semibold text-slate-700 space-y-1">
                <span>Dalle</span>
                <input type="time" value={oraInizio} onChange={(e) => setOraInizio(e.target.value)} className={campo} />
              </label>
              <label className="block min-w-0 text-xs font-semibold text-slate-700 space-y-1">
                <span>Alle</span>
                <input type="time" value={oraFine} onChange={(e) => setOraFine(e.target.value)} className={campo} />
              </label>
            </div>
          )}
          {operatori && operatori.length > 1 && (
            <label className="block min-w-0 text-xs font-semibold text-slate-700 space-y-1">
              <span>Per chi</span>
              <select value={operatoreId} onChange={(e) => setOperatoreId(e.target.value)} className={campo}>
                <option value="">Per tutti</option>
                {operatori.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
              </select>
            </label>
          )}
          <label className="block min-w-0 text-xs font-semibold text-slate-700 space-y-1">
            <span>Motivo (resta solo per te)</span>
            <input type="text" value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} placeholder="Scrivi un motivo" className={campo} />
          </label>
          {errore && <p className="text-xs font-semibold text-red-700">{errore}</p>}
          <button type="button" onClick={salva} disabled={occupato} className="w-full min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-sm font-bold cursor-pointer">
            {occupato ? "Un attimo…" : "Salva modifiche"}
          </button>
          {!confermaElimina ? (
            <button type="button" onClick={() => setConfermaElimina(true)} className="w-full min-h-[44px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2">
              <Trash2 className="w-4 h-4" /> Togli il blocco
            </button>
          ) : (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 space-y-2">
              <p className="text-xs font-semibold text-red-800">Vuoi davvero togliere questo blocco? Quell&apos;orario tornerà prenotabile.</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfermaElimina(false)} className="min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 cursor-pointer">No, lascialo</button>
                <button type="button" onClick={elimina} disabled={occupato} className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer">Sì, toglilo</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

"use client";

import { useEffect, useState } from "react";

interface PuntoGiorno {
  giorno: string;
  visitatori: number;
  pagine: number;
}

interface RispostaVisite {
  ok: boolean;
  demoSimulato?: boolean;
  dominiMonitorati?: string[];
  oggi?: PuntoGiorno;
  ieri?: PuntoGiorno;
  settimana?: { visitatori: number; pagine: number };
  periodo?: { visitatori: number; pagine: number };
  serie?: PuntoGiorno[];
  message?: string;
}

const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const GIORNI_SETT = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

function formattaGiornoBreve(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MESI_BREVI[m - 1] || ""}`;
}

function formattaGiornoEsteso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return `${GIORNI_SETT[dt.getDay()]} ${d} ${MESI_BREVI[m - 1] || ""}`;
}

export default function VisiteVetrinaCard() {
  const [giorni, setGiorni] = useState<7 | 30>(30);
  const [dati, setDati] = useState<RispostaVisite | null>(null);
  const [carico, setCarico] = useState(true);
  const [indiceAttivo, setIndiceAttivo] = useState<number | null>(null);
  // Su telefono il grafico usa un disegno più stretto: i testi restano leggibili invece di ridursi a ~4px
  const [stretto, setStretto] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const aggiorna = () => setStretto(mq.matches);
    aggiorna();
    mq.addEventListener("change", aggiorna);
    return () => mq.removeEventListener("change", aggiorna);
  }, []);

  useEffect(() => {
    let annullato = false;
    setCarico(true);
    fetch(`/api/marketing/visite?giorni=${giorni}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: RispostaVisite) => {
        if (annullato) return;
        setDati(d);
        if (d?.serie?.length) setIndiceAttivo(d.serie.length - 1);
      })
      .catch(() => {
        if (!annullato) setDati({ ok: false, message: "Statistiche visite non raggiungibili al momento." });
      })
      .finally(() => {
        if (!annullato) setCarico(false);
      });
    return () => {
      annullato = true;
    };
  }, [giorni]);

  const serie = dati?.serie || [];
  const maxVal = Math.max(5, ...serie.map((x) => x.visitatori));
  const selezionato =
    indiceAttivo !== null && serie[indiceAttivo] ? serie[indiceAttivo] : serie[serie.length - 1] || null;

  const W = stretto ? 360 : 760;
  const H = stretto ? 210 : 190;
  const fontAsse = stretto ? 11 : 10;
  const padL = stretto ? 28 : 34;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const step = serie.length > 0 ? plotW / serie.length : plotW;
  const barW = Math.max(6, Math.min(34, step * 0.64));

  return (
    <div className="bg-white text-slate-900 border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-black text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <span>📈</span> Visite della tua Vetrina Online
            </h2>
            {dati?.demoSimulato ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                Dati dimostrativi (Demo)
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                Dati reali Taaaac · Bot esclusi
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Misura quante persone aprono il tuo sito o la pagina prenotazioni dopo ogni storia o messaggio WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {([7, 30] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGiorni(g)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                giorni === g ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {g} giorni
            </button>
          ))}
        </div>
      </div>

      {carico ? (
        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
          Lettura statistiche visite da Taaaac…
        </div>
      ) : !dati?.ok || serie.length === 0 ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-500">
          {dati?.message || "Statistiche visite non ancora disponibili per questo sito."}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Oggi</p>
              <p className="text-xl font-black text-slate-900 mt-0.5">{dati.oggi?.visitatori ?? 0}</p>
              <p className="text-[11px] text-slate-500">{dati.oggi?.pagine ?? 0} pagine viste</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Ieri</p>
              <p className="text-xl font-black text-slate-900 mt-0.5">{dati.ieri?.visitatori ?? 0}</p>
              <p className="text-[11px] text-slate-500">{dati.ieri?.pagine ?? 0} pagine viste</p>
            </div>
            <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/70 p-3">
              <p className="text-[11px] font-semibold text-indigo-800">Ultimi 7 giorni</p>
              <p className="text-xl font-black text-indigo-950 mt-0.5">{dati.settimana?.visitatori ?? 0}</p>
              <p className="text-[11px] text-indigo-700">{dati.settimana?.pagine ?? 0} pagine viste</p>
            </div>
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/70 p-3">
              <p className="text-[11px] font-semibold text-emerald-800">Ultimi {giorni} giorni</p>
              <p className="text-xl font-black text-emerald-950 mt-0.5">{dati.periodo?.visitatori ?? 0}</p>
              <p className="text-[11px] text-emerald-700">{dati.periodo?.pagine ?? 0} pagine totali</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-3 sm:p-4 space-y-2">
            {selezionato && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                <span className="font-bold text-slate-700">
                  📅 {formattaGiornoEsteso(selezionato.giorno)}
                </span>
                <div className="flex items-center gap-4">
                  <span className="font-black text-indigo-700">
                    👤 {selezionato.visitatori} visitatori unici
                  </span>
                  <span className="font-semibold text-slate-600">
                    📄 {selezionato.pagine} pagine viste
                  </span>
                </div>
              </div>
            )}

            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible select-none">
              <defs>
                <linearGradient id="visite-bar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
                <linearGradient id="visite-bar-active" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((f, idx) => {
                const y = padT + plotH * (1 - f);
                const val = Math.round(maxVal * f);
                return (
                  <g key={idx}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray={f === 0 ? undefined : "4 4"} strokeWidth="1" />
                    <text x={padL - 6} y={y + 4} textAnchor="end" fontSize={fontAsse} fill="#94a3b8" fontWeight="600">
                      {val}
                    </text>
                  </g>
                );
              })}

              {serie.map((p, i) => {
                const cx = padL + step * i + step / 2;
                const hBar = p.visitatori > 0 ? Math.max(4, (p.visitatori / maxVal) * plotH) : 2;
                const yBar = padT + plotH - hBar;
                const attivo = (indiceAttivo ?? serie.length - 1) === i;
                const mostraData =
                  giorni <= 7 || i === serie.length - 1 || (i % (stretto ? 7 : 5) === 0 && serie.length - 1 - i >= (stretto ? 4 : 2));

                return (
                  <g
                    key={p.giorno}
                    className="cursor-pointer"
                    onMouseEnter={() => setIndiceAttivo(i)}
                    onClick={() => setIndiceAttivo(i)}
                  >
                    <rect x={padL + step * i} y={padT} width={step} height={plotH + padB} fill="transparent" />
                    <rect
                      x={cx - barW / 2}
                      y={yBar}
                      width={barW}
                      height={hBar}
                      rx={Math.min(6, barW / 2)}
                      fill={attivo ? "url(#visite-bar-active)" : p.visitatori > 0 ? "url(#visite-bar)" : "#cbd5e1"}
                      opacity={attivo ? 1 : 0.85}
                    />
                    {mostraData && (
                      <text
                        x={cx}
                        y={H - 8}
                        textAnchor="middle"
                        fontSize={fontAsse}
                        fontWeight={attivo ? "800" : "600"}
                        fill={attivo ? "#0f172a" : "#64748b"}
                      >
                        {formattaGiornoBreve(p.giorno)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { Send, ExternalLink, CheckCircle2, CircleOff } from "lucide-react";

export interface TelegramHubData {
  managedByCore: boolean;
  enabled: boolean;
  botUsername: string;
  staffAlerts: boolean;
  reminder24h: boolean;
}

export interface TelegramPrefsData {
  prenotazioni: boolean;
  comande: boolean;
  asporto: boolean;
  compleanni: boolean;
  cancellazioni: boolean;
  buoniPremi: boolean;
  festivita: boolean;
}

const DEFAULT_PREFS: TelegramPrefsData = {
  prenotazioni: true,
  comande: true,
  asporto: true,
  compleanni: true,
  cancellazioni: true,
  buoniPremi: true,
  festivita: true,
};

/**
 * Telegram è gestito al 100% da Taaaac Core (token, gruppo staff e invii).
 * Qui si mostra lo stato e gli interruttori per scegliere quali avvisi ricevere.
 */
export default function TelegramHubCard({
  hub,
  prefs,
  onTogglePref,
}: {
  hub: TelegramHubData | null;
  prefs?: TelegramPrefsData | null;
  onTogglePref?: (key: keyof TelegramPrefsData, nextVal: boolean) => void;
}) {
  const enabled = Boolean(hub?.enabled);
  const currentPrefs = prefs ?? DEFAULT_PREFS;

  const toggleRows: Array<{ key: keyof TelegramPrefsData; titolo: string; desc: string }> = [
    {
      key: "prenotazioni",
      titolo: "Notifiche Prenotazioni Tavolo",
      desc: "Avvisa subito il gruppo staff quando arriva una nuova prenotazione.",
    },
    {
      key: "comande",
      titolo: "Notifiche Comande ai Tavoli",
      desc: "Avvisa subito alla creazione di una nuova comanda in sala.",
    },
    {
      key: "asporto",
      titolo: "Notifiche Asporto",
      desc: "Avvisa subito quando arriva un nuovo ordine da asporto / takeaway.",
    },
    {
      key: "compleanni",
      titolo: "Notifiche Compleanni Prossimi (7 giorni)",
      desc: "Invia un riepilogo giornaliero automatico dei clienti che compiono gli anni oggi o entro 7 giorni.",
    },
    {
      key: "cancellazioni",
      titolo: "Notifiche Disdette / Cancellazioni",
      desc: "Avvisa subito lo staff quando una prenotazione tavolo viene annullata.",
    },
    {
      key: "festivita",
      titolo: "Festività da configurare",
      desc: "Avvisa quando sta arrivando una festività per cui non hai ancora scelto se restare aperti o chiusi.",
    },
    {
      key: "buoniPremi",
      titolo: "Notifiche Buoni & Premi Riscattati",
      desc: "Avvisa in cassa quando viene riscattato un premio fedeltà o utilizzato un buono regalo.",
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
            <Send className="w-4 h-4 text-sky-600" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Notifiche Telegram</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Gestite da Taaaac: scegli qui sotto quali avvisi ricevere nel gruppo staff.
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${
            enabled
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-600 border-slate-200"
          }`}
        >
          {enabled ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleOff className="w-3.5 h-3.5" />}
          {enabled ? "Attivo" : "Non attivo"}
        </span>
      </div>

      {enabled && (
        <ul className="text-xs text-slate-700 space-y-1.5">
          {hub?.botUsername && (
            <li>
              Bot: <span className="font-mono font-semibold">@{hub.botUsername.replace(/^@/, "")}</span>
            </li>
          )}
          <li>{hub?.staffAlerts ? "✅" : "⏸️"} Canale avvisi istantanei allo staff attivo dal portale</li>
          <li>{hub?.reminder24h ? "✅" : "⏸️"} Promemoria automatico 24 ore prima</li>
        </ul>
      )}

      {onTogglePref && (
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tipi di notifiche da ricevere su Telegram
          </p>
          {toggleRows.map((row) => (
            <label
              key={row.key}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900">{row.titolo}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{row.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={currentPrefs[row.key]}
                onChange={(e) => onTogglePref(row.key, e.target.checked)}
                className="shrink-0 w-5 h-5 accent-sky-600 rounded cursor-pointer"
              />
            </label>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <p className="text-[11px] text-slate-500">
          Per attivare, disattivare o cambiare gruppo, entra nel tuo portale Taaaac.
        </p>
        <a
          href="https://taaaac.eu/portal"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Apri il portale
        </a>
      </div>
    </div>
  );
}

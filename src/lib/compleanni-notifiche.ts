// Compleanni prossimi (oggi e 7 giorni) per la campanella delle notifiche (1.3.3).
import { prossimoCompleanno } from "@/lib/compleanni";

const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

export interface ClienteCompleanno {
  id: string;
  nome: string;
  contatto?: string | null;
  nascita: Date | null;
}

export interface NotificaCompleanno {
  id: string;
  tipo: "COMPLEANNO" | "FESTIVITA";
  titolo: string;
  descrizione: string;
  timestamp: string;
  link: string;
  isUnread: boolean;
}

/** Il giorno di oggi secondo l'orario italiano (il server può essere in un altro fuso): le componenti locali coincidono con quelle di Roma. */
export function giornoItalia(): Date {
  const [y, m, d] = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date()).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Clienti che compiono gli anni oggi o nei prossimi 7 giorni, i più vicini per primi (massimo 8). */
export function notificheCompleanni(clienti: ClienteCompleanno[], linkBase = "/dashboard/clienti"): NotificaCompleanno[] {
  const oggi = giornoItalia();
  const msGiorno = 86400000;
  return clienti
    .map((c) => {
      if (!c.nascita) return null;
      const pross = prossimoCompleanno(c.nascita, oggi);
      const giorni = Math.round((pross.getTime() - oggi.getTime()) / msGiorno);
      if (giorni < 0 || giorni > 7) return null;
      const quando = giorni === 0 ? "oggi" : giorni === 1 ? "domani" : `tra ${giorni} giorni`;
      return {
        giorni,
        voce: {
          id: `bday-${c.id}-${pross.getFullYear()}`,
          tipo: "COMPLEANNO" as const,
          titolo: `Compleanno ${quando}: ${c.nome}`,
          descrizione: `${pross.getDate()} ${MESI_BREVI[pross.getMonth()]} · ${c.contatto || "Apri la scheda per fare gli auguri"}`,
          timestamp: new Date().toISOString(),
          link: `${linkBase}/${c.id}`,
          isUnread: true,
        },
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.giorni - b.giorni)
    .slice(0, 8)
    .map((x) => x.voce);
}

export interface FestivitaPreavviso {
  data: string;
  nome: string;
  giorniMancanti: number;
  dataFormattata: string;
  haEccezione: boolean;
}

/** Festività nazionali dei prossimi giorni per cui non è ancora stato scelto se restare aperti o chiusi (da configurare negli Orari). */
export function notificheFestivita(festivita: FestivitaPreavviso[]): NotificaCompleanno[] {
  return festivita
    .filter((f) => !f.haEccezione && f.giorniMancanti >= 0 && f.giorniMancanti <= 7)
    .map((f) => {
      const quando = f.giorniMancanti === 0 ? "oggi" : f.giorniMancanti === 1 ? "domani" : `tra ${f.giorniMancanti} giorni`;
      return {
        id: `fest-${f.data}`,
        tipo: "FESTIVITA" as const,
        titolo: `${f.nome} ${quando}: da configurare`,
        descrizione: `${f.dataFormattata} · Scegli se restare aperti o chiusi e con quale orario`,
        timestamp: new Date().toISOString(),
        link: "/dashboard/orari?tab=festivita",
        isUnread: true,
      };
    });
}

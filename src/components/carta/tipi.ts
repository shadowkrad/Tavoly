// Dati che le carte ricevono: il motore non conosce il database, ogni gestionale li prepara con il suo adattatore.

export interface AttivitaCarta {
  nome: string;
  /** Indirizzo dell'immagine del logo; se manca si usa un monogramma con le iniziali. */
  logoUrl?: string | null;
}

export interface DatiBuonoCarta {
  attivita: AttivitaCarta;
  /** Già formattato, es. "€ 50". */
  valore: string;
  /** Valore scritto a parole (es. un servizio in omaggio): carattere più piccolo, può andare a capo. */
  valoreLungo?: boolean;
  per?: string;
  da?: string;
  dedica?: string;
  codice: string;
  scadenza?: string;
  qrTesto: string;
}

export interface DatiTesseraCarta {
  attivita: AttivitaCarta;
  cliente: string;
  punti: number;
  etichettaPunti?: string;
  /** Avanzamento verso il prossimo premio. */
  prossimoPremio?: { mancanti: number; percentuale: number };
  qrTesto: string;
}

export interface DatiBigliettoCarta {
  attivita: AttivitaCarta;
  /** Riga sotto il nome (es. "di Maria Rossi" o lo slogan). */
  firma?: string;
  /** Orari già raggruppati, es. { giorno: "Lun – Ven", orario: "9 – 19" }. */
  orari: Array<{ giorno: string; orario: string; chiuso?: boolean }>;
  /** Indirizzo e telefono, una riga ciascuno. */
  contatti: string[];
  /** Indirizzo a cui porta il QR (di norma il sito o la prenotazione). */
  qrTesto?: string;
}

export function iniziali(nome: string): string {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

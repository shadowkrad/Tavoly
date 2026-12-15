import type { DatiBuonoCarta } from "@/components/carta/tipi";
import type { BuonoPubblico } from "@/lib/buono-pubblico";
import { valoreCarta } from "./valore";

/** Adattatore Schedly: dal buono caricato dal database ai dati che la carta disegna. */
export function datiBuonoCarta(b: BuonoPubblico): DatiBuonoCarta {
  const v = valoreCarta(b);
  return {
    attivita: { nome: b.brand.nome, logoUrl: b.brand.logoUrl },
    valore: v.testo,
    valoreLungo: v.lungo,
    per: b.destinatario ?? undefined,
    da: b.acquirente ?? undefined,
    dedica: b.messaggio ?? undefined,
    codice: b.codice,
    scadenza: b.dataScadenza ? b.dataScadenza.toLocaleDateString("it-IT") : undefined,
    qrTesto: b.link,
  };
}

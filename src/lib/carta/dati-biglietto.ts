import type { DatiBigliettoCarta } from "@/components/carta/tipi";
import type { DatiAttivitaCarta } from "@/lib/carta-grafica-types";

/** Adattatore Schedly: dai dati dell'attività (già con le voci personalizzate) a quelli che il biglietto disegna. */
export function datiBigliettoCarta(a: DatiAttivitaCarta, firma?: string): DatiBigliettoCarta {
  return {
    attivita: { nome: a.nome, logoUrl: a.logoUrl },
    firma: firma || a.slogan || undefined,
    orari: a.orariRaggruppati.map((o) => ({ giorno: titolo(o.giorno), orario: o.orario, chiuso: o.chiuso })),
    contatti: [[a.indirizzo, a.citta].filter(Boolean).join(", "), a.telefono].filter(Boolean),
    qrTesto: a.sitoUrl || undefined,
  };
}

function titolo(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
}

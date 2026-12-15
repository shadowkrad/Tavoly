// Formati di carta per buoni, tessere e biglietti (1.3.1). Misure in millimetri.

export type ProdottoCarta = "buono" | "tessera" | "biglietto" | "ricevuta";

export interface FormatoCarta {
  id: string;
  nome: string;
  prodotto: ProdottoCarta;
  larghezzaMm: number;
  altezzaMm: number;
  /** Disposizione del buono: "orizzontale" (cartoncino) o "verticale" (pagina). */
  disposizione?: "orizzontale" | "verticale";
}

export const FORMATI_CARTA: FormatoCarta[] = [
  { id: "buono-cartoncino", nome: "Cartoncino 210 × 99", prodotto: "buono", larghezzaMm: 210, altezzaMm: 99, disposizione: "orizzontale" },
  { id: "buono-a4", nome: "A4 intero", prodotto: "buono", larghezzaMm: 210, altezzaMm: 297, disposizione: "verticale" },
  { id: "buono-a5", nome: "A5", prodotto: "buono", larghezzaMm: 148, altezzaMm: 210, disposizione: "verticale" },
  { id: "buono-foto-10x15", nome: "Foto 10 × 15 (orizzontale)", prodotto: "buono", larghezzaMm: 150, altezzaMm: 100, disposizione: "orizzontale" },
  { id: "buono-foto-13x18", nome: "Foto 13 × 18 (orizzontale)", prodotto: "buono", larghezzaMm: 180, altezzaMm: 130, disposizione: "orizzontale" },
  { id: "buono-foto-10x15-v", nome: "Foto 10 × 15 (verticale)", prodotto: "buono", larghezzaMm: 100, altezzaMm: 150, disposizione: "verticale" },
  { id: "tessera", nome: "Tessera 85,6 × 54", prodotto: "tessera", larghezzaMm: 85.6, altezzaMm: 54 },
  { id: "biglietto", nome: "Biglietto 85 × 55", prodotto: "biglietto", larghezzaMm: 85, altezzaMm: 55 },
];

export function trovaFormato(id: string): FormatoCarta {
  return FORMATI_CARTA.find((f) => f.id === id) ?? FORMATI_CARTA[0];
}

/** Proporzione larghezza/altezza da dare al riquadro (CSS aspect-ratio). */
export function proporzione(f: FormatoCarta): string {
  return `${f.larghezzaMm} / ${f.altezzaMm}`;
}

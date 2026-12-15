// Velo sullo sfondo (1.3.1): dato un campione dei colori dell'immagine, trova il velo più leggero
// con cui il testo dello stile resta leggibile (contrasto WCAG ≥ 4,5 sul 95% dei punti campionati).
import { aRgb, contrasto, daRgb, mescola } from "./colori";

const MINIMO = 0.3;
const MASSIMO = 0.92;

/** `coloreEnfasi` è il colore del valore in grande (può essere l'accento): basta un contrasto di 3:1. */
export function calcolaVelo(campione: Array<[number, number, number]>, coloreVelo: string, coloreTesto: string, coloreEnfasi?: string, soglia = 4.5): number {
  if (!campione.length) return 0.6;
  const veloRgb = aRgb(coloreVelo);
  for (let v = MINIMO; v <= MASSIMO + 1e-9; v += 0.02) {
    let bene = 0;
    for (const p of campione) {
      const fondo = mescola(daRgb(p), veloRgb, v);
      if (contrasto(coloreTesto, fondo) >= soglia && (!coloreEnfasi || contrasto(coloreEnfasi, fondo) >= 3)) bene++;
    }
    if (bene / campione.length >= 0.95) return Math.round(v * 100) / 100;
  }
  return MASSIMO;
}

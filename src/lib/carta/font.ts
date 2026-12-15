// Elenco curato dei caratteri che l'esercente può scegliere (1.3.1).
// Tutti con licenza libera (OFL), serviti dal gestionale: nessuna chiamata a Google.

export type RuoloFont = "titolo" | "testo" | "mano";

export interface FontCarta {
  id: string;
  /** Nome del carattere così come compare in CSS (font-family). */
  famiglia: string;
  gruppo: "Eleganti" | "Moderni" | "A mano" | "Forti";
  /** Dove si può usare: "mano" solo sulla dedica del buono. */
  ruoli: RuoloFont[];
  /** Famiglia di ripiego se il file non si carica. */
  ripiego: "serif" | "sans-serif" | "cursive";
}

export const FONT_CARTA: FontCarta[] = [
  { id: "playfair", famiglia: "Playfair Display", gruppo: "Eleganti", ruoli: ["titolo", "testo"], ripiego: "serif" },
  { id: "cormorant", famiglia: "Cormorant Garamond", gruppo: "Eleganti", ruoli: ["titolo", "testo"], ripiego: "serif" },
  { id: "inter", famiglia: "Inter", gruppo: "Moderni", ruoli: ["titolo", "testo"], ripiego: "sans-serif" },
  { id: "montserrat", famiglia: "Montserrat", gruppo: "Moderni", ruoli: ["titolo", "testo"], ripiego: "sans-serif" },
  { id: "bebas", famiglia: "Bebas Neue", gruppo: "Forti", ruoli: ["titolo"], ripiego: "sans-serif" },
  { id: "dmserif", famiglia: "DM Serif Display", gruppo: "Forti", ruoli: ["titolo"], ripiego: "serif" },
  { id: "dancing", famiglia: "Dancing Script", gruppo: "A mano", ruoli: ["mano"], ripiego: "cursive" },
  { id: "caveat", famiglia: "Caveat", gruppo: "A mano", ruoli: ["mano"], ripiego: "cursive" },
];

export function fontPerRuolo(ruolo: RuoloFont): FontCarta[] {
  return FONT_CARTA.filter((f) => f.ruoli.includes(ruolo));
}

export function trovaFont(id: string | undefined, ruolo: RuoloFont): FontCarta {
  return FONT_CARTA.find((f) => f.id === id && f.ruoli.includes(ruolo)) ?? fontPerRuolo(ruolo)[0];
}

export function cssFont(f: FontCarta): string {
  return `'${f.famiglia}', ${f.ripiego}`;
}

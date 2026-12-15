// Le scelte grafiche dell'esercente, salvate a parte dalla vecchia grafica (chiave `cartaGraficaV2`).
// Se mancano, buoni e tessere restano nel vecchio stile "Classico": nessuna sorpresa per chi non sceglie.
import { esadecimaleValido } from "./colori";
import { FONT_CARTA } from "./font";
import { LOOKS, type ScelteGrafica } from "./look";

export interface ScelteSalvate extends ScelteGrafica {
  versione: 2;
}

const haFont = (id: unknown, ruolo: "titolo" | "testo" | "mano") =>
  typeof id === "string" && FONT_CARTA.some((f) => f.id === id && f.ruoli.includes(ruolo));

/** Lo sfondo vale solo se l'identificatore ha la forma giusta; il velo resta tra 0,2 e 0,95. */
function sfondoValido(r: Record<string, unknown>): { sfondoId?: string; velo?: number } {
  if (typeof r.sfondoId !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(r.sfondoId)) return {};
  const v = typeof r.velo === "number" && isFinite(r.velo) ? Math.min(0.95, Math.max(0.2, r.velo)) : 0.6;
  return { sfondoId: r.sfondoId, velo: Math.round(v * 100) / 100 };
}

/** Controlla e ripulisce quello che arriva dal salvataggio; null = nessuna scelta valida (grafica Classica). */
export function normalizzaScelte(raw: unknown, coloreDefault: string): ScelteSalvate | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const look = LOOKS.find((l) => l.id === r.look);
  if (!look) return null;
  const colore = typeof r.colore === "string" && esadecimaleValido(r.colore) ? r.colore : coloreDefault;
  return {
    versione: 2,
    look: look.id,
    colore: esadecimaleValido(colore) ? colore : "#3F4B2A",
    fontTitolo: haFont(r.fontTitolo, "titolo") ? (r.fontTitolo as string) : undefined,
    fontTesto: haFont(r.fontTesto, "testo") ? (r.fontTesto as string) : undefined,
    fontMano: haFont(r.fontMano, "mano") ? (r.fontMano as string) : undefined,
    risparmioInchiostro: r.risparmioInchiostro === true,
    ...sfondoValido(r),
    firma: typeof r.firma === "string" && r.firma.trim() ? r.firma.trim().slice(0, 60) : undefined,
  };
}

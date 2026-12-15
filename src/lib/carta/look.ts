// I "Look" della grafica (1.3.1): un protagonista per carta, pochi elementi, coppia di font già pronta.
// Sei Look: Aria e Notte (fase 1), Atelier, Bottega, Pop e Foto (fase 5).
import { cssFont, trovaFont } from "./font";
import { mescola, aRgb, rendiLeggibile, testoSu } from "./colori";

export type IdLook = "aria" | "notte" | "atelier" | "bottega" | "pop" | "foto";

export interface DefinizioneLook {
  id: IdLook;
  nome: string;
  descrizione: string;
  /** Colore di fondo della carta (serve a controllare il contrasto del colore scelto). */
  sfondo: string;
  coppia: { titolo: string; testo: string };
}

export const LOOKS: DefinizioneLook[] = [
  { id: "aria", nome: "Aria", descrizione: "Chiaro e leggero, molto spazio", sfondo: "#fbfaf7", coppia: { titolo: "montserrat", testo: "inter" } },
  { id: "notte", nome: "Notte", descrizione: "Scuro e deciso, valore in evidenza", sfondo: "#13151a", coppia: { titolo: "bebas", testo: "inter" } },
  { id: "atelier", nome: "Atelier", descrizione: "Elegante, con una cornice sottile", sfondo: "#f4eee3", coppia: { titolo: "playfair", testo: "montserrat" } },
  { id: "bottega", nome: "Bottega", descrizione: "Caldo e artigianale, come una carta antica", sfondo: "#e9dabd", coppia: { titolo: "dmserif", testo: "inter" } },
  { id: "pop", nome: "Pop", descrizione: "Tutto del colore della tua attività", sfondo: "#3f4b2a", coppia: { titolo: "montserrat", testo: "inter" } },
  { id: "foto", nome: "Foto", descrizione: "Sfondo fotografico con velo, per chi ama le immagini", sfondo: "#23301f", coppia: { titolo: "cormorant", testo: "montserrat" } },
];

export function trovaLook(id: string | undefined): DefinizioneLook {
  return LOOKS.find((l) => l.id === id) ?? LOOKS[0];
}

export interface ScelteGrafica {
  look: IdLook;
  /** Colore dell'attività (di norma estratto dal logo). */
  colore: string;
  fontTitolo?: string;
  fontTesto?: string;
  fontMano?: string;
  /** Versione chiara per stampare risparmiando inchiostro. */
  risparmioInchiostro?: boolean;
  /** Riga sotto il nome sul biglietto da visita (es. "di Maria Rossi"); se manca si usa lo slogan. */
  firma?: string;
  /** Sfondo scelto dalla Galleria AI (identificatore); se manca, nessuno sfondo. */
  sfondoId?: string;
  /** Indirizzo da cui leggere lo sfondo; se manca si usa quello pubblico di `sfondoId` (nell'editor si usa quello riservato). */
  sfondoUrl?: string;
  /** Quanto velo mettere sullo sfondo (0–1), calcolato quando si sceglie l'immagine per garantire la leggibilità. */
  velo?: number;
}

/** Colore del velo: lo stesso del fondo dello stile, così il testo resta leggibile. */
export function coloreVelo(s: ScelteGrafica): string {
  const c = coloriLook(s);
  return c.look.id === "foto" ? "#0f130d" : c.bg;
}

export function urlSfondo(s: ScelteGrafica): string | null {
  if (s.sfondoUrl) return s.sfondoUrl;
  return s.sfondoId ? `/api/carta-sfondo/${encodeURIComponent(s.sfondoId)}` : null;
}

/** Classe da aggiungere alla carta quando c'è uno sfondo (mai nella versione a risparmio di inchiostro). */
export function classeSfondo(s: ScelteGrafica): string {
  return urlSfondo(s) && !s.risparmioInchiostro ? " cg-sfondo" : "";
}

/** Sfondo di fondo su cui il colore dell'attività deve restare leggibile. */
function sfondoDiRiferimento(look: DefinizioneLook, colore: string): string {
  return look.id === "pop" ? colore : look.sfondo;
}

/** Colori del Look già calcolati (servono al generatore dell'immagine per l'email, che non usa il CSS). */
export function coloriLook(s: ScelteGrafica) {
  const look = trovaLook(s.look);
  const colore = s.colore;
  const sulColore = testoSu(colore);
  switch (look.id) {
    case "notte":
      return { look, bg: look.sfondo, fg: "#f2eee5", muted: "#a3a3a8", hero: rendiLeggibile(colore, look.sfondo), acc: rendiLeggibile(colore, look.sfondo), peso: 400, maiuscolo: true };
    case "atelier":
      return { look, bg: look.sfondo, fg: "#2b2521", muted: "#7a6f62", hero: rendiLeggibile(colore, look.sfondo), acc: rendiLeggibile(colore, look.sfondo), peso: 700, maiuscolo: false };
    case "bottega":
      return { look, bg: look.sfondo, fg: "#3a2c1a", muted: "#6b5a40", hero: rendiLeggibile(colore, look.sfondo, 4.5), acc: rendiLeggibile(colore, look.sfondo, 4.5), peso: 400, maiuscolo: true };
    case "pop":
      return { look, bg: colore, fg: sulColore, muted: mescola(sulColore, aRgb(colore), 0.3), hero: sulColore, acc: sulColore, peso: 800, maiuscolo: false };
    case "foto":
      return { look, bg: look.sfondo, fg: "#ffffff", muted: "#d8dcd4", hero: "#ffffff", acc: rendiLeggibile(colore, look.sfondo), peso: 700, maiuscolo: false };
    default:
      return { look, bg: look.sfondo, fg: "#1d1d1f", muted: "#6f6f75", hero: "#1d1d1f", acc: rendiLeggibile(colore, look.sfondo), peso: 300, maiuscolo: false };
  }
}

/** Variabili CSS che pilotano il disegno; il colore viene reso leggibile in automatico. */
export function variabiliCarta(s: ScelteGrafica): Record<string, string> {
  const look = trovaLook(s.look);
  const accento = look.id === "pop" ? s.colore : rendiLeggibile(s.colore, sfondoDiRiferimento(look, s.colore), look.id === "bottega" ? 4.5 : 3);
  const titolo = trovaFont(s.fontTitolo ?? look.coppia.titolo, "titolo");
  const testo = trovaFont(s.fontTesto ?? look.coppia.testo, "testo");
  const mano = trovaFont(s.fontMano, "mano");
  const url = urlSfondo(s);
  const conSfondo: Record<string, string> = url
    ? { "--cg-sfondo": `url("${url}")`, "--cg-velo-col": coloreVelo(s), "--cg-velo": String(Math.min(0.95, Math.max(0.2, s.velo ?? 0.6))) }
    : {};
  return {
    ...conSfondo,
    "--cg-acc": accento,
    "--cg-on-acc": testoSu(accento),
    "--cg-brand": s.colore,
    "--cg-on-brand": testoSu(s.colore),
    "--cg-brand-scuro": mescola(s.colore, [0, 0, 0], 0.45),
    "--cg-acc-scuro": rendiLeggibile(s.colore, "#ffffff", 4.5),
    "--cg-f-titolo": cssFont(titolo),
    "--cg-f-testo": cssFont(testo),
    "--cg-f-mano": cssFont(mano),
  };
}

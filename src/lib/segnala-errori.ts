/**
 * Segnalazione degli errori al Core Taaaac (1.2.1).
 *
 * - SPENTA di default: parte solo se SEGNALA_ERRORI_AL_CORE=on (si accende prima sulle demo).
 * - Prima di uscire dal modulo ogni testo viene MASCHERATO (email, telefoni, codici, valori tra virgolette,
 *   dati dentro gli errori del database). Non viaggiano mai corpi delle richieste, cookie, intestazioni,
 *   parametri dell'indirizzo o contenuto del database.
 * - Non blocca mai il sito: timeout breve, nessuna eccezione, massimo qualche segnalazione al minuto.
 * File identico nei 6 moduli (src/lib/segnala-errori.ts).
 */
import { createHash } from "crypto";

export interface ErroreMascherato {
  module: string;
  context: string;
  errorMessage: string;
  stack?: string;
  statusCode: number;
  tenantDomain: string;
  versione: string;
  ambiente: "demo" | "cliente";
  impronta: string;
  conteggio: number;
}

const MAX_MESSAGGIO = 500;
const MAX_RIGHE_STACK = 6;

/** Toglie dal testo tutto ciò che può identificare una persona o un accesso. */
export function mascheraTesto(input: unknown, maxLen = MAX_MESSAGGIO): string {
  let s = typeof input === "string" ? input : input instanceof Error ? input.message : String(input ?? "");

  // Errori del database: tengono solo la riga del problema, mai il blocco con i dati
  if (/Invalid `prisma\./.test(s)) {
    const prima = s.match(/Invalid `prisma\.[^`]+`[^\n]*/)?.[0] ?? "Errore database";
    const righe = s.split("\n").map((r) => r.trim()).filter(Boolean);
    const ultima = righe[righe.length - 1] ?? "";
    s = ultima && ultima !== prima ? `${prima} — ${ultima}` : prima;
  }

  s = s
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 <token>")
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g, "<token>") // JWT
    .replace(/[A-Za-z]:\\(?:Users|home)\\[^\\)]+/g, "<home>") // cartella personale (Windows, anche con spazi)
    .replace(/\/(?:Users|home)\/[^/\s)]+/g, "<home>") // cartella personale (Linux/Mac)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/https?:\/\/[^\s"'<>)]+/g, (u) => {
      try {
        const x = new URL(u);
        return `${x.origin}${x.pathname}`; // niente parametri dell'indirizzo
      } catch {
        return "<url>";
      }
    })
    .replace(/"[^"\n]{1,200}"/g, (m) => (/[\s@]/.test(m) ? '"<testo>"' : m)) // valori tra virgolette con spazi
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "<num>") // telefoni e numeri lunghi
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, "<id>"); // token, cuid, hash

  s = s.replace(/\s+/g, " ").trim();
  return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
}

/** Stack ridotto: poche righe, percorsi accorciati, nessun dato. */
export function mascheraStack(stack: unknown): string | undefined {
  if (typeof stack !== "string" || !stack) return undefined;
  const righe = stack
    .split("\n")
    .map((r) => r.trim())
    .filter((r) => r.startsWith("at ") || r.includes("Error"))
    .slice(0, MAX_RIGHE_STACK)
    .map((r) =>
      mascheraTesto(
        r
          .replace(/\([A-Za-z]:\\[^)]*[\\/](src[\\/][^)]*)\)/g, "($1)")
          .replace(/\(?\/(?:app|var\/task|vercel)\/[^)]*?(\.next\/server\/[^)]*|src\/[^)]*)\)?/g, "($1)"),
        160
      )
    );
  return righe.length ? righe.join("\n") : undefined;
}

/** Indirizzo generico: i pezzi che sembrano codici o numeri diventano :id, niente parametri. */
export function percorsoGenerico(path: unknown): string {
  const p = String(path ?? "").split("?")[0].split("#")[0];
  return (
    p
      .split("/")
      .map((seg) => (/^(\d{2,}|[A-Za-z0-9_-]{16,}|[0-9a-f-]{20,})$/.test(seg) ? ":id" : seg))
      .join("/")
      .slice(0, 160) || "/"
  );
}

/** Impronta: stesso problema = stessa impronta (senza id, numeri e percorsi variabili). */
export function calcolaImpronta(modulo: string, messaggio: string, stack?: string): string {
  const norm = messaggio.replace(/<[a-z]+>/g, "").replace(/\d+/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  const primaRiga = (stack ?? "").split("\n").find((r) => r.startsWith("at ")) ?? "";
  return createHash("sha1").update(`${modulo}|${norm}|${primaRiga.replace(/\d+/g, "")}`).digest("hex").slice(0, 16);
}

// ---------------------------------------------------------------------------
// Invio al Core
// ---------------------------------------------------------------------------

const ultimiInvii = new Map<string, { quando: number; saltati: number }>();
let finestraInizio = 0;
let inviatiInFinestra = 0;
const PAUSA_STESSO_ERRORE_MS = 10 * 60 * 1000;
const MAX_AL_MINUTO = 10;

function attiva(): boolean {
  return process.env.SEGNALA_ERRORI_AL_CORE === "on";
}

function urlCore(): string {
  return (
    process.env.TAAAAC_INTERNAL_URL?.trim() ||
    process.env.TAAAAC_CORE_API_URL?.trim() ||
    process.env.TAAAAC_CORE_URL?.trim() ||
    "https://taaaac.eu"
  ).replace(/\/$/, "");
}

function dominio(): string {
  const d =
    process.env.TAAAAC_TENANT_DOMAIN?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim() ||
    "";
  return d.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

function ambiente(): "demo" | "cliente" {
  return process.env.VERCEL || process.env.IS_DEMO === "true" || process.env.NEXT_PUBLIC_IS_DEMO === "true"
    ? "demo"
    : "cliente";
}

/** Unica riga che cambia da un modulo all'altro. */
const NOME_MODULO = "TAVOLY";

function moduloNome(): string {
  return NOME_MODULO;
}

/** Prepara e invia una segnalazione. Non lancia mai errori. Restituisce true se è partita. */
export async function segnalaErrore(dati: {
  context: string;
  errore: unknown;
  statusCode?: number;
}): Promise<boolean> {
  try {
    if (!attiva()) return false;

    const modulo = moduloNome();
    const err = dati.errore as { message?: string; stack?: string } | undefined;
    const messaggio = mascheraTesto(err?.message ?? dati.errore);
    const stack = mascheraStack(err?.stack);
    const impronta = calcolaImpronta(modulo, messaggio, stack);

    const adesso = Date.now();
    if (adesso - finestraInizio > 60_000) {
      finestraInizio = adesso;
      inviatiInFinestra = 0;
    }
    const prec = ultimiInvii.get(impronta);
    if (prec && adesso - prec.quando < PAUSA_STESSO_ERRORE_MS) {
      prec.saltati += 1;
      return false;
    }
    if (inviatiInFinestra >= MAX_AL_MINUTO) return false;
    inviatiInFinestra += 1;

    const conteggio = (prec?.saltati ?? 0) + 1;
    ultimiInvii.set(impronta, { quando: adesso, saltati: 0 });
    if (ultimiInvii.size > 200) ultimiInvii.delete(ultimiInvii.keys().next().value as string);

    const corpo: ErroreMascherato = {
      module: modulo,
      context: mascheraTesto(dati.context, 200),
      errorMessage: messaggio,
      stack,
      statusCode: dati.statusCode ?? 500,
      tenantDomain: dominio(),
      versione: process.env.NEXT_PUBLIC_APP_VERSION || "?",
      ambiente: ambiente(),
      impronta,
      conteggio,
    };

    const res = await fetch(`${urlCore()}/api/internal/report-error`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-taaaac-key": process.env.SEGNALA_ERRORI_CHIAVE || process.env.TAAAAC_INTERNAL_KEY || "" },
      body: JSON.stringify(corpo),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false; // la segnalazione non deve mai creare un problema in più
  }
}

/** Collegamento a `onRequestError` di Next.js (src/instrumentation.ts). */
export async function segnalaErroreRichiesta(
  err: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routeType?: string }
): Promise<void> {
  await segnalaErrore({
    context: `${request?.method ?? "?"} ${context?.routePath || percorsoGenerico(request?.path)} (${context?.routeType ?? "?"})`,
    errore: err,
  });
}

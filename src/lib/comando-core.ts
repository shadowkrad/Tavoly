// Comandi che arrivano dal Core Taaaac (1.3.0): elenco e scollegamento dei dispositivi, recupero del titolare.
// Il gestionale non si fida di chi chiama: chiede al Core (indirizzo preso dall'ambiente, mai dalla richiesta)
// se il biglietto è suo, valido, mai usato e destinato proprio a questo sito.
export interface Comando {
  azione: string;
  dati: Record<string, string>;
}

export async function verificaComando(token: unknown): Promise<Comando | null> {
  const dominio = process.env.TAAAAC_TENANT_DOMAIN?.trim();
  // nelle demo non esiste nessun comando
  if (!dominio || process.env.VERCEL || process.env.IS_DEMO === "true") return null;
  if (typeof token !== "string" || token.length > 4000 || token.split(".").length !== 3) return null;
  const core = (process.env.TAAAAC_CORE_API_URL?.trim() || process.env.TAAAAC_CORE_URL?.trim() || "https://taaaac.eu").replace(/\/$/, "");
  try {
    const res = await fetch(`${core}/api/internal/comando/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, dominio }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const d = await res.json().catch(() => null);
    return res.ok && d?.valid === true ? { azione: String(d.azione), dati: d.dati || {} } : null;
  } catch {
    return null;
  }
}

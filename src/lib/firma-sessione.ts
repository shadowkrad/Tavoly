// Cookie di sessione FIRMATI (modulo 1.2.2).
// Prima il cookie dell'amministratore era un testo fisso ("authenticated"): chiunque poteva scriverselo da solo.
// Ora contiene una scadenza e una firma calcolata con la chiave segreta del gestionale: un cookie inventato non vale.
// Usa solo Web Crypto, quindi funziona sia nel server sia nel middleware.

const encoder = new TextEncoder();

function chiave(): string | null {
  const candidate = [
    process.env.AUTH_SECRET,
    process.env.NEXTAUTH_SECRET,
    process.env.JWT_SECRET,
    process.env.TAAAAC_INTERNAL_KEY,
    process.env.TAAAAC_INTERNAL_SECRET,
    process.env.SEGNALA_ERRORI_CHIAVE, // demo su Vercel
    process.env.TAAAAC_DEMO_KEY,
  ];
  const s = candidate.find((v) => typeof v === "string" && v.trim().length >= 16);
  if (s) return s.trim();
  // Solo in sviluppo locale; in produzione senza una chiave nessun cookie risulta valido.
  return process.env.NODE_ENV !== "production" ? "chiave-solo-per-sviluppo-locale" : null;
}

async function hmac(segreto: string, dati: string): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", encoder.encode(segreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, encoder.encode(dati)));
}

const toB64Url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Crea il valore del cookie per uno scopo (es. "tavoly-staff") valido per i giorni indicati. */
export async function creaCookieFirmato(scopo: string, giorni: number): Promise<string> {
  const segreto = chiave();
  if (!segreto) throw new Error("Chiave di sessione mancante (AUTH_SECRET / JWT_SECRET)");
  const scade = Date.now() + giorni * 24 * 60 * 60 * 1000;
  return `${scade}.${toB64Url(await hmac(segreto, `${scopo}:${scade}`))}`;
}

/** Vero solo se il cookie e' stato firmato da questo gestionale e non e' scaduto. */
export async function verificaCookieFirmato(scopo: string, valore: string | undefined | null): Promise<boolean> {
  try {
    if (!valore) return false;
    const segreto = chiave();
    if (!segreto) return false;
    const [scadeTxt, firma] = valore.split(".");
    const scade = Number(scadeTxt);
    if (!firma || !Number.isFinite(scade) || scade < Date.now()) return false;
    const attesa = toB64Url(await hmac(segreto, `${scopo}:${scade}`));
    if (attesa.length !== firma.length) return false;
    let diff = 0;
    for (let i = 0; i < attesa.length; i++) diff |= attesa.charCodeAt(i) ^ firma.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}

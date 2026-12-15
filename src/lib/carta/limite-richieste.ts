// Limite di richieste per le pagine pubbliche di buoni e tessere (1.3.1). Autonomo, uguale in tutti i gestionali:
// i moduli hanno ciascuno il proprio `rate-limit`, qui serve solo una finestra scorrevole in memoria.
import { NextResponse, type NextRequest } from "next/server";

const finestre = new Map<string, { inizio: number; n: number }>();

export function ipRichiesta(req: NextRequest): string {
  const inoltrato = req.headers.get("x-forwarded-for");
  return (inoltrato?.split(",")[0] || req.headers.get("x-real-ip") || "sconosciuto").trim();
}

/** true = si può procedere; false = troppe richieste. */
export function entroIlLimite(chiave: string, massimo: number, finestraMs: number): boolean {
  const ora = Date.now();
  if (finestre.size > 5000) for (const [k, v] of finestre) if (ora - v.inizio > finestraMs) finestre.delete(k);
  const f = finestre.get(chiave);
  if (!f || ora - f.inizio > finestraMs) {
    finestre.set(chiave, { inizio: ora, n: 1 });
    return true;
  }
  f.n++;
  return f.n <= massimo;
}

export function rispostaTroppeRichieste(): NextResponse {
  return NextResponse.json({ error: "Troppe richieste ricevute in un breve intervallo. Riprova più tardi." }, { status: 429, headers: { "Retry-After": "60" } });
}

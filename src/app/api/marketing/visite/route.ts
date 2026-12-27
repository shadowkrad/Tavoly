import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/auth";
import { resolveTenantDomain } from "@/lib/taaaac-client";

export const dynamic = "force-dynamic";

// Il Core legge i registri di accesso e la prima richiesta può richiedere diversi secondi:
// si tiene l'ultimo risultato per qualche minuto (e lo si mostra anche se il Core non risponde).
const CACHE_FRESCA_MS = 10 * 60 * 1000;
const CACHE_MASSIMA_MS = 6 * 60 * 60 * 1000;
const cacheVisite = new Map<string, { quando: number; dati: any }>();

function urlsCore(): string[] {
  return [
    process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000",
    process.env.TAAAAC_CORE_URL || "https://admin.taaaac.eu",
  ];
}

function dominioRichiesta(req: NextRequest): string {
  if (process.env.TAAAAC_TENANT_DOMAIN?.trim()) return process.env.TAAAAC_TENANT_DOMAIN.trim();
  if (process.env.TAAAAC_DOMAIN?.trim()) return process.env.TAAAAC_DOMAIN.trim();
  return resolveTenantDomain(req.headers.get("host"));
}

export async function GET(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ ok: false, error: "Non autorizzato" }, { status: 401 });
  }

  const giorni = [7, 30, 90].includes(Number(req.nextUrl.searchParams.get("giorni")))
    ? Number(req.nextUrl.searchParams.get("giorni"))
    : 30;
  const tenantDomain = dominioRichiesta(req);

  const chiave = `${tenantDomain}|${giorni}`;
  const inCache = cacheVisite.get(chiave);
  if (inCache && Date.now() - inCache.quando < CACHE_FRESCA_MS) {
    return NextResponse.json(inCache.dati);
  }

  for (const base of urlsCore()) {
    try {
      const url = `${base.replace(/\/$/, "")}/api/internal/visite?tenantDomain=${encodeURIComponent(tenantDomain)}&giorni=${giorni}`;
      const res = await fetch(url, {
        headers: { "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
        cache: "no-store",
        signal: AbortSignal.timeout(35000),
      });
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (data && typeof data === "object") {
        if (res.ok && (data as any).ok) cacheVisite.set(chiave, { quando: Date.now(), dati: data });
        return NextResponse.json(data, { status: res.ok ? 200 : res.status });
      }
    } catch (err: any) {
      // Il Core ha risposto troppo lentamente: inutile chiederlo di nuovo all'altro indirizzo
      if (err?.name === "TimeoutError" || err?.name === "AbortError") break;
    }
  }

  // Core non raggiungibile: meglio i numeri di poco fa che nessun numero
  if (inCache && Date.now() - inCache.quando < CACHE_MASSIMA_MS) {
    return NextResponse.json({ ...inCache.dati, datiNonAggiornati: true });
  }

  return NextResponse.json({
    ok: false,
    unavailable: true,
    message: "Statistiche visite temporaneamente non disponibili.",
  });
}

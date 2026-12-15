import { NextRequest, NextResponse } from "next/server";
import { aggiungiAllaGalleria } from "@/lib/galleria-ai";
import { isStaffAuthenticated } from "@/lib/auth";
import { resolveTenantDomain } from "@/lib/taaaac-client";

export const dynamic = "force-dynamic";

function urlsCore(): string[] {
  return [
    process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000",
    process.env.TAAAAC_CORE_URL || "https://admin.taaaac.eu",
  ];
}

function dominio(req: NextRequest): string {
  if (process.env.TAAAAC_TENANT_DOMAIN?.trim()) return process.env.TAAAAC_TENANT_DOMAIN.trim();
  if (process.env.TAAAAC_DOMAIN?.trim()) return process.env.TAAAAC_DOMAIN.trim();
  return resolveTenantDomain(req.headers.get("host"));
}

// Studio Grafico AI (1.2.0): inoltra al Core la richiesta in linguaggio naturale dell'esercente
// per generare testi, stile, colori, didascalia social e sfondo fotografico.
export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const richiesta = typeof body?.richiesta === "string" ? body.richiesta.trim().slice(0, 500) : "";
  if (!richiesta) {
    return NextResponse.json({ ok: false, code: "ERRORE", message: "Scrivi brevemente cosa vuoi promuovere." }, { status: 400 });
  }

  const payload = {
    tenantDomain: dominio(req),
    settore: typeof body?.settore === "string" ? body.settore : "ristorazione",
    richiesta,
    nomeAttivita: typeof body?.nomeAttivita === "string" ? body.nomeAttivita.slice(0, 60) : "",
    formato: ["1:1", "9:16", "3:4"].includes(body?.formato) ? body.formato : "1:1",
    modalita: ["COMPLETO", "SOLO_TESTI", "SOLO_SFONDO"].includes(body?.modalita) ? body.modalita : "COMPLETO",
    livello: ["RISPARMIO", "STANDARD", "PRO"].includes(body?.livello) ? body.livello : "STANDARD",
    stileFoto: ["EDITORIALE", "MINIMAL", "NEON", "ILLUSTRAZIONE"].includes(body?.stileFoto) ? body.stileFoto : "EDITORIALE",
  };

  let ultimoStatus = 0;
  for (const base of urlsCore()) {
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/api/internal/creative/generate-flyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(65000),
      });
      ultimoStatus = res.status;
      if (res.status === 401) {
        return NextResponse.json({
          ok: false,
          code: "CHIAVE_INTERNA",
          message: "Chiave interna TAAAAC_INTERNAL_KEY mancante o non allineata su questo ambiente.",
        });
      }
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (data && typeof data === "object") {
        return NextResponse.json(await aggiungiAllaGalleria(data, { richiesta, settore: payload.settore, formato: payload.formato, livello: payload.livello, stile: payload.stileFoto }));
      }
    } catch {}
  }

  if (ultimoStatus === 404) {
    return NextResponse.json({
      ok: false,
      code: "CORE_DA_AGGIORNARE",
      message: "Il server centrale Taaaac Core va aggiornato alla versione 1.2.2 per attivare la generazione da prompt.",
    });
  }

  return NextResponse.json({ ok: false, code: "ERRORE", message: "Il servizio grafico non risponde, riprova tra poco." });
}

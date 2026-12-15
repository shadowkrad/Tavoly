import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { resolveTenantDomain } from "@/lib/taaaac-client";
import { assicuraTabella, salvaCreazione, TIPI_GALLERIA } from "@/lib/galleria-ai";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
// Il Core aspetta Google al massimo 45 s: 55 s qui restano sotto il limite di 60 s della demo su Vercel.
export const maxDuration = 60;

function urlsCore(): string[] {
  return [process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000", process.env.TAAAAC_CORE_URL || "https://admin.taaaac.eu"];
}
function dominio(req: NextRequest): string {
  if (process.env.TAAAAC_TENANT_DOMAIN?.trim()) return process.env.TAAAAC_TENANT_DOMAIN.trim();
  if (process.env.TAAAAC_DOMAIN?.trim()) return process.env.TAAAAC_DOMAIN.trim();
  return resolveTenantDomain(req.headers.get("host"));
}

// Crea uno sfondo con l'AI per buono, tessera o biglietto e lo SALVA SUBITO nella Galleria AI (lato server),
// così se il telefono si chiude a metà il Lampo speso non va perso. Il browser riceve solo l'id.
export async function POST(req: NextRequest) {
  if (!(await auth())) return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const tema = typeof body?.tema === "string" ? body.tema.trim().slice(0, 300) : "";
  const tipoCarta = TIPI_GALLERIA.filter((t) => t !== "LOCANDINA").includes(body?.tipoCarta) ? body.tipoCarta : "COORDINATO";
  const richiestaId = typeof body?.richiestaId === "string" && /^[\w-]{8,64}$/.test(body.richiestaId) ? body.richiestaId : undefined;
  if (!tema) return NextResponse.json({ ok: false, code: "ERRORE", message: "Descrivi in poche parole lo sfondo che vuoi." }, { status: 400 });

  // Stessa richiesta già salvata (doppio tocco, ricarica): nessuna nuova chiamata, nessun nuovo Lampo.
  if (richiestaId) {
    await assicuraTabella();
    const gia = await prisma.creazioneAi.findUnique({ where: { richiestaId }, select: { id: true } });
    if (gia) return NextResponse.json({ ok: true, id: gia.id, giaPresente: true });
  }

  const settore = typeof body?.settore === "string" ? body.settore : "estetica";
  const stileFoto = ["EDITORIALE", "MINIMAL", "NEON", "ILLUSTRAZIONE"].includes(body?.stileFoto) ? body.stileFoto : "MINIMAL";
  const livello = body?.livello === "PRO" ? "PRO" : "STANDARD";
  const payload = { tenantDomain: dominio(req), settore, tema, tipoCarta, stileFoto, livello, colore: typeof body?.colore === "string" ? body.colore : undefined };

  let ultimoStatus = 0;
  for (const base of urlsCore()) {
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/api/internal/creative/generate-card-background`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(55000),
      });
      ultimoStatus = res.status;
      if (res.status === 401) {
        return NextResponse.json({ ok: false, code: "CHIAVE_INTERNA", message: "Chiave interna TAAAAC_INTERNAL_KEY mancante o non allineata su questo ambiente." });
      }
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (!data || typeof data !== "object") continue;
      if (!data.ok || !data.dataBase64) return NextResponse.json({ ...data, dataBase64: undefined });

      const salvato = await salvaCreazione({
        dataBase64: data.dataBase64,
        tipo: tipoCarta,
        formato: data.formato || "3:2",
        richiesta: tema,
        settore,
        stile: stileFoto,
        livello,
        costoLampi: Number(data.costo) || 1,
        richiestaId,
      });
      const comune = { lampi: data.lampi, restanti: data.restanti, costo: data.costo };
      if (salvato.ok) {
        return NextResponse.json({ ok: true, id: salvato.voce.id, voce: salvato.voce, tolte: salvato.tolte, ...comune });
      }
      // Il Lampo è già speso: l'immagine non va persa, la restituiamo comunque e segnaliamo il problema.
      console.error("[galleria-ai] salvataggio non riuscito:", salvato.messaggio);
      return NextResponse.json({
        ok: true,
        id: null,
        nonSalvata: true,
        mime: data.mime,
        dataBase64: data.dataBase64,
        message: `Lo sfondo è pronto ma non è stato salvato in galleria: ${salvato.messaggio}`,
        ...comune,
      });
    } catch {}
  }

  if (ultimoStatus === 404) {
    return NextResponse.json({ ok: false, code: "CORE_DA_AGGIORNARE", message: "Il server centrale Taaaac Core va aggiornato alla 1.3.1 per creare sfondi per le carte." });
  }
  return NextResponse.json({ ok: false, code: "ERRORE", message: "Il servizio grafico non risponde, riprova tra poco. Controlla i Lampi rimasti: se non è arrivato nulla in galleria, ricarica la pagina prima di riprovare." });
}

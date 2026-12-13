// Schermo in cucina: ogni azione controlla da sé il codice, il dispositivo o la firma dello sblocco.
import { NextRequest, NextResponse } from "next/server";
import { collaboratoreCorrente } from "@/lib/collaboratori";
import { collegaMonitor, monitorDiQuestoDispositivo, opzioniProtezione, opzioniSblocco, proteggi, sblocca } from "@/lib/monitor";

export const dynamic = "force-dynamic";
const no = (errore: string, stato = 401) => NextResponse.json({ error: errore }, { status: stato });

export async function GET() {
  const m = await monitorDiQuestoDispositivo();
  return NextResponse.json({
    aperto: (await collaboratoreCorrente())?.ruolo === "CUCINA",
    sblocco: Boolean(m?.credentialId),
    nome: m?.nome || null,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  try {
    if (body.azione === "collega") {
      const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "locale";
      const esito = await collegaMonitor(String(body.codice || ""), ip);
      if (esito === "bloccato") return no("Troppi tentativi: riprova tra 15 minuti.", 429);
      if (esito === "errato") return no("Codice non valido o scaduto: fanne generare uno nuovo al titolare.");
      return NextResponse.json({ success: true });
    }
    if (body.azione === "opzioni-protezione" || body.azione === "opzioni-sblocco") {
      const opzioni = body.azione === "opzioni-protezione" ? await opzioniProtezione(req) : await opzioniSblocco(req);
      return opzioni ? NextResponse.json(opzioni) : no("Dispositivo non collegato.");
    }
    if (body.azione === "proteggi") return (await proteggi(req, body.risposta)) ? NextResponse.json({ success: true }) : no("Protezione non riuscita.");
    if (body.azione === "sblocca") return (await sblocca(req, body.risposta)) ? NextResponse.json({ success: true }) : no("Sblocco non riuscito.");
    return no("Richiesta non valida.", 400);
  } catch (err) {
    console.error("Errore monitor cucina:", err);
    return no("Operazione non riuscita.", 400);
  }
}

// Pubblica: vale solo il link firmato arrivato all'email della persona.
import { NextRequest, NextResponse } from "next/server";
import { conferma, tesseraAttiva } from "@/lib/richiesta-tessera";

export async function POST(req: NextRequest) {
  if (!(await tesseraAttiva())) return NextResponse.json({ error: "Tessera non disponibile." }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const esito = await conferma(String(body.t || ""));
  if (esito === "scaduta") return NextResponse.json({ error: "Il link non è valido o è scaduto: rifai la richiesta." }, { status: 401 });
  if (esito === "esistente") return NextResponse.json({ error: "Questi dati risultano già su una tessera attiva: chiedi al negozio di aggiornarli." }, { status: 409 });
  return NextResponse.json(esito);
}

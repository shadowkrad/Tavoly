import { NextRequest, NextResponse } from "next/server";
import { verificaComando } from "@/lib/comando-core";
import { eseguiComando } from "@/lib/accessi-core";

export const dynamic = "force-dynamic";

// Aperta per forza (la chiama il Core): l'autorizzazione è il biglietto monouso, controllato con il Core.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const comando = await verificaComando(body?.token);
  if (!comando) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const esito = await eseguiComando(comando.azione, comando.dati);
    return esito ? NextResponse.json(esito) : NextResponse.json({ error: "Elemento non trovato" }, { status: 404 });
  } catch (e) {
    console.error("[comando-core]", e);
    return NextResponse.json({ error: "Errore del gestionale" }, { status: 500 });
  }
}

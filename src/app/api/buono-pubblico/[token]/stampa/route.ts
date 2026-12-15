import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { statoEffettivo } from "@/lib/buoni";
import { DESCRIZIONE_FORMATI } from "@/lib/carta/formati-stampa";
import { entroIlLimite, ipRichiesta, rispostaTroppeRichieste } from "@/lib/carta/limite-richieste";

type Ctx = { params: Promise<{ token: string }> };

const schema = z.object({ formato: z.enum(Object.keys(DESCRIZIONE_FORMATI) as [string, ...string[]]), scrittePersonalizzate: z.boolean().optional() });

/**
 * Registra una stampa fatta dalla pagina del buono (link privato): serve quando si cambia formato
 * dopo l'apertura. Scrive solo un movimento a importo zero, non cambia il buono.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  if (!entroIlLimite(`buono-stampa:${ipRichiesta(req)}`, 20, 10 * 60 * 1000)) return rispostaTroppeRichieste();
  const { token } = await params;
  if (!token || token.length < 16) return NextResponse.json({ error: "Buono non trovato" }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dati non validi" }, { status: 400 });

  const b = await prisma.giftCard.findUnique({ where: { tokenPubblico: token } });
  if (!b) return NextResponse.json({ error: "Buono non trovato" }, { status: 404 });
  if (statoEffettivo(b) !== "ATTIVA") return NextResponse.json({ error: "Buono non più valido" }, { status: 400 });

  const gia = await prisma.movimentoGiftCard.count({ where: { giftCardId: b.id, tipo: { in: ["STAMPA", "RISTAMPA"] } } });
  await prisma.movimentoGiftCard.create({
    data: {
      giftCardId: b.id,
      tipo: gia > 0 ? "RISTAMPA" : "STAMPA",
      importo: 0,
      saldoDopo: b.saldoResiduo,
      operatore: null,
      note: `${gia > 0 ? "Ristampa" : "Stampa"} ${DESCRIZIONE_FORMATI[parsed.data.formato]} dalla pagina del buono${parsed.data.scrittePersonalizzate ? " (scritte modificate per la stampa)" : ""}, con lo stesso codice`,
    },
  });
  return NextResponse.json({ success: true });
}

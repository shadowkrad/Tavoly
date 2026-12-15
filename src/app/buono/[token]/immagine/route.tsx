import { NextRequest, NextResponse } from "next/server";
import { caricaBuonoPubblico, origineDaRichiesta } from "@/lib/buono-pubblico";
import { datiBuonoCarta } from "@/lib/carta/dati-buono";
import { immagineBuono } from "@/lib/carta/immagine-buono";
import { entroIlLimite, ipRichiesta, rispostaTroppeRichieste } from "@/lib/carta/limite-richieste";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** Immagine del buono (PNG) nel nuovo stile, per l'email e per scaricarlo. Si arriva solo con il link privato. */
export async function GET(req: NextRequest, { params }: Ctx) {
  if (!entroIlLimite(`buono-immagine:${ipRichiesta(req)}`, 60, 10 * 60 * 1000)) return rispostaTroppeRichieste();
  const { token } = await params;
  const b = await caricaBuonoPubblico(token);
  if (!b || !b.graficaV2) return new NextResponse("Non trovato", { status: 404 });
  try {
    const img = await immagineBuono(datiBuonoCarta(b), b.graficaV2, await origineDaRichiesta());
    img.headers.set("Cache-Control", "public, max-age=300");
    return img;
  } catch (e) {
    console.error("Errore immagine buono:", e);
    return new NextResponse("Immagine non disponibile", { status: 500 });
  }
}

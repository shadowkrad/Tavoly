// Pubblica (modulo del sito): limiti di richieste e campo trappola contro i programmi automatici.
import { NextRequest, NextResponse } from "next/server";
import { leggiDati, oltreIlLimite, richiedi, tesseraAttiva } from "@/lib/richiesta-tessera";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ attiva: await tesseraAttiva() });
}

export async function POST(req: NextRequest) {
  if (!(await tesseraAttiva())) return NextResponse.json({ error: "Tessera non disponibile." }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  if (body.sito) return NextResponse.json({ esito: "inviata" }); // campo trappola: lo compilano solo i programmi
  const dati = leggiDati(body);
  if (!dati || body.privacy !== true) {
    return NextResponse.json({ error: "Compila nome, cognome, email e telefono e accetta l'informativa." }, { status: 400 });
  }
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "locale";
  if (oltreIlLimite(`ip:${ip}`, 5, 1) || oltreIlLimite(`email:${dati.email}`, 3, 24) || oltreIlLimite("tutte", 200, 24)) {
    return NextResponse.json({ error: "Troppe richieste: riprova più tardi o chiedi in negozio." }, { status: 429 });
  }
  const esito = await richiedi(dati);
  if (esito === "errore") return NextResponse.json({ error: "Non riusciamo a inviare l'email adesso: riprova più tardi." }, { status: 502 });
  return NextResponse.json({ esito });
}

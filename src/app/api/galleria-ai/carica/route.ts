import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { salvaCreazione } from "@/lib/galleria-ai";

export const dynamic = "force-dynamic";

// Una foto dell'esercente (già ridotta dal telefono) entra nella stessa galleria delle creazioni AI. Non costa Lampi.
export async function POST(req: NextRequest) {
  if (!(await auth())) return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const b64 = typeof body?.dataBase64 === "string" ? body.dataBase64.replace(/^data:[^,]+,/, "") : "";
  if (!b64 || b64.length > 6_000_000) return NextResponse.json({ ok: false, message: "Immagine mancante o troppo pesante." }, { status: 400 });
  const r = await salvaCreazione({ dataBase64: b64, tipo: "COORDINATO", formato: "foto", richiesta: "Foto caricata", livello: "CARICATA", costoLampi: 0 });
  if (!r.ok) return NextResponse.json({ ok: false, message: r.messaggio }, { status: 400 });
  return NextResponse.json({ ok: true, id: r.voce.id, voce: r.voce, tolte: r.tolte });
}

import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { leggiScelteCarta, salvaScelteCarta } from "@/lib/carta/scelte-server";

// Scelte del nuovo stile grafico (1.3.1). Solo per chi è entrato nel gestionale.
export async function GET() {
  if (!(await auth())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  return NextResponse.json({ scelte: await leggiScelteCarta() });
}

export async function PUT(req: NextRequest) {
  if (!(await auth())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const body = await req.json();
    return NextResponse.json({ success: true, scelte: await salvaScelteCarta(body?.scelte ?? null) });
  } catch (err) {
    console.error("Errore PUT /api/carta-grafica/stile:", err);
    return NextResponse.json({ error: "Errore salvataggio stile" }, { status: 500 });
  }
}

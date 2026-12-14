// Solo il titolare.
import { NextRequest, NextResponse } from "next/server";
import { rigenera } from "@/lib/richiesta-tessera";
import { isStaffAuthenticated } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const esito = await rigenera(String(body.id || ""));
  if (!esito) return NextResponse.json({ error: "Cliente non trovato" }, { status: 404 });
  return NextResponse.json(esito);
}

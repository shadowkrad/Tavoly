import { NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { elencoGalleria, LIMITI_GALLERIA } from "@/lib/galleria-ai";

export const dynamic = "force-dynamic";

// Elenco della Galleria AI (solo dati, mai le immagini intere) con i numeri dei limiti.
export async function GET() {
  if (!(await auth())) return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  const e = await elencoGalleria();
  return NextResponse.json({ ok: true, ...e, limiti: { creazioni: LIMITI_GALLERIA.creazioni, byte: LIMITI_GALLERIA.byteTotali, preferite: LIMITI_GALLERIA.preferite } });
}

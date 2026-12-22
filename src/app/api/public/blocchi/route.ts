import { NextRequest, NextResponse } from "next/server";
import { elencaBlocchi } from "@/lib/blocchi-orario";

export const dynamic = "force-dynamic";

/** Fasce orarie bloccate di un giorno, per nascondere gli orari non prenotabili. Pubblico: non rivela il motivo. */
export async function GET(req: NextRequest) {
  const data = new URL(req.url).searchParams.get("data") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return NextResponse.json({ blocchi: [] });
  try {
    const blocchi = await elencaBlocchi(data, data);
    return NextResponse.json({
      blocchi: blocchi.map((b) => ({ oraInizio: b.oraInizio, oraFine: b.oraFine, operatoreId: b.operatoreId })),
    });
  } catch {
    return NextResponse.json({ blocchi: [] });
  }
}

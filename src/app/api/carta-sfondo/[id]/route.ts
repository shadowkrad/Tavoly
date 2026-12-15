import { NextRequest, NextResponse } from "next/server";
import { leggiScelteCarta } from "@/lib/carta/scelte-server";
import { leggiImmagine } from "@/lib/galleria-ai";

export const dynamic = "force-dynamic";

// Lettura pubblica dello sfondo di buoni, tessere e biglietti: serve SOLO l'immagine che l'esercente
// ha scelto adesso come sfondo (qualunque altra creazione della galleria resta privata).
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scelte = await leggiScelteCarta();
  if (!scelte?.sfondoId || scelte.sfondoId !== id) return new NextResponse("Non trovata", { status: 404 });
  const r = await leggiImmagine(id, false);
  if (!r) return new NextResponse("Non trovata", { status: 404 });
  return new NextResponse(new Uint8Array(r.dati), { headers: { "Content-Type": r.mime, "Cache-Control": "public, max-age=3600" } });
}

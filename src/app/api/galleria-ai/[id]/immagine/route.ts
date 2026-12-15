import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { leggiImmagine } from "@/lib/galleria-ai";

export const dynamic = "force-dynamic";

// Immagine (o miniatura con ?mini=1) di una creazione, solo per chi è dentro al gestionale.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await auth())) return new NextResponse("Non autorizzato", { status: 401 });
  const { id } = await params;
  const r = await leggiImmagine(id, req.nextUrl.searchParams.get("mini") === "1");
  if (!r) return new NextResponse("Non trovata", { status: 404 });
  const scarica = req.nextUrl.searchParams.get("scarica") === "1";
  return new NextResponse(new Uint8Array(r.dati), {
    headers: {
      "Content-Type": r.mime,
      "Cache-Control": "private, max-age=86400, immutable",
      ...(scarica ? { "Content-Disposition": `attachment; filename="creazione-${id.slice(-6)}.${r.mime === "image/webp" ? "webp" : "png"}"` } : {}),
    },
  });
}

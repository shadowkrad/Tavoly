import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated as auth } from "@/lib/auth";
import { leggiScelteCarta, salvaScelteCarta } from "@/lib/carta/scelte-server";
import { eliminaCreazione, impostaPreferita } from "@/lib/galleria-ai";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await auth())) return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (typeof body?.preferita !== "boolean") return NextResponse.json({ ok: false, message: "Richiesta non valida" }, { status: 400 });
  const r = await impostaPreferita(id, body.preferita);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await auth())) return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  const { id } = await params;
  // Se era lo sfondo in uso, lo stile torna senza immagine: buoni e tessere restano leggibili e belli.
  const scelte = await leggiScelteCarta();
  if (scelte?.sfondoId === id) await salvaScelteCarta({ ...scelte, sfondoId: undefined, velo: undefined });
  const ok = await eliminaCreazione(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}

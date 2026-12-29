import { NextRequest, NextResponse } from "next/server";
import { puoOperare } from "@/lib/accesso";
import { creaBlocchi, aggiornaBlocco, eliminaBlocco, elencaBlocchi, dataLocale } from "@/lib/blocchi-orario";

export const dynamic = "force-dynamic";

/** Blocchi orario (1.3.3): elenco, creazione ed eliminazione. Solo per chi gestisce l'attività. */
export async function GET(req: NextRequest) {
  if (!(await puoOperare())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const oggi = dataLocale(new Date());
  const da = searchParams.get("da") || oggi;
  const fra60 = new Date();
  fra60.setDate(fra60.getDate() + 60);
  const a = searchParams.get("a") || dataLocale(fra60);
  try {
    return NextResponse.json({ blocchi: await elencaBlocchi(da, a) });
  } catch {
    return NextResponse.json({ blocchi: [] });
  }
}

export async function POST(req: NextRequest) {
  if (!(await puoOperare())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const body = await req.json();
    const r = await creaBlocchi({
      dataInizio: String(body?.dataInizio || ""),
      dataFine: body?.dataFine ? String(body.dataFine) : null,
      oraInizio: body?.oraInizio ? String(body.oraInizio) : null,
      oraFine: body?.oraFine ? String(body.oraFine) : null,
      motivo: body?.motivo ? String(body.motivo) : null,
      operatoreId: body?.operatoreId ? String(body.operatoreId) : null,
    });
    if (!r.ok) return NextResponse.json({ error: r.errore }, { status: 400 });
    return NextResponse.json({ success: true, creati: r.creati });
  } catch {
    return NextResponse.json({ error: "Impossibile salvare il blocco" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await puoOperare())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) return NextResponse.json({ error: "Manca l'identificativo" }, { status: 400 });
    const r = await aggiornaBlocco(id, {
      data: String(body?.data || ""),
      oraInizio: body?.oraInizio ? String(body.oraInizio) : null,
      oraFine: body?.oraFine ? String(body.oraFine) : null,
      motivo: body?.motivo ? String(body.motivo) : null,
      operatoreId: body?.operatoreId ? String(body.operatoreId) : null,
    });
    if (!r.ok) return NextResponse.json({ error: r.errore }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Impossibile salvare il blocco" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await puoOperare())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Manca l'identificativo" }, { status: 400 });
  try {
    await eliminaBlocco(id);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Impossibile eliminare" }, { status: 500 });
  }
}

// Gestione dei collaboratori: SOLO il titolare.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/auth";
import { creaInvito, scollega, RUOLI } from "@/lib/collaboratori";

export const dynamic = "force-dynamic";
const vietato = () => NextResponse.json({ error: "Non autorizzato" }, { status: 401 });

function collegamento(req: NextRequest, token: string) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}/invito?c=${token}`;
}

export async function GET() {
  if (!(await isStaffAuthenticated())) return vietato();
  const elenco = await prisma.collaboratore.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({
    collaboratori: elenco.map((c) => ({
      id: c.id,
      nome: c.nome,
      email: c.email,
      ruolo: c.ruolo,
      ultimoAccesso: c.ultimoAccesso,
      stato: !c.attivo ? "scollegato" : c.passwordHash ? "attivo" : "invitato",
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return vietato();
  const body = await req.json().catch(() => ({}));

  if (body.azione === "invito" || body.azione === "scollega" || body.azione === "elimina") {
    const c = await prisma.collaboratore.findUnique({ where: { id: String(body.id || "") } });
    if (!c) return NextResponse.json({ error: "Collaboratore non trovato" }, { status: 404 });
    if (body.azione === "invito") return NextResponse.json({ link: collegamento(req, await creaInvito(c.id)) });
    if (body.azione === "scollega") await scollega(c.id);
    else await prisma.collaboratore.delete({ where: { id: c.id } });
    return NextResponse.json({ success: true });
  }

  const nome = String(body.nome || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const ruolo = RUOLI.includes(body.ruolo) ? String(body.ruolo) : "COLLABORATORE";
  if (!nome || !/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Scrivi il nome e un indirizzo email valido." }, { status: 400 });
  }
  if (await prisma.collaboratore.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "C'è già un collaboratore con questa email." }, { status: 409 });
  }
  const nuovo = await prisma.collaboratore.create({ data: { nome, email, ruolo } });
  return NextResponse.json({ link: collegamento(req, await creaInvito(nuovo.id)) });
}

// Gestione dei collaboratori: SOLO il titolare.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/auth";
import { creaInvito, scollega } from "@/lib/collaboratori";
import { creaCodiceMonitor } from "@/lib/monitor";

export const dynamic = "force-dynamic";
const vietato = () => NextResponse.json({ error: "Non autorizzato" }, { status: 401 });

function collegamento(req: NextRequest, percorso: string) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}${percorso}`;
}

/** Persona: link di invito. Monitor di cucina: codice da scrivere sullo schermo. */
async function nuovoAccesso(req: NextRequest, c: { id: string; ruolo: string }) {
  if (c.ruolo !== "CUCINA") return { link: collegamento(req, `/invito?c=${await creaInvito(c.id)}`) };
  return { codice: await creaCodiceMonitor(c.id), indirizzo: collegamento(req, "/monitor") };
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
      protetto: Boolean(c.credentialId),
      stato: !c.attivo ? "scollegato" : c.passwordHash || c.collegatoIl ? "attivo" : "invitato",
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return vietato();
  const body = await req.json().catch(() => ({}));

  if (body.azione === "invito" || body.azione === "scollega" || body.azione === "elimina") {
    const c = await prisma.collaboratore.findUnique({ where: { id: String(body.id || "") } });
    if (!c) return NextResponse.json({ error: "Collaboratore non trovato" }, { status: 404 });
    if (body.azione === "invito") return NextResponse.json(await nuovoAccesso(req, c));
    if (body.azione === "scollega") await scollega(c.id);
    else await prisma.collaboratore.delete({ where: { id: c.id } });
    return NextResponse.json({ success: true });
  }

  const nome = String(body.nome || "").trim();
  if (body.azione === "monitor") {
    if (!nome) return NextResponse.json({ error: "Dai un nome allo schermo (es. Cucina)." }, { status: 400 });
    const schermo = await prisma.collaboratore.create({ data: { nome, ruolo: "CUCINA" } });
    return NextResponse.json(await nuovoAccesso(req, schermo));
  }
  const email = String(body.email || "").trim().toLowerCase();
  if (!nome || !/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Scrivi il nome e un indirizzo email valido." }, { status: 400 });
  }
  if (await prisma.collaboratore.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "C'è già un collaboratore con questa email." }, { status: 409 });
  }
  const nuovo = await prisma.collaboratore.create({ data: { nome, email } });
  return NextResponse.json(await nuovoAccesso(req, nuovo));
}

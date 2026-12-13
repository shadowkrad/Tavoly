// Accesso del collaboratore: pubblico, con limite ai tentativi.
import { NextRequest, NextResponse } from "next/server";
import { accediCollaboratore, accettaInvito } from "@/lib/collaboratori";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const password = String(body.password || "");

  // Primo accesso dal link di invito: si sceglie la password
  if (body.invito) {
    if (password.length < 8) return NextResponse.json({ error: "La password deve avere almeno 8 caratteri." }, { status: 400 });
    const c = await accettaInvito(String(body.invito), password);
    if (!c) return NextResponse.json({ error: "Invito non valido o scaduto: chiedine uno nuovo al titolare." }, { status: 401 });
    return NextResponse.json({ success: true, cucina: c.ruolo === "CUCINA" });
  }

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "locale";
  const esito = await accediCollaboratore(String(body.email || "").trim().toLowerCase(), password, ip);
  if (esito === "bloccato") return NextResponse.json({ error: "Troppi tentativi: riprova tra 15 minuti." }, { status: 429 });
  if (esito === "errato") return NextResponse.json({ error: "Email o password errati, oppure accesso scollegato dal titolare." }, { status: 401 });
  return NextResponse.json({ success: true, cucina: esito === "ok-cucina" });
}

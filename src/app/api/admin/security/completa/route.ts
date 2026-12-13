import { NextResponse } from "next/server";
import { haSessioneConfigurazione, isStaffAuthenticated, setStaffSession } from "@/lib/auth";
import { statoSecondoFattore } from "@/lib/secondo-fattore";

export const dynamic = "force-dynamic";

/** Stato della configurazione. */
export async function GET() {
  const completo = await isStaffAuthenticated();
  if (!completo && !(await haSessioneConfigurazione())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  return NextResponse.json(await statoSecondoFattore());
}

/** Dalla sessione limitata alla sessione completa: solo se il secondo fattore è stato davvero configurato. */
export async function POST() {
  if (!(await haSessioneConfigurazione())) return NextResponse.json({ error: "Sessione scaduta: accedi di nuovo." }, { status: 401 });
  const stato = await statoSecondoFattore();
  if (!stato.codice && !stato.passkey) return NextResponse.json({ error: "Configura prima la passkey o il codice dell'app." }, { status: 409 });
  await setStaffSession();
  return NextResponse.json({ success: true });
}

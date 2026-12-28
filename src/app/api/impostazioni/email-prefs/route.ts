import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/auth";
import { TIPI_EMAIL, leggiPreferenzeEmail, salvaPreferenzeEmail } from "@/lib/email-prefs";

export async function GET() {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  return NextResponse.json({ tipi: TIPI_EMAIL, prefs: await leggiPreferenzeEmail() });
}

export async function PUT(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    const b = await req.json();
    return NextResponse.json({ ok: true, prefs: await salvaPreferenzeEmail(b || {}) });
  } catch {
    return NextResponse.json({ ok: false, error: "Non sono riuscito a salvare." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CHIAVI_EMAIL, leggiImpostazioniEmail } from "@/lib/email-impostazioni";

// Le password e le chiavi non escono mai da qui: si dice solo se sono salvate.
export async function GET() {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }
  const i = await leggiImpostazioniEmail();
  return NextResponse.json({
    provider: i.provider,
    smtpHost: i.smtpHost,
    smtpPort: i.smtpPort,
    smtpUser: i.smtpUser,
    smtpFrom: i.smtpFrom,
    hasSmtpPassword: i.smtpPassword.length > 0,
    hasResendApiKey: i.resendApiKey.length > 0,
    resendApiKeyMasked: i.resendApiKey ? `${i.resendApiKey.slice(0, 6)}••••••••${i.resendApiKey.slice(-4)}` : "",
  });
}

async function salva(key: string, value: string) {
  await prisma.localSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function PUT(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }
  try {
    const b = await req.json();
    const provider = b.provider === "SMTP" || b.provider === "RESEND" ? b.provider : "TAAAAC";
    await salva(CHIAVI_EMAIL.provider, provider);
    await salva(CHIAVI_EMAIL.smtpHost, String(b.smtpHost || "").trim());
    const porta = parseInt(String(b.smtpPort || "587"), 10);
    await salva(CHIAVI_EMAIL.smtpPort, String(Number.isFinite(porta) && porta > 0 && porta < 65536 ? porta : 587));
    await salva(CHIAVI_EMAIL.smtpUser, String(b.smtpUser || "").trim());
    await salva(CHIAVI_EMAIL.smtpFrom, String(b.smtpFrom || "").trim());
    // password e chiave: se il campo resta vuoto (o mascherato) non si sovrascrive quella già salvata
    const pw = String(b.smtpPassword || "").trim();
    if (pw && !pw.includes("••••")) await salva(CHIAVI_EMAIL.smtpPassword, pw);
    const chiave = String(b.resendApiKey || "").trim();
    if (chiave && !chiave.includes("••••")) await salva(CHIAVI_EMAIL.resendApiKey, chiave);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Errore nel salvataggio" }, { status: 500 });
  }
}

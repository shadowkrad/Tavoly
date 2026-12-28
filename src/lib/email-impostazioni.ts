import { prisma } from "@/lib/prisma";

/**
 * Come partono le email ai clienti.
 * AUTOMATICO = dal sistema Taaaac (predefinito, nessuna configurazione).
 * Le scelte sono salvate nelle impostazioni locali: nessuna modifica al database.
 */
export type ModoInvioEmail = "TAAAAC" | "SMTP" | "RESEND";

export interface ImpostazioniEmail {
  provider: ModoInvioEmail;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  smtpFrom: string;
  resendApiKey: string;
}

export const CHIAVI_EMAIL = {
  provider: "email_provider",
  smtpHost: "email_smtp_host",
  smtpPort: "email_smtp_port",
  smtpUser: "email_smtp_user",
  smtpPassword: "email_smtp_password",
  smtpFrom: "email_smtp_from",
  resendApiKey: "email_resend_api_key",
} as const;

export async function leggiImpostazioniEmail(): Promise<ImpostazioniEmail> {
  const vuote: ImpostazioniEmail = {
    provider: "TAAAAC",
    smtpHost: "",
    smtpPort: 587,
    smtpUser: "",
    smtpPassword: "",
    smtpFrom: "",
    resendApiKey: "",
  };
  try {
    const righe = await prisma.localSetting.findMany({
      where: { key: { in: Object.values(CHIAVI_EMAIL) } },
    });
    const m: Record<string, string> = {};
    for (const r of righe) m[r.key] = r.value;
    const p = (m[CHIAVI_EMAIL.provider] || "TAAAAC").toUpperCase();
    return {
      provider: p === "SMTP" || p === "RESEND" ? p : "TAAAAC",
      smtpHost: m[CHIAVI_EMAIL.smtpHost] || "",
      smtpPort: parseInt(m[CHIAVI_EMAIL.smtpPort] || "587", 10) || 587,
      smtpUser: m[CHIAVI_EMAIL.smtpUser] || "",
      smtpPassword: m[CHIAVI_EMAIL.smtpPassword] || "",
      smtpFrom: m[CHIAVI_EMAIL.smtpFrom] || "",
      resendApiKey: m[CHIAVI_EMAIL.resendApiKey] || "",
    };
  } catch {
    return vuote;
  }
}

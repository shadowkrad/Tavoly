/**
 * Taaaac Mailer - Dispatcher notifiche per Tavoly
 * Invia tramite Taaaac Cloud Mail Engine (predefinito) o SMTP proprietario
 */

export interface SendMailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  senderName?: string;
  replyTo?: string;
  smtpConfig?: {
    host?: string;
    port?: number;
    user?: string;
    pass?: string;
    secure?: boolean;
    from?: string;
  };
}

// Invio con il server di posta del ristorante o con un servizio esterno (scelto in Impostazioni → Email)
async function inviaConScelta(
  params: SendMailParams,
  imp: import("@/lib/email-impostazioni").ImpostazioniEmail
): Promise<{ success: boolean; id?: string; error?: string }> {
  const nome = params.senderName || "Tavoly Ristorante";
  try {
    if (imp.provider === "RESEND") {
      if (!imp.resendApiKey) return { success: false, error: "Manca la chiave del servizio di invio." };
      let da = imp.smtpFrom || "onboarding@resend.dev";
      if (!da.includes("<")) da = `${nome} <${da}>`;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${imp.resendApiKey}` },
        body: JSON.stringify({
          from: da,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
          reply_to: params.replyTo,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false, error: `Servizio di invio: ${data?.message || `errore ${res.status}`}` };
      return { success: true, id: data?.id };
    }
    // SMTP: server di posta del ristorante
    if (!imp.smtpHost || !imp.smtpUser) {
      return { success: false, error: "Mancano il server di posta o l'utente." };
    }
    const nodemailer = (await import("nodemailer")).default;
    const trasporto = nodemailer.createTransport({
      host: imp.smtpHost,
      port: imp.smtpPort,
      secure: imp.smtpPort === 465,
      auth: { user: imp.smtpUser, pass: imp.smtpPassword },
    });
    const indirizzo = imp.smtpFrom || imp.smtpUser;
    const info = await trasporto.sendMail({
      from: indirizzo.includes("<") ? indirizzo : `${nome} <${indirizzo}>`,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
      replyTo: params.replyTo,
    });
    return { success: true, id: info.messageId };
  } catch (err: any) {
    return { success: false, error: err?.message || "Errore durante l'invio dell'email" };
  }
}

export async function sendNotificationMail(
  params: SendMailParams
): Promise<{ success: boolean; id?: string; error?: string }> {
  const { leggiImpostazioniEmail } = await import("@/lib/email-impostazioni");
  const imp = await leggiImpostazioniEmail();
  if (imp.provider !== "TAAAAC") return inviaConScelta(params, imp);

  const coreUrls = [
    process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000",
    process.env.TAAAAC_CORE_URL || "https://taaaac.eu",
  ];

  const targetDomain =
    process.env.TAAAAC_TENANT_DOMAIN ||
    (typeof process.env.NEXT_PUBLIC_APP_URL === "string" && process.env.NEXT_PUBLIC_APP_URL.includes("taaaac.eu")
      ? new URL(process.env.NEXT_PUBLIC_APP_URL).hostname
      : "tavoly.taaaac.eu");

  let lastError = "Impossibile contattare il gateway email Taaaac";

  for (const baseUrl of coreUrls) {
    try {
      const endpoint = `${baseUrl.replace(/\/$/, "")}/api/internal/mail/send`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "",
        },
        body: JSON.stringify({
          domain: targetDomain,
          to: params.to,
          subject: params.subject,
          html: params.html,
          text: params.text,
          senderName: params.senderName || "Tavoly Ristorante",
          replyTo: params.replyTo,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        return { success: true, id: data.messageId };
      } else {
        lastError = data.error || `Errore HTTP ${res.status}`;
      }
    } catch (err: any) {
      lastError = err?.message || String(err);
    }
  }

  if (process.env.NODE_ENV === "development") {
    console.warn(`[Taaaac Mailer Dev] Simulazione invio (Core offline): ${params.subject} -> ${params.to}`);
    return { success: true, id: "simulated-dev-" + Date.now() };
  }

  return { success: false, error: `Taaaac Mail Engine: ${lastError}` };
}

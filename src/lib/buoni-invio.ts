import { descriviValore, ETICHETTA_MOTIVO } from "@/lib/buoni";
import { condizioniBuono } from "@/lib/buono-pubblico";

function esc(s: string | null | undefined): string {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Email del buono: valore, codice, scadenza e link alla pagina con il QR. Linguaggio semplice, nessun gergo tecnico. */
export function templateEmailBuono(dati: {
  nomeSalone: string;
  nomeDestinatario?: string | null;
  buono: {
    motivo: string;
    tipoValore: string;
    importoIniziale: number;
    saldoResiduo: number;
    percentuale: number | null;
    descrizioneServizio: string | null;
    spesaMinima: number | null;
    usoParziale: boolean;
    dataScadenza: Date | null;
    codice: string;
    beneficiarioMessaggio: string | null;
  };
  link: string;
  colore: string;
  /** Immagine del buono nel nuovo stile (1.3.1): se c'è, l'email mostra il buono disegnato invece della scatola colorata. */
  immagineUrl?: string | null;
}) {
  const { buono } = dati;
  const salone = esc(dati.nomeSalone);
  const colore = /^#[0-9a-fA-F]{6}$/.test(dati.colore) ? dati.colore : "#ec4899";
  const tipo = esc(ETICHETTA_MOTIVO[buono.motivo as keyof typeof ETICHETTA_MOTIVO] || "Buono");
  const valore = esc(descriviValore(buono));
  const saluto = dati.nomeDestinatario ? `Ciao ${esc(dati.nomeDestinatario)},` : "Ciao,";
  const condizioni = condizioniBuono(buono)
    .map((c) => `<li style="margin: 2px 0;">${esc(c)}</li>`)
    .join("");

  if (dati.immagineUrl) {
    const alt = esc(`${tipo} di ${dati.nomeSalone}: ${descriviValore(buono)}. Codice ${buono.codice}`);
    return {
      subject: `Il tuo buono di ${dati.nomeSalone}`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 16px; background: #ffffff;">
        <p style="color: #374151; font-size: 15px; margin: 0 0 6px;">${saluto}</p>
        <p style="color: #4b5563; font-size: 14px; margin: 0 0 14px;"><strong>${salone}</strong> ti ha riservato questo buono:</p>
        <a href="${esc(dati.immagineUrl.replace(/\/immagine$/, ""))}" style="text-decoration: none;"><img src="${esc(dati.immagineUrl)}" alt="${alt}" width="568" style="display: block; width: 100%; max-width: 568px; height: auto; border-radius: 14px; border: 0;"></a>
        <p style="text-align: center; font-family: monospace; font-size: 16px; font-weight: bold; letter-spacing: 2px; color: #111827; margin: 14px 0 0;">${esc(buono.codice)}</p>
        <p style="text-align: center; margin: 18px 0;">
          <a href="${esc(dati.link)}" style="background: ${colore}; color: #ffffff; padding: 12px 22px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">Apri e stampa il buono</a>
        </p>
        <p style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Mostra il codice o il QR quando vieni da noi. Se non vedi l'immagine, apri il buono con il pulsante qui sopra.</p>
        <ul style="color: #6b7280; font-size: 12px; padding-left: 18px; margin-top: 6px;">${condizioni}</ul>
      </div>
    `,
    };
  }

  return {
    subject: `Il tuo buono di ${dati.nomeSalone}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 16px; background: #ffffff;">
        <h2 style="color: ${colore}; margin-top: 0;">${tipo}</h2>
        <p style="color: #374151; font-size: 15px;">${saluto}</p>
        <p style="color: #4b5563; font-size: 14px;"><strong>${salone}</strong> ti ha riservato questo buono:</p>
        <div style="text-align: center; margin: 20px 0; padding: 20px; border-radius: 14px; background: ${colore}15; border: 1px solid ${colore}55;">
          <div style="font-size: 30px; font-weight: bold; color: ${colore};">${valore}</div>
          ${buono.beneficiarioMessaggio ? `<p style="color:#4b5563; font-style: italic; margin: 10px 0 0;">“${esc(buono.beneficiarioMessaggio)}”</p>` : ""}
          <div style="margin-top: 14px; font-family: monospace; font-size: 18px; font-weight: bold; letter-spacing: 2px; color: #111827;">${esc(buono.codice)}</div>
        </div>
        <p style="text-align: center; margin: 22px 0;">
          <a href="${esc(dati.link)}" style="background: ${colore}; color: #ffffff; padding: 12px 22px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">Apri il buono</a>
        </p>
        <p style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Mostra il codice o il QR che trovi aprendo il buono quando vieni da noi.</p>
        <ul style="color: #6b7280; font-size: 12px; padding-left: 18px; margin-top: 6px;">${condizioni}</ul>
      </div>
    `,
  };
}

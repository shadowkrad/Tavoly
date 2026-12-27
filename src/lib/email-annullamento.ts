// Email al cliente quando l'attività annulla o non conferma una prenotazione (1.3.5).
// Testo semplice, senza gergo: dice cosa è successo e come prenotare di nuovo.
function esc(v: string): string {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function templateAnnullamentoCliente(dati: {
  nomeCliente: string;
  quando: string;
  dettaglio?: string | null;
  nomeAttivita: string;
  eraInAttesa: boolean;
  linkPrenota?: string | null;
}) {
  const nome = esc(dati.nomeCliente);
  const attivita = esc(dati.nomeAttivita);
  const frase = dati.eraInAttesa
    ? `purtroppo non siamo riusciti a confermare la tua richiesta di prenotazione per <strong>${esc(dati.quando)}</strong>${dati.dettaglio ? ` (${esc(dati.dettaglio)})` : ""}.`
    : `la tua prenotazione per <strong>${esc(dati.quando)}</strong>${dati.dettaglio ? ` (${esc(dati.dettaglio)})` : ""} è stata annullata.`;
  return {
    subject: dati.eraInAttesa ? `Richiesta di prenotazione non confermata — ${attivita}` : `Prenotazione annullata — ${attivita}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #fed7aa; border-radius: 16px; background: #ffffff;">
        <h2 style="color: #ea580c; margin-top: 0;">${dati.eraInAttesa ? "Prenotazione non confermata" : "Prenotazione annullata"}</h2>
        <p style="color: #374151; font-size: 15px;">Ciao <strong>${nome}</strong>,</p>
        <p style="color: #4b5563; font-size: 14px;">${frase}</p>
        <p style="color: #4b5563; font-size: 14px;">Ci dispiace per il disagio. Se vuoi, puoi scegliere un altro orario${dati.linkPrenota ? " dal pulsante qui sotto" : ""} oppure rispondere a questa email.</p>
        ${dati.linkPrenota ? `<p style="text-align:center;margin:22px 0;"><a href="${dati.linkPrenota}" style="background:#ea580c;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block;">Prenota di nuovo</a></p>` : ""}
        <p style="color: #6b7280; font-size: 13px;">A presto,<br/>${attivita}</p>
      </div>
    `,
  };
}

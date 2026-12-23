/**
 * Lavori automatici del gestionale sul server del cliente (1.3.3).
 * Ogni minuto controlla se è l'ora di mandare il riepilogo dei compleanni all'apertura del locale:
 * parte da solo, anche se nessuno ha l'app aperta. Sulla demo (Vercel) non si avvia.
 */
const CHIAVE = "__tavolyPianificatoreAvviato";

export function avviaPianificatore(): void {
  const g = globalThis as unknown as Record<string, boolean | undefined>;
  if (g[CHIAVE]) return;
  if (process.env.VERCEL || process.env.NODE_ENV !== "production") return;
  g[CHIAVE] = true;

  const giro = async () => {
    try {
      const { notifyStaffUpcomingBirthdays, notifyStaffFestivitaDaConfigurare, notifyStaffComandeNonGestite } = await import("@/lib/telegram-staff");
      await notifyStaffUpcomingBirthdays();
      await notifyStaffFestivitaDaConfigurare();
      await notifyStaffComandeNonGestite();
    } catch (err) {
      console.error("[Pianificatore] Errore giro compleanni:", err);
    }
  };

  // Primo controllo mezzo minuto dopo l'avvio (così un riavvio a metà mattina non salta il riepilogo), poi ogni minuto
  setTimeout(giro, 30_000).unref?.();
  setInterval(giro, 60_000).unref?.();
}

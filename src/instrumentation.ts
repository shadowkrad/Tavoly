/**
 * Segnalazione errori al Core (1.2.1): inattiva se SEGNALA_ERRORI_AL_CORE non è "on".
 * L'import sta dentro il controllo "nodejs": è l'unico modo che Next ammette per codice non-edge.
 */
export async function onRequestError(
  err: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routeType?: string }
) {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { segnalaErroreRichiesta } = await import("@/lib/segnala-errori");
    await segnalaErroreRichiesta(err, request, context);
  }
}

/** Avvio del server: parte il pianificatore dei lavori automatici (riepilogo compleanni all'apertura). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { avviaPianificatore } = await import("@/lib/pianificatore");
    avviaPianificatore();
  }
}

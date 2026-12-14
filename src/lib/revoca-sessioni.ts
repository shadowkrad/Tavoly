// Fa decadere le sessioni del titolare già aperte (1.3.0): telefono perso o recupero dell'accesso.
// Nessuna colonna nuova: in tokenVersion si scrive il momento della revoca (in secondi).
import { prisma } from "./prisma";

const SOGLIA = 1_000_000_000; // sotto questo valore è il vecchio contatore: nessuna revoca

/** Vero se una sessione emessa in quel momento (millisecondi) è ancora buona. */
export async function sessioneNonRevocata(emessaIl: number): Promise<boolean> {
  try {
    const t = await prisma.tenantLocalCache.findUnique({ where: { id: "singleton" }, select: { tokenVersion: true } });
    const v = t?.tokenVersion ?? 0;
    return v < SOGLIA || emessaIl >= v * 1000;
  } catch {
    return false;
  }
}

export async function revocaSessioniTitolare(): Promise<void> {
  const tokenVersion = Math.floor(Date.now() / 1000);
  await prisma.tenantLocalCache.upsert({ where: { id: "singleton" }, update: { tokenVersion }, create: { id: "singleton", tokenVersion } });
}

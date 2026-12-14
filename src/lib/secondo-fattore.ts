// Secondo fattore OBBLIGATORIO per il titolare (modulo 1.3.0).
// Vale come secondo fattore: il codice dell'app (TOTP) oppure almeno un dispositivo con passkey attivo.
// Interruttore di emergenza: SECONDO_FATTORE_OBBLIGATORIO=false nel file .env del gestionale.
import { prisma } from "./prisma";
import { verifyTotpCode, verifyAndConsumeBackupCode } from "./totp";

export const secondoFattoreObbligatorio = () => process.env.SECONDO_FATTORE_OBBLIGATORIO !== "false";

export async function statoSecondoFattore(): Promise<{ codice: boolean; passkey: boolean }> {
  const [tenant, dispositivi] = await Promise.all([
    prisma.tenantLocalCache.findUnique({ where: { id: "singleton" } }),
    prisma.registeredDevice.count({ where: { status: "ACTIVE" } }),
  ]);
  return { codice: Boolean(tenant?.mfaEnabled && tenant?.mfaSecret), passkey: dispositivi > 0 };
}

/** Codice a 6 cifre dell'app, oppure un codice di recupero (che viene consumato). */
export async function verificaCodiceSecondoFattore(inserito: string): Promise<boolean> {
  const tenant = await prisma.tenantLocalCache.findUnique({ where: { id: "singleton" } });
  if (!tenant?.mfaSecret) return false;
  if (verifyTotpCode(inserito, tenant.mfaSecret)) return true;
  const recupero = await verifyAndConsumeBackupCode(inserito, tenant.mfaBackupCodes);
  if (!recupero.valid) return false;
  await prisma.tenantLocalCache.update({ where: { id: "singleton" }, data: { mfaBackupCodes: recupero.remainingCodesJson } });
  return true;
}

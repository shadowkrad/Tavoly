// Cosa può fare il Core su questo gestionale (1.3.0). Ci si arriva solo con un biglietto verificato.
import { prisma } from "./prisma";
import { scollega } from "./collaboratori";
import { revocaSessioniTitolare } from "./revoca-sessioni";

async function titolare() {
  const t = await prisma.tenantLocalCache.findUnique({ where: { id: "singleton" } });
  return { codiceApp: Boolean(t?.mfaEnabled && t?.mfaSecret), email: t?.contactEmail || process.env.INITIAL_ADMIN_EMAIL || null };
}

const azzeraCodiceApp = () =>
  prisma.tenantLocalCache.updateMany({ data: { mfaEnabled: false, mfaSecret: null, mfaBackupCodes: null, failedLoginAttempts: 0, lockedUntil: null } });

const dispositiviAttivi = () => prisma.registeredDevice.findMany({ where: { status: "ACTIVE" }, orderBy: { createdAt: "asc" } });

async function elenco() {
  const [t, dispositivi, collaboratori] = await Promise.all([titolare(), dispositiviAttivi(), prisma.collaboratore.findMany({ orderBy: { createdAt: "asc" } })]);
  return {
    titolari: [{
      id: "titolare",
      nome: "Titolare",
      email: t.email,
      codiceApp: t.codiceApp,
      dispositivi: dispositivi.map((d) => ({ id: d.id, nome: d.deviceName, ultimoUso: d.lastUsedAt })),
    }],
    collaboratori: collaboratori.map((c) => ({ id: c.id, nome: c.nome, email: c.email, ruolo: c.ruolo, attivo: c.attivo, ultimoAccesso: c.ultimoAccesso })),
  };
}

export async function eseguiComando(azione: string, dati: Record<string, string>): Promise<object | null> {
  const id = String(dati.id || "");
  if (azione === "elenco") return elenco();

  if (azione === "scollega-collaboratore") {
    if (!(await prisma.collaboratore.findUnique({ where: { id } }))) return null;
    await scollega(id);
    return { ok: true };
  }

  if (azione === "scollega-dispositivo") {
    const attivi = await dispositiviAttivi();
    if (!attivi.some((d) => d.id === id)) return null;
    if (process.env.SECONDO_FATTORE_OBBLIGATORIO !== "false" && attivi.length <= 1 && !(await titolare()).codiceApp) {
      return { ok: false, errore: "È l'unico secondo fattore rimasto del titolare: usa il recupero dalla console Taaaac." };
    }
    await prisma.registeredDevice.update({ where: { id }, data: { status: "REVOKED" } });
    await revocaSessioniTitolare(); // il telefono scollegato non deve restare dentro
    return { ok: true };
  }

  // Titolare rimasto senza telefono e senza codici: al prossimo accesso con la password configura tutto da capo.
  if (azione === "recupero") {
    const { email } = await titolare();
    await azzeraCodiceApp();
    await prisma.registeredDevice.updateMany({ data: { status: "REVOKED" } });
    await prisma.trustedDevice.deleteMany();
    await revocaSessioniTitolare();
    return { ok: true, email };
  }

  return null;
}

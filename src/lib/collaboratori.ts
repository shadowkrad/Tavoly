// Accessi personali dei collaboratori (modulo 1.3.0): al posto del PIN condiviso.
// Il titolare crea il collaboratore e gli dà un link di invito; il collaboratore sceglie la sua password.
// La sessione viene ricontrollata sul database a ogni richiesta: "Scollega" ha effetto subito.
import { cookies } from "next/headers";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { creaCookieFirmato, verificaCookieFirmato } from "./firma-sessione";

export const COOKIE_COLLABORATORE = "tavoly_collab_session";
const GIORNI_SESSIONE = 30;
const ORE_INVITO = 48;
export const RUOLI = ["COLLABORATORE", "CUCINA"] as const;

const impronta = (t: string) => createHash("sha256").update(t).digest("hex");
const scopo = (id: string, versione: number) => `tavoly-collab:${id}:${versione}`;

export async function apriSessioneCollaboratore(id: string, versione: number, giorni = GIORNI_SESSIONE): Promise<void> {
  const firmato = await creaCookieFirmato(scopo(id, versione), giorni);
  (await cookies()).set(COOKIE_COLLABORATORE, `${id}.${versione}.${firmato}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: Math.round(60 * 60 * 24 * giorni),
    path: "/",
  });
}

export async function chiudiSessioneCollaboratore(): Promise<void> {
  (await cookies()).delete(COOKIE_COLLABORATORE);
}

/** Il collaboratore collegato, oppure null (anche se è stato scollegato o eliminato dal titolare). */
export async function collaboratoreCorrente() {
  const valore = (await cookies()).get(COOKIE_COLLABORATORE)?.value;
  if (!valore) return null;
  const [id, versione, scade, firma] = valore.split(".");
  if (!id || !firma || !(await verificaCookieFirmato(scopo(id, Number(versione)), `${scade}.${firma}`))) return null;
  const c = await prisma.collaboratore.findUnique({ where: { id } });
  return c && c.attivo && (c.passwordHash || c.collegatoIl) && c.versione === Number(versione) ? c : null;
}

/** Nuovo link di invito: vale 48 ore e una volta sola. La password precedente e le sessioni aperte decadono. */
export async function creaInvito(id: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.collaboratore.update({
    where: { id },
    data: { invitoHash: impronta(token), invitoScade: new Date(Date.now() + ORE_INVITO * 3600e3), passwordHash: null, attivo: true, versione: { increment: 1 } },
  });
  return token;
}

/** Scollega subito il collaboratore: per rientrare serve un nuovo invito. */
export async function scollega(id: string): Promise<void> {
  await prisma.collaboratore.update({
    where: { id },
    data: { attivo: false, passwordHash: null, invitoHash: null, invitoScade: null, collegatoIl: null, credentialId: null, publicKey: null, versione: { increment: 1 } },
  });
}

export async function accettaInvito(token: string, password: string) {
  const c = await prisma.collaboratore.findFirst({ where: { invitoHash: impronta(token), attivo: true, ruolo: "COLLABORATORE" } });
  if (!c || !c.invitoScade || c.invitoScade < new Date()) return null;
  // una volta sola: l'aggiornamento riesce soltanto se l'invito è ancora quello
  const usato = await prisma.collaboratore.updateMany({
    where: { id: c.id, invitoHash: c.invitoHash },
    data: { passwordHash: await bcrypt.hash(password, 10), invitoHash: null, invitoScade: null, ultimoAccesso: new Date() },
  });
  if (usato.count !== 1) return null;
  await apriSessioneCollaboratore(c.id, c.versione);
  return c;
}

const tentativi = new Map<string, { n: number; fino: number }>();

export async function accediCollaboratore(email: string, password: string, ip: string): Promise<"ok-collaboratore" | "ok-cucina" | "errato" | "bloccato"> {
  const chiave = `${ip}|${email}`;
  const t = tentativi.get(chiave);
  if (t && t.n >= 5 && t.fino > Date.now()) return "bloccato";
  const c = await prisma.collaboratore.findUnique({ where: { email } });
  if (!c || !c.attivo || !c.passwordHash || !(await bcrypt.compare(password, c.passwordHash))) {
    tentativi.set(chiave, { n: (t && t.fino > Date.now() ? t.n : 0) + 1, fino: Date.now() + 15 * 60e3 });
    return "errato";
  }
  tentativi.delete(chiave);
  await prisma.collaboratore.update({ where: { id: c.id }, data: { ultimoAccesso: new Date() } });
  await apriSessioneCollaboratore(c.id, c.versione);
  return c.ruolo === "CUCINA" ? "ok-cucina" : "ok-collaboratore";
}

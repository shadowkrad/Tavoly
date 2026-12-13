// Monitor di cucina (modulo 1.3.0): è un dispositivo collegato dal titolare, non una persona con password.
// 1) il titolare genera un codice che vale 10 minuti e una volta sola; 2) si scrive sullo schermo in cucina;
// 3) lo schermo si protegge con lo sblocco del dispositivo (PIN, impronta) e lo richiede ogni giorno.
// Non apre mai il gestionale: solo il monitor. Il titolare lo scollega quando vuole.
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { createHash, randomInt } from "crypto";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import { creaCookieFirmato, verificaCookieFirmato } from "./firma-sessione";
import { apriSessioneCollaboratore, collaboratoreCorrente } from "./collaboratori";
import { getWebAuthnConfig } from "./device-auth";

const COOKIE_MONITOR = "tavoly_monitor";
const MINUTI_CODICE = 10;
const GIORNI_SENZA_SBLOCCO = 30;
const GIORNI_CON_SBLOCCO = 0.75; // 18 ore: si sblocca all'inizio del servizio e regge fino a chiusura
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // senza caratteri che si confondono

const impronta = (t: string) => createHash("sha256").update(t).digest("hex");
const scopo = (id: string, versione: number) => `tavoly-monitor:${id}:${versione}`;
const pulisci = (codice: string) => codice.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Nuovo codice di collegamento: scollega il dispositivo precedente. */
export async function creaCodiceMonitor(id: string): Promise<string> {
  const codice = Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
  await prisma.collaboratore.update({
    where: { id },
    data: {
      invitoHash: impronta(codice),
      invitoScade: new Date(Date.now() + MINUTI_CODICE * 60e3),
      collegatoIl: null,
      credentialId: null,
      publicKey: null,
      attivo: true,
      versione: { increment: 1 },
    },
  });
  return `${codice.slice(0, 4)}-${codice.slice(4)}`;
}

const tentativi = new Map<string, { n: number; fino: number }>();
function troppi(chiave: string, massimo: number): boolean {
  const t = tentativi.get(chiave);
  return Boolean(t && t.fino > Date.now() && t.n >= massimo);
}
function segna(chiave: string) {
  const t = tentativi.get(chiave);
  tentativi.set(chiave, { n: (t && t.fino > Date.now() ? t.n : 0) + 1, fino: Date.now() + 15 * 60e3 });
}

export async function collegaMonitor(codice: string, ip: string): Promise<"ok" | "errato" | "bloccato"> {
  if (troppi(ip, 5) || troppi("tutti", 30)) return "bloccato";
  const hash = impronta(pulisci(codice));
  const m = await prisma.collaboratore.findFirst({ where: { ruolo: "CUCINA", attivo: true, invitoHash: hash, invitoScade: { gt: new Date() } } });
  // una volta sola: riesce soltanto se il codice è ancora quello
  const usato = m && (await prisma.collaboratore.updateMany({
    where: { id: m.id, invitoHash: hash },
    data: { invitoHash: null, invitoScade: null, collegatoIl: new Date(), ultimoAccesso: new Date() },
  }));
  if (!m || usato?.count !== 1) {
    segna(ip);
    segna("tutti");
    return "errato";
  }
  await apriSessioneCollaboratore(m.id, m.versione, GIORNI_SENZA_SBLOCCO);
  (await cookies()).set(COOKIE_MONITOR, `${m.id}.${m.versione}.${await creaCookieFirmato(scopo(m.id, m.versione), 365)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return "ok";
}

/** Lo schermo già collegato (anche a sessione scaduta); null se il titolare lo ha scollegato. */
export async function monitorDiQuestoDispositivo() {
  const [id, versione, scade, firma] = ((await cookies()).get(COOKIE_MONITOR)?.value || "").split(".");
  if (!id || !firma || !(await verificaCookieFirmato(scopo(id, Number(versione)), `${scade}.${firma}`))) return null;
  const m = await prisma.collaboratore.findUnique({ where: { id } });
  return m && m.ruolo === "CUCINA" && m.attivo && m.collegatoIl && m.versione === Number(versione) ? m : null;
}

async function salvaSfida(challenge: string, type: string) {
  await prisma.webAuthnChallenge.create({ data: { challenge, type, expiresAt: new Date(Date.now() + 5 * 60e3) } });
}

/** La sfida contenuta nella risposta, consumata: vale una volta sola e solo per il suo uso. */
async function consumaSfida(risposta: any, type: string): Promise<string | null> {
  try {
    const { challenge } = JSON.parse(Buffer.from(risposta.response.clientDataJSON, "base64url").toString("utf8"));
    const usata = await prisma.webAuthnChallenge.deleteMany({ where: { challenge, type, expiresAt: { gt: new Date() } } });
    return usata.count === 1 ? challenge : null;
  } catch {
    return null;
  }
}

/** Protezione con lo sblocco del dispositivo: si può impostare solo subito dopo il collegamento. */
export async function opzioniProtezione(req: NextRequest) {
  const m = await monitorDiQuestoDispositivo();
  if (!m || m.credentialId || (await collaboratoreCorrente())?.id !== m.id) return null;
  const config = getWebAuthnConfig(req);
  const opzioni = await generateRegistrationOptions({
    rpName: config.rpName,
    rpID: config.rpID,
    userName: m.nome,
    userID: new TextEncoder().encode(m.id),
    attestationType: "none",
    authenticatorSelection: { residentKey: "preferred", userVerification: "required", authenticatorAttachment: "platform" },
  });
  await salvaSfida(opzioni.challenge, `monitor-reg:${m.id}`);
  return opzioni;
}

export async function proteggi(req: NextRequest, risposta: any): Promise<boolean> {
  const m = await monitorDiQuestoDispositivo();
  if (!m || m.credentialId || (await collaboratoreCorrente())?.id !== m.id) return false;
  const sfida = await consumaSfida(risposta, `monitor-reg:${m.id}`);
  if (!sfida) return false;
  const config = getWebAuthnConfig(req);
  const esito = await verifyRegistrationResponse({ response: risposta, expectedChallenge: sfida, expectedOrigin: config.origin, expectedRPID: config.rpID, requireUserVerification: true });
  if (!esito.verified || !esito.registrationInfo) return false;
  const { credential } = esito.registrationInfo;
  await prisma.collaboratore.update({
    where: { id: m.id },
    data: { credentialId: credential.id, publicKey: Buffer.from(credential.publicKey).toString("base64url"), counter: credential.counter },
  });
  await apriSessioneCollaboratore(m.id, m.versione, GIORNI_CON_SBLOCCO);
  return true;
}

export async function opzioniSblocco(req: NextRequest) {
  const m = await monitorDiQuestoDispositivo();
  if (!m?.credentialId) return null;
  const opzioni = await generateAuthenticationOptions({ rpID: getWebAuthnConfig(req).rpID, userVerification: "required", allowCredentials: [{ id: m.credentialId }] });
  await salvaSfida(opzioni.challenge, `monitor-auth:${m.id}`);
  return opzioni;
}

export async function sblocca(req: NextRequest, risposta: any): Promise<boolean> {
  const m = await monitorDiQuestoDispositivo();
  if (!m?.credentialId || !m.publicKey || risposta?.id !== m.credentialId) return false;
  const sfida = await consumaSfida(risposta, `monitor-auth:${m.id}`);
  if (!sfida) return false;
  const config = getWebAuthnConfig(req);
  const esito = await verifyAuthenticationResponse({
    response: risposta,
    expectedChallenge: sfida,
    expectedOrigin: config.origin,
    expectedRPID: config.rpID,
    requireUserVerification: true,
    credential: { id: m.credentialId, publicKey: Uint8Array.from(Buffer.from(m.publicKey, "base64url")), counter: m.counter },
  });
  if (!esito.verified) return false;
  await prisma.collaboratore.update({ where: { id: m.id }, data: { counter: esito.authenticationInfo.newCounter, ultimoAccesso: new Date() } });
  await apriSessioneCollaboratore(m.id, m.versione, GIORNI_CON_SBLOCCO);
  return true;
}

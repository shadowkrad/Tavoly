// Richiesta della tessera fedeltà dal sito (modulo 1.3.0).
// Il link parte SOLO verso un'email già registrata o che la persona conferma: chi conosce il telefono di un
// altro non può farsi mandare la sua tessera.
import { leggiRegole, assicuraTokenTessera } from "./fidelity";
import { normalizePhone } from "./phone";
import { creaCookieFirmato, verificaCookieFirmato } from "./firma-sessione";
import { elencoClienti, creaCliente, leggiCliente, togliToken, nomeAttivita, inviaEmail } from "./tessera-cliente";

export interface DatiRichiesta {
  nome: string;
  cognome: string;
  email: string;
  telefono: string;
  promozioni: boolean;
}

export async function tesseraAttiva(): Promise<boolean> {
  return (await leggiRegole()).enabled;
}

/** Solo l'indirizzo configurato dal server: mai quello scritto nella richiesta, che chiunque può falsare. */
export function indirizzoSito(): string {
  const dominio = process.env.TAAAAC_TENANT_DOMAIN;
  const dichiarato = process.env.NEXT_PUBLIC_APP_URL;
  return (dichiarato || (dominio ? `https://${dominio}` : "http://localhost:3000")).replace(/\/$/, "");
}

export function leggiDati(body: any): DatiRichiesta | null {
  const testo = (v: unknown, max: number) => String(v || "").trim().slice(0, max);
  const d = {
    nome: testo(body?.nome, 60),
    cognome: testo(body?.cognome, 60),
    email: testo(body?.email, 120).toLowerCase(),
    telefono: testo(body?.telefono, 30),
    promozioni: body?.promozioni === true,
  };
  const valido = d.nome && d.cognome && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(d.email) && normalizePhone(d.telefono).replace(/\D/g, "").length >= 6;
  return valido ? d : null;
}

const contatori = new Map<string, { n: number; fino: number }>();
export function oltreIlLimite(chiave: string, massimo: number, ore: number): boolean {
  const ora = Date.now();
  const c = contatori.get(chiave);
  const n = c && c.fino > ora ? c.n + 1 : 1;
  contatori.set(chiave, { n, fino: c && c.fino > ora ? c.fino : ora + ore * 3600e3 });
  return n > massimo;
}

const pulito = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function lettera(titolo: string, testo: string, link: string, tasto: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0f172a">
<h2>${pulito(titolo)}</h2><p>${pulito(testo)}</p>
<p><a href="${link}" style="display:inline-block;background:#0f172a;color:#fff;padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:bold">${pulito(tasto)}</a></p>
<p style="font-size:13px;color:#475569">Per averla sempre a portata di mano apri il link dal telefono e scegli "Aggiungi a schermata Home" dal menu del browser.</p>
<p style="font-size:12px;color:#64748b">Il link è personale: non inoltrarlo. Se non hai fatto tu la richiesta, ignora questa email.</p></div>`;
}

async function mandaTessera(clienteId: string, email: string): Promise<boolean> {
  const [token, attivita, cliente] = await Promise.all([assicuraTokenTessera(clienteId), nomeAttivita(), leggiCliente(clienteId)]);
  return inviaEmail(
    email,
    `La tua tessera punti — ${attivita}`,
    lettera(`Ciao ${cliente?.nome || ""}`, `Ecco la tua tessera punti di ${attivita}.`, `${indirizzoSito()}/tessera/${token}`, "Apri la mia tessera"),
    attivita,
  );
}

async function riconosci(d: DatiRichiesta): Promise<{ tipo: "email"; id: string } | { tipo: "telefono" } | { tipo: "nuovo" }> {
  const clienti = await elencoClienti();
  const perEmail = clienti.find((c) => (c.email || "").trim().toLowerCase() === d.email);
  if (perEmail) return { tipo: "email", id: perEmail.id };
  const tel = normalizePhone(d.telefono);
  return clienti.some((c) => c.telefono && normalizePhone(c.telefono) === tel) ? { tipo: "telefono" } : { tipo: "nuovo" };
}

export async function richiedi(d: DatiRichiesta): Promise<"inviata" | "esistente" | "errore"> {
  const chi = await riconosci(d);
  if (chi.tipo === "telefono") return "esistente";
  if (chi.tipo === "email") return (await mandaTessera(chi.id, d.email)) ? "inviata" : "errore";

  // Cliente nuovo: la scheda nasce solo quando conferma dall'email (i dati viaggiano firmati nel link, 48 ore)
  const dati = Buffer.from(JSON.stringify(d)).toString("base64url");
  const link = `${indirizzoSito()}/carta-fedelta/conferma?t=${dati}.${await creaCookieFirmato(`tessera:${dati}`, 2)}`;
  const attivita = await nomeAttivita();
  const ok = await inviaEmail(
    d.email,
    `Conferma la tua tessera punti — ${attivita}`,
    lettera(`Ciao ${d.nome}`, `Conferma per attivare la tua tessera punti di ${attivita}. Il link vale 48 ore.`, link, "Conferma e attiva la tessera"),
    attivita,
  );
  return ok ? "inviata" : "errore";
}

export async function conferma(valore: string): Promise<{ link: string } | "scaduta" | "esistente"> {
  const [dati, scade, firma] = String(valore || "").split(".");
  if (!dati || !firma || !(await verificaCookieFirmato(`tessera:${dati}`, `${scade}.${firma}`))) return "scaduta";
  const d: DatiRichiesta = JSON.parse(Buffer.from(dati, "base64url").toString("utf8"));
  const chi = await riconosci(d);
  if (chi.tipo === "telefono") return "esistente";
  const id = chi.tipo === "email" ? chi.id : await creaCliente(d);
  return { link: `/tessera/${await assicuraTokenTessera(id)}` };
}

/** Il titolare cambia il link: il vecchio smette subito di funzionare e il nuovo va al cliente. */
export async function rigenera(clienteId: string): Promise<{ token: string; inviata: boolean } | null> {
  const cliente = await leggiCliente(clienteId);
  if (!cliente) return null;
  await togliToken(clienteId);
  const token = await assicuraTokenTessera(clienteId);
  const email = (cliente.email || "").trim();
  const inviata = email && !email.endsWith(".local") ? await mandaTessera(clienteId, email) : false;
  return { token, inviata };
}

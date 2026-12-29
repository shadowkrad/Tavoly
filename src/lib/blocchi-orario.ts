import { prisma } from "@/lib/prisma";

/**
 * Blocchi orario (1.3.3): un giorno intero o una fascia oraria in cui non si accettano prenotazioni/richieste
 * (pausa, commissione, imprevisto...). Non sono appuntamenti: non entrano in statistiche, promemoria o fedeltà.
 * La tabella si crea da sola alla prima volta, nel database dell'attività.
 */

export interface BloccoOrario {
  id: string;
  data: string; // YYYY-MM-DD
  oraInizio: string | null; // null = tutto il giorno
  oraFine: string | null;
  motivo: string | null;
  operatoreId: string | null; // null = per tutti
}

/** Durata media di un tavolo: una prenotazione che finirebbe dentro un blocco non viene accettata. */
export const DURATA_TAVOLO_MIN = 90;

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const RE_ORA = /^([01]?\d|2[0-3]):[0-5]\d$/;

let tabellaPronta: Promise<void> | null = null;
function assicuraTabella(): Promise<void> {
  if (!tabellaPronta) {
    tabellaPronta = (async () => {
      await prisma.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "BloccoOrario" ("id" TEXT NOT NULL PRIMARY KEY, "data" TEXT NOT NULL, "oraInizio" TEXT, "oraFine" TEXT, "motivo" TEXT, "operatoreId" TEXT, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)`
      );
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "BloccoOrario_data_idx" ON "BloccoOrario"("data")`);
    })().catch((e) => {
      tabellaPronta = null;
      throw e;
    });
  }
  return tabellaPronta;
}

export function inMinuti(hhmm?: string | null): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** "YYYY-MM-DD" di una data secondo l'ora locale del server (la stessa usata dal gestionale per gli orari). */
export function dataLocale(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function minutiLocali(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export async function elencaBlocchi(da: string, a: string): Promise<BloccoOrario[]> {
  if (!RE_DATA.test(da) || !RE_DATA.test(a)) return [];
  await assicuraTabella();
  return prisma.$queryRawUnsafe<BloccoOrario[]>(
    `SELECT "id", "data", "oraInizio", "oraFine", "motivo", "operatoreId" FROM "BloccoOrario" WHERE "data" >= ? AND "data" <= ? ORDER BY "data", "oraInizio"`,
    da,
    a
  );
}

function giorniTra(da: string, a: string): string[] {
  const out: string[] = [];
  const [y, m, d] = da.split("-").map(Number);
  const cur = new Date(Date.UTC(y, m - 1, d));
  const [y2, m2, d2] = a.split("-").map(Number);
  const fine = Date.UTC(y2, m2 - 1, d2);
  while (cur.getTime() <= fine && out.length < 62) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

/** Crea un blocco per ogni giorno tra dataInizio e dataFine (massimo 62 giorni). Senza orari = giornata intera. */
export async function creaBlocchi(input: {
  dataInizio: string;
  dataFine?: string | null;
  oraInizio?: string | null;
  oraFine?: string | null;
  motivo?: string | null;
  operatoreId?: string | null;
}): Promise<{ ok: true; creati: number } | { ok: false; errore: string }> {
  const dataFine = input.dataFine || input.dataInizio;
  if (!RE_DATA.test(input.dataInizio) || !RE_DATA.test(dataFine)) return { ok: false, errore: "Data non valida." };
  if (dataFine < input.dataInizio) return { ok: false, errore: "L'ultimo giorno non può venire prima del primo." };
  const oraInizio = input.oraInizio || null;
  const oraFine = input.oraFine || null;
  if ((oraInizio && !oraFine) || (!oraInizio && oraFine)) return { ok: false, errore: "Indica sia l'ora di inizio sia quella di fine, oppure nessuna per bloccare tutto il giorno." };
  if (oraInizio && oraFine) {
    if (!RE_ORA.test(oraInizio) || !RE_ORA.test(oraFine)) return { ok: false, errore: "Orario non valido." };
    if ((inMinuti(oraFine) as number) <= (inMinuti(oraInizio) as number)) return { ok: false, errore: "L'ora di fine deve essere dopo quella di inizio." };
  }
  await assicuraTabella();
  const motivo = (input.motivo || "").trim().slice(0, 120) || null;
  const giorni = giorniTra(input.dataInizio, dataFine);
  for (const g of giorni) {
    const id = `blk_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO "BloccoOrario" ("id", "data", "oraInizio", "oraFine", "motivo", "operatoreId") VALUES (?, ?, ?, ?, ?, ?)`,
      id,
      g,
      oraInizio,
      oraFine,
      motivo,
      input.operatoreId || null
    );
  }
  return { ok: true, creati: giorni.length };
}

/** Cambia un blocco esistente (giorno, fascia oraria, motivo, per chi). Senza orari = giornata intera. */
export async function aggiornaBlocco(
  id: string,
  input: { data: string; oraInizio?: string | null; oraFine?: string | null; motivo?: string | null; operatoreId?: string | null }
): Promise<{ ok: true } | { ok: false; errore: string }> {
  if (!RE_DATA.test(input.data)) return { ok: false, errore: "Data non valida." };
  const oraInizio = input.oraInizio || null;
  const oraFine = input.oraFine || null;
  if ((oraInizio && !oraFine) || (!oraInizio && oraFine)) return { ok: false, errore: "Indica sia l'ora di inizio sia quella di fine, oppure nessuna per bloccare tutto il giorno." };
  if (oraInizio && oraFine) {
    if (!RE_ORA.test(oraInizio) || !RE_ORA.test(oraFine)) return { ok: false, errore: "Orario non valido." };
    if ((inMinuti(oraFine) as number) <= (inMinuti(oraInizio) as number)) return { ok: false, errore: "L'ora di fine deve essere dopo quella di inizio." };
  }
  await assicuraTabella();
  const motivo = (input.motivo || "").trim().slice(0, 120) || null;
  await prisma.$executeRawUnsafe(
    `UPDATE "BloccoOrario" SET "data" = ?, "oraInizio" = ?, "oraFine" = ?, "motivo" = ?, "operatoreId" = ? WHERE "id" = ?`,
    input.data, oraInizio, oraFine, motivo, input.operatoreId || null, id
  );
  return { ok: true };
}

export async function eliminaBlocco(id: string): Promise<void> {
  await assicuraTabella();
  await prisma.$executeRawUnsafe(`DELETE FROM "BloccoOrario" WHERE "id" = ?`, id);
}

/** Il primo blocco che copre (anche solo in parte) la fascia indicata, in minuti dall'inizio del giorno. Un blocco con operatore vale solo per lui. */
export function bloccoCheCopre(blocchi: BloccoOrario[], inizioMin: number, fineMin: number, operatoreId?: string | null): BloccoOrario | null {
  for (const b of blocchi) {
    if (b.operatoreId && operatoreId && b.operatoreId !== operatoreId) continue;
    const bi = b.oraInizio ? inMinuti(b.oraInizio) : 0;
    const bf = b.oraFine ? inMinuti(b.oraFine) : 24 * 60;
    if (bi === null || bf === null) continue;
    if (inizioMin < bf && fineMin > bi) return b;
  }
  return null;
}

/** Blocco che copre la fascia [inizio, fine) del giorno indicato, se c'è. Non genera mai errori: in caso di problemi non blocca nulla. */
export async function trovaBlocco(dataStr: string, inizioMin: number, fineMin: number, operatoreId?: string | null): Promise<BloccoOrario | null> {
  try {
    const blocchi = await elencaBlocchi(dataStr.slice(0, 10), dataStr.slice(0, 10));
    return bloccoCheCopre(blocchi, inizioMin, fineMin, operatoreId);
  } catch {
    return null;
  }
}

/** Per chi riceve richieste senza data (es. richieste di intervento, ordini): c'è un blocco attivo in questo momento (ora italiana)? */
export async function bloccoAttivoAdesso(): Promise<BloccoOrario | null> {
  try {
    const parti = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Rome",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(new Date());
    const v = (t: string) => parti.find((x) => x.type === t)?.value || "00";
    const giorno = `${v("year")}-${v("month")}-${v("day")}`;
    const minuti = (Number(v("hour")) % 24) * 60 + Number(v("minute"));
    const blocchi = await elencaBlocchi(giorno, giorno);
    return bloccoCheCopre(blocchi, minuti, minuti + 1, null);
  } catch {
    return null;
  }
}

/** Frase da mostrare a chi prova a prenotare in un orario bloccato (senza rivelare il motivo interno se vuoto). */
export function messaggioBlocco(b: BloccoOrario): string {
  const quando = b.oraInizio && b.oraFine ? `dalle ${b.oraInizio} alle ${b.oraFine}` : "per tutta la giornata";
  return `In questo momento non è possibile prenotare (${quando}${b.motivo ? ` · ${b.motivo}` : ""}). Scegli un altro orario.`;
}

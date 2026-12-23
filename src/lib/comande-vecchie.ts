// Comande rimaste aperte da giorni precedenti (1.3.4): il monitor cucina le mostra in grigio,
// e il gestionale avvisa (Telegram + campanella) perché nessuno rischi di prepararle due volte.
import { prisma } from "@/lib/prisma";

const STATI_APERTI = ["IN_CODA", "IN_PREPARAZIONE", "PRONTO"];

/** Giorno (AAAA-MM-GG) di un istante, secondo l'orario italiano. */
export function giornoItalia(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** "2026-12-21" -> "21/12" */
export function giornoBreve(giorno: string): string {
  const [, m, g] = giorno.split("-");
  return `${g}/${m}`;
}

export interface ComandaVecchia {
  id: string;
  titolo: string;
  giorno: string;
  stato: string;
}

/** Comande di tavolo e asporto ancora in coda/in preparazione/pronte ma create prima di oggi. */
export async function comandeNonGestite(): Promise<ComandaVecchia[]> {
  const oggi = giornoItalia(new Date());
  const [tavoli, asporto] = await Promise.all([
    prisma.tableOrder.findMany({ where: { status: { in: STATI_APERTI } }, orderBy: { createdAt: "asc" }, take: 200 }).catch(() => []),
    prisma.takeawayOrder.findMany({ where: { status: { in: STATI_APERTI } }, orderBy: { createdAt: "asc" }, take: 200 }).catch(() => []),
  ]);
  const out: ComandaVecchia[] = [];
  for (const t of tavoli) {
    const giorno = giornoItalia(t.createdAt);
    if (giorno < oggi) out.push({ id: t.id, titolo: `Tavolo ${t.tableNumber}`, giorno, stato: t.status });
  }
  for (const a of asporto) {
    const giorno = giornoItalia(a.createdAt);
    if (giorno < oggi) out.push({ id: a.id, titolo: `Asporto ${a.customerName}`, giorno, stato: a.status });
  }
  return out.sort((x, y) => x.giorno.localeCompare(y.giorno));
}

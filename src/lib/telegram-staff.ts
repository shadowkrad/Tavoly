import { prisma } from "@/lib/prisma";
import { prossimoCompleanno } from "@/lib/compleanni";
import { comandeNonGestite, giornoBreve } from "@/lib/comande-vecchie";
import { risolviStatoGiornoTavoly, getProssimeFestivitaTavoly } from "@/lib/festivita-italiane";

export interface TelegramNotifichePrefs {
  prenotazioni: boolean;
  comande: boolean;
  asporto: boolean;
  compleanni: boolean;
  cancellazioni: boolean;
  buoniPremi: boolean;
  festivita: boolean;
}

export const DEFAULT_TELEGRAM_PREFS: TelegramNotifichePrefs = {
  prenotazioni: true,
  comande: true,
  asporto: true,
  compleanni: true,
  cancellazioni: true,
  buoniPremi: true,
  festivita: true,
};

const PREFS_KEY = "telegram_notifiche_prefs";
const COMPLEANNI_LAST_DAY_KEY = "telegram_compleanni_ultimo_giorno";
const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/** Protegge i simboli speciali (&, <, >) dei testi inseriti dai clienti: Telegram in modalità HTML altrimenti rifiuta l'avviso. */
function esc(v: string | number | null | undefined): string {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function leggiPreferenzeTelegram(): Promise<TelegramNotifichePrefs> {
  try {
    const row = await prisma.localSetting.findUnique({ where: { key: PREFS_KEY } });
    if (!row?.value) return { ...DEFAULT_TELEGRAM_PREFS };
    const parsed = JSON.parse(row.value);
    return {
      prenotazioni: parsed?.prenotazioni !== false,
      comande: parsed?.comande !== false,
      asporto: parsed?.asporto !== false,
      compleanni: parsed?.compleanni !== false,
      cancellazioni: parsed?.cancellazioni !== false,
      buoniPremi: parsed?.buoniPremi !== false,
      festivita: parsed?.festivita !== false,
    };
  } catch {
    return { ...DEFAULT_TELEGRAM_PREFS };
  }
}

/**
 * Notifiche Telegram allo staff: l'invio passa SEMPRE da Taaaac Core (hub centralizzato).
 * Il modulo non conosce token né chat ID: la configurazione si gestisce dal portale Taaaac.
 */

/**
 * Chiede al Core di inviare un messaggio (HTML) al gruppo Telegram dello staff del locale
 */
export async function sendStaffTelegramMessage(htmlText: string): Promise<{ ok: boolean; error?: string }> {
  // La demo online (Vercel) non ha un canale Telegram vero: niente richieste al Core
  if (process.env.VERCEL) return { ok: true };

  const coreUrls = [
    process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000",
    process.env.TAAAAC_CORE_URL || "https://taaaac.eu",
  ];

  const targetDomain =
    process.env.TAAAAC_TENANT_DOMAIN ||
    (typeof process.env.NEXT_PUBLIC_APP_URL === "string" && process.env.NEXT_PUBLIC_APP_URL.includes("taaaac.eu")
      ? new URL(process.env.NEXT_PUBLIC_APP_URL).hostname
      : "tavoly.taaaac.eu");

  let lastError = "Impossibile contattare Taaaac Communication Hub";

  for (const baseUrl of coreUrls) {
    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/internal/telegram/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "",
        },
        body: JSON.stringify({ tenantDomain: targetDomain, kind: "STAFF", text: htmlText }),
        signal: AbortSignal.timeout(6000),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) return { ok: true };
      lastError = data.error || `HTTP ${res.status}`;
      // Errore applicativo del Core (es. canale non attivo): inutile riprovare sull'altro indirizzo
      if (res.status !== 502 && res.status !== 503 && res.status !== 504) break;
    } catch (err: any) {
      lastError = err.message || "Errore connessione Core";
    }
  }

  console.warn("[Telegram Staff] Invio tramite Core non riuscito:", lastError);
  return { ok: false, error: lastError };
}

/**
 * Notifica per nuova comanda tavolo in sala
 */
export async function notifyStaffNewTableOrder(params: {
  tableNumber: string;
  coverCount: number;
  waiterName?: string;
  items: Array<{ name: string; quantity: number; notes?: string; price?: number }>;
  notes?: string | null;
  totalAmount: number;
}): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.comande) return;
    const nowStr = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });

    let itemsText = "";
    if (params.items && params.items.length > 0) {
      itemsText = params.items
        .map((it) => {
          const line = `  • <b>${it.quantity}x</b> ${esc(it.name)}`;
          const note = it.notes ? `\n    <i>↳ Note: ${esc(it.notes)}</i>` : "";
          return line + note;
        })
        .join("\n");
    }

    const waiterLine = params.waiterName ? `\n👤 <b>Cameriere:</b> ${esc(params.waiterName)}` : "";
    const notesLine = params.notes ? `\n📝 <b>Note Comanda:</b> ${esc(params.notes)}` : "";

    const message = `🍕 <b>NUOVA COMANDA — TAVOLO ${esc(params.tableNumber.toUpperCase())}</b>
⏰ <b>Orario:</b> ${nowStr}
👥 <b>Coperti:</b> ${params.coverCount}${waiterLine}

📋 <b>PIATTI ORDINATI:</b>
${itemsText || "  <i>Nessun piatto specificato</i>"}${notesLine}

💰 <b>Totale Stimato:</b> € ${params.totalAmount.toFixed(2)}`;

    await sendStaffTelegramMessage(message);
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica comanda tavolo:", err);
  }
}

/**
 * Notifica per nuovo ordine da asporto / takeaway
 */
export async function notifyStaffNewTakeawayOrder(params: {
  customerName: string;
  phoneNumber: string;
  pickupDate: string;
  pickupTime: string;
  itemsSummary: string;
  notes?: string | null;
  totalAmount: number;
  paymentStatus: string;
}): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.asporto) return;
    const payBadge = params.paymentStatus === "PAGATO" ? "✅ PAGATO" : "💳 DA INCASSARE AL RITIRO";
    const notesLine = params.notes ? `\n📝 <b>Note Cliente:</b> ${esc(params.notes)}` : "";

    const message = `🥡 <b>NUOVO ORDINE DA ASPORTO</b>
👤 <b>Cliente:</b> ${esc(params.customerName)}
📞 <b>Telefono:</b> ${esc(params.phoneNumber)}
📅 <b>Ritiro:</b> ${esc(params.pickupDate)} alle ⏰ <b>${esc(params.pickupTime)}</b>

📋 <b>RIEPILOGO PIATTI:</b>
${esc(params.itemsSummary)}${notesLine}

💰 <b>Totale:</b> € ${params.totalAmount.toFixed(2)} (${payBadge})`;

    await sendStaffTelegramMessage(message);
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica asporto:", err);
  }
}

/**
 * Notifica per nuova prenotazione tavolo
 */
export async function notifyStaffNewReservation(params: {
  customerName: string;
  phoneNumber: string;
  date: string | Date;
  timeSlot: string;
  guestCount: number;
  notes?: string | null;
  tableName?: string | null;
}): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.prenotazioni) return;
    const dateObj = typeof params.date === "string" ? new Date(params.date) : params.date;
    const formattedDate = !isNaN(dateObj.getTime())
      ? dateObj.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "long" })
      : String(params.date);

    const tableLine = params.tableName ? `\n🪑 <b>Tavolo Assegnato:</b> ${esc(params.tableName)}` : "";
    const notesLine = params.notes ? `\n📝 <b>Note:</b> ${esc(params.notes)}` : "";

    const message = `📅 <b>NUOVA PRENOTAZIONE TAVOLO</b>
👤 <b>Ospite:</b> ${esc(params.customerName)}
📞 <b>Telefono:</b> ${esc(params.phoneNumber)}
🗓️ <b>Data:</b> ${formattedDate}
⏰ <b>Orario / Turno:</b> ${esc(params.timeSlot)}
👥 <b>Coperti:</b> ${params.guestCount} persone${tableLine}${notesLine}`;

    await sendStaffTelegramMessage(message);
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica prenotazione:", err);
  }
}

/** Data e ora di adesso in Italia (il server può avere un altro fuso): giorno "YYYY-MM-DD" e minuti dall'inizio della giornata. */
function adessoInItalia(): { giorno: string; minuti: number } {
  const parti = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Rome",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const v = (t: string) => parti.find((x) => x.type === t)?.value || "00";
  return { giorno: `${v("year")}-${v("month")}-${v("day")}`, minuti: (Number(v("hour")) % 24) * 60 + Number(v("minute")) };
}

function inMinuti(hhmm?: string | null): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

let ultimoTentativoCompleanni = 0;

/**
 * Avviso su Telegram dei compleanni in arrivo: UNA sola notifica per cliente, quando mancano 7 giorni, mandata
 * all'orario di apertura del locale (orari settimanali, ferie ed aperture speciali comprese).
 * Chi lo chiama (pianificatore del server o campanella) può farlo quando vuole: prima dell'apertura,
 * a locale chiuso o a riepilogo già mandato non succede nulla. Il giorno viene "prenotato" prima dell'invio,
 * così due chiamate insieme non mandano due messaggi; se l'invio fallisce si riprova dopo qualche minuto.
 */
export async function notifyStaffUpcomingBirthdays(): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.compleanni) return;

    const { giorno: oggiStr, minuti } = adessoInItalia();
    const lastRow = await prisma.localSetting.findUnique({ where: { key: COMPLEANNI_LAST_DAY_KEY } });
    if (lastRow?.value === oggiStr) return;

    // Orario di apertura di oggi: a locale chiuso non si manda nulla
    const stato = await risolviStatoGiornoTavoly(oggiStr);
    if (!stato.isLavorativo) return;
    const apertura = inMinuti(stato.oraInizio);
    if (apertura === null || minuti < apertura) return;
    const chiusura = inMinuti(stato.oraFine);
    if (chiusura !== null && chiusura > apertura && minuti >= chiusura) return;

    // Dopo un invio non riuscito si aspetta qualche minuto prima di riprovare
    if (Date.now() - ultimoTentativoCompleanni < 10 * 60 * 1000) return;

    // Prenota la giornata: solo chi riesce a scrivere il giorno di oggi manda il messaggio
    const precedente = lastRow?.value ?? null;
    let prenotato = false;
    if (lastRow) {
      const r = await prisma.localSetting.updateMany({
        where: { key: COMPLEANNI_LAST_DAY_KEY, NOT: { value: oggiStr } },
        data: { value: oggiStr },
      });
      prenotato = r.count === 1;
    } else {
      try {
        await prisma.localSetting.create({ data: { key: COMPLEANNI_LAST_DAY_KEY, value: oggiStr } });
        prenotato = true;
      } catch {
        prenotato = false;
      }
    }
    if (!prenotato) return;

    const sblocca = async () => {
      await prisma.localSetting
        .updateMany({ where: { key: COMPLEANNI_LAST_DAY_KEY }, data: { value: precedente ?? "" } })
        .catch(() => null);
    };

    const clienti = await prisma.customerProfile.findMany({
      where: {
        birthDate: { not: null },
        NOT: { phoneNumber: { startsWith: "CANCELLATO" } },
      },
      select: { name: true, phoneNumber: true, birthDate: true },
    });

    // "Oggi" secondo l'orario italiano (le componenti locali coincidono con quelle di Roma)
    const [ay, am, ad] = oggiStr.split("-").map(Number);
    const oggi = new Date(ay, am - 1, ad);
    const msGiorno = 86400000;

    const prossimi = clienti
      .map((c) => {
        if (!c.birthDate) return null;
        const pross = prossimoCompleanno(c.birthDate, oggi);
        const giorni = Math.round((pross.getTime() - oggi.getTime()) / msGiorno);
        if (giorni < 0 || giorni > 7) return null;
        const giornoMese = `${pross.getDate()} ${MESI_BREVI[pross.getMonth()]}`;
        const quando = giorni === 0 ? "OGGI" : giorni === 1 ? "domani" : `tra ${giorni} giorni`;
        return { giorni, chiave: `telegram_compleanno_${c.phoneNumber || c.name}_${pross.getFullYear()}`, line: `  • <b>${esc(c.name)}</b> — ${quando} (${giornoMese})${c.phoneNumber ? ` · ${esc(c.phoneNumber)}` : ""}` };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.giorni - b.giorni);

    // Un solo avviso per compleanno: quando mancano 7 giorni (o meno, se il gestionale non era acceso prima).
    // I clienti già avvisati quest'anno non vengono riproposti nei giorni seguenti.
    const daAvvisare: typeof prossimi = [];
    for (const p of prossimi.slice(0, 12)) {
      const gia = await prisma.localSetting.findUnique({ where: { key: p.chiave } });
      if (!gia) daAvvisare.push(p);
    }

    // Niente di nuovo da segnalare: la giornata resta chiusa, nessun messaggio
    if (daAvvisare.length === 0) return;

    const msg = `🎂 <b>COMPLEANNO IN ARRIVO</b>\n\n${daAvvisare.map((p) => p.line).join("\n")}\n\n👉 Apri il gestionale per inviare gli auguri o il Buono Compleanno.`;
    const sent = await sendStaffTelegramMessage(msg);
    if (!sent.ok) {
      ultimoTentativoCompleanni = Date.now();
      await sblocca();
      return;
    }
    // Avviso partito: questi compleanni non vengono più ripetuti
    for (const p of daAvvisare) {
      await prisma.localSetting
        .upsert({ where: { key: p.chiave }, update: { value: "inviato" }, create: { key: p.chiave, value: "inviato" } })
        .catch(() => null);
    }
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica compleanni:", err);
  }
}

let ultimoTentativoComandeVecchie = 0;

/**
 * Avviso su Telegram (all'orario di apertura, a locale aperto) delle comande rimaste aperte da giorni precedenti.
 * Ogni comanda viene segnalata UNA volta sola; se l'invio non riesce si riprova dopo qualche minuto.
 */
export async function notifyStaffComandeNonGestite(): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.comande) return;

    const { giorno: oggiStr, minuti } = adessoInItalia();
    const stato = await risolviStatoGiornoTavoly(oggiStr);
    if (!stato.isLavorativo) return;
    const apertura = inMinuti(stato.oraInizio);
    if (apertura === null || minuti < apertura) return;
    const chiusura = inMinuti(stato.oraFine);
    if (chiusura !== null && chiusura > apertura && minuti >= chiusura) return;
    if (Date.now() - ultimoTentativoComandeVecchie < 10 * 60 * 1000) return;

    const vecchie = await comandeNonGestite();
    if (vecchie.length === 0) return;

    const nuove: typeof vecchie = [];
    for (const c of vecchie) {
      const gia = await prisma.localSetting.findUnique({ where: { key: `telegram_comanda_vecchia_${c.id}` } });
      if (!gia) nuove.push(c);
    }
    if (nuove.length === 0) return;

    const stati: Record<string, string> = { IN_CODA: "in coda", IN_PREPARAZIONE: "in preparazione", PRONTO: "pronta" };
    const righe = nuove.slice(0, 12).map((c) => `  • <b>${esc(c.titolo)}</b> — del ${giornoBreve(c.giorno)} (${stati[c.stato] || c.stato})`);
    const msg = `⚠️ <b>COMANDE NON GESTITE</b>\n\nCi sono comande dei giorni scorsi ancora aperte:\n\n${righe.join("\n")}\n\n👉 Apri «Comande»: sono in grigio. Controlla se le hai già fatte e chiudile con «Già fatta».`;
    const sent = await sendStaffTelegramMessage(msg);
    if (!sent.ok) {
      ultimoTentativoComandeVecchie = Date.now();
      return;
    }
    for (const c of nuove.slice(0, 12)) {
      await prisma.localSetting
        .upsert({ where: { key: `telegram_comanda_vecchia_${c.id}` }, update: { value: "inviato" }, create: { key: `telegram_comanda_vecchia_${c.id}`, value: "inviato" } })
        .catch(() => null);
    }
  } catch (err) {
    console.error("[Telegram Staff] Errore avviso comande non gestite:", err);
  }
}

/**
 * Notifica su Telegram quando una prenotazione tavolo viene annullata.
 */
export async function notifyStaffCancelledReservation(params: {
  customerName: string;
  phoneNumber?: string | null;
  date: string | Date;
  timeSlot: string;
  guestCount: number;
}): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.cancellazioni) return;
    const dateObj = typeof params.date === "string" ? new Date(params.date) : params.date;
    const formattedDate = !isNaN(dateObj.getTime())
      ? dateObj.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "long" })
      : String(params.date);
    const phoneLine = params.phoneNumber ? `\n📞 <b>Telefono:</b> ${esc(params.phoneNumber)}` : "";
    const msg = `❌ <b>PRENOTAZIONE ANNULLATA</b>
👤 <b>Ospite:</b> ${esc(params.customerName)}${phoneLine}
🗓️ <b>Data:</b> ${formattedDate}
⏰ <b>Orario / Turno:</b> ${esc(params.timeSlot)}
👥 <b>Coperti:</b> ${params.guestCount} persone`;
    await sendStaffTelegramMessage(msg);
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica annullamento:", err);
  }
}

/**
 * Notifica su Telegram quando viene riscattato un premio fedeltà o utilizzato un buono in cassa.
 */
export async function notifyStaffVoucherOrReward(params: {
  tipo: "PREMIO" | "BUONO";
  titolo: string;
  dettaglio: string;
  clienteNome?: string | null;
}): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.buoniPremi) return;
    const icona = params.tipo === "PREMIO" ? "🏆" : "🎁";
    const clienteLine = params.clienteNome ? `\n👤 <b>Cliente:</b> ${esc(params.clienteNome)}` : "";
    const msg = `${icona} <b>${esc(params.titolo)}</b>${clienteLine}\n📋 ${esc(params.dettaglio)}`;
    await sendStaffTelegramMessage(msg);
  } catch (err) {
    console.error("[Telegram Staff] Errore notifica buono/premio:", err);
  }
}

let ultimoTentativoFestivita = 0;

/**
 * Avviso su Telegram quando sta arrivando una festività (prossimi 7 giorni) per cui non è ancora stato scelto
 * se restare aperti o chiusi. Ogni festività viene segnalata UNA volta sola, dalle 8 del mattino in poi.
 */
export async function notifyStaffFestivitaDaConfigurare(): Promise<void> {
  try {
    const prefs = await leggiPreferenzeTelegram();
    if (!prefs.festivita) return;
    if (adessoInItalia().minuti < 8 * 60) return;
    if (Date.now() - ultimoTentativoFestivita < 10 * 60 * 1000) return;

    const prossime = (await getProssimeFestivitaTavoly(7)).filter((f) => !f.haEccezione && f.giorniMancanti >= 0);
    if (prossime.length === 0) return;

    // Ogni festività si "prenota" prima dell'invio: chi non riesce a prenotarla l'ha già mandata qualcun altro
    const nuove: typeof prossime = [];
    for (const f of prossime) {
      try {
        await prisma.localSetting.create({ data: { key: `telegram_festivita_${f.data}`, value: "inviato" } });
        nuove.push(f);
      } catch {
        // già segnalata
      }
    }
    if (nuove.length === 0) return;

    const righe = nuove.map((f) => {
      const quando = f.giorniMancanti === 0 ? "OGGI" : f.giorniMancanti === 1 ? "domani" : `tra ${f.giorniMancanti} giorni`;
      return `  • <b>${esc(f.nome)}</b> — ${esc(f.dataFormattata)} (${quando})`;
    });
    const msg = `🗓️ <b>FESTIVITÀ IN ARRIVO DA CONFIGURARE</b>\n\n${righe.join("\n")}\n\n👉 Apri Orari › Festività per scegliere se restare aperti o chiusi e con quale orario.`;

    const sent = await sendStaffTelegramMessage(msg);
    if (!sent.ok) {
      ultimoTentativoFestivita = Date.now();
      await prisma.localSetting
        .deleteMany({ where: { key: { in: nuove.map((f) => `telegram_festivita_${f.data}`) } } })
        .catch(() => null);
    }
  } catch (err) {
    console.error("[Telegram Staff] Errore avviso festività:", err);
  }
}

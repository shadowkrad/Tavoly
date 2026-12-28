import { prisma } from "@/lib/prisma";

/**
 * Quali email automatiche partono verso i clienti (come per le notifiche Telegram).
 * Tutto attivo di default; chi non le vuole le spegne in Impostazioni → Notifiche → Email.
 */
export const TIPI_EMAIL = [
  { key: "confermaPrenotazione", titolo: "Conferma della prenotazione", desc: "Subito dopo che il cliente prenota un tavolo." },
  { key: "annullamento", titolo: "Prenotazione annullata", desc: "Quando annulli o non confermi una prenotazione." },
] as const;

export type ChiaveEmail = (typeof TIPI_EMAIL)[number]["key"];
export type PreferenzeEmail = Record<ChiaveEmail, boolean>;

export const PREFERENZE_EMAIL_DEFAULT: PreferenzeEmail = {
  confermaPrenotazione: true,
  annullamento: true,
};

const CHIAVE = "email_notifiche_prefs";

export async function leggiPreferenzeEmail(): Promise<PreferenzeEmail> {
  try {
    const riga = await prisma.localSetting.findUnique({ where: { key: CHIAVE } });
    if (!riga?.value) return { ...PREFERENZE_EMAIL_DEFAULT };
    const salvate = JSON.parse(riga.value);
    const out = { ...PREFERENZE_EMAIL_DEFAULT };
    for (const t of TIPI_EMAIL) if (typeof salvate?.[t.key] === "boolean") out[t.key] = salvate[t.key];
    return out;
  } catch {
    return { ...PREFERENZE_EMAIL_DEFAULT };
  }
}

export async function salvaPreferenzeEmail(nuove: Record<string, unknown>): Promise<PreferenzeEmail> {
  const attuali = await leggiPreferenzeEmail();
  for (const t of TIPI_EMAIL) if (typeof nuove[t.key] === "boolean") attuali[t.key] = nuove[t.key] as boolean;
  const value = JSON.stringify(attuali);
  await prisma.localSetting.upsert({ where: { key: CHIAVE }, update: { value }, create: { key: CHIAVE, value } });
  return attuali;
}

export async function emailAttiva(tipo: ChiaveEmail): Promise<boolean> {
  return (await leggiPreferenzeEmail())[tipo];
}

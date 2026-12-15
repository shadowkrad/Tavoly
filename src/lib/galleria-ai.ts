// Galleria AI (1.3.1): salva le immagini generate dall'AI, applica i limiti e le serve al gestionale.
import sharp from "sharp";
import { prisma } from "@/lib/prisma";

// La tabella si crea qui, alla prima richiesta, in tutti i gestionali: lo script di aggiornamento nasconde gli errori
// di `prisma db push` e in alcuni moduli `ensureDatabase()` non crea tabelle. È sicuro rieseguirla (IF NOT EXISTS).
let tabellaPronta: Promise<void> | null = null;
export function assicuraTabella(): Promise<void> {
  if (!tabellaPronta) {
    tabellaPronta = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "CreazioneAi" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "richiestaId" TEXT,
          "tipo" TEXT NOT NULL,
          "formato" TEXT NOT NULL,
          "richiesta" TEXT NOT NULL,
          "settore" TEXT NOT NULL DEFAULT '',
          "stile" TEXT NOT NULL DEFAULT '',
          "livello" TEXT NOT NULL DEFAULT 'STANDARD',
          "costoLampi" INTEGER NOT NULL DEFAULT 1,
          "mime" TEXT NOT NULL DEFAULT 'image/webp',
          "immagine" BLOB NOT NULL,
          "miniatura" BLOB NOT NULL,
          "byte" INTEGER NOT NULL DEFAULT 0,
          "larghezza" INTEGER NOT NULL DEFAULT 0,
          "altezza" INTEGER NOT NULL DEFAULT 0,
          "preferita" BOOLEAN NOT NULL DEFAULT 0,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "CreazioneAi_richiestaId_key" ON "CreazioneAi"("richiestaId");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "CreazioneAi_createdAt_idx" ON "CreazioneAi"("createdAt");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "CreazioneAi_preferita_idx" ON "CreazioneAi"("preferita");`);
    })().catch((e) => {
      tabellaPronta = null; // al prossimo tentativo si riprova
      throw e;
    });
  }
  return tabellaPronta;
}

export const LIMITI_GALLERIA = {
  creazioni: 60,
  byteTotali: 25 * 1024 * 1024,
  preferite: 20,
  latoMassimo: 1600,
  latoMiniatura: 400,
  /** Se la conversione non riesce si tiene l'originale solo se pesa meno di così. */
  originaleMassimo: 1024 * 1024,
};

export const TIPI_GALLERIA = ["BUONO_ORIZZONTALE", "BUONO_VERTICALE", "TESSERA", "BIGLIETTO", "COORDINATO", "LOCANDINA"] as const;
export type TipoGalleria = (typeof TIPI_GALLERIA)[number];

export interface NuovaCreazione {
  dataBase64: string;
  tipo: TipoGalleria;
  formato: string;
  richiesta: string;
  settore?: string;
  stile?: string;
  livello?: string;
  costoLampi?: number;
  richiestaId?: string;
}

export interface VoceGalleria {
  id: string;
  tipo: string;
  formato: string;
  richiesta: string;
  stile: string;
  livello: string;
  larghezza: number;
  altezza: number;
  byte: number;
  preferita: boolean;
  createdAt: string;
}

const SELEZIONE_VOCE = {
  id: true, tipo: true, formato: true, richiesta: true, stile: true, livello: true,
  larghezza: true, altezza: true, byte: true, preferita: true, createdAt: true,
} as const;

function inVoce(r: any): VoceGalleria {
  return { ...r, createdAt: new Date(r.createdAt).toISOString() };
}

/** Riduce l'immagine (WebP, lato lungo ≤ 1600 px) e crea la miniatura (400 px). */
async function preparaImmagini(base64: string): Promise<{ immagine: Buffer; miniatura: Buffer; mime: string; larghezza: number; altezza: number }> {
  const originale = Buffer.from(base64, "base64");
  // Deve essere davvero un'immagine: altrimenti non si salva nulla.
  const meta = await sharp(originale).metadata().catch(() => null);
  if (!meta?.width || !meta?.height) throw new Error("Il file ricevuto non è un'immagine valida");
  try {
    const grande = await sharp(originale)
      .rotate()
      .resize({ width: LIMITI_GALLERIA.latoMassimo, height: LIMITI_GALLERIA.latoMassimo, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const mini = await sharp(grande.data)
      .resize({ width: LIMITI_GALLERIA.latoMiniatura, height: LIMITI_GALLERIA.latoMiniatura, fit: "inside" })
      .webp({ quality: 70 })
      .toBuffer();
    return { immagine: grande.data, miniatura: mini, mime: "image/webp", larghezza: grande.info.width, altezza: grande.info.height };
  } catch {
    // Ripiego: si tiene l'immagine ricevuta solo se è leggera; la miniatura è la stessa immagine.
    if (originale.length > LIMITI_GALLERIA.originaleMassimo) throw new Error("Immagine troppo pesante e non convertibile");
    return { immagine: originale, miniatura: originale, mime: "image/png", larghezza: 0, altezza: 0 };
  }
}

/** Fa spazio cancellando le creazioni più vecchie NON preferite. Restituisce quante ne ha tolte. */
async function faiSpazio(byteNuovi: number): Promise<{ ok: boolean; tolte: number }> {
  let tolte = 0;
  for (let giro = 0; giro < 100; giro++) {
    const [conteggio, somma] = await Promise.all([prisma.creazioneAi.count(), prisma.creazioneAi.aggregate({ _sum: { byte: true } })]);
    const totale = somma._sum.byte ?? 0;
    if (conteggio < LIMITI_GALLERIA.creazioni && totale + byteNuovi <= LIMITI_GALLERIA.byteTotali) return { ok: true, tolte };
    const vecchia = await prisma.creazioneAi.findFirst({ where: { preferita: false }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (!vecchia) return { ok: false, tolte };
    await prisma.creazioneAi.delete({ where: { id: vecchia.id } });
    tolte++;
  }
  return { ok: false, tolte };
}

export type EsitoSalvataggio =
  | { ok: true; voce: VoceGalleria; tolte: number; giaPresente?: boolean }
  | { ok: false; motivo: "PIENA_DI_PREFERITE" | "ERRORE"; messaggio: string };

export async function salvaCreazione(n: NuovaCreazione): Promise<EsitoSalvataggio> {
  await assicuraTabella();
  try {
    if (n.richiestaId) {
      const gia = await prisma.creazioneAi.findUnique({ where: { richiestaId: n.richiestaId }, select: SELEZIONE_VOCE });
      if (gia) return { ok: true, voce: inVoce(gia), tolte: 0, giaPresente: true };
    }
    const img = await preparaImmagini(n.dataBase64);
    const byte = img.immagine.length + img.miniatura.length;
    const spazio = await faiSpazio(byte);
    if (!spazio.ok) {
      return { ok: false, motivo: "PIENA_DI_PREFERITE", messaggio: "La galleria è piena di creazioni preferite: togline qualcuna dai preferiti o cancellane una." };
    }
    const r = await prisma.creazioneAi.create({
      data: {
        richiestaId: n.richiestaId || null,
        tipo: n.tipo,
        formato: n.formato,
        richiesta: n.richiesta.slice(0, 300),
        settore: n.settore || "",
        stile: n.stile || "",
        livello: n.livello || "STANDARD",
        costoLampi: n.costoLampi ?? 1,
        mime: img.mime,
        immagine: new Uint8Array(img.immagine),
        miniatura: new Uint8Array(img.miniatura),
        byte,
        larghezza: img.larghezza,
        altezza: img.altezza,
      },
      select: SELEZIONE_VOCE,
    });
    return { ok: true, voce: inVoce(r), tolte: spazio.tolte };
  } catch (e: any) {
    return { ok: false, motivo: "ERRORE", messaggio: e?.message || "Salvataggio non riuscito" };
  }
}

export async function elencoGalleria(): Promise<{ voci: VoceGalleria[]; creazioni: number; byte: number; preferite: number }> {
  await assicuraTabella();
  const [voci, somma, preferite] = await Promise.all([
    prisma.creazioneAi.findMany({ orderBy: [{ preferita: "desc" }, { createdAt: "desc" }], select: SELEZIONE_VOCE }),
    prisma.creazioneAi.aggregate({ _sum: { byte: true } }),
    prisma.creazioneAi.count({ where: { preferita: true } }),
  ]);
  return { voci: voci.map(inVoce), creazioni: voci.length, byte: somma._sum.byte ?? 0, preferite };
}

export async function leggiImmagine(id: string, miniatura: boolean): Promise<{ dati: Buffer; mime: string } | null> {
  await assicuraTabella();
  const r = await prisma.creazioneAi.findUnique({ where: { id }, select: { immagine: true, miniatura: true, mime: true } });
  if (!r) return null;
  return { dati: Buffer.from(miniatura ? r.miniatura : r.immagine), mime: r.mime };
}

export async function impostaPreferita(id: string, preferita: boolean): Promise<{ ok: boolean; messaggio?: string }> {
  await assicuraTabella();
  if (preferita) {
    const n = await prisma.creazioneAi.count({ where: { preferita: true } });
    if (n >= LIMITI_GALLERIA.preferite) return { ok: false, messaggio: `Puoi tenere al massimo ${LIMITI_GALLERIA.preferite} creazioni preferite.` };
  }
  try {
    await prisma.creazioneAi.update({ where: { id }, data: { preferita } });
    return { ok: true };
  } catch {
    return { ok: false, messaggio: "Creazione non trovata." };
  }
}

export async function eliminaCreazione(id: string): Promise<boolean> {
  await assicuraTabella();
  try {
    await prisma.creazioneAi.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}

/**
 * Locandine dello Studio Grafico (1.3.1): se la risposta del Core contiene un'immagine, la salva subito in galleria
 * (lato server) e aggiunge `galleriaId` alla risposta, senza toglierle l'immagine: lo Studio continua a funzionare come prima.
 * Se il salvataggio fallisce non succede nulla di grave: la locandina resta usabile, semplicemente non entra in galleria.
 */
export async function aggiungiAllaGalleria(
  data: any,
  info: { richiesta: string; settore: string; formato: string; livello: string; stile?: string }
): Promise<any> {
  if (!data || typeof data !== "object" || !data.ok || typeof data.dataBase64 !== "string" || !data.dataBase64) return data;
  const r = await salvaCreazione({
    dataBase64: data.dataBase64,
    tipo: "LOCANDINA",
    formato: info.formato,
    richiesta: info.richiesta || "Locandina",
    settore: info.settore,
    stile: info.stile,
    livello: info.livello,
    costoLampi: info.livello === "PRO" ? 2 : 1,
  });
  if (r.ok) return { ...data, galleriaId: r.voce.id };
  console.error("[galleria-ai] locandina non salvata:", r.messaggio);
  return { ...data, galleriaNonSalvata: true };
}

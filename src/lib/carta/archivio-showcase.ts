// Dove ogni gestionale tiene la configurazione "showcase" (qui anche le scelte grafiche `cartaGraficaV2`).
// QUESTO È L'UNICO FILE DEL MOTORE CHE CAMBIA DA UN MODULO ALL'ALTRO: non viene copiato da sync-carta.mjs.
import { prisma } from "@/lib/prisma";

/** Configurazione grezza + colore di riferimento dell'attività (serve se l'esercente non ne ha scelto uno). */
export async function leggiShowcase(): Promise<{ raw: Record<string, any>; coloreAccento: string }> {
  const row = await prisma.localSetting.findUnique({ where: { key: "showcase_config" } });
  let raw: Record<string, any> = {};
  try {
    if (row?.value) raw = JSON.parse(row.value);
  } catch {
    raw = {};
  }
  return { raw, coloreAccento: "#d97706" };
}

export async function scriviShowcase(raw: Record<string, any>): Promise<void> {
  const value = JSON.stringify(raw);
  await prisma.localSetting.upsert({ where: { key: "showcase_config" }, create: { key: "showcase_config", value }, update: { value } });
}

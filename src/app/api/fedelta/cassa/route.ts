import { NextRequest, NextResponse } from "next/server";
import { clienteDaQr } from "@/lib/qr-tessera";
import { prisma, ensureDatabase } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/auth";
import { z } from "zod";
import { cercaClientePerTelefono } from "@/lib/clienti-telefono";
import { leggiRegole, puntiPerImporto, accreditaPunti, riscattaPremio, rettificaPunti, stornaMovimento, assicuraTokenTessera } from "@/lib/fidelity";

/** Cerca un cliente per telefono (anche con spazi o +39), per link/codice tessera o per nome. */
async function trovaClienti(q: string) {
  const testo = q.trim();
  if (!testo) return [];

  // codice della tessera letto con la fotocamera
  if (testo.startsWith("TQR.")) {
    const id = await clienteDaQr(testo);
    return id ? prisma.customerProfile.findMany({ where: { id } }) : [];
  }

  const daLink = testo.includes("/tessera/") ? testo.split("/tessera/")[1].split(/[?#/]/)[0] : testo;
  const perToken = await prisma.customerProfile.findUnique({ where: { loyaltyToken: daLink } });
  if (perToken) return [perToken];

  const cifre = testo.replace(/\D/g, "");
  if (cifre.length >= 5) {
    const trovato = await cercaClientePerTelefono(testo);
    if (trovato) return prisma.customerProfile.findMany({ where: { id: trovato.id } });
  }
  return prisma.customerProfile.findMany({
    where: {
      NOT: { phoneNumber: { startsWith: "CANCELLATO" } },
      name: { contains: testo },
    },
    orderBy: [{ name: "asc" }],
    take: 8,
  });
}

export async function GET(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  await ensureDatabase();

  const q = req.nextUrl.searchParams.get("q") || "";
  const regole = await leggiRegole();
  const trovati = await trovaClienti(q);

  const clienti = await Promise.all(
    trovati.map(async (c) => ({
      id: c.id,
      nome: c.name,
      cognome: "",
      telefono: c.phoneNumber,
      punti: c.loyaltyPoints,
      tokenTessera: await assicuraTokenTessera(c.id),
    }))
  );
  return NextResponse.json({ regole, clienti });
}

const operazioneSchema = z.discriminatedUnion("azione", [
  z.object({
    azione: z.literal("ACCREDITA"),
    clienteId: z.string().min(1),
    importo: z.number().min(0).max(100000).optional(),
    punti: z.number().int().min(0).max(100000).optional(),
  }),
  z.object({
    azione: z.literal("RISCATTA"),
    clienteId: z.string().min(1),
    premioId: z.string().min(1),
  }),
  z.object({
    azione: z.literal("RETTIFICA"),
    clienteId: z.string().min(1),
    punti: z.number().int().min(1).max(100000),
    direzione: z.enum(["AGGIUNGI", "TOGLI"]),
    motivo: z.string().max(160).optional(),
  }),
  z.object({
    azione: z.literal("STORNA"),
    clienteId: z.string().min(1),
    movimentoId: z.string().min(1),
  }),
]);

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  await ensureDatabase();

  const parsed = operazioneSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dati non validi" }, { status: 400 });
  const dati = parsed.data;
  const operatore = "Staff";

  try {
    const regole = await leggiRegole();
    if (!regole.enabled) {
      return NextResponse.json({ error: "Il programma fedeltà non è attivo (si attiva in Impostazioni)" }, { status: 400 });
    }

    if (dati.azione === "ACCREDITA") {
      const daSpesa = puntiPerImporto(dati.importo ?? 0, regole);
      const manuali = dati.punti ?? 0;
      const totale = daSpesa + manuali;
      if (totale <= 0) return NextResponse.json({ error: "Indica l'importo speso o i punti da dare" }, { status: 400 });
      const descrizione =
        daSpesa > 0 && manuali > 0
          ? `Cassa: spesa ${dati.importo?.toFixed(2)} € (+${daSpesa}) e punti extra (+${manuali})`
          : daSpesa > 0
            ? `Cassa: spesa ${dati.importo?.toFixed(2)} € (+${daSpesa} pt)`
            : `Punti extra (+${manuali} pt)`;
      const r = await accreditaPunti(
        {
          clienteId: dati.clienteId,
          punti: totale,
          origine: daSpesa > 0 ? "SPESA" : "MANUALE",
          importo: dati.importo ?? null,
          descrizione,
          operatore,
        },
        regole
      );
      return NextResponse.json({ success: true, accreditati: totale, bonusBenvenuto: r.bonusBenvenuto, saldo: r.saldo });
    }

    if (dati.azione === "RETTIFICA") {
      const r = await rettificaPunti({
        clienteId: dati.clienteId,
        punti: dati.punti,
        direzione: dati.direzione,
        motivo: dati.motivo,
        operatore,
      });
      return NextResponse.json({ success: true, punti: dati.punti, direzione: dati.direzione, saldo: r.saldo });
    }

    if (dati.azione === "STORNA") {
      const r = await stornaMovimento({
        clienteId: dati.clienteId,
        movimentoId: dati.movimentoId,
        operatore,
      });
      return NextResponse.json({ success: true, stornati: r.stornati, saldo: r.saldo });
    }

    const r = await riscattaPremio(dati.clienteId, dati.premioId, operatore);
    const { notifyStaffVoucherOrReward } = await import("@/lib/telegram-staff");
    notifyStaffVoucherOrReward({
      tipo: "PREMIO",
      titolo: "PREMIO FEDELTÀ RISCATTATO",
      dettaglio: `${r.premio.name}${r.buono?.codice ? ` · Buono ${r.buono.codice}` : ""} (Saldo residuo: ${r.saldo} pt)`,
    }).catch(() => null);
    return NextResponse.json({ success: true, premio: r.premio, saldo: r.saldo, buono: r.buono });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Operazione non riuscita" }, { status: 400 });
  }
}

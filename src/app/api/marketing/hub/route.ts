import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaffAuthenticated } from "@/lib/auth";
import { leggiBrand } from "@/lib/brand-locale";
import { eseguiBuoniCompleanno, leggiRegoleCompleanno, prossimoCompleanno } from "@/lib/compleanni";
import { assicuraTokenTessera, leggiRegole } from "@/lib/fidelity";
import { emettiBuono, TipoValore } from "@/lib/buoni";
import { numeroPerWhatsApp, puoRicevereMessaggi } from "@/lib/phone";

export const dynamic = "force-dynamic";

const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function etichettaBuono(b: { tipoValore: string; importoIniziale: number; percentuale: number | null; descrizioneServizio: string | null }): string {
  if (b.tipoValore === "PERCENTUALE" && b.percentuale) return `Sconto -${b.percentuale}%`;
  if (b.tipoValore === "SERVIZIO" && b.descrizioneServizio) return b.descrizioneServizio;
  return `Buono ${b.importoIniziale.toFixed(2).replace(".00", "")} €`;
}

export async function GET(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }

  // Se l'automazione compleanni e' attiva in Impostazioni, genera eventuali buoni mancanti in finestra
  await eseguiBuoniCompleanno({ host: req.headers.get("host") }).catch(() => null);

  const oggi = new Date();
  const inizioOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  const msGiorno = 86400000;

  const [brand, regoleCompleanno, regoleFedelta, clientiRaw, buoniCompleanno] = await Promise.all([
    leggiBrand(),
    leggiRegoleCompleanno(),
    leggiRegole(),
    prisma.customerProfile.findMany({
      where: { NOT: { phoneNumber: { startsWith: "CANCELLATO" } } },
      orderBy: { name: "asc" },
    }),
    prisma.giftCard.findMany({
      where: { motivo: "COMPLEANNO", stato: "ATTIVA" },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const mappaBuoni = new Map<string, (typeof buoniCompleanno)[number]>();
  for (const b of buoniCompleanno) {
    if (b.clienteId && !mappaBuoni.has(b.clienteId)) {
      mappaBuoni.set(b.clienteId, b);
    }
  }

  let conCellulare = 0;
  let conDataNascita = 0;
  let conConsensoMarketing = 0;

  const compleanni: Array<{
    id: string;
    nome: string;
    telefono: string;
    waNumero: string;
    email: string | null;
    consensoMarketing: boolean;
    punti: number;
    visite: number;
    giornoMese: string;
    giorniMancanti: number;
    annoCompleanno: number;
    buono: { id: string; codice: string; tokenPubblico: string | null; etichetta: string } | null;
  }> = [];

  const inattivi: Array<{
    id: string;
    nome: string;
    telefono: string;
    waNumero: string;
    email: string | null;
    consensoMarketing: boolean;
    punti: number;
    visite: number;
    giorniAssenza: number;
  }> = [];

  const vip: Array<{
    id: string;
    nome: string;
    telefono: string;
    waNumero: string;
    email: string | null;
    consensoMarketing: boolean;
    punti: number;
    visite: number;
    isVip: boolean;
  }> = [];

  const premiOrdinati = [...(regoleFedelta.rewards || [])].sort((a, b) => a.pointsRequired - b.pointsRequired);
  const candidatiPremio: Array<{
    cliente: (typeof clientiRaw)[number];
    waNumero: string;
    premioNome: string;
    puntiRichiesti: number;
    puntiMancanti: number;
  }> = [];

  for (const c of clientiRaw) {
    const okWa = puoRicevereMessaggi(c.phoneNumber);
    const waNumero = okWa ? numeroPerWhatsApp(c.phoneNumber) : "";
    if (okWa) conCellulare++;
    if (c.birthDate) conDataNascita++;
    if (c.marketingConsent) conConsensoMarketing++;

    // 1. Compleanni entro 60 giorni
    if (c.birthDate) {
      const pross = prossimoCompleanno(c.birthDate, oggi);
      const giorniMancanti = Math.round((pross.getTime() - inizioOggi.getTime()) / msGiorno);
      if (giorniMancanti >= 0 && giorniMancanti <= 60) {
        const b = mappaBuoni.get(c.id);
        compleanni.push({
          id: c.id,
          nome: c.name,
          telefono: c.phoneNumber,
          waNumero,
          email: c.email,
          consensoMarketing: c.marketingConsent,
          punti: c.loyaltyPoints,
          visite: c.visitCount,
          giornoMese: `${pross.getDate()} ${MESI_BREVI[pross.getMonth()]}`,
          giorniMancanti,
          annoCompleanno: pross.getFullYear(),
          buono: b
            ? {
                id: b.id,
                codice: b.codice,
                tokenPubblico: b.tokenPubblico,
                etichetta: etichettaBuono(b),
              }
            : null,
        });
      }
    }

    // 2. Clienti inattivi da almeno 45 giorni
    if (c.lastVisitAt) {
      const giorniAssenza = Math.floor((inizioOggi.getTime() - new Date(c.lastVisitAt).getTime()) / msGiorno);
      if (giorniAssenza >= 45) {
        inattivi.push({
          id: c.id,
          nome: c.name,
          telefono: c.phoneNumber,
          waNumero,
          email: c.email,
          consensoMarketing: c.marketingConsent,
          punti: c.loyaltyPoints,
          visite: c.visitCount,
          giorniAssenza,
        });
      }
    }

    // 3. VIP & Abituali
    if (c.isVip || c.visitCount >= 3 || c.loyaltyPoints >= 50) {
      vip.push({
        id: c.id,
        nome: c.name,
        telefono: c.phoneNumber,
        waNumero,
        email: c.email,
        consensoMarketing: c.marketingConsent,
        punti: c.loyaltyPoints,
        visite: c.visitCount,
        isVip: c.isVip,
      });
    }

    // 4. Quasi a premio (o premio gia' sbloccabile)
    if (regoleFedelta.enabled && premiOrdinati.length > 0 && c.loyaltyPoints > 0) {
      const prossimo = premiOrdinati.find((p) => p.pointsRequired > c.loyaltyPoints);
      const sbloccato = [...premiOrdinati].reverse().find((p) => c.loyaltyPoints >= p.pointsRequired);
      if (sbloccato) {
        candidatiPremio.push({
          cliente: c,
          waNumero,
          premioNome: sbloccato.name,
          puntiRichiesti: sbloccato.pointsRequired,
          puntiMancanti: 0,
        });
      } else if (prossimo) {
        const mancanti = prossimo.pointsRequired - c.loyaltyPoints;
        const soglia = Math.max(15, Math.ceil(prossimo.pointsRequired * 0.35));
        if (mancanti <= soglia) {
          candidatiPremio.push({
            cliente: c,
            waNumero,
            premioNome: prossimo.name,
            puntiRichiesti: prossimo.pointsRequired,
            puntiMancanti: mancanti,
          });
        }
      }
    }
  }

  compleanni.sort((a, b) => a.giorniMancanti - b.giorniMancanti || a.nome.localeCompare(b.nome));
  inattivi.sort((a, b) => b.visite - a.visite || a.giorniAssenza - b.giorniAssenza);
  vip.sort((a, b) => Number(b.isVip) - Number(a.isVip) || b.visite - a.visite || b.punti - a.punti);
  candidatiPremio.sort((a, b) => a.puntiMancanti - b.puntiMancanti || b.cliente.loyaltyPoints - a.cliente.loyaltyPoints);

  const quasiAPremio = await Promise.all(
    candidatiPremio.slice(0, 30).map(async (x) => ({
      id: x.cliente.id,
      nome: x.cliente.name,
      telefono: x.cliente.phoneNumber,
      waNumero: x.waNumero,
      email: x.cliente.email,
      consensoMarketing: x.cliente.marketingConsent,
      punti: x.cliente.loyaltyPoints,
      premioNome: x.premioNome,
      puntiRichiesti: x.puntiRichiesti,
      puntiMancanti: x.puntiMancanti,
      tokenTessera: x.cliente.loyaltyToken || (await assicuraTokenTessera(x.cliente.id)),
    }))
  );

  return NextResponse.json({
    nomeAttivita: brand.nome,
    settore: "ristorazione",
    regoleCompleanno,
    fedeltaAttiva: regoleFedelta.enabled,
    statisticheRubrica: {
      totaleClienti: clientiRaw.length,
      conCellulare,
      conDataNascita,
      senzaDataNascita: Math.max(0, clientiRaw.length - conDataNascita),
      conConsensoMarketing,
    },
    compleanni,
    quasiAPremio,
    inattivi: inattivi.slice(0, 50),
    vip: vip.slice(0, 50),
  });
}

// Emissione rapida del Buono Compleanno dalla Cabina Marketing per un singolo cliente
export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const clienteId = typeof body?.clienteId === "string" ? body.clienteId : "";
  if (!clienteId) {
    return NextResponse.json({ error: "Cliente non valido" }, { status: 400 });
  }

  const cliente = await prisma.customerProfile.findUnique({ where: { id: clienteId } });
  if (!cliente) {
    return NextResponse.json({ error: "Cliente non trovato" }, { status: 404 });
  }

  const regole = await leggiRegoleCompleanno();
  const tipoValore: TipoValore = ["IMPORTO", "PERCENTUALE", "SERVIZIO"].includes(body?.tipoValore)
    ? body.tipoValore
    : regole.tipoValore;
  const anno = Number(body?.anno) || new Date().getFullYear();
  const marcatore = `Buono compleanno ${anno}`;

  const esistente = await prisma.giftCard.findFirst({
    where: { clienteId, motivo: "COMPLEANNO", stato: "ATTIVA", note: { contains: marcatore } },
  });
  if (esistente) {
    return NextResponse.json({
      ok: true,
      buono: {
        id: esistente.id,
        codice: esistente.codice,
        tokenPubblico: esistente.tokenPubblico,
        etichetta: etichettaBuono(esistente),
      },
    });
  }

  const validitaGiorni = Number.isFinite(Number(body?.validitaGiorni)) ? Number(body.validitaGiorni) : regole.validitaGiorni || 30;
  const scadenza = validitaGiorni > 0 ? new Date(Date.now() + validitaGiorni * 86400000) : null;

  try {
    const creato = await emettiBuono({
      motivo: "COMPLEANNO",
      tipoValore,
      importo: tipoValore === "IMPORTO" ? Number(body?.importo) || regole.importo || 10 : null,
      percentuale: tipoValore === "PERCENTUALE" ? Number(body?.percentuale) || regole.percentuale || 20 : null,
      descrizioneServizio:
        tipoValore === "SERVIZIO" ? (typeof body?.servizio === "string" && body.servizio.trim()) || regole.servizio || "Dolce o calice di benvenuto" : null,
      dataScadenza: scadenza,
      spesaMinima: regole.spesaMinima > 0 ? regole.spesaMinima : null,
      usoParziale: false,
      clienteId: cliente.id,
      beneficiarioNome: cliente.name,
      note: `${marcatore} (da Cabina Marketing)`,
      operatore: "Staff",
    });

    return NextResponse.json({
      ok: true,
      buono: {
        id: creato.id,
        codice: creato.codice,
        tokenPubblico: creato.tokenPubblico,
        etichetta: etichettaBuono(creato),
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Impossibile creare il buono compleanno" }, { status: 400 });
  }
}

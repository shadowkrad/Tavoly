import { puoOperare } from "@/lib/accesso";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { prossimoCompleanno } from "@/lib/compleanni";
import { notifyStaffUpcomingBirthdays } from "@/lib/telegram-staff";

export const dynamic = "force-dynamic";

const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

export async function GET() {
  if (!(await puoOperare())) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }
  try {
    const [reservations, takeaways, clientiCompleanno] = await Promise.all([
      prisma.reservation
        .findMany({
          take: 8,
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []),
      prisma.takeawayOrder
        .findMany({
          take: 8,
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []),
      prisma.customerProfile
        .findMany({
          where: {
            birthDate: { not: null },
            NOT: { phoneNumber: { startsWith: "CANCELLATO" } },
          },
          select: { id: true, name: true, phoneNumber: true, email: true, birthDate: true },
        })
        .catch(() => []),
    ]);

    const oggi = new Date();
    const inizioOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
    const msGiorno = 86400000;

    const notifCompleanni = clientiCompleanno
      .map((c) => {
        if (!c.birthDate) return null;
        const pross = prossimoCompleanno(c.birthDate, oggi);
        const giorniMancanti = Math.round((pross.getTime() - inizioOggi.getTime()) / msGiorno);
        if (giorniMancanti < 0 || giorniMancanti > 7) return null;
        const giornoMese = `${pross.getDate()} ${MESI_BREVI[pross.getMonth()]}`;
        const quando =
          giorniMancanti === 0
            ? "oggi"
            : giorniMancanti === 1
              ? "domani"
              : `tra ${giorniMancanti} giorni`;
        return {
          id: `bday-${c.id}-${pross.getFullYear()}`,
          tipo: "COMPLEANNO" as const,
          titolo: `Compleanno ${quando}: ${c.name}`,
          descrizione: `${giornoMese} · ${c.phoneNumber || c.email || "Apri scheda per fare gli auguri"}`,
          timestamp: inizioOggi.toISOString(),
          link: `/dashboard/clienti/${c.id}`,
          isUnread: true,
          _giorniMancanti: giorniMancanti,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a._giorniMancanti - b._giorniMancanti)
      .slice(0, 8)
      .map(({ _giorniMancanti, ...rest }) => rest);

    const notifPrenotazioni = reservations.map((r) => ({
      id: `res-${r.id}`,
      tipo: "PRENOTAZIONE" as const,
      titolo: `Prenotazione: ${r.customerName}`,
      descrizione: `${r.guestCount} ospiti · Turno ${r.timeSlot}${r.notes ? ` · Note: ${r.notes}` : ""}`,
      timestamp: r.createdAt.toISOString(),
      link: "/dashboard/prenotazioni",
      isUnread: r.status === "IN_ATTESA" || r.status === "CONFERMATA",
    }));

    const notifAsporto = takeaways.map((t) => ({
      id: `take-${t.id}`,
      tipo: "ASPORTO" as const,
      titolo: `Asporto: ${t.customerName}`,
      descrizione: `Ritiro ore ${t.pickupTime} · ${t.itemsSummary}`,
      timestamp: t.createdAt.toISOString(),
      link: "/dashboard/asporto",
      isUnread: t.status === "IN_CODA" || t.status === "IN_PREPARAZIONE",
    }));

    // Unisci: compleanni imminenti + prenotazioni e asporto ordinati per data più recente
    const attivita = [...notifPrenotazioni, ...notifAsporto].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    const all = [...notifCompleanni, ...attivita];

    // Riepilogo giornaliero compleanni su Telegram (se attivo, max 1 volta al giorno)
    notifyStaffUpcomingBirthdays().catch(() => null);

    return NextResponse.json({ notifiche: all.slice(0, 20) });
  } catch (error) {
    console.error("Errore fetch notifiche API:", error);
    return NextResponse.json({ notifiche: [] });
  }
}

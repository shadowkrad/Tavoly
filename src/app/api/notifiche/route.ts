import { puoOperare } from "@/lib/accesso";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notificheCompleanni, notificheFestivita } from "@/lib/compleanni-notifiche";
import { getProssimeFestivitaTavoly } from "@/lib/festivita-italiane";
import { notifyStaffUpcomingBirthdays } from "@/lib/telegram-staff";

export const dynamic = "force-dynamic";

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

    const notifCompleanni = notificheCompleanni(
      clientiCompleanno.map((c) => ({
        id: c.id,
        nome: c.name,
        contatto: c.phoneNumber || c.email,
        nascita: c.birthDate,
      })),
    );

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
    const festivita = await getProssimeFestivitaTavoly(7).catch(() => []);
    const all = [...notificheFestivita(festivita), ...notifCompleanni, ...attivita];

    // Riepilogo giornaliero compleanni su Telegram (se attivo, max 1 volta al giorno)
    notifyStaffUpcomingBirthdays().catch(() => null);

    return NextResponse.json({ notifiche: all.slice(0, 20) });
  } catch (error) {
    console.error("Errore fetch notifiche API:", error);
    return NextResponse.json({ notifiche: [] });
  }
}

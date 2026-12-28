"use server";
import { senzaTag } from "@/lib/testo-pubblico";
import { normalizePhone, parseDataNascita } from "@/lib/phone";
import { registraVisitaCliente, cercaClientePerTelefono } from "@/lib/clienti-telefono";
import { gestisciPuntiSpesa } from "@/lib/fidelity";

import { risolviStatoGiornoTavoly } from "@/lib/festivita-italiane";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendNotificationMail } from "@/lib/taaaac-mailer";
import { templateAnnullamentoCliente } from "@/lib/email-annullamento";
import { leggiBrand as leggiBrandAnnullamento } from "@/lib/brand-locale";

/** Email al cliente quando il locale annulla o non conferma la prenotazione del tavolo (1.3.5). */
async function avvisaClienteAnnullamento(res: { customerName: string; email?: string | null; date: Date; timeSlot: string; guestCount: number }, eraInAttesa: boolean) {
  try {
    if (!res.email || res.email.endsWith(".local") || res.email.endsWith(".invalid")) return;
    const { emailAttiva } = await import("@/lib/email-prefs");
    if (!(await emailAttiva("annullamento"))) return;
    const brand = await leggiBrandAnnullamento();
    const data = new Date(res.date).toLocaleDateString("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const tpl = templateAnnullamentoCliente({
      nomeCliente: res.customerName,
      quando: `${data} alle ${res.timeSlot}`,
      dettaglio: `${res.guestCount} ${res.guestCount === 1 ? "persona" : "persone"}`,
      nomeAttivita: brand.nome,
      eraInAttesa,
      linkPrenota: null,
    });
    await sendNotificationMail({ to: res.email, subject: tpl.subject, html: tpl.html, senderName: brand.nome });
  } catch (err) {
    console.error("Errore invio email di annullamento:", err);
  }
}
import { triggerGoogleReviewBooster } from "@/lib/omnichannel-client";
import { clearStaffSession, isStaffAuthenticated } from "@/lib/auth";
import { puoOperare, puoCucina } from "@/lib/accesso";
import {
  publicReservationSchema,
  tablePositionSchema,
  createTableSchema,
  walkInSchema,
} from "@/lib/validations";

// Le funzioni di questo file sono richiamabili da internet da chiunque: il controllo dell'accesso
// va fatto DENTRO ciascuna (la protezione delle pagine non basta). Pubbliche sono solo
// prenotazione e asporto dal sito, più l'uscita.
async function soloOperativo() {
  if (!(await puoOperare())) throw new Error("Accesso non autorizzato");
}
async function soloCucina() {
  if (!(await puoCucina())) throw new Error("Accesso non autorizzato");
}
async function soloStaff() {
  if (!(await isStaffAuthenticated())) throw new Error("Accesso non autorizzato");
}

// --- AUTH ACTIONS ---


export async function logoutStaffAction() {
  await clearStaffSession();
  redirect("/");
}

// --- PUBLIC BOOKING ACTION ---
/** Salva la data di nascita lasciata da un cliente nel modulo di prenotazione (facoltativa): non sovrascrive quella già presente. */
async function salvaDataNascitaDaModulo(params: { phoneNumber: string; name: string; email?: string | null; birthDate?: string | null }) {
  try {
    const nascita = params.birthDate ? parseDataNascita(params.birthDate) : null;
    const tel = params.phoneNumber?.trim();
    if (!nascita || !tel || tel.length < 5) return;
    const esistente = await prisma.customerProfile.findUnique({ where: { phoneNumber: tel }, select: { id: true, birthDate: true } });
    if (esistente) {
      if (!esistente.birthDate) await prisma.customerProfile.update({ where: { id: esistente.id }, data: { birthDate: nascita } });
    } else {
      await prisma.customerProfile.create({
        data: { phoneNumber: tel, name: params.name, email: params.email || null, birthDate: nascita, visitCount: 0, loyaltyPoints: 0 },
      });
    }
  } catch (err) {
    console.warn("[Data di nascita] Non salvata:", err);
  }
}

export async function createPublicReservationAction(formData: FormData, opzioni?: { staff?: boolean }) {
  const dateStr = (formData.get("date") as string) || new Date().toISOString().split("T")[0];
  const tableId = (formData.get("tableId") as string) || null;

  const rawData = {
    customerName: formData.get("customerName"),
    phoneNumber: formData.get("phoneNumber") || formData.get("customerPhone"),
    email: formData.get("email") || formData.get("customerEmail") || undefined,
    guestCount: formData.get("guestCount"),
    date: dateStr,
    timeSlot: formData.get("timeSlot"),
    notes: formData.get("notes") || undefined,
  };

  const validation = publicReservationSchema.safeParse(senzaTag(rawData));
  if (!validation.success) {
    const firstError = validation.error.issues[0]?.message || "Dati non validi";
    return { success: false, error: firstError };
  }

  const { customerName, phoneNumber, email, guestCount, date, timeSlot, notes } = validation.data;

  // Verifica chiusura festività o ferie ristorante
  const statoGiorno = await risolviStatoGiornoTavoly(date);
  if (!statoGiorno.isLavorativo) {
    return {
      success: false,
      error: "Il ristorante è chiuso nella data selezionata: " + (statoGiorno.motivo || statoGiorno.titolo),
    };
  }

  // Blocchi orario (pause, imprevisti...): in quella fascia non si prenota
  // (solo per i clienti dal sito: lo staff può sempre inserire una prenotazione)
  if (!opzioni?.staff) {
    const { trovaBlocco, inMinuti, messaggioBlocco, DURATA_TAVOLO_MIN } = await import("@/lib/blocchi-orario");
    const minutiSlot = inMinuti(timeSlot);
    if (minutiSlot !== null) {
      const blocco = await trovaBlocco(date, minutiSlot, minutiSlot + DURATA_TAVOLO_MIN, null);
      if (blocco) return { success: false, error: messaggioBlocco(blocco) };
    }
  }

  try {
    const reservationDate = new Date(date);

    await prisma.reservation.create({
      data: {
        customerName,
        phoneNumber,
        email: email || null,
        guestCount,
        timeSlot,
        date: isNaN(reservationDate.getTime()) ? new Date() : reservationDate,
        notes: notes || null,
        status: "CONFERMATA",
        whatsappSent: true,
        isWalkIn: false,
        tableId: tableId === "" ? null : tableId,
      },
    });

    await salvaDataNascitaDaModulo({ phoneNumber, name: customerName, email, birthDate: (formData.get("birthDate") as string) || null });

    // Invio notifica email automatica (se email presente e se il locale non l'ha spenta)
    const { emailAttiva: emailAttivaConferma } = await import("@/lib/email-prefs");
    if (email && (await emailAttivaConferma("confermaPrenotazione"))) {
      const formattedDate = reservationDate.toLocaleDateString("it-IT", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      sendNotificationMail({
        to: email,
        subject: `Prenotazione Tavolo Confermata — Tavoly Restaurant`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #fed7aa; border-radius: 16px; background: #ffffff;">
            <h2 style="color: #ea580c; margin-top: 0;">🍽️ Prenotazione Confermata!</h2>
            <p style="color: #334155; font-size: 15px;">Gentile <strong>${customerName}</strong>,</p>
            <p style="color: #475569; font-size: 14px;">Il tuo tavolo presso <strong>Tavoly Restaurant</strong> è stato confermato con successo.</p>
            <div style="background: #fff7ed; border-left: 4px solid #ea580c; padding: 14px 18px; border-radius: 8px; margin: 20px 0; font-size: 14px;">
              <p style="margin: 4px 0; color: #9a3412;"><strong>Data:</strong> ${formattedDate}</p>
              <p style="margin: 4px 0; color: #9a3412;"><strong>Orario:</strong> ${timeSlot}</p>
              <p style="margin: 4px 0; color: #9a3412;"><strong>Numero Ospiti:</strong> ${guestCount} persone</p>
              ${notes ? `<p style="margin: 4px 0; color: #9a3412;"><strong>Note:</strong> ${notes}</p>` : ""}
            </div>
            <p style="color: #64748b; font-size: 13px;">Se desideri disdire o apportare modifiche alla prenotazione, rispondi direttamente a questa email.</p>
          </div>
        `,
        senderName: "Tavoly Restaurant",
      }).catch((mailErr) => console.error("Errore invio email Tavoly:", mailErr));
    }

    if (tableId) {
      await prisma.table.update({
        where: { id: tableId },
        data: { status: "PRENOTATO" },
      });
    }

    // Notifica Telegram Staff
    try {
      const { notifyStaffNewReservation } = await import("@/lib/telegram-staff");
      let assignedTableName: string | null = null;
      if (tableId) {
        const t = await prisma.table.findUnique({ where: { id: tableId } });
        if (t) assignedTableName = t.number;
      }
      notifyStaffNewReservation({
        customerName,
        phoneNumber,
        date: isNaN(reservationDate.getTime()) ? new Date() : reservationDate,
        timeSlot,
        guestCount,
        notes,
        tableName: assignedTableName,
      }).catch((tgErr) => console.warn("[Telegram Staff] Errore notifica prenotazione:", tgErr));
    } catch (tgEx) {
      // safe ignore
    }

    // Aggiornamento o creazione Scheda Cliente (Issue #9)
    try {
      // Un numero, un cliente (riconosce anche +39, spazi, ecc.). I punti fedelta' arrivano dalla spesa, non dalla prenotazione.
      await registraVisitaCliente({ telefono: phoneNumber, nome: customerName, email: email || null, note: notes || null });
    } catch {
      // opzionale
    }

    revalidatePath("/dashboard");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("[Prenotazione Pubblica] Errore inserimento:", error);
    return { success: false, error: "Impossibile completare la prenotazione al momento." };
  }
}

// Alias for modal compatibility
export async function createReservation(formData: FormData) {
  await soloOperativo();
  return createPublicReservationAction(formData, { staff: true });
}

// --- STAFF TABLE & CANVAS ACTIONS ---
export async function updateTableStatus(tableId: string, status: string) {
  await soloOperativo();
  try {
    const current = await prisma.table.findUnique({ where: { id: tableId } });
    let newSeated = current?.seatedCount || 0;

    if (status === "LIBERO") {
      newSeated = 0;
    } else if (status === "OCCUPATO" && newSeated === 0) {
      newSeated = current?.capacity || 2;
    }

    await prisma.table.update({
      where: { id: tableId },
      data: {
        status,
        seatedCount: newSeated,
      },
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore aggiornamento stato tavolo:", error);
    return { success: false, error: "Impossibile aggiornare lo stato del tavolo" };
  }
}

export async function updateTablePositionAction(tableId: string, posX: number, posY: number) {
  await soloStaff();
  const parsed = tablePositionSchema.safeParse({ tableId, posX, posY });
  if (!parsed.success) {
    return { success: false, error: "Coordinate non valide" };
  }

  try {
    await prisma.table.update({
      where: { id: parsed.data.tableId },
      data: {
        posX: Math.round(parsed.data.posX * 10) / 10,
        posY: Math.round(parsed.data.posY * 10) / 10,
      },
    });
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore salvataggio posizione tavolo:", error);
    return { success: false, error: "Errore nel salvataggio della posizione" };
  }
}

export async function updateTableSeatedCountAction(tableId: string, delta: number) {
  await soloOperativo();
  try {
    const table = await prisma.table.findFirst({ where: { OR: [{ id: tableId }, { number: tableId }] } });
    if (!table) return { success: false, error: "Tavolo non trovato" };

    const newCount = Math.max(0, Math.min(table.capacity + 4, table.seatedCount + delta));
    let newStatus = table.status;

    if (newCount === 0 && table.status === "OCCUPATO") {
      newStatus = "LIBERO";
    } else if (newCount > 0 && table.status === "LIBERO") {
      newStatus = "OCCUPATO";
    }

    await prisma.table.update({
      where: { id: tableId },
      data: {
        seatedCount: newCount,
        status: newStatus,
      },
    });

    revalidatePath("/dashboard");
    return { success: true, seatedCount: newCount };
  } catch (error) {
    console.error("Errore aggiornamento persone sedute:", error);
    return { success: false, error: "Errore durante l'aggiornamento dei coperti" };
  }
}

export async function createCustomTableAction(formData: FormData) {
  await soloStaff();
  const raw = {
    number: formData.get("number"),
    capacity: formData.get("capacity"),
    shape: formData.get("shape"),
    areaId: formData.get("areaId"),
    posX: formData.get("posX") || 50,
    posY: formData.get("posY") || 50,
  };

  const parsed = createTableSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Dati tavolo non validi" };
  }

  try {
    const existing = await prisma.table.findFirst({
      where: {
        areaId: parsed.data.areaId,
        number: parsed.data.number,
      },
    });

    if (existing) {
      return { success: false, error: `Il tavolo ${parsed.data.number} esiste già in questa sala.` };
    }

    await prisma.table.create({
      data: {
        number: parsed.data.number,
        capacity: parsed.data.capacity,
        shape: parsed.data.shape,
        areaId: parsed.data.areaId,
        posX: parsed.data.posX,
        posY: parsed.data.posY,
        status: "LIBERO",
        seatedCount: 0,
      },
    });

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore creazione nuovo tavolo:", error);
    return { success: false, error: "Impossibile creare il tavolo" };
  }
}

export async function createWalkInAction(tableId: string, guestCount: number) {
  await soloOperativo();
  const parsed = walkInSchema.safeParse({ tableId, guestCount });
  if (!parsed.success) {
    return { success: false, error: "Dati non validi per cliente al volo" };
  }

  try {
    const table = await prisma.table.findUnique({
      where: { id: parsed.data.tableId },
      include: { area: true },
    });

    if (!table) return { success: false, error: "Tavolo non trovato" };

    const now = new Date();
    const timeSlot = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    await prisma.$transaction([
      prisma.reservation.create({
        data: {
          customerName: `Walk-in (Tav. ${table.number})`,
          phoneNumber: "Banco / Presenza",
          guestCount: parsed.data.guestCount,
          timeSlot,
          date: now,
          status: "SEDUTI",
          tableId: table.id,
          isWalkIn: true,
          whatsappSent: false,
          notes: "Cliente accomodato direttamente",
        },
      }),
      prisma.table.update({
        where: { id: table.id },
        data: {
          status: "OCCUPATO",
          seatedCount: parsed.data.guestCount,
        },
      }),
    ]);

    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore registrazione walk-in:", error);
    return { success: false, error: "Impossibile registrare il cliente al volo" };
  }
}

export async function updateReservationStatus(reservationId: string, status: string) {
  await soloOperativo();
  try {
    const statoPrima = (await prisma.reservation.findUnique({ where: { id: reservationId }, select: { status: true } }))?.status;
    const res = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status },
      include: { table: true },
    });

    if (status === "SEDUTI" && res.tableId) {
      await prisma.table.update({
        where: { id: res.tableId },
        data: {
          status: "OCCUPATO",
          seatedCount: res.guestCount,
        },
      });
    } else if ((status === "COMPLETATA" || status === "ANNULLATA") && res.tableId) {
      await prisma.table.update({
        where: { id: res.tableId },
        data: {
          status: "LIBERO",
          seatedCount: 0,
        },
      });
    }

    if (status === "ANNULLATA" && statoPrima !== "ANNULLATA") {
      await avvisaClienteAnnullamento(res, statoPrima === "IN_ATTESA");
      const { notifyStaffCancelledReservation } = await import("@/lib/telegram-staff");
      notifyStaffCancelledReservation({
        customerName: res.customerName,
        phoneNumber: res.phoneNumber,
        date: res.date,
        timeSlot: res.timeSlot,
        guestCount: res.guestCount,
      }).catch(() => null);
    }

    if (status === "COMPLETATA" && res.email) {
      triggerGoogleReviewBooster({
        clientEmail: res.email,
        clientName: res.customerName,
        serviceName: "Esperienza al Ristorante",
      }).catch((err) => console.error("[Tavoly Reservation ReviewBooster Trigger Error]:", err));
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/prenotazioni");
    return { success: true };
  } catch (error) {
    console.error("Errore aggiornamento prenotazione:", error);
    return { success: false, error: "Impossibile aggiornare la prenotazione" };
  }
}

export async function assignTableToReservationAction(reservationId: string, tableId: string | null) {
  await soloOperativo();
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation) return { success: false, error: "Prenotazione non trovata" };

    const targetTableId = !tableId || tableId === "" ? null : tableId;

    await prisma.reservation.update({
      where: { id: reservationId },
      data: {
        tableId: targetTableId,
      },
    });

    if (targetTableId && reservation.status === "SEDUTI") {
      await prisma.table.update({
        where: { id: targetTableId },
        data: {
          status: "OCCUPATO",
          seatedCount: reservation.guestCount,
        },
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/prenotazioni");
    return { success: true };
  } catch (error) {
    console.error("Errore assegnazione tavolo:", error);
    return { success: false, error: "Impossibile assegnare il tavolo" };
  }
}

export async function updateReservationDetailsAction(
  reservationId: string,
  data: {
    customerName?: string;
    phoneNumber?: string;
    email?: string | null;
    guestCount?: number;
    timeSlot?: string;
    date?: string | Date;
    tableId?: string | null;
    status?: string;
    notes?: string | null;
  }
) {
  await soloOperativo();
  try {
    const existing = await prisma.reservation.findUnique({
      where: { id: reservationId },
    });
    if (!existing) return { success: false, error: "Prenotazione non trovata" };

    const updatePayload: any = {};
    if (data.customerName !== undefined) updatePayload.customerName = data.customerName;
    if (data.phoneNumber !== undefined) updatePayload.phoneNumber = data.phoneNumber;
    if (data.email !== undefined) updatePayload.email = data.email || null;
    if (data.guestCount !== undefined) updatePayload.guestCount = Number(data.guestCount);
    if (data.timeSlot !== undefined) updatePayload.timeSlot = data.timeSlot;
    if (data.date !== undefined) {
      const d = new Date(data.date);
      if (!isNaN(d.getTime())) updatePayload.date = d;
    }
    if (data.tableId !== undefined) {
      updatePayload.tableId = !data.tableId || data.tableId === "" ? null : data.tableId;
    }
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.notes !== undefined) updatePayload.notes = data.notes || null;

    const updated = await prisma.reservation.update({
      where: { id: reservationId },
      data: updatePayload,
      include: { table: true },
    });

    const effectiveTableId = updated.tableId;
    if (effectiveTableId) {
      if (updated.status === "SEDUTI") {
        await prisma.table.update({
          where: { id: effectiveTableId },
          data: { status: "OCCUPATO", seatedCount: updated.guestCount },
        });
      } else if (updated.status === "COMPLETATA" || updated.status === "ANNULLATA") {
        await prisma.table.update({
          where: { id: effectiveTableId },
          data: { status: "LIBERO", seatedCount: 0 },
        });
      } else if (updated.status === "CONFERMATA" || updated.status === "IN_ATTESA") {
        await prisma.table.update({
          where: { id: effectiveTableId },
          data: { status: "PRENOTATO" },
        });
      }
    }

    if (existing.tableId && existing.tableId !== effectiveTableId) {
      await prisma.table.update({
        where: { id: existing.tableId },
        data: { status: "LIBERO", seatedCount: 0 },
      });
    }

    if (updated.status === "ANNULLATA" && existing.status !== "ANNULLATA") {
      await avvisaClienteAnnullamento(updated, existing.status === "IN_ATTESA");
      const { notifyStaffCancelledReservation } = await import("@/lib/telegram-staff");
      notifyStaffCancelledReservation({
        customerName: updated.customerName,
        phoneNumber: updated.phoneNumber,
        date: updated.date,
        timeSlot: updated.timeSlot,
        guestCount: updated.guestCount,
      }).catch(() => null);
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/prenotazioni");
    return { success: true, reservation: updated };
  } catch (error) {
    console.error("Errore aggiornamento dettagli prenotazione:", error);
    return { success: false, error: "Impossibile aggiornare i dettagli della prenotazione" };
  }
}

export async function deleteReservationAction(reservationId: string) {
  await soloStaff();
  try {
    const res = await prisma.reservation.findUnique({ where: { id: reservationId } });
    if (!res) return { success: false, error: "Prenotazione non trovata" };

    if (res.tableId && res.status === "SEDUTI") {
      await prisma.table.update({
        where: { id: res.tableId },
        data: { status: "LIBERO", seatedCount: 0 },
      });
    }

    await prisma.reservation.delete({
      where: { id: reservationId },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/prenotazioni");
    return { success: true };
  } catch (error) {
    console.error("Errore eliminazione prenotazione:", error);
    return { success: false, error: "Impossibile eliminare la prenotazione" };
  }
}

// --- CUSTOMER PROFILE ACTIONS (CRM Gestionale Clienti) ---
export interface CustomerProfileInput {
  id?: string;
  name: string;
  phoneNumber: string;
  email?: string | null;
  allergies?: string | null;
  favoriteTable?: string | null;
  isVip?: boolean;
  notes?: string | null;
  visitCount?: number;
  /** Ignorato: i punti non si modificano a mano, ogni variazione passa dal registro movimenti. */
  loyaltyPoints?: number;
  birthDate?: string | null; // "AAAA-MM-GG", facoltativa (buono compleanno)
  marketingConsent?: boolean;
}

export async function createOrUpdateCustomerAction(input: CustomerProfileInput) {
  await soloStaff();
  try {
    const name = input.name?.trim();
    const telefonoInserito = input.phoneNumber?.trim();

    if (!name || !telefonoInserito) {
      return { success: false, error: "Nome e Numero di Telefono sono obbligatori" };
    }

    if (telefonoInserito.length < 6) {
      return { success: false, error: "Inserisci un numero di telefono valido" };
    }

    // Telefono salvato normalizzato (senza +39 e spazi) e mai uguale a quello di un altro cliente, in qualunque formato
    const phoneNumber = normalizePhone(telefonoInserito) || telefonoInserito;
    const altro = await cercaClientePerTelefono(telefonoInserito, input.id);
    if (altro) {
      return {
        success: false,
        error: `Questo numero è già registrato per ${altro.name}`,
        clienteEsistenteId: altro.id,
      };
    }

    const nascita = input.birthDate ? parseDataNascita(input.birthDate) : null;
    if (input.birthDate && !nascita) {
      return { success: false, error: "Data di nascita non valida" };
    }

    const email = input.email?.trim() || null;
    const allergies = input.allergies?.trim() || null;
    const favoriteTable = input.favoriteTable?.trim() || null;
    const isVip = Boolean(input.isVip);
    const notes = input.notes?.trim() || null;
    const visitCount = typeof input.visitCount === "number" ? Math.max(1, input.visitCount) : 1;
    const dati = {
      name,
      phoneNumber,
      email,
      allergies,
      favoriteTable,
      isVip,
      notes,
      visitCount,
      birthDate: nascita,
      marketingConsent: Boolean(input.marketingConsent),
    };

    // I punti non si toccano da qui: si creano a 0 e poi variano solo dalla spesa, dalla cassa fedelta' e dai premi
    const customer = input.id
      ? await prisma.customerProfile.update({ where: { id: input.id }, data: dati })
      : await prisma.customerProfile.create({ data: { ...dati, loyaltyPoints: 0, lastVisitAt: new Date() } });

    revalidatePath("/dashboard/clienti");
    revalidatePath("/dashboard");
    return { success: true, customer };
  } catch (error) {
    console.error("Errore salvataggio profilo cliente:", error);
    return { success: false, error: "Impossibile salvare la scheda cliente" };
  }
}

export async function deleteCustomerAction(id: string) {
  await soloStaff();
  try {
    await prisma.customerProfile.delete({
      where: { id },
    });
    revalidatePath("/dashboard/clienti");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore eliminazione cliente:", error);
    return { success: false, error: "Impossibile eliminare la scheda cliente" };
  }
}

/** Registra una visita (i punti arrivano dalla spesa: il parametro e' mantenuto solo per compatibilita' e ignorato). */
export async function incrementCustomerVisitsAction(id: string, _loyaltyDelta: number = 0) {
  await soloOperativo();
  try {
    const updated = await prisma.customerProfile.update({
      where: { id },
      data: {
        visitCount: { increment: 1 },
        lastVisitAt: new Date(),
      },
    });
    revalidatePath("/dashboard/clienti");
    revalidatePath("/dashboard");
    return { success: true, customer: updated };
  } catch (error) {
    console.error("Errore registrazione visita:", error);
    return { success: false, error: "Impossibile registrare la visita" };
  }
}

export async function updateCustomerNotesAction(phoneNumber: string, notes: string, _loyaltyDelta: number = 0) {
  await soloOperativo();
  try {
    const updated = await prisma.customerProfile.update({
      where: { phoneNumber },
      data: {
        notes,
      },
    });
    revalidatePath("/dashboard/clienti");
    revalidatePath("/dashboard");
    return { success: true, customer: updated };
  } catch (error) {
    console.error("Errore aggiornamento note cliente:", error);
    return { success: false, error: "Impossibile aggiornare la scheda cliente" };
  }
}

// --- TAKEAWAY ORDER ACTIONS (Issue #9 - Vendoly Channel Manager) ---
export async function updateTakeawayStatusAction(orderId: string, status: string) {
  await soloOperativo();
  try {
    await prisma.takeawayOrder.update({
      where: { id: orderId },
      data: { status },
    });
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore aggiornamento ordine asporto:", error);
    return { success: false, error: "Impossibile aggiornare lo stato dell'ordine" };
  }
}

// --- SERVICE SHIFTS ACTIONS (Issue #7) ---
export async function updateServiceShiftAction(shiftId: string, maxGuests: number, isActive: boolean) {
  await soloStaff();
  try {
    await prisma.serviceShift.update({
      where: { id: shiftId },
      data: {
        maxGuests,
        isActive,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Errore aggiornamento turno di servizio:", error);
    return { success: false, error: "Impossibile aggiornare le impostazioni del turno" };
  }
}

// --- THEME PALETTE ACTIONS (Issue #2) ---
export async function updateThemePaletteAction(paletteId: string) {
  await soloStaff();
  try {
    await prisma.localSetting.upsert({
      where: { key: "active_palette_id" },
      create: { key: "active_palette_id", value: paletteId },
      update: { value: paletteId },
    });
    revalidatePath("/");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore aggiornamento tema:", error);
    return { success: false, error: "Impossibile salvare la palette del tema" };
  }
}

// --- AREAS / STANZE ACTIONS ---
export async function createAreaAction(formData: FormData) {
  await soloStaff();
  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;

  if (!name || name.length < 2) {
    return { success: false, error: "Il nome della sala deve contenere almeno 2 caratteri" };
  }

  try {
    const existing = await prisma.area.findFirst({
      where: { name: { equals: name } },
    });
    if (existing) {
      return { success: false, error: "Esiste già una sala con questo nome" };
    }

    const lastArea = await prisma.area.findFirst({
      orderBy: { orderIndex: "desc" },
    });
    const orderIndex = lastArea ? lastArea.orderIndex + 1 : 0;

    const newArea = await prisma.area.create({
      data: {
        name,
        description,
        orderIndex,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/");
    return { success: true, area: newArea };
  } catch (error) {
    console.error("Errore creazione sala:", error);
    return { success: false, error: "Impossibile creare la sala" };
  }
}

export async function updateAreaAction(areaId: string, name: string, description?: string | null) {
  await soloStaff();
  const trimmedName = name?.trim();
  if (!trimmedName || trimmedName.length < 2) {
    return { success: false, error: "Il nome della sala deve contenere almeno 2 caratteri" };
  }

  try {
    const existing = await prisma.area.findFirst({
      where: {
        name: { equals: trimmedName },
        id: { not: areaId },
      },
    });
    if (existing) {
      return { success: false, error: "Esiste già un'altra sala con questo nome" };
    }

    await prisma.area.update({
      where: { id: areaId },
      data: {
        name: trimmedName,
        description: description?.trim() || null,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Errore modifica sala:", error);
    return { success: false, error: "Impossibile modificare la sala" };
  }
}

export async function deleteAreaAction(areaId: string) {
  await soloStaff();
  try {
    const totalAreas = await prisma.area.count();
    if (totalAreas <= 1) {
      return { success: false, error: "Non puoi eliminare l'unica sala presente. Deve esserci almeno una sala attiva." };
    }

    // Controlla se ci sono tavoli con servizio attivo (OCCUPATO o CONTO)
    const activeTable = await prisma.table.findFirst({
      where: {
        areaId,
        status: { in: ["OCCUPATO", "CONTO"] },
      },
    });

    if (activeTable) {
      return {
        success: false,
        error: "Impossibile eliminare la sala: ci sono tavoli attualmente occupati o con conto in corso.",
      };
    }

    // Scollega i tavoli di quest'area dalle prenotazioni per mantenere lo storico
    const areaTables = await prisma.table.findMany({
      where: { areaId },
      select: { id: true },
    });
    const tableIds = areaTables.map((t) => t.id);

    if (tableIds.length > 0) {
      await prisma.reservation.updateMany({
        where: { tableId: { in: tableIds } },
        data: { tableId: null },
      });
    }

    // Elimina la sala (e i suoi tavoli via cascade)
    await prisma.area.delete({
      where: { id: areaId },
    });

    revalidatePath("/dashboard");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Errore cancellazione sala:", error);
    return { success: false, error: "Impossibile eliminare la sala" };
  }
}

// --- MENU ACTIONS ---
export async function createMenuItemAction(formData: FormData) {
  await soloStaff();
  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim() || "Primi";
  const priceRaw = parseFloat(formData.get("price") as string);
  const price = isNaN(priceRaw) ? 0.0 : Math.max(0, priceRaw);
  const description = (formData.get("description") as string)?.trim() || null;
  const imageUrl = (formData.get("imageUrl") as string)?.trim() || null;
  const allergens = (formData.get("allergens") as string)?.trim() || "[]";
  const isAvailable = formData.get("isAvailable") !== "false";
  const isTakeaway = formData.get("isTakeaway") !== "false";

  if (!name || name.length < 2) {
    return { success: false, error: "Il nome del piatto deve contenere almeno 2 caratteri" };
  }

  try {
    const lastItem = await prisma.menuItem.findFirst({
      where: { category },
      orderBy: { orderIndex: "desc" },
    });
    const orderIndex = lastItem ? lastItem.orderIndex + 1 : 0;

    const item = await prisma.menuItem.create({
      data: {
        name,
        category,
        price,
        description,
        imageUrl,
        allergens,
        isAvailable,
        isTakeaway,
        orderIndex,
      },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/dashboard/asporto");
    revalidatePath("/menu");
    revalidatePath("/prenotazione");
    return { success: true, item };
  } catch (error) {
    console.error("Errore creazione piatto:", error);
    return { success: false, error: "Impossibile creare il piatto" };
  }
}

export async function updateMenuItemAction(id: string, formData: FormData) {
  await soloStaff();
  const name = (formData.get("name") as string)?.trim();
  const category = (formData.get("category") as string)?.trim() || "Primi";
  const priceRaw = parseFloat(formData.get("price") as string);
  const price = isNaN(priceRaw) ? 0.0 : Math.max(0, priceRaw);
  const description = (formData.get("description") as string)?.trim() || null;
  const imageUrl = (formData.get("imageUrl") as string)?.trim() || null;
  const allergens = (formData.get("allergens") as string)?.trim() || "[]";
  const isAvailable = formData.get("isAvailable") !== "false";
  const isTakeaway = formData.get("isTakeaway") !== "false";

  if (!name || name.length < 2) {
    return { success: false, error: "Il nome del piatto deve contenere almeno 2 caratteri" };
  }

  try {
    const item = await prisma.menuItem.update({
      where: { id },
      data: {
        name,
        category,
        price,
        description,
        imageUrl,
        allergens,
        isAvailable,
        isTakeaway,
      },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/dashboard/asporto");
    revalidatePath("/menu");
    revalidatePath("/prenotazione");
    return { success: true, item };
  } catch (error) {
    console.error("Errore modifica piatto:", error);
    return { success: false, error: "Impossibile modificare il piatto" };
  }
}

export async function toggleMenuItemTakeawayAction(id: string, isTakeaway: boolean) {
  await soloStaff();
  try {
    await prisma.menuItem.update({
      where: { id },
      data: { isTakeaway },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/dashboard/asporto");
    revalidatePath("/menu");
    revalidatePath("/prenotazione");
    return { success: true };
  } catch (error) {
    console.error("Errore modifica disponibilità asporto piatto:", error);
    return { success: false, error: "Impossibile aggiornare la disponibilità per l'asporto" };
  }
}

export async function deleteMenuItemAction(id: string) {
  await soloStaff();
  try {
    await prisma.menuItem.delete({
      where: { id },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/menu");
    return { success: true };
  } catch (error) {
    console.error("Errore cancellazione piatto:", error);
    return { success: false, error: "Impossibile cancellare il piatto" };
  }
}

export async function toggleMenuItemAvailabilityAction(id: string, isAvailable: boolean) {
  await soloOperativo();
  try {
    await prisma.menuItem.update({
      where: { id },
      data: { isAvailable },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/menu");
    return { success: true };
  } catch (error) {
    console.error("Errore disponibilità piatto:", error);
    return { success: false, error: "Impossibile aggiornare la disponibilità" };
  }
}

export async function updateMenuShowImagesSettingAction(showImages: boolean) {
  await soloStaff();
  try {
    await prisma.localSetting.upsert({
      where: { key: "menu_show_dish_images" },
      create: { key: "menu_show_dish_images", value: showImages ? "true" : "false" },
      update: { value: showImages ? "true" : "false" },
    });

    revalidatePath("/dashboard/menu");
    revalidatePath("/menu");
    revalidatePath("/dashboard/impostazioni");
    return { success: true };
  } catch (error) {
    console.error("Errore salvataggio impostazione immagini menu:", error);
    return { success: false, error: "Impossibile salvare l'impostazione" };
  }
}

export async function createTakeawayOrderAction(data: {
  customerName: string;
  phoneNumber: string;
  pickupTime: string;
  itemsSummary: string;
  totalAmount: number;
  notes?: string;
  paymentStatus?: string;
}) {
  await soloOperativo();
  try {
    if (!data.customerName?.trim()) {
      return { success: false, error: "Nome cliente obbligatorio" };
    }
    if (!data.pickupTime?.trim()) {
      return { success: false, error: "Orario di ritiro obbligatorio" };
    }
    if (!data.itemsSummary?.trim()) {
      return { success: false, error: "Inserisci almeno un piatto o prodotto nell'ordine" };
    }

    const { getRomeDateTime } = await import("@/lib/takeaway-rules");
    const nowRome = getRomeDateTime();
    const orderDate = (data as { pickupDate?: string }).pickupDate?.trim() || nowRome.dateStr;

    if (orderDate < nowRome.dateStr) {
      return { success: false, error: "Non è possibile registrare un ordine per una data passata" };
    }

    const [orderH, orderM] = data.pickupTime.trim().split(":").map(Number);
    const orderMinutes = (orderH || 0) * 60 + (orderM || 0);
    if (orderDate === nowRome.dateStr && orderMinutes < nowRome.minutesNow) {
      return { success: false, error: "L'orario di ritiro selezionato è già trascorso" };
    }

    const order = await prisma.takeawayOrder.create({
      data: {
        customerName: data.customerName.trim(),
        phoneNumber: data.phoneNumber?.trim() || "",
        email: (data as { email?: string }).email?.trim() || null,
        pickupDate: (data as { pickupDate?: string }).pickupDate?.trim() || null,
        pickupTime: data.pickupTime.trim(),
        itemsSummary: data.itemsSummary.trim(),
        itemsJson: (data as { itemsJson?: string }).itemsJson || null,
        totalAmount: Number(data.totalAmount) || 0,
        status: "IN_CODA",
        paymentStatus: data.paymentStatus === "PAGATO" ? "PAGATO" : "DA_PAGARE",
        notes: data.notes?.trim() || null,
      },
    });

    if (data.phoneNumber && data.phoneNumber.trim().length >= 6) {
      const cleanPhone = data.phoneNumber.trim();
      try {
        await registraVisitaCliente({
          telefono: cleanPhone,
          nome: data.customerName.trim(),
          noteNuovo: "Cliente Asporto & Takeaway",
        });
      } catch (crmErr) {
        console.warn("[CRM Auto-Sync] Errore aggiornamento profilo cliente:", crmErr);
      }
    }

    // Auto-print ESC/POS se abilitato
    try {
      const pConfig = await getPrinterConfigAction();
      if (pConfig && pConfig.enabled && pConfig.autoPrintTakeaway && pConfig.ip) {
        printTakeawayOrderEscPosAction(order.id).catch((pErr) => {
          console.warn("[ESC/POS AutoPrint] Errore comanda asporto:", pErr);
        });
      }
    } catch (pEx) {
      // safe ignore
    }

    // Notifica Telegram Staff
    try {
      const { notifyStaffNewTakeawayOrder } = await import("@/lib/telegram-staff");
      notifyStaffNewTakeawayOrder({
        customerName: data.customerName,
        phoneNumber: data.phoneNumber,
        pickupDate: (data as any).pickupDate || new Date().toISOString().split("T")[0],
        pickupTime: data.pickupTime,
        itemsSummary: data.itemsSummary,
        notes: data.notes || null,
        totalAmount: Number(data.totalAmount) || 0,
        paymentStatus: data.paymentStatus === "PAGATO" ? "PAGATO" : "DA_PAGARE",
      }).catch((tgErr) => console.warn("[Telegram Staff] Errore notifica asporto:", tgErr));
    } catch (tgEx) {
      // safe ignore
    }

    revalidatePath("/dashboard/asporto");
    revalidatePath("/dashboard/clienti");
    return { success: true, order };
  } catch (error) {
    console.error("Errore creazione ordine asporto:", error);
    return { success: false, error: "Impossibile creare l'ordine di asporto" };
  }
}

export async function updateTakeawayOrderStatusAction(id: string, rawStatus: string) {
  await soloCucina();
  if (rawStatus === "ANNULLATO") await soloOperativo();
  try {
    let status = rawStatus;
    if (status === "SERVITO") {
      status = "RITIRATO";
    }

    const validStatuses = ["IN_CODA", "IN_PREPARAZIONE", "PRONTO", "RITIRATO", "ANNULLATO"];
    if (!validStatuses.includes(status)) {
      return { success: false, error: "Stato ordine non valido" };
    }

    const precedente = await prisma.takeawayOrder.findUnique({ where: { id }, select: { status: true } });
    const order = await prisma.takeawayOrder.update({
      where: { id },
      data: { status },
    });
    // Fidelity: punti sulla spesa quando l'asporto e' ritirato (storno se viene riaperto)
    if (precedente && precedente.status !== status) {
      await gestisciPuntiSpesa({
        rif: order.id,
        telefono: order.phoneNumber,
        importo: order.totalAmount,
        eraValido: precedente.status === "RITIRATO",
        oraValido: status === "RITIRATO",
        etichetta: "Asporto ritirato",
      });
    }

    if (status === "RITIRATO" && order.email) {
      triggerGoogleReviewBooster({
        clientEmail: order.email,
        clientName: order.customerName,
        serviceName: "Asporto & Takeaway",
      }).catch((err) => console.error("[Tavoly Takeaway ReviewBooster Trigger Error]:", err));
    }

    revalidatePath("/dashboard/asporto");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/dashboard");
    return { success: true, order };
  } catch (error) {
    console.error("Errore cambio stato ordine asporto:", error);
    return { success: false, error: "Impossibile aggiornare lo stato dell'ordine" };
  }
}

export async function updateTakeawayOrderPaymentAction(id: string, paymentStatus: string) {
  await soloOperativo();
  try {
    const order = await prisma.takeawayOrder.update({
      where: { id },
      data: { paymentStatus: paymentStatus === "PAGATO" ? "PAGATO" : "DA_PAGARE" },
    });

    revalidatePath("/dashboard/asporto");
    return { success: true, order };
  } catch (error) {
    console.error("Errore stato pagamento asporto:", error);
    return { success: false, error: "Impossibile aggiornare lo stato del pagamento" };
  }
}

export async function deleteTakeawayOrderAction(id: string) {
  await soloStaff();
  try {
    await prisma.takeawayOrder.delete({
      where: { id },
    });

    revalidatePath("/dashboard/asporto");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Errore cancellazione ordine asporto:", error);
    return { success: false, error: "Impossibile cancellare l'ordine" };
  }
}

// --- COMANDE TAVOLO CAMERIERE & MONITOR CUCINA (KDS) ---

export interface TableOrderItemInput {
  dishId?: string;
  name: string;
  category?: string;
  quantity: number;
  price: number;
  variants?: string[];
}

export async function createTableOrderAction(data: {
  tableNumber: string;
  coverCount: number;
  waiterName?: string;
  items: TableOrderItemInput[];
  notes?: string;
}) {
  await soloOperativo();
  try {
    if (!data.tableNumber?.trim()) {
      return { success: false, error: "Numero tavolo obbligatorio" };
    }
    if (!data.items || data.items.length === 0) {
      return { success: false, error: "Inserisci almeno un piatto nella comanda" };
    }

    const totalAmount = data.items.reduce(
      (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
      0
    );

    let linkedReservationId: string | null = null;
    let linkedCustomerName: string | null = null;
    let linkedCustomerPhone: string | null = null;

    // Se esiste un tavolo fisico con questo numero, aggiorniamolo a OCCUPATO e colleghiamo eventuale prenotazione attiva
    try {
      const existingTable = await prisma.table.findFirst({
        where: { number: data.tableNumber.trim() },
      });
      if (existingTable) {
        const activeRes = await prisma.reservation.findFirst({
          where: {
            tableId: existingTable.id,
            status: { in: ["CONFERMATA", "SEDUTI", "IN_ATTESA"] },
          },
          orderBy: { createdAt: "desc" },
        });
        if (activeRes) {
          linkedReservationId = activeRes.id;
          linkedCustomerName = activeRes.customerName;
          linkedCustomerPhone = activeRes.phoneNumber;
          if (activeRes.status !== "SEDUTI") {
            await prisma.reservation.update({
              where: { id: activeRes.id },
              data: { status: "SEDUTI" },
            });
          }
        }
        await prisma.table.update({
          where: { id: existingTable.id },
          data: {
            status: "OCCUPATO",
            seatedCount: Math.max(existingTable.seatedCount, Number(data.coverCount) || 2),
          },
        });
      }
    } catch (tableErr) {
      console.warn("[Table Order] Errore aggiornamento stato tavolo fisico:", tableErr);
    }

    const order = await prisma.tableOrder.create({
      data: {
        tableNumber: data.tableNumber.trim(),
        coverCount: Math.max(1, Number(data.coverCount) || 2),
        waiterName: data.waiterName?.trim() || "Cameriere Sala",
        status: "IN_CODA",
        paymentStatus: "DA_PAGARE",
        reservationId: linkedReservationId,
        customerName: linkedCustomerName,
        customerPhone: linkedCustomerPhone,
        itemsJson: JSON.stringify(data.items),
        notes: data.notes?.trim() || null,
        totalAmount,
      },
    });

    // Auto-print ESC/POS se abilitato
    try {
      const pConfig = await getPrinterConfigAction();
      if (pConfig && pConfig.enabled && pConfig.autoPrintTable && pConfig.ip) {
        printTableOrderEscPosAction(order.id).catch((pErr) => {
          console.warn("[ESC/POS AutoPrint] Errore comanda tavolo:", pErr);
        });
      }
    } catch (pEx) {
      // safe ignore
    }

    // Notifica Telegram Staff
    try {
      const { notifyStaffNewTableOrder } = await import("@/lib/telegram-staff");
      notifyStaffNewTableOrder({
        tableNumber: data.tableNumber,
        coverCount: Number(data.coverCount) || 1,
        waiterName: (data as any).waiterName || undefined,
        items: data.items || [],
        notes: data.notes || null,
        totalAmount,
      }).catch((tgErr) => console.warn("[Telegram Staff] Errore notifica comanda:", tgErr));
    } catch (tgEx) {
      // safe ignore
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    return { success: true, order };
  } catch (error) {
    console.error("Errore creazione comanda tavolo:", error);
    return { success: false, error: "Impossibile registrare la comanda" };
  }
}

export async function updateTableOrderStatusAction(id: string, status: string) {
  await soloCucina();
  if (status === "ANNULLATO") await soloOperativo();
  try {
    const validStatuses = ["IN_CODA", "IN_PREPARAZIONE", "PRONTO", "SERVITO", "ANNULLATO"];
    if (!validStatuses.includes(status)) {
      return { success: false, error: "Stato comanda non valido" };
    }

    const order = await prisma.tableOrder.update({
      where: { id },
      data: { status },
    });

    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/dashboard");
    return { success: true, order };
  } catch (error) {
    console.error("Errore aggiornamento stato comanda tavolo:", error);
    return { success: false, error: "Impossibile aggiornare lo stato della comanda" };
  }
}

export async function deleteTableOrderAction(id: string) {
  await soloStaff();
  try {
    await prisma.tableOrder.delete({
      where: { id },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    return { success: true };
  } catch (error) {
    console.error("Errore eliminazione comanda tavolo:", error);
    return { success: false, error: "Impossibile eliminare la comanda" };
  }
}

export async function settleTableBillAction(
  tableId: string,
  paymentMethod: "CONTANTI" | "CARTA" | "ALTRO" = "CARTA",
  nextTableStatus: "LIBERO" | "DA_PULIRE" = "LIBERO"
) {
  await soloOperativo();
  try {
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table) {
      return { success: false, error: "Tavolo non trovato" };
    }

    const activeReservations = await prisma.reservation.findMany({
      where: {
        tableId: table.id,
        status: { in: ["CONFERMATA", "SEDUTI", "IN_ATTESA"] },
      },
    });

    const primaryRes = activeReservations[0] || null;

    const openOrders = await prisma.tableOrder.findMany({
      where: {
        tableNumber: table.number,
        paymentStatus: "DA_PAGARE",
        status: { not: "ANNULLATO" },
      },
    });

    const totalBill = openOrders.reduce((acc, o) => acc + (o.totalAmount || 0), 0);

    if (openOrders.length > 0) {
      await prisma.tableOrder.updateMany({
        where: {
          id: { in: openOrders.map((o) => o.id) },
        },
        data: {
          paymentStatus: "PAGATO",
          paymentMethod,
          paidAt: new Date(),
          status: "SERVITO",
          ...(primaryRes
            ? {
                reservationId: primaryRes.id,
                customerName: primaryRes.customerName,
                customerPhone: primaryRes.phoneNumber,
              }
            : {}),
        },
      });
    }

    // Fidelity: punti sulla spesa del conto (un movimento per ordine pagato), se il tavolo e' di un cliente con scheda
    if (primaryRes) {
      for (const o of openOrders) {
        await gestisciPuntiSpesa({
          rif: o.id,
          telefono: primaryRes.phoneNumber,
          importo: o.totalAmount,
          eraValido: false,
          oraValido: true,
          etichetta: "Conto tavolo pagato",
        });
      }
    }

    for (const res of activeReservations) {
      await prisma.reservation.update({
        where: { id: res.id },
        data: { status: "COMPLETATA" },
      });

      if (res.phoneNumber && res.phoneNumber.trim().length >= 5) {
        const cleanPhone = res.phoneNumber.trim();
        const pointsEarned = Math.max(10, Math.round(totalBill));
        try {
          await prisma.customerProfile.upsert({
            where: { phoneNumber: cleanPhone },
            create: {
              phoneNumber: cleanPhone,
              name: res.customerName,
              email: res.email || null,
              visitCount: 1,
              loyaltyPoints: pointsEarned,
              lastVisitAt: new Date(),
            },
            update: {
              visitCount: { increment: 1 },
              loyaltyPoints: { increment: pointsEarned },
              lastVisitAt: new Date(),
            },
          });
        } catch (crmErr) {
          console.warn("[Cassa CRM] Errore aggiornamento cliente:", crmErr);
        }
      }
    }

    await prisma.table.update({
      where: { id: table.id },
      data: {
        status: nextTableStatus,
        seatedCount: 0,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/dashboard/clienti");
    revalidatePath("/dashboard/prenotazioni");

    return {
      success: true,
      settledCount: openOrders.length,
      totalPaid: totalBill,
    };
  } catch (error) {
    console.error("Errore chiusura conto tavolo:", error);
    return { success: false, error: "Impossibile chiudere il conto del tavolo" };
  }
}

export async function settleSingleTableOrderAction(
  orderId: string,
  paymentMethod: "CONTANTI" | "CARTA" | "ALTRO" = "CARTA"
) {
  await soloOperativo();
  try {
    const order = await prisma.tableOrder.update({
      where: { id: orderId },
      data: {
        paymentStatus: "PAGATO",
        paymentMethod,
        paidAt: new Date(),
        status: "SERVITO",
      },
    });
    await gestisciPuntiSpesa({
      rif: order.id,
      telefono: order.customerPhone,
      importo: order.totalAmount,
      eraValido: false,
      oraValido: true,
      etichetta: "Conto tavolo pagato",
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/dashboard/clienti");
    return { success: true, order };
  } catch (error) {
    console.error("Errore pagamento singola comanda:", error);
    return { success: false, error: "Impossibile registrare il pagamento" };
  }
}

export async function toggleKdsSettingAction(enabled: boolean) {
  await soloStaff();
  try {
    const { setIsKdsEnabled } = await import("@/lib/kds-setting");
    await setIsKdsEnabled(enabled);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/impostazioni");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/cucina");
    revalidatePath("/", "layout");
    return { success: true, enabled };
  } catch (error) {
    console.error("Errore salvataggio flag KDS:", error);
    return { success: false, error: "Impossibile aggiornare le impostazioni KDS" };
  }
}

// --- TAKEAWAY SETTINGS & PUBLIC ONLINE ORDERING ---
export async function saveTakeawaySettingsAction(settings: import("@/lib/takeaway-rules").TakeawaySettings) {
  await soloStaff();
  try {
    const { saveTakeawaySettings } = await import("@/lib/takeaway-server");
    await saveTakeawaySettings(settings);

    revalidatePath("/dashboard/impostazioni");
    revalidatePath("/dashboard/asporto");
    revalidatePath("/prenotazione");
    revalidatePath("/asporto");
    revalidatePath("/");
    return { success: true };
  } catch (error) {
    console.error("Errore salvataggio impostazioni asporto:", error);
    return { success: false, error: "Impossibile salvare le regole di asporto" };
  }
}

export async function toggleTakeawayEnabledAction(enabled: boolean) {
  await soloStaff();
  try {
    const { saveTakeawaySettings } = await import("@/lib/takeaway-server");
    await saveTakeawaySettings({ enabled });

    revalidatePath("/dashboard/impostazioni");
    revalidatePath("/dashboard/asporto");
    revalidatePath("/prenotazione");
    revalidatePath("/asporto");
    revalidatePath("/");
    return { success: true, enabled };
  } catch (error) {
    console.error("Errore toggle asporto:", error);
    return { success: false, error: "Impossibile modificare lo stato dell'asporto" };
  }
}

export async function createPublicTakeawayOrderAction(data: {
  customerName: string;
  phoneNumber: string;
  email?: string;
  birthDate?: string;
  pickupDate: string;
  pickupTime: string;
  items: Array<{ dishId: string; quantity: number; notes?: string }>;
  notes?: string;
}) {
  try {
    const { getTakeawaySettings } = await import("@/lib/takeaway-server");
    const { calculateAvailableTakeawaySlots } = await import("@/lib/takeaway-rules");
    const settings = await getTakeawaySettings();

    if (!settings.enabled) {
      return { success: false, error: "Il servizio di asporto non è attualmente attivo" };
    }

    data = senzaTag(data);
    if (!data.customerName?.trim() || data.customerName.trim().length < 2) {
      return { success: false, error: "Inserisci nome e cognome per il ritiro" };
    }

    const cleanPhone = data.phoneNumber?.trim() || "";
    if (cleanPhone.length < 6) {
      return { success: false, error: "Inserisci un numero di telefono valido per la conferma" };
    }

    if (!data.pickupDate || !data.pickupTime) {
      return { success: false, error: "Data e orario di ritiro obbligatori" };
    }

    const { getRomeDateTime } = await import("@/lib/takeaway-rules");
    const nowRome = getRomeDateTime();

    if (data.pickupDate < nowRome.dateStr) {
      return { success: false, error: "Non è possibile effettuare un ordine per una data passata" };
    }

    const [slotH, slotM] = data.pickupTime.split(":").map(Number);
    const slotMinutes = (slotH || 0) * 60 + (slotM || 0);

    if (data.pickupDate === nowRome.dateStr) {
      if (slotMinutes <= nowRome.minutesNow) {
        return { success: false, error: "L'orario di ritiro selezionato è già trascorso" };
      }
      if (slotMinutes < nowRome.minutesNow + settings.prepTimeMinutes) {
        return {
          success: false,
          error: `L'orario di ritiro richiede almeno ${settings.prepTimeMinutes} minuti di preparazione`,
        };
      }
    }

    if (!data.items || data.items.length === 0) {
      return { success: false, error: "Seleziona almeno un piatto per l'ordine di asporto" };
    }

    // 1. Verifica disponibilità slot secondo le regole impostate
    const existingOrders = await prisma.takeawayOrder.findMany({
      where: {
        status: { not: "ANNULLATO" },
        OR: [
          { pickupDate: data.pickupDate },
          { createdAt: { gte: new Date(new Date(data.pickupDate).setHours(0, 0, 0, 0)) } },
        ],
      },
      select: { pickupTime: true },
    });

    const calculation = calculateAvailableTakeawaySlots(data.pickupDate, settings, existingOrders);
    const chosenSlot = calculation.slots.find((s) => s.time === data.pickupTime);

    if (!chosenSlot) {
      return { success: false, error: "L'orario selezionato non rientra nelle fasce orarie di ritiro" };
    }

    if (!chosenSlot.isAvailable) {
      return { success: false, error: chosenSlot.reason || "Orario non disponibile o capienza comande esaurita" };
    }

    // 2. Verifica piatti: solo quelli disponibili e abilitati per asporto
    const dishIds = data.items.map((it) => it.dishId);
    const dbDishes = await prisma.menuItem.findMany({
      where: {
        id: { in: dishIds },
        isAvailable: true,
        isTakeaway: true,
      },
    });

    if (dbDishes.length === 0) {
      return { success: false, error: "I piatti selezionati non sono disponibili per l'asporto" };
    }

    let totalAmount = 0;
    const structuredItems: Array<{
      dishId: string;
      name: string;
      category: string;
      quantity: number;
      price: number;
      notes?: string;
    }> = [];

    const summaryParts: string[] = [];

    for (const item of data.items) {
      const dish = dbDishes.find((d) => d.id === item.dishId);
      if (!dish) continue;
      const qty = Math.max(1, item.quantity || 1);
      const subtotal = dish.price * qty;
      totalAmount += subtotal;

      summaryParts.push(`${qty}x ${dish.name}`);
      structuredItems.push({
        dishId: dish.id,
        name: dish.name,
        category: dish.category,
        quantity: qty,
        price: dish.price,
        notes: item.notes?.trim() || undefined,
      });
    }

    const itemsSummary = summaryParts.join(", ");

    // 3. Salva TakeawayOrder
    const order = await prisma.takeawayOrder.create({
      data: {
        customerName: data.customerName.trim(),
        phoneNumber: cleanPhone,
        email: data.email?.trim() || null,
        pickupDate: data.pickupDate,
        pickupTime: data.pickupTime,
        itemsSummary,
        itemsJson: JSON.stringify(structuredItems),
        totalAmount,
        status: "IN_CODA",
        paymentStatus: "DA_PAGARE",
        notes: data.notes?.trim() || null,
      },
    });

    // 4. CRM Auto-Sync
    await salvaDataNascitaDaModulo({ phoneNumber: cleanPhone, name: data.customerName.trim(), email: data.email?.trim() || null, birthDate: data.birthDate });
    try {
      await prisma.customerProfile.upsert({
        where: { phoneNumber: cleanPhone },
        create: {
          phoneNumber: cleanPhone,
          name: data.customerName.trim(),
          email: data.email?.trim() || null,
          notes: "Cliente Asporto Online",
          visitCount: 1,
          loyaltyPoints: 0,
          lastVisitAt: new Date(),
        },
        // ordine dal sito: non cambia nome o email di una scheda esistente e non regala punti
        update: {
          visitCount: { increment: 1 },
          lastVisitAt: new Date(),
        },
      });
    } catch (crmErr) {
      console.warn("[CRM Sync] Errore sync cliente:", crmErr);
    }

    // Notifica Telegram Staff
    try {
      const { notifyStaffNewTakeawayOrder } = await import("@/lib/telegram-staff");
      notifyStaffNewTakeawayOrder({
        customerName: data.customerName,
        phoneNumber: cleanPhone,
        pickupDate: data.pickupDate,
        pickupTime: data.pickupTime,
        itemsSummary,
        notes: data.notes || null,
        totalAmount,
        paymentStatus: "DA_PAGARE",
      }).catch((tgErr) => console.warn("[Telegram Staff] Errore notifica asporto pubblico:", tgErr));
    } catch (tgEx) {
      // safe ignore
    }

    revalidatePath("/dashboard/asporto");
    revalidatePath("/dashboard/clienti");
    revalidatePath("/cucina");
    revalidatePath("/dashboard/cucina");
    revalidatePath("/prenotazione");

    return {
      success: true,
      order: {
        id: order.id,
        customerName: order.customerName,
        pickupDate: order.pickupDate,
        pickupTime: order.pickupTime,
        itemsSummary: order.itemsSummary,
        totalAmount: order.totalAmount,
      },
    };
  } catch (error) {
    console.error("Errore creazione ordine asporto pubblico:", error);
    return { success: false, error: "Impossibile completare l'ordine di asporto" };
  }
}







// ─────────────────────────────────────────────────────────────
// STAFF & CAMERIERI ACTIONS (Issue #16)
// ─────────────────────────────────────────────────────────────

export interface StaffMemberInput {
  id?: string;
  name: string;
  role: string;
  phone?: string | null;
  email?: string | null;
  color?: string;
  pin?: string | null;
  assignedAreas?: string[] | null;
  serviceShifts?: string[] | null;
  isActive?: boolean;
  notes?: string | null;
}

export async function createOrUpdateStaffMemberAction(input: StaffMemberInput) {
  await soloStaff();
  try {
    if (!input.name || input.name.trim().length === 0) {
      return { success: false, error: "Il nome del membro dello staff è obbligatorio" };
    }

    const assignedAreasJson = input.assignedAreas ? JSON.stringify(input.assignedAreas) : null;
    const serviceShiftsJson = input.serviceShifts ? JSON.stringify(input.serviceShifts) : null;

    if (input.id) {
      const updated = await prisma.staffMember.update({
        where: { id: input.id },
        data: {
          name: input.name.trim(),
          role: input.role || "CAMERIERE",
          phone: input.phone?.trim() || null,
          email: input.email?.trim() || null,
          color: input.color || "#10b981",
          pin: input.pin?.trim() || null,
          assignedAreas: assignedAreasJson,
          serviceShifts: serviceShiftsJson,
          isActive: input.isActive !== undefined ? input.isActive : true,
          notes: input.notes?.trim() || null,
        },
      });
      revalidatePath("/dashboard/staff");
      return { success: true, staff: updated };
    } else {
      const created = await prisma.staffMember.create({
        data: {
          name: input.name.trim(),
          role: input.role || "CAMERIERE",
          phone: input.phone?.trim() || null,
          email: input.email?.trim() || null,
          color: input.color || "#10b981",
          pin: input.pin?.trim() || null,
          assignedAreas: assignedAreasJson,
          serviceShifts: serviceShiftsJson,
          isActive: input.isActive !== undefined ? input.isActive : true,
          notes: input.notes?.trim() || null,
        },
      });
      revalidatePath("/dashboard/staff");
      return { success: true, staff: created };
    }
  } catch (error: any) {
    console.error("Errore salvataggio membro staff:", error);
    return { success: false, error: error.message || "Errore salvataggio membro staff" };
  }
}

export async function toggleStaffActiveAction(id: string, isActive: boolean) {
  await soloStaff();
  try {
    const updated = await prisma.staffMember.update({
      where: { id },
      data: { isActive },
    });
    revalidatePath("/dashboard/staff");
    return { success: true, staff: updated };
  } catch (error: any) {
    return { success: false, error: error.message || "Errore aggiornamento stato staff" };
  }
}

export async function deleteStaffMemberAction(id: string) {
  await soloStaff();
  try {
    await prisma.staffMember.delete({
      where: { id },
    });
    revalidatePath("/dashboard/staff");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "Errore eliminazione membro staff" };
  }
}



// ─────────────────────────────────────────────────────────────
// STAMPANTE TERMICA COMANDE ESC/POS (Issue #22)
// ─────────────────────────────────────────────────────────────

import {
  PrinterConfig,
  DEFAULT_PRINTER_CONFIG,
  buildEscPosBuffer,
  EscPosTicketData,
  EscPosOrderItem,
} from "@/lib/escpos";
import { sendEscPosToNetworkPrinter } from "@/lib/escpos-network.server";

export async function getPrinterConfigAction(): Promise<PrinterConfig> {
  await soloCucina();
  try {
    const rawSetting = await prisma.localSetting.findUnique({
      where: { key: "thermal_printer_config" },
    });
    if (!rawSetting) return DEFAULT_PRINTER_CONFIG;
    return { ...DEFAULT_PRINTER_CONFIG, ...JSON.parse(rawSetting.value) };
  } catch {
    return DEFAULT_PRINTER_CONFIG;
  }
}

export async function savePrinterConfigAction(config: PrinterConfig) {
  await soloStaff();
  try {
    await prisma.localSetting.upsert({
      where: { key: "thermal_printer_config" },
      create: {
        key: "thermal_printer_config",
        value: JSON.stringify(config),
      },
      update: {
        value: JSON.stringify(config),
      },
    });
    revalidatePath("/dashboard/impostazioni");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Errore salvataggio configurazione stampante" };
  }
}

export async function testPrintEscPosAction(overrideConfig?: Partial<PrinterConfig>): Promise<{ success: boolean; message?: string; error?: string }> {
  await soloStaff();
  try {
    const currentConfig = await getPrinterConfigAction();
    const config = { ...currentConfig, ...overrideConfig };

    if (!config.ip || config.ip.trim() === "") {
      return { success: false, error: "Inserisci l'indirizzo IP della stampante (es. 192.168.1.200)" };
    }

    const restSetting = await prisma.localSetting.findUnique({ where: { key: "restaurant_name" } });
    const restaurantName = restSetting?.value || "Tavoly Restaurant";

    const testTicket: EscPosTicketData = {
      orderType: "TAVOLO",
      title: "PROVA STAMPANTE OK",
      subtitle: "Tavoly ESC/POS Bridge - Test di Rete",
      restaurantName: restaurantName || "TAVOLY RESTAURANT",
      items: [
        { name: "Margherita Tradizionale", quantity: 2, category: "Pizze", notes: "Extra Basilico" },
        { name: "Tagliata di Manzo al Rosmarino", quantity: 1, category: "Secondi", notes: "Cottura Media" },
        { name: "Bottiglia Acqua Naturale 0.75L", quantity: 1, category: "Bevande" },
      ],
      notes: "Stampa di collaudo hardware. Taglierina e allineamento verificati.",
      timestamp: new Date(),
    };

    const buffer = buildEscPosBuffer(testTicket, config.paperWidth, config.buzzer);
    const result = await sendEscPosToNetworkPrinter(config.ip, config.port || 9100, buffer);

    return result;
  } catch (error: any) {
    return { success: false, error: error.message || "Errore invio stampa di test" };
  }
}

export async function printTableOrderEscPosAction(tableOrderId: string) {
  await soloCucina();
  try {
    const [order, config, tenantConfig] = await Promise.all([
      prisma.tableOrder.findUnique({ where: { id: tableOrderId } }),
      getPrinterConfigAction(),
      prisma.localSetting.findUnique({ where: { key: "restaurant_name" } }),
    ]);

    if (!order) return { success: false, error: "Comanda tavolo non trovata" };

    let items: EscPosOrderItem[] = [];
    try {
      const parsed = JSON.parse(order.itemsJson);
      if (Array.isArray(parsed)) {
        items = parsed.map((item: any) => ({
          name: item.name,
          quantity: item.quantity || 1,
          category: item.category,
          price: item.price,
          variants: item.variants,
          notes: item.notes,
        }));
      }
    } catch {}

    const ticketData: EscPosTicketData = {
      orderType: "TAVOLO",
      title: `TAVOLO ${order.tableNumber}`,
      subtitle: order.waiterName ? `Cameriere: ${order.waiterName}` : undefined,
      coverCount: order.coverCount,
      restaurantName: tenantConfig?.value || "Tavoly Restaurant",
      notes: order.notes,
      items,
      timestamp: order.createdAt,
    };

    const buffer = buildEscPosBuffer(ticketData, config.paperWidth, config.buzzer);

    if (config.enabled && config.ip) {
      const res = await sendEscPosToNetworkPrinter(config.ip, config.port || 9100, buffer);
      return { ...res, ticketData };
    }

    return {
      success: true,
      message: "Comanda tavolo formattata con successo",
      ticketData,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Errore stampa comanda tavolo" };
  }
}

export async function printTakeawayOrderEscPosAction(takeawayOrderId: string) {
  await soloCucina();
  try {
    const [order, config, tenantConfig] = await Promise.all([
      prisma.takeawayOrder.findUnique({ where: { id: takeawayOrderId } }),
      getPrinterConfigAction(),
      prisma.localSetting.findUnique({ where: { key: "restaurant_name" } }),
    ]);

    if (!order) return { success: false, error: "Ordine asporto non trovato" };

    let items: EscPosOrderItem[] = [];
    if (order.itemsJson) {
      try {
        const parsed = JSON.parse(order.itemsJson);
        if (Array.isArray(parsed)) {
          items = parsed.map((item: any) => ({
            name: item.name,
            quantity: item.quantity || 1,
            category: item.category,
            price: item.price,
            notes: item.notes,
          }));
        }
      } catch {}
    }

    if (items.length === 0 && order.itemsSummary) {
      items = order.itemsSummary.split(",").map((s: string) => ({
        name: s.trim(),
        quantity: 1,
      }));
    }

    const ticketData: EscPosTicketData = {
      orderType: "ASPORTO",
      title: `ASPORTO - ${order.customerName}`,
      subtitle: `Ritiro: ${order.pickupDate || "Oggi"} ore ${order.pickupTime}`,
      customerPhone: order.phoneNumber,
      timeSlot: order.pickupTime,
      restaurantName: tenantConfig?.value || "Tavoly Restaurant",
      notes: order.notes,
      items,
      timestamp: order.createdAt,
    };

    const buffer = buildEscPosBuffer(ticketData, config.paperWidth, config.buzzer);

    if (config.enabled && config.ip) {
      const res = await sendEscPosToNetworkPrinter(config.ip, config.port || 9100, buffer);
      return { ...res, ticketData };
    }

    return {
      success: true,
      message: "Comanda asporto formattata con successo",
      ticketData,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Errore stampa comanda asporto" };
  }
}


// Come si leggono e si creano i clienti in Tavoly per la richiesta della tessera.
import { prisma } from "@/lib/prisma";
import { sendNotificationMail } from "./taaaac-mailer";
import { impDaBrand } from "./brand-locale";

export async function elencoClienti(): Promise<{ id: string; email: string | null; telefono: string | null }[]> {
  const righe = await prisma.customerProfile.findMany({ select: { id: true, email: true, phoneNumber: true } });
  return righe.map((r) => ({ id: r.id, email: r.email, telefono: r.phoneNumber }));
}

export async function leggiCliente(id: string): Promise<{ nome: string; email: string | null } | null> {
  const c = await prisma.customerProfile.findUnique({ where: { id }, select: { name: true, email: true } });
  return c && { nome: c.name || "", email: c.email };
}

export async function creaCliente(d: { nome: string; cognome: string; email: string; telefono: string; promozioni: boolean }): Promise<string> {
  return (await prisma.customerProfile.create({ data: { phoneNumber: d.telefono, name: `${d.nome} ${d.cognome}`, email: d.email, marketingConsent: d.promozioni }, select: { id: true } })).id;
}

export async function togliToken(id: string): Promise<void> {
  await prisma.customerProfile.update({ where: { id }, data: { loyaltyToken: null } });
}

export async function nomeAttivita(): Promise<string> {
  return (await impDaBrand().catch(() => null))?.brandName || "la nostra attività";
}

export async function inviaEmail(to: string, subject: string, html: string, senderName: string): Promise<boolean> {
  return (await sendNotificationMail({ to, subject, html, senderName })).success;
}

export async function leggiToken(id: string): Promise<string | null> {
  return (await prisma.customerProfile.findUnique({ where: { id }, select: { loyaltyToken: true } }))?.loyaltyToken ?? null;
}

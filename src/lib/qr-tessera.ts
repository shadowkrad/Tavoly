// Codice QR della tessera per la cassa (modulo 1.3.0).
// Non è il link privato: chi lo fotografa non può aprire la tessera. Vale due giorni e smette di valere
// se il titolare rigenera il link.
import { creaCookieFirmato, verificaCookieFirmato } from "./firma-sessione";
import { leggiToken } from "./tessera-cliente";

const scopo = (id: string, token: string) => `qr-tessera:${id}:${token}`;

export async function codiceQrTessera(id: string, token: string): Promise<string> {
  return `TQR.${id}.${await creaCookieFirmato(scopo(id, token), 2)}`;
}

export async function clienteDaQr(codice: string): Promise<string | null> {
  const [segno, id, scade, firma] = codice.split(".");
  if (segno !== "TQR" || !firma) return null;
  const token = await leggiToken(id);
  return token && (await verificaCookieFirmato(scopo(id, token), `${scade}.${firma}`)) ? id : null;
}

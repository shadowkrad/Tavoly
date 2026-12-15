// Come si scrive il valore di un buono sulla carta: "€ 50", e solo se serve "€ 50,50".

export function valoreCarta(b: { tipoValore: string; importoIniziale: number; valore: string }): { testo: string; lungo: boolean } {
  if (b.tipoValore === "IMPORTO") {
    const n = b.importoIniziale;
    const testo = Number.isInteger(n) ? `€ ${n}` : `€ ${n.toFixed(2).replace(".", ",")}`;
    return { testo, lungo: false };
  }
  if (b.tipoValore === "PERCENTUALE") {
    const m = /^(\d+(?:[.,]\d+)?)\s*%/.exec(b.valore);
    return { testo: m ? `${m[1].replace(".", ",")}%` : b.valore, lungo: !m };
  }
  // Servizio in omaggio: il nome del servizio, a caratteri più piccoli
  return { testo: b.valore, lungo: true };
}

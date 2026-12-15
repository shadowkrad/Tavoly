// Calcoli sui colori per la grafica di tessere, buoni e biglietti (1.3.1).
// Nessuna dipendenza: solo matematica sui colori esadecimali.

export type Rgb = [number, number, number];

export function esadecimaleValido(h: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(h);
}

export function aRgb(h: string): Rgb {
  const x = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as Rgb;
}

export function daRgb(a: Rgb): string {
  return "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

export function luminanza(h: string): number {
  const [r, g, b] = aRgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapporto di contrasto WCAG tra due colori (da 1 a 21). */
export function contrasto(a: string, b: string): number {
  const [chiaro, scuro] = [luminanza(a), luminanza(b)].sort((p, q) => q - p);
  return (chiaro + 0.05) / (scuro + 0.05);
}

export function mescola(h: string, con: Rgb, quota: number): string {
  return daRgb(aRgb(h).map((v, i) => v + (con[i] - v) * quota) as Rgb);
}

/** Colore del testo (bianco o quasi nero) che si legge meglio sopra `sfondo`. */
export function testoSu(sfondo: string): string {
  return contrasto(sfondo, "#ffffff") >= contrasto(sfondo, "#111111") ? "#ffffff" : "#111111";
}

/**
 * Porta `colore` a un contrasto di almeno `minimo` (di norma 3:1, soglia WCAG per testi grandi)
 * con `sfondo`: lo scurisce sugli sfondi chiari, lo schiarisce su quelli scuri.
 */
export function rendiLeggibile(colore: string, sfondo: string, minimo = 3): string {
  const scuro = luminanza(sfondo) < 0.3;
  let x = colore;
  for (let i = 0; i < 40 && contrasto(x, sfondo) < minimo; i++) {
    x = mescola(x, scuro ? [255, 255, 255] : [0, 0, 0], 0.08);
  }
  return x;
}

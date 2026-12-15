// Immagine PNG del buono (cartoncino 210 × 99), per l'email e per chi la vuole scaricare.
// Stesso disegno della pagina, ricostruito con le regole di `next/og` (solo flex, misure in pixel).
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import type { DatiBuonoCarta } from "@/components/carta/tipi";
import { iniziali } from "@/components/carta/tipi";
import { aRgb, testoSu } from "./colori";
import { FONT_CARTA, trovaFont } from "./font";
import sharp from "sharp";
import { leggiImmagine } from "@/lib/galleria-ai";
import { coloreVelo, coloriLook, type ScelteGrafica } from "./look";

export const LARGHEZZA_IMMAGINE = 1260;
export const ALTEZZA_IMMAGINE = 594;
const U = LARGHEZZA_IMMAGINE / 100; // un "cqw" in pixel

// File dei font in public/fonts/carta (copiati nell'immagine di produzione).
const FILE_FONT: Array<{ famiglia: string; file: string; peso: 300 | 400 | 500 | 600 | 700 }> = [
  { famiglia: "Playfair Display", file: "PlayfairDisplay-400.woff", peso: 400 },
  { famiglia: "Playfair Display", file: "PlayfairDisplay-700.woff", peso: 700 },
  { famiglia: "Cormorant Garamond", file: "CormorantGaramond-400.woff", peso: 400 },
  { famiglia: "Cormorant Garamond", file: "CormorantGaramond-700.woff", peso: 700 },
  { famiglia: "Montserrat", file: "Montserrat-300.woff", peso: 300 },
  { famiglia: "Montserrat", file: "Montserrat-400.woff", peso: 400 },
  { famiglia: "Montserrat", file: "Montserrat-600.woff", peso: 600 },
  { famiglia: "Inter", file: "Inter-400.woff", peso: 400 },
  { famiglia: "Inter", file: "Inter-600.woff", peso: 600 },
  { famiglia: "Bebas Neue", file: "BebasNeue-400.woff", peso: 400 },
  { famiglia: "DM Serif Display", file: "DMSerifDisplay-400.woff", peso: 400 },
  { famiglia: "Dancing Script", file: "DancingScript-500.woff", peso: 500 },
  { famiglia: "Caveat", file: "Caveat-500.woff", peso: 500 },
];

async function caricaFont(famiglie: string[]) {
  const voluti = FILE_FONT.filter((f) => famiglie.includes(f.famiglia));
  return Promise.all(
    voluti.map(async (f) => ({
      name: f.famiglia,
      weight: f.peso,
      style: "normal" as const,
      data: await readFile(path.join(process.cwd(), "public", "fonts", "carta", f.file)),
    }))
  );
}

/** Scarica il logo e lo trasforma in dato incorporato; se non si riesce si usano le iniziali. */
async function logoIncorporato(url?: string | null, origine?: string): Promise<string | null> {
  if (!url) return null;
  try {
    const assoluto = url.startsWith("http") || url.startsWith("data:") ? url : `${origine ?? ""}${url}`;
    if (assoluto.startsWith("data:")) return assoluto;
    const r = await fetch(assoluto, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const tipo = r.headers.get("content-type") || "image/png";
    if (!/^image\/(png|jpeg|jpg)/.test(tipo)) return null; // webp/svg non sono letti dal generatore
    return `data:${tipo};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

function sfondoImmagine(id: string, bg: string, colore: string): string {
  if (id === "foto") {
    return `linear-gradient(135deg, ${colore}, #1b2218)`;
  }
  return bg;
}

/** Decorazione del Look disegnata con elementi semplici (il generatore non legge il CSS). */
function decorazione(id: string, accento: string, fg: string, colore: string) {
  const pieno = { position: "absolute" as const, display: "flex" };
  switch (id) {
    case "notte":
      return <div style={{ ...pieno, left: 0, right: 0, bottom: 0, height: 0.8 * U, background: `linear-gradient(90deg, #13151a, ${accento}, #13151a)` }} />;
    case "atelier":
      return (
        <div style={{ ...pieno, left: 2.2 * U, top: 2.2 * U, right: 2.2 * U, bottom: 2.2 * U, border: `1px solid ${accento}` }}>
          <div style={{ ...pieno, left: 0.7 * U, top: 0.7 * U, right: 0.7 * U, bottom: 0.7 * U, border: `1px solid ${accento}`, opacity: 0.45 }} />
        </div>
      );
    case "bottega":
      return <div style={{ ...pieno, left: 2 * U, top: 2 * U, right: 2 * U, bottom: 2 * U, border: `${0.5 * U}px dashed ${accento}`, borderRadius: 1.6 * U, opacity: 0.55 }} />;
    case "pop":
      return (
        <>
          <div style={{ ...pieno, right: -8 * U, top: -10 * U, width: 44 * U, height: 44 * U, borderRadius: 999, background: fg, opacity: 0.2 }} />
          <div style={{ ...pieno, right: 14 * U, bottom: -14 * U, width: 36 * U, height: 36 * U, borderRadius: 999, background: fg, opacity: 0.12 }} />
        </>
      );
    case "foto":
      return <div style={{ ...pieno, left: 0, top: 0, right: 0, bottom: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.45), rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.55))" }} />;
    default:
      void colore;
      return <div style={{ ...pieno, left: 4.2 * U, top: 0, width: 7 * U, height: 0.7 * U, background: accento }} />;
  }
}

/** Il generatore gestisce meglio un colore con trasparenza che l'opacità: si converte il velo in rgba(). */
function rgbaVelo(hex: string, velo: number): string {
  const [r, g, b] = aRgb(hex);
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Math.min(0.95, Math.max(0.2, velo))})`;
}

/** Sfondo scelto dall'esercente, ridotto e convertito in JPEG (il generatore non legge il WebP). */
async function sfondoIncorporato(id?: string): Promise<string | null> {
  if (!id) return null;
  try {
    const r = await leggiImmagine(id, false);
    if (!r) return null;
    const jpg = await sharp(r.dati).resize({ width: LARGHEZZA_IMMAGINE, height: ALTEZZA_IMMAGINE, fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function immagineBuono(dati: DatiBuonoCarta, scelte: ScelteGrafica, origine?: string): Promise<ImageResponse> {
  const c = coloriLook(scelte);
  const look = c.look;
  const accento = c.acc;
  const colori = { fg: c.fg, muted: c.muted, hero: c.hero, peso: c.peso };
  const scuro = look.id === "notte";
  const maiuscolo = c.maiuscolo;
  const titolo = trovaFont(scelte.fontTitolo ?? look.coppia.titolo, "titolo");
  const testo = trovaFont(scelte.fontTesto ?? look.coppia.testo, "testo");
  const mano = trovaFont(scelte.fontMano, "mano");
  const nomiFont = [titolo.famiglia, testo.famiglia, mano.famiglia];
  const [font, logo, qr, sfondo] = await Promise.all([
    caricaFont(nomiFont),
    logoIncorporato(dati.attivita.logoUrl, origine),
    QRCode.toDataURL(dati.qrTesto, { margin: 0, width: 400, errorCorrectionLevel: "M" }),
    sfondoIncorporato(scelte.risparmioInchiostro ? undefined : scelte.sfondoId),
  ]);
  // Si usa il peso disponibile più vicino a quello voluto dal Look (non tutti i caratteri hanno tutti i pesi).
  const pesiDisponibili = FILE_FONT.filter((f) => f.famiglia === titolo.famiglia).map((f) => f.peso);
  const pesoHero = pesiDisponibili.length ? pesiDisponibili.reduce((a, b) => (Math.abs(b - colori.peso) < Math.abs(a - colori.peso) ? b : a)) : 400;
  const etichetta = { fontSize: 1.5 * U, letterSpacing: 0.2 * 1.5 * U, textTransform: "uppercase" as const, color: colori.muted, fontWeight: 600 };
  void FONT_CARTA;

  const immagine = (
    <div
      style={{
        width: LARGHEZZA_IMMAGINE,
        height: ALTEZZA_IMMAGINE,
        display: "flex",
        position: "relative",
        background: sfondoImmagine(look.id, c.bg, scelte.colore),
        color: colori.fg,
        fontFamily: testo.famiglia,
        borderRadius: 3.2 * U,
        overflow: "hidden",
      }}
    >
      {/* sfondo scelto e velo di leggibilità */}
      {sfondo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sfondo} width={LARGHEZZA_IMMAGINE} height={ALTEZZA_IMMAGINE} alt="" style={{ position: "absolute", left: 0, top: 0, objectFit: "cover" }} />
          <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: LARGHEZZA_IMMAGINE, height: ALTEZZA_IMMAGINE, background: rgbaVelo(coloreVelo(scelte), scelte.velo ?? 0.6) }} />
        </>
      )}
      {/* decorazione del Look */}
      {decorazione(look.id, accento, c.fg, scelte.colore)}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: `${3.6 * U}px ${4.2 * U}px` }}>
        {/* riga alta: marchio e scritta */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} width={6.6 * U} height={6.6 * U} style={{ borderRadius: 999, objectFit: "cover" }} alt="" />
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 6.6 * U, height: 6.6 * U, borderRadius: 999, background: accento, color: testoSu(accento), fontWeight: 600, fontSize: 2.6 * U }}>
                {iniziali(dati.attivita.nome)}
              </div>
            )}
            <div style={{ display: "flex", marginLeft: 1.6 * U, fontFamily: titolo.famiglia, fontSize: 2.9 * U, textTransform: maiuscolo ? "uppercase" : "none", letterSpacing: scuro ? 0.03 * 2.9 * U : 0 }}>{dati.attivita.nome}</div>
          </div>
          <div style={{ display: "flex", ...etichetta }}>Buono regalo</div>
        </div>

        {/* centro: valore a sinistra, per chi e dedica a destra */}
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", width: "36%" }}>
            <div style={{ display: "flex", ...etichetta, marginBottom: 0.4 * U }}>Valore</div>
            <div style={{ display: "flex", fontFamily: titolo.famiglia, fontWeight: pesoHero, fontSize: dati.valoreLungo ? 4.6 * U : 11.5 * U, lineHeight: dati.valoreLungo ? 1.1 : 0.95, color: colori.hero }}>{dati.valore}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 3 * U, fontSize: 2.6 * U, lineHeight: 1.5 }}>
            {dati.per && (
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <div style={{ display: "flex", color: colori.muted, fontSize: 1.7 * U, textTransform: "uppercase", letterSpacing: 0.14 * 1.7 * U, marginRight: U }}>Per</div>
                <div style={{ display: "flex", fontWeight: 600 }}>{dati.per}</div>
              </div>
            )}
            {dati.da && (
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <div style={{ display: "flex", color: colori.muted, fontSize: 1.7 * U, textTransform: "uppercase", letterSpacing: 0.14 * 1.7 * U, marginRight: U }}>Da</div>
                <div style={{ display: "flex", fontWeight: 600 }}>{dati.da}</div>
              </div>
            )}
            {dati.dedica && (
              <div style={{ display: "flex", fontFamily: mano.famiglia, fontSize: 3.5 * U, lineHeight: 1.18, marginTop: 1.2 * U, maxHeight: 8.6 * U, overflow: "hidden" }}>{dati.dedica}</div>
            )}
          </div>
        </div>

        {/* piede: scadenza, codice e QR */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 1.7 * U, color: colori.muted }}>
            <div style={{ display: "flex" }}>{dati.scadenza ? `Valido fino al ${dati.scadenza}` : ""}</div>
            <div style={{ display: "flex", fontWeight: 600, color: colori.fg, letterSpacing: 0.12 * 1.7 * U, marginTop: 0.4 * U }}>{dati.codice}</div>
          </div>
          <div style={{ display: "flex", background: "#fff", padding: 0.9 * U, borderRadius: U }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} width={9.7 * U} height={9.7 * U} alt="" />
          </div>
        </div>
      </div>
    </div>
  );

  return new ImageResponse(immagine, { width: LARGHEZZA_IMMAGINE, height: ALTEZZA_IMMAGINE, fonts: font });
}

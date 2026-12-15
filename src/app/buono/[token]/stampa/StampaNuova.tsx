"use client";

// Stampa del buono nel nuovo stile (1.3.1): formato di carta a scelta e scritte digitate
// (per chi, da parte di chi, dedica) al posto delle righe da compilare a penna.
import { useState } from "react";
import { CartaBuono } from "@/components/carta/CartaBuono";
import { BustaDaPiegare, FoglioTreBuoni, LetteraPieghevole, RicevutaBuono } from "@/components/carta/FogliBuono";
import type { DatiBuonoCarta } from "@/components/carta/tipi";
import { fontPerRuolo } from "@/lib/carta/font";
import type { ScelteGrafica } from "@/lib/carta/look";

interface Formato {
  id: string;
  nome: string;
  /** Misura della pagina da stampare, in millimetri. */
  pagina: [number, number];
  /** Misura del buono sulla pagina (per i formati singoli). */
  verticale?: boolean;
}

const FORMATI: Formato[] = [
  { id: "cartoncino", nome: "Cartoncino 210 × 99", pagina: [210, 99] },
  { id: "a4", nome: "A4 intero", pagina: [210, 297], verticale: true },
  { id: "a5", nome: "A5", pagina: [148, 210], verticale: true },
  { id: "foto10x15", nome: "Foto 10 × 15 (orizzontale)", pagina: [150, 100] },
  { id: "foto13x18", nome: "Foto 13 × 18 (orizzontale)", pagina: [180, 130] },
  { id: "foto10x15v", nome: "Foto 10 × 15 (verticale)", pagina: [100, 150], verticale: true },
  { id: "foglio3", nome: "A4 con 3 buoni da tagliare", pagina: [210, 297] },
  { id: "lettera", nome: "Lettera pieghevole (A4 in 3)", pagina: [210, 297] },
  { id: "busta", nome: "Busta da piegare + buono (A4)", pagina: [210, 297] },
  { id: "ricevuta", nome: "Ricevuta 80 mm (cassa)", pagina: [80, 0] },
];

export default function StampaNuova({
  dati,
  scelte,
  condizioni,
  formatoIniziale,
  token,
  giaRegistrata,
}: {
  dati: DatiBuonoCarta;
  scelte: ScelteGrafica;
  condizioni: string[];
  formatoIniziale?: string;
  token: string;
  /** La stampa è stata aperta dal gestionale, che l'ha già registrata con il suo formato. */
  giaRegistrata: boolean;
}) {
  const [formatoId, setFormatoId] = useState(FORMATI.some((f) => f.id === formatoIniziale) ? (formatoIniziale as string) : "cartoncino");
  const [per, setPer] = useState(dati.per ?? "");
  const [da, setDa] = useState(dati.da ?? "");
  const [dedica, setDedica] = useState(dati.dedica ?? "");
  const [fontMano, setFontMano] = useState(scelte.fontMano ?? fontPerRuolo("mano")[0].id);
  const [eco, setEco] = useState(!!scelte.risparmioInchiostro);

  // La stampa aperta dal gestionale è già registrata con il suo formato; se cambia formato o scritte, si registra anche questa.
  const iniziale = FORMATI.some((x) => x.id === formatoIniziale) ? formatoIniziale : "cartoncino";
  const scrittePersonalizzate = per.trim() !== (dati.per ?? "") || da.trim() !== (dati.da ?? "") || dedica.trim() !== (dati.dedica ?? "");
  const stampa = () => {
    if (!giaRegistrata || formatoId !== iniziale || scrittePersonalizzate) {
      fetch(`/api/buono-pubblico/${token}/stampa`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ formato: formatoId, scrittePersonalizzate }), keepalive: true }).catch(() => {});
    }
    window.print();
  };
  const f = FORMATI.find((x) => x.id === formatoId) ?? FORMATI[0];
  const d: DatiBuonoCarta = { ...dati, per: per.trim() || undefined, da: da.trim() || undefined, dedica: dedica.trim() || undefined };
  const s: ScelteGrafica = { ...scelte, fontMano, risparmioInchiostro: eco && formatoId !== "ricevuta" };
  const [w, h] = f.pagina;
  const sizeCss = f.id === "ricevuta" ? "80mm auto" : `${w}mm ${h}mm`;
  const campo = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 8px", fontSize: 13, background: "#fff", color: "#111" } as const;

  let corpo;
  switch (f.id) {
    case "ricevuta":
      corpo = <RicevutaBuono dati={d} scelte={s} condizioni={condizioni} />;
      break;
    case "foglio3":
      corpo = <FoglioTreBuoni dati={d} scelte={s} />;
      break;
    case "lettera":
      corpo = <LetteraPieghevole dati={d} scelte={s} />;
      break;
    case "busta":
      corpo = <BustaDaPiegare dati={d} scelte={s} />;
      break;
    default:
      corpo = (
        <div className="cg-pagina" style={{ width: `${w}mm`, height: `${h}mm` }}>
          <CartaBuono dati={d} scelte={s} verticale={f.verticale} proporzione={`${w} / ${h}`} />
        </div>
      );
  }

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `@page { size: ${sizeCss}; margin: 0; }
          body { margin: 0; background: #cbd5e1; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .zona-stampa { display: flex; justify-content: center; padding: 16px 8px; }
          .zona-stampa > * { box-shadow: 0 12px 30px rgba(0,0,0,.25); }
          @media print { .no-stampa { display: none !important; } body { background: #fff; } .zona-stampa { padding: 0; display: block; } .zona-stampa > * { box-shadow: none; } }`,
        }}
      />
      <div className="no-stampa" style={{ background: "#0f172a", color: "#fff", padding: "10px 16px", fontFamily: "system-ui, sans-serif", fontSize: 13, display: "grid", gap: 8 }}>
        <div>
          <strong>{dati.attivita.nome}</strong> — Stampa buono <span style={{ color: "#fbbf24", fontWeight: 700 }}>{dati.codice}</span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select style={campo} value={formatoId} onChange={(e) => setFormatoId(e.target.value)} aria-label="Formato di carta">
            {FORMATI.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
          <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <input type="checkbox" checked={eco} onChange={(e) => setEco(e.target.checked)} /> Risparmio inchiostro
          </label>
          <button type="button" onClick={stampa} style={{ background: "#f59e0b", color: "#0f172a", fontWeight: 800, border: 0, borderRadius: 8, padding: "6px 14px", cursor: "pointer" }}>
            🖨️ Stampa
          </button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span style={{ opacity: 0.7 }}>Scritte sul buono (solo per questa stampa):</span>
          <input style={campo} value={per} onChange={(e) => setPer(e.target.value)} placeholder="Per" aria-label="Per" maxLength={60} />
          <input style={campo} value={da} onChange={(e) => setDa(e.target.value)} placeholder="Da parte di" aria-label="Da parte di" maxLength={60} />
          <input style={{ ...campo, minWidth: 240 }} value={dedica} onChange={(e) => setDedica(e.target.value)} placeholder="Dedica" aria-label="Dedica" maxLength={200} />
          <select style={campo} value={fontMano} onChange={(e) => setFontMano(e.target.value)} aria-label="Carattere della dedica">
            {fontPerRuolo("mano").map((x) => <option key={x.id} value={x.id}>{x.famiglia}</option>)}
          </select>
        </div>
        {(f.id === "busta" || f.id === "lettera") && (
          <div style={{ color: "#fbbf24" }}>
            {f.id === "busta"
              ? "Stampa su carta colorata o kraft: l'esterno della busta resta del colore della carta. Le linee rosse sono guide di piega (non si stampano)."
              : "Stampa solo fronte: piega il foglio in tre sulle linee, con la copertina all'esterno."}
          </div>
        )}
        <div style={{ opacity: 0.7 }}>Se la stampante lascia un margine bianco, in «Altre impostazioni» scegli margini «nessuno» e scala «100%».</div>
      </div>
      <div className="zona-stampa">{corpo}</div>
    </>
  );
}

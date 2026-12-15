"use client";

import "./carta-fonts.css";
import "./carta.css";
import type { CSSProperties, ReactNode } from "react";
import { variabiliCarta, type ScelteGrafica } from "@/lib/carta/look";
import { CartaBuono } from "./CartaBuono";
import { CartaMarchio } from "./CartaMarchio";
import { CartaQr } from "./CartaQr";
import { iniziali, type DatiBuonoCarta } from "./tipi";

function Pannello({ scelte, classe, proporzione, children }: { scelte: ScelteGrafica; classe: string; proporzione: string; children: ReactNode }) {
  const stile = { ...variabiliCarta(scelte), aspectRatio: proporzione } as CSSProperties;
  return (
    <div className={`cg-card cg-look-${scelte.look} ${classe}${scelte.risparmioInchiostro ? " cg-eco" : ""}`} style={stile}>
      <div className="cg-deco" />
      {children}
    </div>
  );
}

/** Foglio A4 con tre buoni uguali da tagliare (3 × 210 × 99 mm). */
export function FoglioTreBuoni({ dati, scelte }: { dati: DatiBuonoCarta; scelte: ScelteGrafica }) {
  return (
    <div className="cg-pagina" style={{ width: "210mm", height: "297mm" }}>
      {[0, 1, 2].map((i) => (
        <div key={i}>
          <CartaBuono dati={dati} scelte={scelte} />
          {i < 2 && <div className="cg-taglio" data-etichetta="✂ taglia" />}
        </div>
      ))}
    </div>
  );
}

/** Lettera pieghevole: un A4 in tre parti (copertina, messaggio, buono) che sta in una busta DL. */
export function LetteraPieghevole({ dati, scelte }: { dati: DatiBuonoCarta; scelte: ScelteGrafica }) {
  const nomeBreve = dati.per?.split(" ")[0];
  return (
    <div className="cg-pagina" style={{ width: "210mm", height: "297mm" }}>
      <Pannello scelte={scelte} classe="cg-copertina" proporzione="210 / 99">
        {dati.attivita.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cg-logo" src={dati.attivita.logoUrl} alt="" crossOrigin="anonymous" />
        ) : (
          <span className="cg-logo">{iniziali(dati.attivita.nome)}</span>
        )}
        <div className="cg-piccolo">Un regalo per te</div>
        <div className="cg-grande">{dati.per ? `Per ${dati.per}` : "Buono regalo"}</div>
      </Pannello>
      <div className="cg-taglio" data-etichetta="piega" />
      <Pannello scelte={scelte} classe="cg-lettera" proporzione="210 / 99">
        {nomeBreve && <div className="cg-saluto">Cara/o {nomeBreve},</div>}
        {dati.dedica && <div className="cg-messaggio">{dati.dedica}</div>}
        {dati.da && <div className="cg-firma">— {dati.da}</div>}
      </Pannello>
      <div className="cg-taglio" data-etichetta="piega" />
      <CartaBuono dati={dati} scelte={scelte} />
    </div>
  );
}

/** Busta che si piega da un foglio A4 (quadrato 210 × 210) con la striscia del buono da staccare. */
export function BustaDaPiegare({ dati, scelte }: { dati: DatiBuonoCarta; scelte: ScelteGrafica }) {
  return (
    <div className="cg-pagina" style={{ width: "210mm", height: "297mm" }}>
      <Pannello scelte={scelte} classe="cg-busta-quadrato" proporzione="1 / 1">
        <svg className="cg-guide-piega" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" strokeLinecap="round" aria-hidden>
          <g stroke="#9ca3af" strokeWidth=".35"><line x1="50" y1="0" x2="50" y2="100" /><line x1="0" y1="50" x2="100" y2="50" /></g>
          <g stroke="#e11d48" strokeWidth=".5" strokeDasharray="2 1.4">
            <line x1="0" y1="66.7" x2="100" y2="66.7" /><line x1="16.7" y1="0" x2="16.7" y2="100" /><line x1="83.3" y1="0" x2="83.3" y2="100" />
            <line x1="0" y1="83.3" x2="16.7" y2="66.7" /><line x1="100" y1="83.3" x2="83.3" y2="66.7" />
            <line x1="16.7" y1="33.3" x2="50" y2="0" /><line x1="83.3" y1="33.3" x2="50" y2="0" />
          </g>
        </svg>
        <div className="cg-messaggio-busta">
          {dati.per && <div className="cg-s">Per {dati.per}</div>}
          {dati.dedica && <div className="cg-m">{dati.dedica}</div>}
          {dati.da && <div className="cg-s">{dati.da}</div>}
        </div>
      </Pannello>
      <div className="cg-taglio" data-etichetta="✂ stacca" />
      <div className="cg-busta-striscia">
        <CartaBuono dati={dati} scelte={scelte} proporzione="210 / 87" />
      </div>
    </div>
  );
}

/** Ricevuta 80 mm per la stampante termica: sempre bianca e nera, qualunque stile. */
export function RicevutaBuono({ dati, scelte, condizioni }: { dati: DatiBuonoCarta; scelte: ScelteGrafica; condizioni: string[] }) {
  return (
    <div className="cg-ricevuta" style={variabiliCarta(scelte) as CSSProperties}>
      <div className="cg-r-nome">{dati.attivita.nome}</div>
      <div>BUONO REGALO</div>
      <hr />
      <div className="cg-r-valore">{dati.valore}</div>
      {dati.per && <div>Per <b>{dati.per}</b></div>}
      {dati.da && <div>Da <b>{dati.da}</b></div>}
      {dati.dedica && <div className="cg-r-dedica">{dati.dedica}</div>}
      <hr />
      <CartaQr testo={dati.qrTesto} className="cg-r-qr" />
      <div className="cg-r-codice">{dati.codice}</div>
      <hr />
      <div className="cg-r-cond">{condizioni.map((c) => <div key={c}>• {c}</div>)}</div>
    </div>
  );
}

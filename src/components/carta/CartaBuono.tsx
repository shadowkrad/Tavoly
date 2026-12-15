"use client";

import "./carta-fonts.css";
import "./carta.css";
import type { CSSProperties } from "react";
import { classeSfondo, variabiliCarta, type ScelteGrafica } from "@/lib/carta/look";
import { CartaMarchio } from "./CartaMarchio";
import { CartaQr } from "./CartaQr";
import type { DatiBuonoCarta } from "./tipi";

/** Buono regalo. `verticale` per A4, A5 e foto in piedi; altrimenti cartoncino e foto orizzontali. */
export function CartaBuono({
  dati,
  scelte,
  verticale = false,
  proporzione,
}: {
  dati: DatiBuonoCarta;
  scelte: ScelteGrafica;
  verticale?: boolean;
  /** Valore CSS aspect-ratio, es. "210 / 99". */
  proporzione?: string;
}) {
  const stile = { ...variabiliCarta(scelte), aspectRatio: proporzione ?? (verticale ? "210 / 297" : "210 / 99") } as CSSProperties;
  const classi = `cg-card cg-look-${scelte.look} ${verticale ? "cg-buono-v" : "cg-buono-o"}${scelte.risparmioInchiostro ? " cg-eco" : ""}${classeSfondo(scelte)}`;

  const chi = (dati.per || dati.da) && (
    <div className="cg-chi">
      {dati.per && (
        <div>
          <em>Per</em>
          <b>{dati.per}</b>
        </div>
      )}
      {dati.da && (
        <div>
          <em>Da</em>
          <b>{dati.da}</b>
        </div>
      )}
      {dati.dedica && <p className="cg-dedica">{dati.dedica}</p>}
    </div>
  );
  const piede = (
    <div className="cg-foot">
      <div>
        {dati.scadenza ? `Valido fino al ${dati.scadenza}` : ""}
        <span className="cg-codice">{dati.codice}</span>
      </div>
      <CartaQr testo={dati.qrTesto} />
    </div>
  );

  return (
    <div className={classi} style={stile}>
      <div className="cg-deco" />
      <div className="cg-top">
        <CartaMarchio attivita={dati.attivita} />
        <span className="cg-tag">Buono regalo</span>
      </div>
      {verticale ? (
        <>
          <div className="cg-hero">
            <small>Valore</small>
            <strong className={dati.valoreLungo ? "cg-testo" : undefined}>{dati.valore}</strong>
          </div>
          {chi || <span />}
        </>
      ) : (
        <div className="cg-main">
          <div className="cg-val">
            <small>Valore</small>
            <strong className={dati.valoreLungo ? "cg-testo" : undefined}>{dati.valore}</strong>
          </div>
          {chi || <span />}
        </div>
      )}
      {piede}
    </div>
  );
}

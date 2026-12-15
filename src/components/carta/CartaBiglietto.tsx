"use client";

import "./carta-fonts.css";
import "./carta.css";
import type { CSSProperties } from "react";
import { classeSfondo, variabiliCarta, type ScelteGrafica } from "@/lib/carta/look";
import { CartaQr } from "./CartaQr";
import { iniziali, type DatiBigliettoCarta } from "./tipi";

function classi(scelte: ScelteGrafica, tipo: string) {
  return `cg-card cg-look-${scelte.look} ${tipo}${scelte.risparmioInchiostro ? " cg-eco" : ""}${classeSfondo(scelte)}`;
}

/** Biglietto da visita, fronte: logo, nome e una riga. Pochi elementi, tutto centrato. */
export function CartaBigliettoFronte({ dati, scelte }: { dati: DatiBigliettoCarta; scelte: ScelteGrafica }) {
  const stile = { ...variabiliCarta(scelte), aspectRatio: "85 / 55" } as CSSProperties;
  return (
    <div className={classi(scelte, "cg-bigl-fronte")} style={stile}>
      <div className="cg-deco" />
      {dati.attivita.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="cg-logo" src={dati.attivita.logoUrl} alt="" crossOrigin="anonymous" />
      ) : (
        <span className="cg-logo">{iniziali(dati.attivita.nome)}</span>
      )}
      <div className="cg-b-nome">{dati.attivita.nome}</div>
      <div className="cg-b-riga" />
      {dati.firma && <div className="cg-b-firma">{dati.firma}</div>}
    </div>
  );
}

/** Biglietto da visita, retro: orari, contatti e QR. */
export function CartaBigliettoRetro({ dati, scelte }: { dati: DatiBigliettoCarta; scelte: ScelteGrafica }) {
  const stile = { ...variabiliCarta(scelte), aspectRatio: "85 / 55" } as CSSProperties;
  return (
    <div className={classi(scelte, "cg-bigl-retro")} style={stile}>
      <div className="cg-deco" />
      <h4>Orari</h4>
      <ul>
        {dati.orari.slice(0, 6).map((o) => (
          <li key={o.giorno}>
            <span>{o.giorno}</span>
            <span>{o.chiuso ? "chiuso" : o.orario}</span>
          </li>
        ))}
      </ul>
      <div className="cg-b-cont">
        {dati.contatti.map((c) => (
          <div key={c}>{c}</div>
        ))}
      </div>
      {dati.qrTesto && <CartaQr testo={dati.qrTesto} />}
    </div>
  );
}

/** Foglio A4 con 10 biglietti. Il retro ha le colonne scambiate, così fronte e retro combaciano stampando fronte-retro sul lato lungo. */
export function FoglioDieciBiglietti({ dati, scelte, lato }: { dati: DatiBigliettoCarta; scelte: ScelteGrafica; lato: "fronte" | "retro" }) {
  const celle = Array.from({ length: 10 }, (_, i) => i);
  return (
    <div className="cg-foglio10" style={lato === "retro" ? { direction: "rtl" } : undefined}>
      {celle.map((i) => (
        <div key={i} style={{ direction: "ltr" }}>
          {lato === "fronte" ? <CartaBigliettoFronte dati={dati} scelte={scelte} /> : <CartaBigliettoRetro dati={dati} scelte={scelte} />}
        </div>
      ))}
    </div>
  );
}

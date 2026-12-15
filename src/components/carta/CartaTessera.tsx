"use client";

import "./carta-fonts.css";
import "./carta.css";
import type { CSSProperties } from "react";
import { classeSfondo, variabiliCarta, type ScelteGrafica } from "@/lib/carta/look";
import { CartaMarchio } from "./CartaMarchio";
import { CartaQr } from "./CartaQr";
import type { DatiTesseraCarta } from "./tipi";

/** Tessera fedeltà: un solo protagonista, i punti. */
/** `schermo` ingrandisce i testi per il telefono. `mostraQr` falso per la tessera sul telefono: il codice per la cassa sta a parte, grande, per essere letto bene. */
export function CartaTessera({ dati, scelte, mostraQr = true, schermo = false }: { dati: DatiTesseraCarta; scelte: ScelteGrafica; mostraQr?: boolean; schermo?: boolean }) {
  const stile = { ...variabiliCarta(scelte), aspectRatio: "85.6 / 54" } as CSSProperties;
  const pct = dati.prossimoPremio ? Math.max(0, Math.min(100, dati.prossimoPremio.percentuale)) : 0;
  return (
    <div className={`cg-card cg-look-${scelte.look} cg-tessera${schermo ? " cg-tessera-schermo" : ""}${scelte.risparmioInchiostro ? " cg-eco" : ""}${classeSfondo(scelte)}`} style={stile}>
      <div className="cg-deco" />
      <CartaMarchio attivita={dati.attivita} />
      <div>
        <div className="cg-cliente">{dati.cliente}</div>
        <div className="cg-punti">
          <strong>{dati.punti}</strong>
          <span>{dati.etichettaPunti ?? "punti"}</span>
        </div>
        {dati.prossimoPremio && (
          <>
            <div className="cg-barra">
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="cg-prossimo">Ancora {dati.prossimoPremio.mancanti} {dati.etichettaPunti ?? "punti"} per il prossimo premio</div>
          </>
        )}
      </div>
      {mostraQr && <CartaQr testo={dati.qrTesto} />}
    </div>
  );
}

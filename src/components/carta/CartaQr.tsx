"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Codice QR disegnato in locale (nessun servizio esterno). */
export function CartaQr({ testo, className }: { testo: string; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let vivo = true;
    QRCode.toString(testo, { type: "svg", margin: 0, errorCorrectionLevel: "M" })
      .then((s) => vivo && setSvg(s))
      .catch(() => vivo && setSvg(""));
    return () => {
      vivo = false;
    };
  }, [testo]);
  return <div className={className ?? "cg-qr"} aria-label="Codice QR" dangerouslySetInnerHTML={{ __html: svg }} />;
}

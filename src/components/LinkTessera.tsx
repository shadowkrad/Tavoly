"use client";

import { useEffect, useState } from "react";

/** Voce nel piè di pagina: compare solo se la raccolta punti è accesa. */
export default function LinkTessera() {
  const [attiva, setAttiva] = useState(false);
  useEffect(() => {
    fetch("/api/tessera/richiesta")
      .then((r) => r.json())
      .then((d) => setAttiva(Boolean(d.attiva)))
      .catch(() => null);
  }, []);
  if (!attiva) return null;
  return (
    <p className="text-center my-3">
      <a href="/carta-fedelta" className="inline-block text-sm font-semibold underline underline-offset-4">
        🎁 Richiedi la carta fedeltà
      </a>
    </p>
  );
}

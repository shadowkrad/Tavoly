"use client";

// Centro stampa nel nuovo stile (1.3.1): biglietti da visita (foglio da 10 o singoli) e buoni nuovi scritti a video.
// I buoni nascono sempre nel database (codice e registro) prima di essere stampati: niente buoni "in bianco" da compilare a penna.
import { useState } from "react";
import { CartaBigliettoFronte, CartaBigliettoRetro, FoglioDieciBiglietti } from "@/components/carta/CartaBiglietto";
import type { DatiBigliettoCarta } from "@/components/carta/tipi";
import { DESCRIZIONE_FORMATI } from "@/lib/carta/formati-stampa";
import type { ScelteGrafica } from "@/lib/carta/look";

type Scheda = "biglietti" | "buono";

export default function CentroStampaNuovo({ dati, scelte, nomeAttivita }: { dati: DatiBigliettoCarta; scelte: ScelteGrafica; nomeAttivita: string }) {
  const [scheda, setScheda] = useState<Scheda>("biglietti");
  const [foglio, setFoglio] = useState<"foglio" | "singolo">("foglio");
  const [lati, setLati] = useState<"fronte-retro" | "fronte">("fronte-retro");
  const [eco, setEco] = useState(!!scelte.risparmioInchiostro);
  const s: ScelteGrafica = { ...scelte, risparmioInchiostro: eco };

  // buono nuovo
  const [importo, setImporto] = useState("50");
  const [per, setPer] = useState("");
  const [da, setDa] = useState("");
  const [dedica, setDedica] = useState("");
  const [mesi, setMesi] = useState("12");
  const [formato, setFormato] = useState("a4");
  const [errore, setErrore] = useState("");
  const [inCorso, setInCorso] = useState(false);

  async function creaEStampa() {
    setErrore("");
    const n = Number(importo.replace(",", "."));
    if (!(n > 0)) return setErrore("Scrivi l'importo del buono.");
    if (!per.trim()) return setErrore("Scrivi per chi è il buono.");
    const finestra = window.open("", "_blank"); // si apre subito al clic, poi si porta alla pagina giusta
    setInCorso(true);
    try {
      const r = await fetch("/api/gift-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          motivo: "REGALO",
          tipoValore: "IMPORTO",
          importo: n,
          usoParziale: true,
          mesiValidita: mesi ? Number(mesi) : null,
          beneficiarioNome: per.trim(),
          acquirenteNome: da.trim() || null,
          beneficiarioMessaggio: dedica.trim() || null,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d?.giftCard?.id) throw new Error(d?.error || "Non sono riuscito a creare il buono");
      const st = await fetch(`/api/gift-cards/${d.giftCard.id}/stampa`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ formato }) });
      const sd = await st.json();
      if (!st.ok || !sd?.url) throw new Error(sd?.error || "Buono creato, ma la stampa non è partita: lo trovi nell'elenco dei buoni.");
      if (finestra) finestra.location.href = sd.url;
      else window.location.href = sd.url;
      setPer("");
      setDa("");
      setDedica("");
    } catch (e: any) {
      finestra?.close();
      setErrore(e?.message || "Qualcosa è andato storto, riprova.");
    }
    setInCorso(false);
  }

  const css =
    scheda === "biglietti" && foglio === "singolo"
      ? "@page { size: 85mm 55mm; margin: 0; } .pagina-bigl { width: 85mm; height: 55mm; break-after: page; overflow: hidden; }"
      : "@page { size: A4 portrait; margin: 0; } .pagina-a4 { width: 210mm; height: 297mm; break-after: page; overflow: hidden; }";
  const campo = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 8px", fontSize: 13, background: "#fff", color: "#111" } as const;
  const tasto = (attivo: boolean) => ({ padding: "6px 12px", borderRadius: 8, border: 0, fontWeight: 700, cursor: "pointer", background: attivo ? "#f59e0b" : "#1e293b", color: attivo ? "#0f172a" : "#e2e8f0" }) as const;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${css} body { margin: 0; background: #cbd5e1; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .vetrina { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 16px 8px; } .vetrina > * { box-shadow: 0 12px 30px rgba(0,0,0,.25); background: #fff; } @media print { .no-stampa { display: none !important; } body { background: #fff; } .vetrina { padding: 0; gap: 0; display: block; } .vetrina > * { box-shadow: none; } }` }} />
      <div className="no-stampa" style={{ background: "#0f172a", color: "#fff", padding: "10px 16px", fontFamily: "system-ui, sans-serif", fontSize: 13, display: "grid", gap: 8 }}>
        <div><strong>{nomeAttivita}</strong> — Centro stampa</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <button type="button" style={tasto(scheda === "biglietti")} onClick={() => setScheda("biglietti")}>🪪 Biglietti da visita</button>
          <button type="button" style={tasto(scheda === "buono")} onClick={() => setScheda("buono")}>🎁 Nuovo buono da stampare</button>
        </div>

        {scheda === "biglietti" ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <select style={campo} value={foglio} onChange={(e) => setFoglio(e.target.value as "foglio" | "singolo")} aria-label="Formato">
              <option value="foglio">Foglio A4 con 10 biglietti</option>
              <option value="singolo">Biglietto singolo 85 × 55 mm</option>
            </select>
            <select style={campo} value={lati} onChange={(e) => setLati(e.target.value as "fronte-retro" | "fronte")} aria-label="Lati">
              <option value="fronte-retro">Fronte e retro</option>
              <option value="fronte">Solo fronte</option>
            </select>
            <label style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={eco} onChange={(e) => setEco(e.target.checked)} /> Risparmio inchiostro</label>
            <button type="button" onClick={() => window.print()} style={{ background: "#f59e0b", color: "#0f172a", fontWeight: 800, border: 0, borderRadius: 8, padding: "6px 14px", cursor: "pointer" }}>🖨️ Stampa</button>
            {foglio === "foglio" && lati === "fronte-retro" && <span style={{ color: "#fbbf24" }}>Stampa fronte-retro sul lato lungo: il retro ha le colonne scambiate, così combaciano.</span>}
          </div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span>Importo €</span>
              <input style={{ ...campo, width: 80 }} value={importo} onChange={(e) => setImporto(e.target.value)} inputMode="decimal" aria-label="Importo" />
              <input style={campo} value={per} onChange={(e) => setPer(e.target.value)} placeholder="Per chi" aria-label="Per chi" maxLength={60} />
              <input style={campo} value={da} onChange={(e) => setDa(e.target.value)} placeholder="Da parte di (facoltativo)" aria-label="Da parte di" maxLength={60} />
              <input style={{ ...campo, minWidth: 260 }} value={dedica} onChange={(e) => setDedica(e.target.value)} placeholder="Dedica (facoltativa)" aria-label="Dedica" maxLength={200} />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <select style={campo} value={mesi} onChange={(e) => setMesi(e.target.value)} aria-label="Validità">
                <option value="12">Valido 12 mesi</option>
                <option value="6">Valido 6 mesi</option>
                <option value="24">Valido 24 mesi</option>
                <option value="">Senza scadenza</option>
              </select>
              <select style={campo} value={formato} onChange={(e) => setFormato(e.target.value)} aria-label="Formato di carta">
                {Object.entries(DESCRIZIONE_FORMATI).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
              </select>
              <button type="button" disabled={inCorso} onClick={creaEStampa} style={{ background: "#f59e0b", color: "#0f172a", fontWeight: 800, border: 0, borderRadius: 8, padding: "6px 14px", cursor: "pointer", opacity: inCorso ? 0.6 : 1 }}>
                Crea il buono e stampa
              </button>
            </div>
            <div style={{ opacity: 0.75 }}>Il buono viene creato adesso, con il suo codice, e registrato nell&apos;elenco dei buoni: poi si apre la pagina di stampa.</div>
            {errore && <div style={{ color: "#fca5a5", fontWeight: 700 }}>{errore}</div>}
          </div>
        )}
      </div>

      {scheda === "biglietti" ? (
        <div className="vetrina">
          {foglio === "foglio" ? (
            <>
              <div className="pagina-a4"><FoglioDieciBiglietti dati={dati} scelte={s} lato="fronte" /></div>
              {lati === "fronte-retro" && <div className="pagina-a4"><FoglioDieciBiglietti dati={dati} scelte={s} lato="retro" /></div>}
            </>
          ) : (
            <>
              <div className="pagina-bigl"><CartaBigliettoFronte dati={dati} scelte={s} /></div>
              {lati === "fronte-retro" && <div className="pagina-bigl"><CartaBigliettoRetro dati={dati} scelte={s} /></div>}
            </>
          )}
        </div>
      ) : (
        <div className="no-stampa" style={{ padding: 24, textAlign: "center", color: "#334155", fontFamily: "system-ui, sans-serif" }}>
          Compila i campi qui sopra e premi «Crea il buono e stampa».
        </div>
      )}
    </>
  );
}

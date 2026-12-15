"use client";

// Galleria AI (1.3.1): le immagini create con l'AI restano qui e si possono riusare senza spendere altri Lampi.
import { useCallback, useEffect, useState } from "react";
import AddonModuleGuard from "@/components/dashboard/AddonModuleGuard";
import { TAAAAC_ADDONS } from "@/lib/taaaac-client";

interface Voce { id: string; tipo: string; formato: string; richiesta: string; stile: string; livello: string; byte: number; preferita: boolean; createdAt: string }
interface Stato { voci: Voce[]; creazioni: number; byte: number; preferite: number; limiti: { creazioni: number; byte: number; preferite: number } }

const TIPI: { id: string; nome: string; nota: string }[] = [
  { id: "COORDINATO", nome: "Coordinato", nota: "Un solo sfondo per buono, tessera e biglietto" },
  { id: "BUONO_ORIZZONTALE", nome: "Buono orizzontale", nota: "Cartoncino e foto in orizzontale" },
  { id: "BUONO_VERTICALE", nome: "Buono verticale", nota: "A4, A5 e foto in piedi" },
  { id: "TESSERA", nome: "Tessera", nota: "Schermo del telefono" },
  { id: "BIGLIETTO", nome: "Biglietto da visita", nota: "Fronte e retro" },
];
const NOME_TIPO: Record<string, string> = { ...Object.fromEntries(TIPI.map((t) => [t.id, t.nome])), LOCANDINA: "Locandina" };
const STILI = [
  { id: "MINIMAL", nome: "Pulito e leggero" },
  { id: "EDITORIALE", nome: "Fotografico caldo" },
  { id: "ILLUSTRAZIONE", nome: "Illustrato" },
  { id: "NEON", nome: "Scuro e di sera" },
];

function nuovoId() {
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function GalleriaAi() {
  const [stato, setStato] = useState<Stato | null>(null);
  const [tema, setTema] = useState("");
  const [tipo, setTipo] = useState("COORDINATO");
  const [stile, setStile] = useState("MINIMAL");
  const [pro, setPro] = useState(false);
  const [lavoro, setLavoro] = useState(false);
  const [messaggio, setMessaggio] = useState("");
  const [lampi, setLampi] = useState<string>("");
  const [aperta, setAperta] = useState<Voce | null>(null);

  const carica = useCallback(async () => {
    const r = await fetch("/api/galleria-ai", { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (r?.ok) setStato(r);
  }, []);
  useEffect(() => { carica(); }, [carica]);

  async function crea() {
    if (!tema.trim() || lavoro) return;
    setLavoro(true);
    setMessaggio("Sto creando lo sfondo… può volerci fino a un minuto.");
    try {
      const r = await fetch("/api/galleria-ai/genera", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tema, tipoCarta: tipo, stileFoto: stile, livello: pro ? "PRO" : "STANDARD", richiestaId: nuovoId() }),
      }).then((x) => x.json());
      if (r.ok) {
        setMessaggio(r.nonSalvata ? r.message : r.tolte ? `Fatto! Salvato in galleria (ho tolto ${r.tolte} creazioni vecchie non preferite per fare spazio).` : "Fatto! Lo sfondo è nella tua galleria.");
        if (r.restanti !== undefined) setLampi(`Lampi rimasti: ${r.lampi?.illimitato ? "illimitati" : r.restanti}`);
        setTema("");
        await carica();
      } else {
        setMessaggio(r.message || "Non sono riuscito a creare lo sfondo.");
      }
    } catch {
      setMessaggio("Errore di collegamento: riprova tra poco.");
    }
    setLavoro(false);
  }

  async function preferita(v: Voce) {
    const r = await fetch(`/api/galleria-ai/${v.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferita: !v.preferita }) }).then((x) => x.json());
    if (!r.ok) setMessaggio(r.messaggio || "Non è stato possibile cambiare.");
    await carica();
  }
  async function elimina(v: Voce) {
    if (!confirm("Cancellare questa creazione? Non si può recuperare.")) return;
    await fetch(`/api/galleria-ai/${v.id}`, { method: "DELETE" });
    setAperta(null);
    await carica();
  }
  function creaSimile(v: Voce) {
    setTema(v.richiesta);
    setTipo(v.tipo === "LOCANDINA" ? "COORDINATO" : v.tipo);
    setStile(v.stile || "MINIMAL");
    setAperta(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const mb = (b: number) => (b / 1048576).toFixed(1).replace(".", ",");

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: 16, display: "grid", gap: 16 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22 }}>Galleria AI</h1>
        <p style={{ margin: "4px 0 0", color: "#555", fontSize: 14 }}>
          Gli sfondi creati con l&apos;AI restano qui. Riusarli non costa Lampi. L&apos;AI crea solo lo sfondo: nome, valore e QR sono sempre scritti dal programma, così si leggono sempre bene.
        </p>
      </div>

      <section style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, display: "grid", gap: 10, background: "#fff" }}>
        <b>Crea un nuovo sfondo</b>
        <textarea value={tema} onChange={(e) => setTema(e.target.value)} maxLength={300} rows={2} placeholder="Es. fiori di campo ad acquerello, toni verde salvia e crema" style={{ padding: 10, borderRadius: 8, border: "1px solid #ccc", font: "inherit" }} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: 2, fontSize: 13 }}>Per
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
              {TIPI.map((t) => <option key={t.id} value={t.id}>{t.nome} — {t.nota}</option>)}
            </select>
          </label>
          <label style={{ display: "grid", gap: 2, fontSize: 13 }}>Stile
            <select value={stile} onChange={(e) => setStile(e.target.value)} style={{ padding: 8, borderRadius: 8 }}>
              {STILI.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "end", fontSize: 13, paddingBottom: 8 }}>
            <input type="checkbox" checked={pro} onChange={(e) => setPro(e.target.checked)} /> Qualità massima (2 ⚡)
          </label>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={crea} disabled={lavoro || !tema.trim()} style={{ padding: "10px 16px", borderRadius: 10, border: 0, background: "#111827", color: "#fff", fontWeight: 600, opacity: lavoro || !tema.trim() ? 0.5 : 1 }}>
            {lavoro ? "Creo…" : `Crea sfondo (${pro ? 2 : 1} ⚡)`}
          </button>
          {lampi && <span style={{ fontSize: 13, color: "#555" }}>{lampi}</span>}
        </div>
        {messaggio && <p style={{ margin: 0, fontSize: 14 }} role="status">{messaggio}</p>}
      </section>

      <section style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 13, color: "#555" }}>
          <b style={{ color: "#111", fontSize: 16 }}>Le tue creazioni</b>
          {stato && <span>{stato.creazioni} di {stato.limiti.creazioni} · {mb(stato.byte)} di {mb(stato.limiti.byte)} MB · preferite {stato.preferite} di {stato.limiti.preferite}</span>}
        </div>
        {stato && stato.voci.length === 0 && <p style={{ color: "#666" }}>Ancora nessuna creazione. Scrivi sopra cosa vuoi e premi «Crea sfondo».</p>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
          {stato?.voci.map((v) => (
            <button key={v.id} onClick={() => setAperta(v)} style={{ textAlign: "left", border: "1px solid #ddd", borderRadius: 12, overflow: "hidden", background: "#fff", padding: 0, cursor: "pointer" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/galleria-ai/${v.id}/immagine?mini=1`} alt={v.richiesta} style={{ width: "100%", aspectRatio: "3 / 2", objectFit: "cover", display: "block", background: "#eee" }} />
              <div style={{ padding: 8, fontSize: 12 }}>
                <b>{v.preferita ? "★ " : ""}{NOME_TIPO[v.tipo] || v.tipo}</b>
                <div style={{ color: "#666", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.richiesta}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {aperta && (
        <div role="dialog" aria-modal="true" onClick={() => setAperta(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", display: "grid", placeItems: "center", padding: 12, zIndex: 50 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: 14, maxWidth: 720, width: "100%", display: "grid", gap: 10, maxHeight: "92vh", overflow: "auto" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/galleria-ai/${aperta.id}/immagine`} alt={aperta.richiesta} style={{ width: "100%", borderRadius: 10 }} />
            <div style={{ fontSize: 13 }}><b>{NOME_TIPO[aperta.tipo] || aperta.tipo}</b> · {new Date(aperta.createdAt).toLocaleDateString("it-IT")} · {mb(aperta.byte)} MB<br />{aperta.richiesta}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => preferita(aperta).then(() => setAperta(null))}>{aperta.preferita ? "★ Togli dai preferiti" : "☆ Tieni tra i preferiti"}</button>
              <a href={`/api/galleria-ai/${aperta.id}/immagine?scarica=1`}><button type="button">Scarica</button></a>
              <button onClick={() => creaSimile(aperta)}>Crea una simile</button>
              <button onClick={() => elimina(aperta)} style={{ color: "#b91c1c" }}>Cancella</button>
              <button onClick={() => setAperta(null)} style={{ marginLeft: "auto" }}>Chiudi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GalleriaAiPage() {
  return (
    <AddonModuleGuard
      addonId={TAAAAC_ADDONS.GRAFICA_CARTE}
      title="Galleria AI"
      description="Crea sfondi con l'intelligenza artificiale e riusali quando vuoi senza spendere altri Lampi."
      icon="🎨"
    >
      <GalleriaAi />
    </AddonModuleGuard>
  );
}

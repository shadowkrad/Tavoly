"use client";

// Scelta dello stile di buoni, tessera e biglietto da visita (1.3.1), in quattro passi:
// 1. stile  2. colore, caratteri e riga del biglietto  3. sfondo (facoltativo)  4. controlla e salva.
// Nulla cambia per i clienti finché non si preme «Usa questo stile».
import { useEffect, useState } from "react";
import AddonModuleGuard from "@/components/dashboard/AddonModuleGuard";
import { TAAAAC_ADDONS } from "@/lib/taaaac-client";
import { CartaBuono } from "@/components/carta/CartaBuono";
import { CartaTessera } from "@/components/carta/CartaTessera";
import { CartaBigliettoFronte, CartaBigliettoRetro } from "@/components/carta/CartaBiglietto";
import { fontPerRuolo } from "@/lib/carta/font";
import { LOOKS, coloreVelo, trovaLook, coloriLook, type IdLook, type ScelteGrafica } from "@/lib/carta/look";
import { calcolaVelo } from "@/lib/carta/velo";
import { rendiLeggibile } from "@/lib/carta/colori";
import { datiBigliettoCarta } from "@/lib/carta/dati-biglietto";
import type { DatiAttivitaCarta } from "@/lib/carta-grafica-types";

const PASSI = ["Stile", "Colore e caratteri", "Sfondo", "Controlla e salva"];

interface VoceGalleria { id: string; tipo: string; richiesta: string; preferita: boolean }

/** Campiona i colori dell'immagine (griglia 48×32) per calcolare il velo; null se non si riesce a leggerla. */
function campionaImmagine(url: string): Promise<Array<[number, number, number]> | null> {
  return new Promise((risolvi) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 48; c.height = 32;
        const g = c.getContext("2d");
        if (!g) return risolvi(null);
        g.drawImage(img, 0, 0, 48, 32);
        const d = g.getImageData(0, 0, 48, 32).data;
        const out: Array<[number, number, number]> = [];
        for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]);
        risolvi(out);
      } catch { risolvi(null); }
    };
    img.onerror = () => risolvi(null);
    img.src = url;
  });
}

/** Riduce una foto del telefono (lato lungo 1600 px, JPEG) prima di inviarla. */
function riduciFoto(file: File): Promise<string | null> {
  return new Promise((risolvi) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      risolvi(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); risolvi(null); };
    img.src = url;
  });
}

function EditorStileCarte() {
  const [passo, setPasso] = useState(0);
  const [attivita, setAttivita] = useState<DatiAttivitaCarta | null>(null);
  const [look, setLook] = useState<IdLook>("aria");
  const [colore, setColore] = useState("#3f4b2a");
  const [fontTitolo, setFontTitolo] = useState<string | undefined>();
  const [fontTesto, setFontTesto] = useState<string | undefined>();
  const [fontMano, setFontMano] = useState("dancing");
  const [firma, setFirma] = useState("");
  const [eco, setEco] = useState(false);
  const [sfondoId, setSfondoId] = useState<string | undefined>();
  const [velo, setVelo] = useState(0.6);
  const [galleria, setGalleria] = useState<VoceGalleria[]>([]);
  const [msgSfondo, setMsgSfondo] = useState("");
  const [salvato, setSalvato] = useState(false);
  const [messaggio, setMessaggio] = useState("");
  const [inCorso, setInCorso] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/carta-grafica").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/carta-grafica/stile").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([d, st]) => {
        if (d?.attivita) {
          setAttivita(d.attivita);
          if (/^#[0-9a-fA-F]{6}$/.test(d.attivita.colorePrimario || "")) setColore(d.attivita.colorePrimario);
        }
        const sc = st?.scelte;
        if (sc) {
          setLook(sc.look);
          setColore(sc.colore);
          setFontTitolo(sc.fontTitolo);
          setFontTesto(sc.fontTesto);
          if (sc.fontMano) setFontMano(sc.fontMano);
          setFirma(sc.firma || "");
          setEco(!!sc.risparmioInchiostro);
          if (sc.sfondoId) { setSfondoId(sc.sfondoId); if (typeof sc.velo === "number") setVelo(sc.velo); }
          setSalvato(true);
        }
      })
      .catch(() => {});
  }, []);

  const l = trovaLook(look);
  const scelte: ScelteGrafica = { look, colore, fontTitolo: fontTitolo ?? l.coppia.titolo, fontTesto: fontTesto ?? l.coppia.testo, fontMano, risparmioInchiostro: eco, firma: firma.trim() || undefined, sfondoId, sfondoUrl: sfondoId ? `/api/galleria-ai/${sfondoId}/immagine` : undefined, velo };
  const caricaGalleria = () => fetch("/api/galleria-ai", { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).then((r) => { if (r?.ok) setGalleria(r.voci); }).catch(() => {});
  useEffect(() => { caricaGalleria(); }, []);

  // Il velo si ricalcola quando cambia l'immagine, lo stile o il colore: il testo deve restare sempre leggibile.
  useEffect(() => {
    if (!sfondoId) return;
    let vivo = true;
    campionaImmagine(`/api/galleria-ai/${sfondoId}/immagine`).then((camp) => {
      if (!vivo || !camp) return;
      const c = coloriLook({ look, colore });
      setVelo(calcolaVelo(camp, coloreVelo({ look, colore }), c.fg, c.hero));
    });
    return () => { vivo = false; };
  }, [sfondoId, look, colore]);

  async function caricaFoto(file: File | undefined) {
    if (!file) return;
    setMsgSfondo("Carico la foto…");
    const dati = await riduciFoto(file);
    if (!dati) return setMsgSfondo("Non riesco a leggere questa foto.");
    const r = await fetch("/api/galleria-ai/carica", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataBase64: dati }) }).then((x) => x.json()).catch(() => null);
    if (r?.ok) { setSfondoId(r.id); setMsgSfondo("Foto aggiunta alla galleria e scelta come sfondo."); caricaGalleria(); }
    else setMsgSfondo(r?.message || "Non sono riuscito a caricare la foto.");
  }

  const nome = attivita?.nome || "La mia attività";
  const marchio = { nome, logoUrl: attivita?.logoUrl || null };
  const bigl = attivita ? datiBigliettoCarta(attivita, scelte.firma) : { attivita: marchio, firma: scelte.firma, orari: [{ giorno: "Lun – Ven", orario: "9 – 19" }], contatti: [] };
  const adattato = rendiLeggibile(colore, l.sfondo) !== colore;
  const campo = "border rounded-md px-2 py-1 text-sm bg-white text-gray-900";

  async function salva(valore: unknown) {
    setInCorso(true);
    setMessaggio("");
    try {
      const r = await fetch("/api/carta-grafica/stile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scelte: valore }) });
      if (r.ok) {
        setSalvato(!!valore);
        setMessaggio(valore ? "Stile salvato: buoni, tessera e biglietti si vedono così." : "Tornato allo stile Classico.");
      } else setMessaggio("Non sono riuscito a salvare, riprova.");
    } catch {
      setMessaggio("Non sono riuscito a salvare, riprova.");
    }
    setInCorso(false);
  }

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4">
      <div>
        <h1 className="text-xl font-bold">Stile di buoni, tessera e biglietti</h1>
        <p className="text-sm text-gray-500">Quattro passi. Finché non premi «Usa questo stile» non cambia nulla per i tuoi clienti.</p>
      </div>

      <ol className="flex gap-2 text-sm">
        {PASSI.map((p, i) => (
          <li key={p} className="flex-1">
            <button type="button" onClick={() => setPasso(i)} className={`w-full px-3 py-2 rounded-lg border font-semibold ${passo === i ? "bg-gray-900 text-white" : "bg-white text-gray-700"}`}>
              {i + 1}. {p}
            </button>
          </li>
        ))}
      </ol>

      {passo === 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {LOOKS.map((x) => (
            <button key={x.id} type="button" onClick={() => { setLook(x.id); setFontTitolo(undefined); setFontTesto(undefined); }}
              className={`text-left rounded-xl border-2 p-3 bg-white ${look === x.id ? "border-gray-900" : "border-gray-200"}`}>
              <CartaBigliettoFronte dati={bigl} scelte={{ ...scelte, look: x.id, fontTitolo: x.coppia.titolo, fontTesto: x.coppia.testo }} />
              <div className="mt-2 font-bold text-gray-900">{x.nome}</div>
              <div className="text-xs text-gray-500">{x.descrizione}</div>
            </button>
          ))}
        </div>
      )}

      {passo === 1 && (
        <div className="space-y-3 rounded-xl border p-3 bg-white text-gray-900">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-bold uppercase text-gray-500 w-24">Colore</span>
            <input type="color" value={colore} onChange={(e) => setColore(e.target.value)} aria-label="Colore dell'attività" />
            <span className="text-xs text-emerald-700">{adattato ? "Adattato in automatico per restare leggibile" : "Leggibile su questo stile"}</span>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-bold uppercase text-gray-500 w-24">Carattere</span>
            <select className={campo} value={scelte.fontTitolo} onChange={(e) => setFontTitolo(e.target.value)} aria-label="Titoli">
              {fontPerRuolo("titolo").map((x) => <option key={x.id} value={x.id}>{x.famiglia}</option>)}
            </select>
            <select className={campo} value={scelte.fontTesto} onChange={(e) => setFontTesto(e.target.value)} aria-label="Testi">
              {fontPerRuolo("testo").map((x) => <option key={x.id} value={x.id}>{x.famiglia}</option>)}
            </select>
            <select className={campo} value={fontMano} onChange={(e) => setFontMano(e.target.value)} aria-label="Dedica a mano">
              {fontPerRuolo("mano").map((x) => <option key={x.id} value={x.id}>{x.famiglia}</option>)}
            </select>
            <span className="text-xs text-gray-500">titoli · testi · dedica dei buoni</span>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-bold uppercase text-gray-500 w-24">Sul biglietto</span>
            <input className={`${campo} flex-1 min-w-[220px]`} value={firma} onChange={(e) => setFirma(e.target.value)} placeholder={attivita?.slogan ? `Es. ${attivita.slogan}` : "Es. di Maria Rossi"} maxLength={60} aria-label="Riga sotto il nome" />
          </div>
          <div className="max-w-sm"><CartaBigliettoFronte dati={bigl} scelte={scelte} /></div>
        </div>
      )}

      {passo === 2 && (
        <div className="space-y-3 rounded-xl border p-3 bg-white text-gray-900">
          <p className="text-sm text-gray-600">Facoltativo. Lo sfondo va dietro a buoni, tessera e biglietto; nome, valore e QR restano sempre scritti dal programma, con un velo che li tiene leggibili.</p>
          <div className="flex flex-wrap gap-2 items-center">
            <button type="button" onClick={() => setSfondoId(undefined)} className={`px-3 py-2 rounded-lg border text-sm font-semibold ${!sfondoId ? "bg-gray-900 text-white" : "bg-white"}`}>Nessuno sfondo</button>
            <label className="px-3 py-2 rounded-lg border text-sm font-semibold cursor-pointer bg-white">
              Carica una foto
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { caricaFoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <a href="/dashboard/galleria-ai" target="_blank" rel="noreferrer" className="px-3 py-2 rounded-lg border text-sm font-semibold bg-white">Crea con l&apos;AI ↗</a>
            <button type="button" onClick={caricaGalleria} className="px-3 py-2 rounded-lg border text-sm bg-white">Aggiorna galleria</button>
          </div>
          {msgSfondo && <p className="text-sm text-emerald-700">{msgSfondo}</p>}
          {galleria.length === 0 ? <p className="text-sm text-gray-500">La galleria è vuota: carica una foto o crea uno sfondo con l&apos;AI.</p> : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {galleria.map((v) => (
                <button key={v.id} type="button" onClick={() => setSfondoId(v.id)} title={v.richiesta} className={`rounded-lg overflow-hidden border-2 p-0 ${sfondoId === v.id ? "border-gray-900" : "border-gray-200"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/galleria-ai/${v.id}/immagine?mini=1`} alt={v.richiesta} className="w-full aspect-[3/2] object-cover block bg-gray-100" />
                </button>
              ))}
            </div>
          )}
          {sfondoId && <p className="text-xs text-gray-500">Velo calcolato in automatico: {Math.round(velo * 100)}% — il testo si legge su qualunque immagine.</p>}
          <div className="max-w-sm"><CartaBigliettoFronte dati={bigl} scelte={scelte} /></div>
        </div>
      )}

      {passo === 3 && (
        <div className="space-y-4">
          <label className="text-sm flex gap-1 items-center"><input type="checkbox" checked={eco} onChange={(e) => setEco(e.target.checked)} /> Stampa di default con «risparmio inchiostro» (versione chiara)</label>
          <div>
            <p className="text-xs font-bold uppercase text-gray-500 mb-2">Buono regalo</p>
            <div style={{ maxWidth: 560 }}>
              <CartaBuono scelte={scelte} dati={{ attivita: marchio, valore: "€ 50", per: "Maria Rossi", da: "Luca Bianchi", dedica: "Buon compleanno, ti meriti una coccola!", codice: "AB-7K2Q-9M4X", scadenza: "31/12/2027", qrTesto: "https://esempio.taaaac.eu/buono/prova" }} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-gray-500 mb-2">Tessera fedeltà (sul telefono)</p>
              <CartaTessera schermo mostraQr={false} scelte={scelte} dati={{ attivita: marchio, cliente: "Giulia", punti: 120, prossimoPremio: { mancanti: 30, percentuale: 80 }, qrTesto: "" }} />
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase text-gray-500">Biglietto da visita</p>
              <CartaBigliettoFronte dati={bigl} scelte={scelte} />
              <CartaBigliettoRetro dati={bigl} scelte={scelte} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <button type="button" disabled={inCorso} onClick={() => salva({ look, colore, fontTitolo: scelte.fontTitolo, fontTesto: scelte.fontTesto, fontMano, risparmioInchiostro: eco, firma: scelte.firma, sfondoId, velo: sfondoId ? velo : undefined })}
              className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold disabled:opacity-50">Usa questo stile</button>
            {salvato && <button type="button" disabled={inCorso} onClick={() => salva(null)} className="px-4 py-2 rounded-lg border text-sm font-semibold disabled:opacity-50">Torna allo stile Classico</button>}
            {messaggio && <span className="text-sm text-emerald-700">{messaggio}</span>}
          </div>
        </div>
      )}

      <div className="flex justify-between">
        <button type="button" disabled={passo === 0} onClick={() => setPasso(passo - 1)} className="px-4 py-2 rounded-lg border text-sm font-semibold disabled:opacity-40">← Indietro</button>
        {passo < 3 && <button type="button" onClick={() => setPasso(passo + 1)} className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold">Avanti →</button>}
      </div>
    </div>
  );
}

export default function GraficaCartePage() {
  return (
    <AddonModuleGuard
      addonId={TAAAAC_ADDONS.GRAFICA_CARTE}
      title="Grafica carte"
      description="Scegli lo stile di buoni regalo, tessera e biglietti da visita, con i tuoi colori, i tuoi caratteri e uno sfondo."
      icon="🎨"
    >
      <EditorStileCarte />
    </AddonModuleGuard>
  );
}

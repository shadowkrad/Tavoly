"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface PresetCampagna {
  id: string;
  nome: string;
  kicker?: string;
  titolo: string;
  sottotitolo: string;
  badge: string;
  temaAI: string;
}

interface Attivita {
  nome: string;
  indirizzo: string;
  citta: string;
  telefono: string;
  logoUrl: string | null;
  qrVetrinaDataUrl: string;
  colorePrimario: string;
  coloreSecondario: string;
}

interface StatoLampi {
  mensiliInclusi: number;
  mensiliUsati: number;
  mensiliRestanti: number;
  extraDisponibili: number;
  totaleDisponibili: number;
  illimitato: boolean;
}

type FormatoId = "STORIA" | "POST" | "VOLANTINO";
type StileId = "GLASS" | "MODERN" | "SPLIT";
type AccentoId = "ORO" | "SMERALDO" | "RUBINO" | "ZAFFIRO" | "ROSA";
type ModalitaVolantino = "COMPLETO" | "SOLO_TESTI" | "SOLO_SFONDO";

const STILI: Array<{ id: StileId; nome: string; icona: string; desc: string }> = [
  { id: "GLASS", nome: "Luxury & Signature", icona: "👑", desc: "Cornice oro editoriale, sigillo di classe e simmetria elegante" },
  { id: "MODERN", nome: "Social Impact", icona: "⚡", desc: "Foto viva a tutto schermo, titolo bold cinematografico" },
  { id: "SPLIT", nome: "Poster & Volantino", icona: "📄", desc: "Finestra fotografica e fascia promozionale, perfetto da stampare" },
];

const ACCENTI: Record<AccentoId, { nome: string; a: string; b: string; dark: string; textCol: string }> = {
  ORO: { nome: "Oro Reale", a: "#fbbf24", b: "#d97706", dark: "#451a03", textCol: "#0f172a" },
  SMERALDO: { nome: "Smeraldo", a: "#34d399", b: "#059669", dark: "#064e3b", textCol: "#0f172a" },
  RUBINO: { nome: "Rubino", a: "#f87171", b: "#dc2626", dark: "#450a0a", textCol: "#ffffff" },
  ZAFFIRO: { nome: "Zaffiro", a: "#60a5fa", b: "#2563eb", dark: "#172554", textCol: "#ffffff" },
  ROSA: { nome: "Rosa Chic", a: "#f472b6", b: "#db2777", dark: "#500724", textCol: "#ffffff" },
};

const FORMATI: Record<FormatoId, { nome: string; w: number; h: number; ratio: "1:1" | "9:16" | "3:4"; hint: string }> = {
  STORIA: { nome: "Storia", w: 1080, h: 1920, ratio: "9:16", hint: "Stati WhatsApp, Storie Instagram e Facebook (9:16)" },
  POST: { nome: "Post Feed", w: 1080, h: 1080, ratio: "1:1", hint: "Feed Instagram, Facebook e Google Business (1:1)" },
  VOLANTINO: { nome: "Volantino A4", w: 1240, h: 1754, ratio: "3:4", hint: "Stampa da banco, cavalieri segnatavolo o vetrina (A4)" },
};

const SFUMATURE_BASE: Array<{ id: string; nome: string; a?: string; b?: string }> = [
  { id: "p", nome: "Colore attività" },
  { id: "notte", nome: "Notte profonda", a: "#090d16", b: "#1e293b" },
  { id: "caldo", nome: "Rame & Ambra", a: "#431407", b: "#9a3412" },
  { id: "bosco", nome: "Verde Bosco", a: "#022c22", b: "#065f46" },
  { id: "antracite", nome: "Minimal Black", a: "#000000", b: "#18181b" },
];

const PLACEHOLDER_SETTORE: Record<string, string> = {
  ristorazione: "Es. Giovedì 12 dicembre serata fritto di mare croccante + calice di Prosecco a 28€, posti limitati",
  estetica: "Es. Promo d'inverno: pulizia viso profonda + massaggio rilassante a soli 49€ invece di 65€",
  parrucchiere: "Es. Giovedì poltrona relax: taglio sartoriale + rituale barba con panno caldo a soli 32€",
  tecnico: "Es. Revisione caldaia + controllo fumi e bollino blu a 79€, prenota prima del freddo",
  retail: "Es. Weekend di sconti -20% su tutta la nuova collezione invernale in negozio",
  artigiano: "Es. Apertura straordinaria in atelier: nuova collezione gioielli e pezzi unici fatti a mano",
};

function righe(testo: string, maxCaratteri: number, maxRighe: number): string[] {
  const parole = testo.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const p of parole) {
    if ((cur + " " + p).trim().length > maxCaratteri && cur) {
      out.push(cur);
      cur = p;
    } else cur = (cur + " " + p).trim();
  }
  if (cur) out.push(cur);
  if (out.length > maxRighe) {
    const t = out.slice(0, maxRighe);
    t[maxRighe - 1] = t[maxRighe - 1].replace(/.{0,2}$/, "…");
    return t;
  }
  return out;
}

function bozzaEmergenzaClient(settore: string, richiesta: string, formato: FormatoId) {
  const testo = richiesta.replace(/\s+/g, " ").trim();
  const low = testo.toLowerCase();
  let badge = "Prenota ora";
  const mSconto = testo.match(/-\s*\d{1,2}\s*%|sconto\s*(?:del\s*)?\d{1,2}\s*%/i);
  const mEuro = testo.match(/(?:a\s+soli\s+|solo\s+|men[uù]\s+|da\s+)?(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euro)\b/i);
  if (mSconto) {
    const n = mSconto[0].match(/\d{1,2}/)?.[0];
    badge = n ? `Sconto -${n}%` : mSconto[0].slice(0, 22);
  } else if (mEuro) {
    badge = `Solo ${mEuro[1].replace(".", ",")} €`;
  }
  let kicker = "✦ OFFERTA SPECIALE ✦";
  const mGiorno = testo.match(
    /\b(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|weekend|natale|capodanno|san valentino|festa della mamma|black friday)(?:\s+\d{1,2}(?:\s+[a-zàèéìòù]+)?)?/i
  );
  if (mGiorno) kicker = `✦ ${mGiorno[0].toUpperCase().slice(0, 30)} ✦`;

  let stile: StileId = formato === "VOLANTINO" ? "SPLIT" : "GLASS";
  if (/aperitiv|dj|party|social|burger|birra|lampo|flash/i.test(low)) stile = "MODERN";
  let accento: AccentoId =
    settore === "estetica" ? "ROSA" : settore === "tecnico" ? "ZAFFIRO" : settore === "retail" ? "SMERALDO" : "ORO";
  if (/natale|saldi|sconto|black friday|pizza|carne|urgen/i.test(low)) accento = "RUBINO";
  else if (/mare|pesce|fritto|estate|clima|idraul/i.test(low)) accento = "ZAFFIRO";
  else if (/bio|natura|benessere|erbe|eco/i.test(low)) accento = "SMERALDO";
  else if (/viso|spa|massagg|bellezza|mamma/i.test(low)) accento = "ROSA";

  const senzaPrezzo = testo.replace(/(?:a\s+soli\s+|solo\s+)?\d{1,4}(?:[.,]\d{1,2})?\s*(?:€|euro)\b/gi, "").replace(/\s+/g, " ").trim();
  const titolo = (senzaPrezzo.split(" ").slice(0, 5).join(" ") || "Promozione Speciale").slice(0, 38);
  const sottotitolo = testo.length > titolo.length + 6 ? testo.slice(0, 115) : "Prenota subito il tuo posto: inquadra il QR o contattaci.";
  const didascaliaSocial = `✨ ${titolo}!\n${sottotitolo}\n👉 ${badge}`;
  return { kicker, titolo, sottotitolo, badge, stile, accento, didascaliaSocial, temaFotoIT: senzaPrezzo.slice(0, 80) };
}

async function aDataUrl(url: string): Promise<string | null> {
  try {
    const r = await fetch(url);
    const b = await r.blob();
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = () => res(null);
      fr.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}

export default function StudioGrafico({ settore, presets }: { settore: string; presets: PresetCampagna[] }) {
  const accentoIniziale: AccentoId =
    settore === "estetica" ? "ROSA" : settore === "tecnico" ? "ZAFFIRO" : settore === "retail" ? "SMERALDO" : "ORO";
  const suSfondoScuro = settore === "parrucchiere";
  const primo = presets[0];

  const [att, setAtt] = useState<Attivita | null>(null);
  const [logo, setLogo] = useState<string | null>(null);
  const [formato, setFormato] = useState<FormatoId>("POST");
  const [stile, setStile] = useState<StileId>("GLASS");
  const [accento, setAccento] = useState<AccentoId>(accentoIniziale);

  const [promptCliente, setPromptCliente] = useState(
    primo ? `${primo.titolo}: ${primo.sottotitolo} (${primo.badge})` : ""
  );
  const [kicker, setKicker] = useState(primo?.kicker || "✦ PROMOZIONE ESCLUSIVA ✦");
  const [titolo, setTitolo] = useState(primo?.titolo || "");
  const [sottotitolo, setSottotitolo] = useState(primo?.sottotitolo || "");
  const [badge, setBadge] = useState(primo?.badge || "");
  const [didascaliaSocial, setDidascaliaSocial] = useState("");
  const [copiatoTesto, setCopiatoTesto] = useState(false);

  const [mostraQr, setMostraQr] = useState(true);
  const [mostraLogo, setMostraLogo] = useState(true);
  const [scurezzaSfondo, setScurezzaSfondo] = useState(35);
  const [sfum, setSfum] = useState("p");
  const [sfondoAI, setSfondoAI] = useState<string | null>(null);
  const [vistaMockup, setVistaMockup] = useState(false);
  const [mostraRifinitura, setMostraRifinitura] = useState(true);
  const [stato, setStato] = useState<{ tipo: "ok" | "err" | "carico"; testo: string } | null>(null);
  const [lampi, setLampi] = useState<StatoLampi | null>(null);
  const [isAmbienteDemo, setIsAmbienteDemo] = useState(false);
  const [mostraRicarica, setMostraRicarica] = useState(false);
  const [pacchettoRicarica, setPacchettoRicarica] = useState<12 | 25 | 50>(25);
  const [notaRicarica, setNotaRicarica] = useState("");
  const [invioRicarica, setInvioRicarica] = useState(false);
  const [esitoRicarica, setEsitoRicarica] = useState<{ ok: boolean; testo: string } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [anteprimaPng, setAnteprimaPng] = useState<string | null>(null);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    setIsIos(/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    // Su telefono il pannello di rifinitura parte chiuso: il campo prompt e il pulsante Genera restano subito raggiungibili
    if (window.innerWidth < 1024) setMostraRifinitura(false);
  }, []);

  useEffect(() => {
    fetch("/api/carta-grafica")
      .then((r) => r.json())
      .then(async (d) => {
        if (d?.attivita) {
          setAtt(d.attivita);
          if (d.attivita.logoUrl) setLogo(await aDataUrl(d.attivita.logoUrl));
        }
      })
      .catch(() => setStato({ tipo: "err", testo: "Non riesco a leggere i dati dell'attività" }));

    fetch("/api/marketing/creative-credits", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setIsAmbienteDemo(Boolean(d.isDemo));
          if (d.lampi) setLampi(d.lampi);
        }
      })
      .catch(() => {});
  }, []);

  const f = FORMATI[formato];
  const acc = ACCENTI[accento];

  const colA = useMemo(() => {
    const s = SFUMATURE_BASE.find((x) => x.id === sfum);
    return s && s.a ? s.a : att?.colorePrimario || "#0f172a";
  }, [sfum, att]);

  const colB = useMemo(() => {
    const s = SFUMATURE_BASE.find((x) => x.id === sfum);
    return s && s.b ? s.b : att?.coloreSecondario || "#1e293b";
  }, [sfum, att]);

  function applicaPreset(id: string) {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setPromptCliente(`${p.titolo}: ${p.sottotitolo} (${p.badge})`);
    setKicker(p.kicker || "✦ PROMOZIONE ESCLUSIVA ✦");
    setTitolo(p.titolo);
    setSottotitolo(p.sottotitolo);
    setBadge(p.badge);
  }

  function applicaProposta(pr: any) {
    if (!pr || typeof pr !== "object") return;
    if (typeof pr.kicker === "string" && pr.kicker) setKicker(pr.kicker);
    if (typeof pr.titolo === "string" && pr.titolo) setTitolo(pr.titolo);
    if (typeof pr.sottotitolo === "string") setSottotitolo(pr.sottotitolo);
    if (typeof pr.badge === "string") setBadge(pr.badge);
    if (pr.stile && ["GLASS", "MODERN", "SPLIT"].includes(pr.stile)) setStile(pr.stile);
    if (pr.accento && ["ORO", "SMERALDO", "RUBINO", "ZAFFIRO", "ROSA"].includes(pr.accento)) setAccento(pr.accento);
    if (typeof pr.didascaliaSocial === "string" && pr.didascaliaSocial) setDidascaliaSocial(pr.didascaliaSocial);
  }

  async function generaDaPrompt(modalita: ModalitaVolantino) {
    const testoRichiesta = promptCliente.trim() || `${titolo} ${sottotitolo}`.trim();
    if (!testoRichiesta) {
      setStato({ tipo: "err", testo: "Scrivi prima nella casella qui sopra cosa vuoi promuovere." });
      return;
    }

    const msgAttesa =
      modalita === "COMPLETO"
        ? "L'AI sta preparando testi, stile e sfondo fotografico su misura… (fino a 30s)"
        : modalita === "SOLO_TESTI"
          ? "L'AI sta riscrivendo testi, stile e didascalia…"
          : "L'AI sta creando una nuova foto di sfondo… (fino a 30s)";
    setStato({ tipo: "carico", testo: msgAttesa });

    try {
      const r = await fetch("/api/marketing/creative-flyer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settore,
          richiesta: testoRichiesta,
          nomeAttivita: att?.nome || "",
          formato: f.ratio,
          modalita,
        }),
      });
      const d = await r.json();

      if (d?.isDemo !== undefined) setIsAmbienteDemo(Boolean(d.isDemo));
      if (d?.lampi) setLampi(d.lampi);
      if (d?.code === "LAMPI_ESAURITI") setMostraRicarica(true);

      if (d?.ok) {
        // Su telefono porta in vista l'anteprima appena generata
        if (window.innerWidth < 1024) {
          setTimeout(() => svgRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
        }
        if (d.proposta && modalita !== "SOLO_SFONDO") {
          applicaProposta(d.proposta);
        }
        if (d.dataBase64) {
          setSfondoAI(`data:${d.mime || "image/png"};base64,${d.dataBase64}`);
        }
        if (d.soloBozzaLocale || d.message) {
          setStato({ tipo: d.soloBozzaLocale ? "err" : "ok", testo: d.message });
        } else {
          setStato({
            tipo: "ok",
            testo:
              modalita === "SOLO_TESTI"
                ? "Testi, stile e didascalia aggiornati dall'AI!"
                : `Volantino creato su misura! Lampi Taaaac disponibili: ${d.restanti ?? "?"}`,
          });
        }
        return;
      }

      if (modalita !== "SOLO_SFONDO" && (d?.code === "CORE_DA_AGGIORNARE" || d?.code === "CHIAVE_INTERNA")) {
        applicaProposta(bozzaEmergenzaClient(settore, testoRichiesta, formato));
      }
      setStato({
        tipo: "err",
        testo: d?.message || "Non sono riuscito a completare la generazione AI, riprova tra poco.",
      });
    } catch {
      setStato({ tipo: "err", testo: "Collegamento non riuscito, riprova tra poco." });
    }
  }

  async function richiediRicaricaLampi() {
    setInvioRicarica(true);
    setEsitoRicarica(null);
    try {
      const r = await fetch("/api/marketing/creative-credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pacchetto: pacchettoRicarica, nota: notaRicarica }),
      });
      const d = await r.json();
      if (r.ok && d?.ok) {
        setEsitoRicarica({ ok: true, testo: d.message || "Richiesta inviata a Taaaac!" });
        setNotaRicarica("");
      } else {
        setEsitoRicarica({ ok: false, testo: d?.message || "Impossibile inviare la richiesta ora." });
      }
    } catch {
      setEsitoRicarica({ ok: false, testo: "Errore di collegamento, riprova tra poco." });
    } finally {
      setInvioRicarica(false);
    }
  }

  async function copiaDidascalia() {
    if (!didascaliaSocial) return;
    try {
      await navigator.clipboard.writeText(didascaliaSocial);
      setCopiatoTesto(true);
      setTimeout(() => setCopiatoTesto(false), 2200);
    } catch {}
  }

  function svgString(): string {
    const el = svgRef.current;
    if (!el) return "";
    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
    clone.setAttribute("width", String(f.w));
    clone.setAttribute("height", String(f.h));
    return new XMLSerializer().serializeToString(clone);
  }

  async function aPng(): Promise<Blob | null> {
    const svg = svgString();
    if (!svg) return null;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("img"));
        img.src = url;
      });
      const c = document.createElement("canvas");
      c.width = f.w;
      c.height = f.h;
      c.getContext("2d")!.drawImage(img, 0, 0, f.w, f.h);
      return await new Promise((res) => c.toBlob((b) => res(b), "image/png"));
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function scarica() {
    const b = await aPng();
    if (!b) return setStato({ tipo: "err", testo: "Non riesco a preparare l'immagine." });
    // iPhone/iPad (anche PWA installata): l'attributo download non è supportato.
    // Prima il foglio di condivisione (Salva immagine / WhatsApp), poi un'anteprima da tenere premuta.
    if (isIos) {
      const file = new File([b], "locandina.png", { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], text: didascaliaSocial || titolo });
          return;
        } catch (e: any) {
          if (e?.name === "AbortError") return;
        }
      }
      const fr = new FileReader();
      fr.onload = () => setAnteprimaPng(String(fr.result));
      fr.readAsDataURL(b);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `${(att?.nome || "locandina").replace(/[^\w]+/g, "-").toLowerCase()}-${formato.toLowerCase()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function condividi() {
    const b = await aPng();
    if (!b) return setStato({ tipo: "err", testo: "Non riesco a preparare l'immagine." });
    const file = new File([b], "locandina.png", { type: "image/png" });
    const nav: any = navigator;
    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], text: didascaliaSocial || titolo });
      } catch {}
    } else {
      setStato({ tipo: "err", testo: "Condivisione diretta non supportata dal browser: usa «Scarica» e inviala su WhatsApp." });
    }
  }

  function stampa() {
    const svg = svgString();
    if (!svg) return setStato({ tipo: "err", testo: "Non riesco a preparare la stampa." });
    // Stampa da un frame nascosto: niente pop-up (bloccati nelle PWA e su telefono)
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return setStato({ tipo: "err", testo: "Stampa non disponibile su questo dispositivo: usa «Condividi»." });
    }
    doc.open();
    doc.write(
      "<!doctype html><html><head><title>Locandina</title><style>@page{size:A4;margin:0}html,body{margin:0}svg{width:100vw;height:auto;max-height:100vh}</style></head><body>" +
        svg +
        "</body></html>"
    );
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        setStato({ tipo: "err", testo: "Stampa non disponibile su questo dispositivo: usa «Condividi»." });
      }
      setTimeout(() => iframe.remove(), 60000);
    }, 300);
  }

  const isStory = formato === "STORIA";
  const isVolantino = formato === "VOLANTINO";
  const big = f.w >= 1240 ? 1.15 : 1;

  const safeTop = isStory ? 200 : 70;
  const safeBottom = isStory ? 250 : 70;

  const FONT_DISPLAY = "Cinzel, 'Playfair Display', Didot, 'Times New Roman', Georgia, serif";
  const FONT_SANS = "'Plus Jakarta Sans', Montserrat, 'Segoe UI', system-ui, -apple-system, sans-serif";

  const dimTitolo = (stile === "SPLIT" ? 78 : isStory ? 94 : 84) * big;
  const dimSotto = (stile === "SPLIT" ? 34 : isStory ? 38 : 34) * big;

  const titoloRighe = righe(titolo.toUpperCase(), stile === "SPLIT" || isStory ? 16 : 22, stile === "SPLIT" ? 3 : 4);
  const sottoRighe = righe(sottotitolo, stile === "SPLIT" || isStory ? 28 : 36, 3);
  const nomeRiga = righe(att?.nome || "", 26, 2);
  const contatti = [att?.indirizzo, att?.citta, att?.telefono ? `Tel. ${att.telefono}` : ""].filter(Boolean).join(" · ");

  const hTitolo = titoloRighe.length * dimTitolo * 1.15;
  const hSotto = sottoRighe.length * dimSotto * 1.35;
  const logoH = mostraLogo && logo ? (isStory ? 140 : 110) : 0;
  const wBadge = Math.min(680, Math.max(260, 80 + badge.length * 36));
  const darkAlpha = scurezzaSfondo / 100;

  const renderBadge = (cx: number, cy: number, scale = 1) => {
    if (!badge) return null;
    return (
      <g transform={`translate(${cx}, ${cy}) scale(${scale})`} filter="url(#glow-shadow)">
        <rect x={-wBadge / 2 - 4} y={-50} width={wBadge + 8} height={100} rx={50} fill={acc.b} opacity="0.3" />
        <rect
          x={-wBadge / 2}
          y={-46}
          width={wBadge}
          height={92}
          rx={46}
          fill="url(#acc-grad)"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeOpacity="0.6"
        />
        <path
          d={`M ${-wBadge / 2 + 25} -44 Q 0 -36 ${wBadge / 2 - 25} -44`}
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.7"
          fill="none"
        />
        <text
          textAnchor="middle"
          y={15}
          fontSize={44 * big}
          fontWeight="900"
          fill={acc.textCol}
          fontFamily={FONT_SANS}
          letterSpacing="1.5"
        >
          {badge.slice(0, 24)}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-5 mkt-mobile-inputs">
      <div className="grid lg:grid-cols-[1fr_410px] gap-6 items-start">
        {/* COLONNA SINISTRA: ANTEPRIMA GRAFICA (su telefono sta sotto il pannello comandi) */}
        <div className="space-y-3 order-2 lg:order-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white text-slate-900 p-2.5 rounded-2xl border border-slate-200">
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 w-full sm:w-auto">
              {(Object.keys(FORMATI) as FormatoId[]).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setFormato(k);
                    setSfondoAI(null);
                  }}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1 whitespace-nowrap ${
                    formato === k
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{k === "STORIA" ? "📱" : k === "POST" ? "🖼️" : "📄"}</span>
                  <span>{FORMATI[k].nome}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setVistaMockup(!vistaMockup)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition whitespace-nowrap self-end sm:self-auto ${
                vistaMockup
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-bold"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {vistaMockup ? "📱 Vista Dispositivo" : "👁️ Vista Pura"}
            </button>
          </div>
          <p className={`text-xs px-1 ${suSfondoScuro ? "text-slate-300" : "text-slate-500"}`}>{f.hint}</p>

          {/* Area Canvas SVG */}
          <div
            className={`border rounded-3xl p-3 sm:p-8 flex items-center justify-center min-h-[340px] sm:min-h-[480px] ${
              suSfondoScuro ? "bg-slate-900/70 border-slate-800" : "bg-slate-950/5 border-slate-200/80"
            }`}
          >
            <div
              className={`transition-all duration-300 ${
                vistaMockup && isStory
                  ? "p-3 bg-slate-900 rounded-[50px] shadow-2xl border-[6px] border-slate-800"
                  : "drop-shadow-2xl"
              }`}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${f.w} ${f.h}`}
                className="w-full h-auto rounded-2xl select-none"
                style={{
                  maxHeight: "72dvh",
                  maxWidth: formato === "POST" ? 540 : formato === "STORIA" ? 340 : 440,
                }}
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="acc-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={acc.a} />
                    <stop offset="100%" stopColor={acc.b} />
                  </linearGradient>

                  <linearGradient id="bg-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={colA} />
                    <stop offset="100%" stopColor={colB} />
                  </linearGradient>

                  <linearGradient id="vignette-cinema" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#000000" stopOpacity={darkAlpha + 0.25} />
                    <stop offset="25%" stopColor="#000000" stopOpacity={darkAlpha * 0.4} />
                    <stop offset="65%" stopColor="#000000" stopOpacity={darkAlpha * 0.6} />
                    <stop offset="100%" stopColor="#000000" stopOpacity={Math.min(0.95, darkAlpha + 0.45)} />
                  </linearGradient>

                  <filter id="txt-shadow-pro" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.85" />
                    <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#000000" floodOpacity="0.95" />
                  </filter>

                  <filter id="glow-shadow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="8" stdDeviation="14" floodColor="#000000" floodOpacity="0.55" />
                  </filter>

                  <clipPath id="split-top-clip">
                    <rect x="0" y="0" width={f.w} height={f.h * 0.54} />
                  </clipPath>
                </defs>

                <rect width={f.w} height={f.h} fill="url(#bg-grad)" />

                {sfondoAI && stile !== "SPLIT" && (
                  <>
                    <image href={sfondoAI} x="0" y="0" width={f.w} height={f.h} preserveAspectRatio="xMidYMid slice" />
                    <rect width={f.w} height={f.h} fill="url(#vignette-cinema)" />
                  </>
                )}

                {/* STILE 1: LUXURY */}
                {stile === "GLASS" && (
                  <g>
                    <rect
                      x="40"
                      y="40"
                      width={f.w - 80}
                      height={f.h - 80}
                      rx="24"
                      fill="none"
                      stroke="url(#acc-grad)"
                      strokeWidth="2.5"
                      strokeOpacity="0.85"
                    />
                    <rect
                      x="52"
                      y="52"
                      width={f.w - 104}
                      height={f.h - 104}
                      rx="18"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1"
                      strokeOpacity="0.3"
                    />

                    {mostraLogo && logo && (
                      <image
                        href={logo}
                        x={f.w / 2 - logoH / 2}
                        y={safeTop + 10}
                        width={logoH}
                        height={logoH}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    )}

                    {kicker && (
                      <g transform={`translate(${f.w / 2}, ${safeTop + logoH + (logoH ? 40 : 20)})`}>
                        <text
                          textAnchor="middle"
                          fontSize={26 * big}
                          fontWeight="700"
                          fill={acc.a}
                          fontFamily={FONT_SANS}
                          letterSpacing="4"
                          filter="url(#txt-shadow-pro)"
                        >
                          {kicker}
                        </text>
                      </g>
                    )}

                    {titoloRighe.map((r, i) => (
                      <text
                        key={i}
                        x={f.w / 2}
                        y={safeTop + logoH + (logoH ? 90 : 70) + dimTitolo + i * dimTitolo * 1.15}
                        textAnchor="middle"
                        fontSize={dimTitolo}
                        fontWeight="900"
                        fill="#ffffff"
                        fontFamily={FONT_DISPLAY}
                        letterSpacing="3"
                        filter="url(#txt-shadow-pro)"
                      >
                        {r}
                      </text>
                    ))}

                    <g transform={`translate(${f.w / 2}, ${safeTop + logoH + (logoH ? 90 : 70) + hTitolo + 30})`}>
                      <line x1="-140" y1="0" x2="140" y2="0" stroke="url(#acc-grad)" strokeWidth="2" strokeOpacity="0.7" />
                      <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" fill={acc.a} />
                    </g>

                    {sottoRighe.map((r, i) => (
                      <text
                        key={i}
                        x={f.w / 2}
                        y={safeTop + logoH + (logoH ? 90 : 70) + hTitolo + 80 + i * dimSotto * 1.3}
                        textAnchor="middle"
                        fontSize={dimSotto}
                        fill="#f8fafc"
                        fontFamily={FONT_SANS}
                        letterSpacing="1"
                        filter="url(#txt-shadow-pro)"
                      >
                        {r}
                      </text>
                    ))}

                    {renderBadge(f.w / 2, safeTop + logoH + (logoH ? 90 : 70) + hTitolo + hSotto + 130)}
                  </g>
                )}

                {/* STILE 2: SOCIAL IMPACT */}
                {stile === "MODERN" && (
                  <g>
                    {mostraLogo && logo && (
                      <image
                        href={logo}
                        x="70"
                        y={safeTop}
                        width={logoH}
                        height={logoH}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    )}

                    {kicker && (
                      <g transform={`translate(70, ${safeTop + logoH + (logoH ? 30 : 0)})`}>
                        <rect x="0" y="0" width={Math.min(600, kicker.length * 18 + 36)} height="46" rx="23" fill={acc.a} opacity="0.95" />
                        <text x="18" y="29" fontSize="20" fontWeight="900" fill={acc.textCol} fontFamily={FONT_SANS} letterSpacing="2">
                          {kicker}
                        </text>
                      </g>
                    )}

                    {titoloRighe.map((r, i) => (
                      <text
                        key={i}
                        x="70"
                        y={safeTop + logoH + (logoH ? 90 : 60) + (kicker ? 30 : 0) + dimTitolo + i * dimTitolo * 1.1}
                        fontSize={dimTitolo * 1.05}
                        fontWeight="900"
                        fill="#ffffff"
                        fontFamily={FONT_SANS}
                        letterSpacing="1"
                        filter="url(#txt-shadow-pro)"
                      >
                        {r}
                      </text>
                    ))}

                    {sottoRighe.map((r, i) => (
                      <text
                        key={i}
                        x="70"
                        y={safeTop + logoH + (logoH ? 90 : 60) + (kicker ? 30 : 0) + hTitolo + 40 + i * dimSotto * 1.3}
                        fontSize={dimSotto}
                        fontWeight="600"
                        fill="#f1f5f9"
                        fontFamily={FONT_SANS}
                        filter="url(#txt-shadow-pro)"
                      >
                        {r}
                      </text>
                    ))}

                    {renderBadge(70 + wBadge / 2, safeTop + logoH + (logoH ? 90 : 60) + (kicker ? 30 : 0) + hTitolo + hSotto + 90)}
                  </g>
                )}

                {/* STILE 3: POSTER & VOLANTINO */}
                {stile === "SPLIT" && (
                  <g>
                    {sfondoAI && (
                      <g clipPath="url(#split-top-clip)">
                        <image href={sfondoAI} x="0" y="0" width={f.w} height={f.h * 0.54} preserveAspectRatio="xMidYMid slice" />
                        <rect x="0" y="0" width={f.w} height={f.h * 0.54} fill="#000" opacity={darkAlpha * 0.4} />
                      </g>
                    )}

                    <rect x="0" y={f.h * 0.52} width={f.w} height={f.h * 0.48} fill={colA} />
                    <rect x="0" y={f.h * 0.52} width={f.w} height="10" fill="url(#acc-grad)" />

                    {renderBadge(f.w / 2, f.h * 0.52, 1.05)}

                    {mostraLogo && logo && (
                      <image
                        href={logo}
                        x="60"
                        y={f.h * 0.52 + 40}
                        width="90"
                        height="90"
                        preserveAspectRatio="xMidYMid meet"
                      />
                    )}

                    {kicker && (
                      <text
                        x="60"
                        y={f.h * 0.52 + 155}
                        fontSize="22"
                        fontWeight="800"
                        fill={acc.a}
                        fontFamily={FONT_SANS}
                        letterSpacing="3"
                      >
                        {kicker}
                      </text>
                    )}

                    {titoloRighe.map((r, i) => (
                      <text
                        key={i}
                        x="60"
                        y={f.h * 0.52 + 195 + dimTitolo * 0.85 + i * dimTitolo * 1.1}
                        fontSize={dimTitolo * 0.95}
                        fontWeight="900"
                        fill="#ffffff"
                        fontFamily={FONT_DISPLAY}
                        letterSpacing="2"
                      >
                        {r}
                      </text>
                    ))}

                    {sottoRighe.map((r, i) => (
                      <text
                        key={i}
                        x="60"
                        y={f.h * 0.52 + 205 + hTitolo + i * dimSotto * 1.3}
                        fontSize={dimSotto}
                        fill="#e2e8f0"
                        fontFamily={FONT_SANS}
                      >
                        {r}
                      </text>
                    ))}
                  </g>
                )}

                {/* FOOTER UNIVERSALE */}
                {mostraQr && att?.qrVetrinaDataUrl && (
                  <g transform={`translate(${f.w - 240}, ${f.h - safeBottom - 210})`} filter="url(#glow-shadow)">
                    <rect x="0" y="0" width="180" height="210" rx="20" fill="#ffffff" stroke={acc.a} strokeWidth="2.5" />
                    <image href={att.qrVetrinaDataUrl} x="15" y="15" width="150" height="150" />
                    <text x="90" y="192" textAnchor="middle" fontSize="16" fontWeight="900" fill="#0f172a" fontFamily={FONT_SANS} letterSpacing="1">
                      INQUADRA ORA
                    </text>
                  </g>
                )}

                {nomeRiga.map((r, i) => (
                  <text
                    key={i}
                    x="60"
                    y={f.h - safeBottom - 90 + i * 50}
                    fontSize={44 * big}
                    fontWeight="900"
                    fill="#ffffff"
                    fontFamily={FONT_DISPLAY}
                    letterSpacing="1.5"
                    filter="url(#txt-shadow-pro)"
                  >
                    {r}
                  </text>
                ))}

                {contatti && (
                  <text
                    x="60"
                    y={f.h - safeBottom + (nomeRiga.length > 1 ? 0 : -20)}
                    fontSize={26 * big}
                    fill="#e2e8f0"
                    fontFamily={FONT_SANS}
                    filter="url(#txt-shadow-pro)"
                  >
                    {contatti.slice(0, mostraQr ? 44 : 70)}
                  </text>
                )}
              </svg>
            </div>
          </div>

          {/* Azioni rapide sotto l'anteprima: solo su telefono, così non serve risalire al pannello */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            <button
              type="button"
              onClick={scarica}
              className="min-h-[44px] px-2.5 rounded-2xl text-xs font-black bg-slate-900 text-white shadow-md transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
            >
              <span>{isIos ? "📤" : "📥"}</span>
              <span>{isIos ? "Salva / Condividi" : "Scarica PNG"}</span>
            </button>
            <button
              type="button"
              onClick={condividi}
              className="min-h-[44px] px-2.5 rounded-2xl text-xs font-black bg-emerald-600 text-white shadow-md transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
            >
              <span>📲</span>
              <span>WhatsApp</span>
            </button>
          </div>
        </div>

        {/* COLONNA DESTRA: PROMPT AI + RIFINITURA + EXPORT (su telefono viene per prima) */}
        <div className="space-y-4 bg-white text-slate-900 border border-slate-200/90 rounded-3xl p-5 shadow-xs order-1 lg:order-2 min-w-0">
          {/* BARRA CREDITO: ⚡ LAMPI TAAAAC */}
          {isAmbienteDemo ? (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
              <span className="font-bold text-amber-900 flex items-center gap-1.5">
                <span>🧪</span> Ambiente Demo Pubblico
              </span>
              <span className="text-[11px] font-semibold text-amber-800">Foto AI riservata ai clienti</span>
            </div>
          ) : lampi ? (
            <div
              className={`rounded-2xl border p-3 space-y-2 ${
                !lampi.illimitato && lampi.totaleDisponibili <= 0
                  ? "bg-rose-50/80 border-rose-200"
                  : "bg-slate-50/90 border-slate-200/90"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">⚡</span>
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {lampi.illimitato
                        ? "Lampi Taaaac Illimitati"
                        : `${lampi.totaleDisponibili} Lampi Taaaac disponibili`}
                    </p>
                    {!lampi.illimitato && (
                      <p className="text-[11px] text-slate-500">
                        {lampi.mensiliRestanti}/{lampi.mensiliInclusi} inclusi questo mese
                        {lampi.extraDisponibili > 0 ? ` · +${lampi.extraDisponibili} da ricarica` : ""}
                      </p>
                    )}
                  </div>
                </div>
                {!lampi.illimitato && (
                  <button
                    type="button"
                    onClick={() => {
                      setMostraRicarica((v) => !v);
                      setEsitoRicarica(null);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition cursor-pointer ${
                      lampi.totaleDisponibili <= 0
                        ? "bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                        : "bg-indigo-100 hover:bg-indigo-200 text-indigo-800"
                    }`}
                  >
                    {mostraRicarica ? "Chiudi" : "⚡ Ricarica"}
                  </button>
                )}
              </div>

              {(mostraRicarica || (!lampi.illimitato && lampi.totaleDisponibili <= 0)) && !lampi.illimitato && (
                <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {lampi.totaleDisponibili <= 0
                      ? "Hai utilizzato tutti i Lampi AI del mese (i ritocchi manuali a testi e colori restano sempre gratuiti!). Chiedi una ricarica a Taaaac:"
                      : "Ti servono più locandine fotografiche questo mese? Richiedi un pacchetto extra di Lampi Taaaac (non scadono a fine mese):"}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([12, 25, 50] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setPacchettoRicarica(q)}
                        className={`py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                          pacchettoRicarica === q
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        +{q} ⚡
                      </button>
                    ))}
                  </div>
                  <input
                    value={notaRicarica}
                    maxLength={140}
                    onChange={(e) => setNotaRicarica(e.target.value)}
                    placeholder="Nota opzionale (es. promo festività)"
                    className="w-full rounded-xl border border-slate-200 bg-white text-slate-900 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={invioRicarica}
                    onClick={richiediRicaricaLampi}
                    className="w-full py-2 rounded-xl text-xs font-black bg-slate-900 hover:bg-black text-white transition disabled:opacity-60 cursor-pointer"
                  >
                    {invioRicarica ? "Invio richiesta…" : `Richiedi +${pacchettoRicarica} Lampi a Taaaac`}
                  </button>
                  {esitoRicarica && (
                    <p
                      className={`text-[11px] font-semibold p-2 rounded-xl ${
                        esitoRicarica.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-amber-50 text-amber-900 border border-amber-200"
                      }`}
                    >
                      {esitoRicarica.ok ? "✅ " : "ℹ️ "}
                      {esitoRicarica.testo}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {/* 1. BOX PRINCIPALE: DESCRIVI LE ESIGENZE -> VOLANTINO COMPLETO */}
          <div className="bg-gradient-to-br from-indigo-50/90 via-white to-amber-50/50 border border-indigo-200/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                <span>🪄</span> Descrivi cosa vuoi promuovere
              </label>
              {sfondoAI && (
                <button onClick={() => setSfondoAI(null)} className="text-[11px] text-rose-600 hover:underline font-bold">
                  Rimuovi foto
                </button>
              )}
            </div>

            <textarea
              value={promptCliente}
              maxLength={450}
              rows={4}
              onChange={(e) => setPromptCliente(e.target.value)}
              placeholder={PLACEHOLDER_SETTORE[settore] || PLACEHOLDER_SETTORE.retail}
              className="w-full border border-indigo-200/90 bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[96px]"
            />

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-500">Oppure parti da un&apos;idea pronta:</p>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applicaPreset(p.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-indigo-50 text-slate-700 border border-slate-200 transition"
                  >
                    {p.nome}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => generaDaPrompt("COMPLETO")}
              disabled={stato?.tipo === "carico" || Boolean(!isAmbienteDemo && lampi && !lampi.illimitato && lampi.totaleDisponibili <= 0)}
              className="w-full px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wide bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>{stato?.tipo === "carico" ? "⏳" : "✨"}</span>
              {stato?.tipo === "carico"
                ? "Creazione in corso…"
                : !isAmbienteDemo && lampi && !lampi.illimitato && lampi.totaleDisponibili <= 0
                  ? "Lampi esauriti — Richiedi ricarica sopra"
                  : isAmbienteDemo
                    ? "Prova Anteprima Testi (Demo)"
                    : "Genera Volantino Completo (1 ⚡ Lampo)"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => generaDaPrompt("SOLO_TESTI")}
                disabled={stato?.tipo === "carico" || Boolean(!isAmbienteDemo && lampi && !lampi.illimitato && lampi.totaleDisponibili <= 0)}
                className="px-2.5 py-2 rounded-xl text-[11px] font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition disabled:opacity-50"
              >
                ✍️ Rigenera solo testi
              </button>
              <button
                type="button"
                onClick={() => generaDaPrompt("SOLO_SFONDO")}
                disabled={stato?.tipo === "carico" || isAmbienteDemo || Boolean(lampi && !lampi.illimitato && lampi.totaleDisponibili <= 0)}
                className="px-2.5 py-2 rounded-xl text-[11px] font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition disabled:opacity-50"
              >
                🖼️ Cambia foto (1 ⚡)
              </button>
            </div>
          </div>

          {stato && (
            <div
              className={`text-xs rounded-xl p-3 flex items-start gap-2 ${
                stato.tipo === "err"
                  ? "bg-amber-50 border border-amber-200 text-amber-900"
                  : stato.tipo === "ok"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "bg-indigo-50 border border-indigo-200 text-indigo-800"
              }`}
            >
              <span className="text-sm">{stato.tipo === "err" ? "ℹ️" : stato.tipo === "ok" ? "✅" : "⏳"}</span>
              <p className="flex-1 leading-relaxed">{stato.testo}</p>
            </div>
          )}

          {didascaliaSocial && (
            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black uppercase tracking-wider text-emerald-900">
                  💬 Testo pronto per WhatsApp / Social
                </label>
                <button
                  type="button"
                  onClick={copiaDidascalia}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                >
                  {copiatoTesto ? "✓ Copiato!" : "📋 Copia testo"}
                </button>
              </div>
              <textarea
                value={didascaliaSocial}
                rows={3}
                onChange={(e) => setDidascaliaSocial(e.target.value)}
                className="w-full border border-emerald-200 bg-white rounded-xl px-3 py-2 text-xs text-slate-800"
              />
            </div>
          )}

          {/* 2. RIFINITURA MANUALE */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setMostraRifinitura(!mostraRifinitura)}
              className="w-full flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-600 py-1"
            >
              <span>🎨 Personalizza testi, stile e colori</span>
              <span>{mostraRifinitura ? "▾" : "▸"}</span>
            </button>

            {mostraRifinitura && (
              <div className="space-y-4 mt-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500">Stile Visivo</label>
                  <div className="grid grid-cols-3 gap-2 mt-1.5">
                    {STILI.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStile(s.id)}
                        className={`p-2 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-0.5 ${
                          stile === s.id
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        <span className="text-sm">{s.icona}</span>
                        <span className="text-[10px] font-black leading-tight">{settore === "ristorazione" && s.id === "GLASS" ? "Gourmet & Luxury" : s.nome}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500">Colore Accento & Sigillo</label>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(Object.keys(ACCENTI) as AccentoId[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setAccento(k)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
                          accento === k
                            ? "ring-2 ring-slate-900 border-transparent shadow-xs"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                        style={{
                          backgroundColor: accento === k ? ACCENTI[k].a : "#ffffff",
                          color: accento === k ? ACCENTI[k].textCol : "#334155",
                        }}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ACCENTI[k].b }} />
                        {ACCENTI[k].nome}
                      </button>
                    ))}
                  </div>
                </div>

                {(!sfondoAI || stile === "SPLIT") && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Tinta di fondo</label>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {SFUMATURE_BASE.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSfum(s.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            sfum === s.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                          }`}
                        >
                          {s.nome}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {sfondoAI && (
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                      <span>Luminosità foto</span>
                      <span>{100 - scurezzaSfondo}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="70"
                      value={scurezzaSfondo}
                      onChange={(e) => setScurezzaSfondo(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer mt-1"
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Occhiello superiore</label>
                    <input
                      value={kicker}
                      maxLength={40}
                      onChange={(e) => setKicker(e.target.value)}
                      placeholder="es. ✦ EVENTO SPECIALE ✦"
                      className="mt-1 w-full border border-slate-200 bg-white text-slate-900 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Titolo principale</label>
                    <input
                      value={titolo}
                      maxLength={60}
                      onChange={(e) => setTitolo(e.target.value)}
                      className="mt-1 w-full border border-slate-200 bg-white text-slate-900 rounded-xl px-3 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Descrizione</label>
                    <textarea
                      value={sottotitolo}
                      maxLength={120}
                      rows={2}
                      onChange={(e) => setSottotitolo(e.target.value)}
                      className="mt-1 w-full border border-slate-200 bg-white text-slate-900 rounded-xl px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600">Sigillo prezzo o sconto</label>
                    <input
                      value={badge}
                      maxLength={22}
                      onChange={(e) => setBadge(e.target.value)}
                      placeholder="es. Solo 35 € · Sconto -20%"
                      className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-amber-800 bg-amber-50/50"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mostraQr}
                      onChange={(e) => setMostraQr(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    QR vetrina
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mostraLogo}
                      onChange={(e) => setMostraLogo(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    Logo attività
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* 3. AZIONI DI ESPORTAZIONE */}
          <div className="hidden lg:grid grid-cols-1 gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={scarica}
              className="w-full px-4 py-3 rounded-2xl text-sm font-black bg-slate-900 hover:bg-black text-white shadow-md transition flex items-center justify-center gap-2"
            >
              <span>📥</span> Scarica Immagine HD (PNG)
            </button>
            <button
              type="button"
              onClick={condividi}
              className="w-full px-4 py-3 rounded-2xl text-sm font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-100 transition flex items-center justify-center gap-2"
            >
              <span>📲</span> Condividi su WhatsApp
            </button>
            {isVolantino && !isIos && (
              <button
                type="button"
                onClick={stampa}
                className="w-full px-4 py-2.5 rounded-2xl text-xs font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 transition flex items-center justify-center gap-2"
              >
                <span>🖨️</span> Stampa Volantino A4
              </button>
            )}
          </div>
        </div>
      </div>

      {/* iPhone senza foglio di condivisione: anteprima da tenere premuta per salvarla */}
      {anteprimaPng && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/90 flex flex-col items-center justify-center p-4 gap-3"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <p className="text-white text-sm font-bold text-center">Tieni premuta l&apos;immagine e scegli «Salva immagine»</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={anteprimaPng} alt="Locandina pronta" className="max-w-full rounded-xl shadow-2xl" style={{ maxHeight: "72dvh" }} />
          <button
            type="button"
            onClick={() => setAnteprimaPng(null)}
            className="min-h-[44px] px-6 rounded-2xl text-sm font-black bg-white text-slate-900 cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      )}
    </div>
  );
}

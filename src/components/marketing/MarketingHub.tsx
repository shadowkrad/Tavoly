"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import VisiteVetrinaCard from "./VisiteVetrinaCard";

export type SettoreMarketing = "ristorazione" | "estetica" | "parrucchiere" | "tecnico" | "retail" | "artigiano";

interface BuonoBreve {
  id: string;
  codice: string;
  tokenPubblico: string | null;
  etichetta: string;
}

interface ClienteCompleanno {
  id: string;
  nome: string;
  telefono: string;
  waNumero: string;
  email: string | null;
  consensoMarketing: boolean;
  punti: number;
  visite: number;
  giornoMese: string;
  giorniMancanti: number;
  annoCompleanno: number;
  buono: BuonoBreve | null;
}

interface ClienteQuasiPremio {
  id: string;
  nome: string;
  telefono: string;
  waNumero: string;
  email: string | null;
  consensoMarketing: boolean;
  punti: number;
  premioNome: string;
  puntiRichiesti: number;
  puntiMancanti: number;
  tokenTessera: string;
}

interface ClienteInattivo {
  id: string;
  nome: string;
  telefono: string;
  waNumero: string;
  email: string | null;
  consensoMarketing: boolean;
  punti: number;
  visite: number;
  giorniAssenza: number;
}

interface ClienteVip {
  id: string;
  nome: string;
  telefono: string;
  waNumero: string;
  email: string | null;
  consensoMarketing: boolean;
  punti: number;
  visite: number;
  isVip: boolean;
}

interface DatiHub {
  nomeAttivita: string;
  settore: string;
  regoleCompleanno: {
    enabled: boolean;
    tipoValore: "IMPORTO" | "PERCENTUALE" | "SERVIZIO";
    importo: number;
    percentuale: number;
    servizio: string;
    validitaGiorni: number;
  };
  fedeltaAttiva: boolean;
  statisticheRubrica: {
    totaleClienti: number;
    conCellulare: number;
    conDataNascita: number;
    senzaDataNascita: number;
    conConsensoMarketing: number;
  };
  compleanni: ClienteCompleanno[];
  quasiAPremio: ClienteQuasiPremio[];
  inattivi: ClienteInattivo[];
  vip: ClienteVip[];
}

type SchedaId = "COMPLEANNI" | "PREMI" | "INATTIVI" | "VIP";

const MODELLI_DEFAULT: Record<
  SettoreMarketing,
  { compleanno: string; omaggioDefault: string; inattivi: string; vip: string; etichettaVisite: string }
> = {
  ristorazione: {
    compleanno:
      "Tanti auguri in anticipo {nome}! 🎂✨ Per festeggiare il tuo compleanno ti aspettiamo da {attivita} con un pensiero speciale riservato a te.",
    omaggioDefault: "Dolce artigianale o calice di benvenuto",
    inattivi:
      "Ciao {nome}! 👋 È da un po' che non ci vediamo da {attivita}. Quando hai voglia di una bella serata a tavola ti aspettiamo con le novità del nostro menù!",
    vip:
      "Ciao {nome}! ✨ Abbiamo pensato a te per una novità speciale da {attivita}: scrivici qui su WhatsApp se vuoi riservare il tuo tavolo in anteprima!",
    etichettaVisite: "visite",
  },
  estetica: {
    compleanno:
      "Tanti auguri {nome}! 🎂✨ Per festeggiare il tuo compleanno ti aspettiamo da {attivita} con una coccola speciale riservata solo a te.",
    omaggioDefault: "Piega o trattamento express in omaggio",
    inattivi:
      "Ciao {nome}! 🌸 È da un po' che non ci vediamo da {attivita}. Quando vuoi concederti un momento di benessere per te, scrivici qui per scegliere l'orario più comodo!",
    vip:
      "Ciao {nome}! ✨ Abbiamo riservato alle nostre clienti più affezionate una promozione speciale da {attivita}: rispondi a questo messaggio per bloccare il tuo posto!",
    etichettaVisite: "visite",
  },
  parrucchiere: {
    compleanno:
      "Tanti auguri {nome}! 🎂💈 Per festeggiare il tuo compleanno ti aspettiamo in poltrona da {attivita} con un regalo speciale riservato a te.",
    omaggioDefault: "Rituale barba con panno caldo o shampoo specifico in omaggio",
    inattivi:
      "Ciao {nome}! 💈 È da un po' che non passi da {attivita}. Quando vuoi rinfrescare taglio o barba scrivici qui su WhatsApp per scegliere l'orario migliore!",
    vip:
      "Ciao {nome}! ✨ Abbiamo riservato ai clienti più affezionati una promo speciale da {attivita}: rispondi a questo messaggio per bloccare la tua poltrona!",
    etichettaVisite: "appuntamenti",
  },
  tecnico: {
    compleanno:
      "Tanti auguri {nome}! 🎂🔧 Da tutto il team di {attivita} ti inviamo un buono speciale riservato a te per il prossimo intervento.",
    omaggioDefault: "Check-up impianto gratuito o uscita senza diritto di chiamata",
    inattivi:
      "Ciao {nome}! 🔧 È passato un po' dall'ultimo controllo con {attivita}. Se vuoi programmare una verifica o manutenzione stagionale senza urgenze, scrivici pure qui!",
    vip:
      "Ciao {nome}! ✨ Abbiamo attivato una promozione stagionale prioritaria per i clienti storici di {attivita}: rispondi a questo messaggio per fissare il tuo intervento!",
    etichettaVisite: "interventi",
  },
  retail: {
    compleanno:
      "Tanti auguri {nome}! 🎂🛍️ Per festeggiare il tuo compleanno ti aspettiamo in negozio da {attivita} con un buono regalo riservato solo a te.",
    omaggioDefault: "Buono sconto o accessorio in omaggio in cassa",
    inattivi:
      "Ciao {nome}! 🛍️ È da un po' che non ci vediamo da {attivita}: sono appena arrivati nuovi articoli selezionati, passa a trovarci o scrivici qui!",
    vip:
      "Ciao {nome}! ✨ Anteprima riservata ai clienti VIP di {attivita}: scrivici qui su WhatsApp se vuoi vedere o mettere da parte i nuovi arrivi prima di tutti!",
    etichettaVisite: "acquisti",
  },
  artigiano: {
    compleanno:
      "Tanti auguri {nome}! 🎂✨ Per celebrare il tuo compleanno ti aspettiamo in atelier da {attivita} con un pensiero esclusivo dedicato a te.",
    omaggioDefault: "Lucidatura professionale o confezione regalo d'autore in omaggio",
    inattivi:
      "Ciao {nome}! ✨ È da un po' che non ci incontriamo in showroom da {attivita}. Ti aspettiamo in bottega per scoprire le ultime creazioni realizzate a mano!",
    vip:
      "Ciao {nome}! 💎 Invito riservato agli ospiti VIP di {attivita}: abbiamo appena ultimato nuovi pezzi unici in atelier, rispondi qui per prenotare una visione dedicata!",
    etichettaVisite: "visite",
  },
};

function primoNome(nomeCompleto: string): string {
  return (nomeCompleto || "").trim().split(/\s+/)[0] || "Cliente";
}

function compilaTesto(template: string, vars: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}

export default function MarketingHub({ settore }: { settore: SettoreMarketing }) {
  const testiBase = MODELLI_DEFAULT[settore] || MODELLI_DEFAULT.ristorazione;
  const suSfondoScuro = settore === "parrucchiere";

  const [dati, setDati] = useState<DatiHub | null>(null);
  const [carico, setCarico] = useState(true);
  const [errore, setErrore] = useState<string | null>(null);
  const [scheda, setScheda] = useState<SchedaId>("COMPLEANNI");

  const [finestraGiorni, setFinestraGiorni] = useState<7 | 30 | 60>(30);
  const [msgCompleanno, setMsgCompleanno] = useState(testiBase.compleanno);
  const [tipoRegaloRapido, setTipoRegaloRapido] = useState<"PERCENTUALE" | "IMPORTO" | "SERVIZIO">("PERCENTUALE");
  const [valorePercRapido, setValorePercRapido] = useState(20);
  const [valoreEuroRapido, setValoreEuroRapido] = useState(10);
  const [servizioRapido, setServizioRapido] = useState(testiBase.omaggioDefault);
  const [creazioneBuonoId, setCreazioneBuonoId] = useState<string | null>(null);

  const [msgInattivi, setMsgInattivi] = useState(testiBase.inattivi);
  const [msgVip, setMsgVip] = useState(testiBase.vip);
  const [soloConsenso, setSoloConsenso] = useState(false);
  const [ricerca, setRicerca] = useState("");

  const [contattati, setContattati] = useState<Record<string, boolean>>({});
  const storageKey = `taaaac_mkt_sent_${settore}_${new Date().toISOString().slice(0, 7)}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setContattati(JSON.parse(raw));
    } catch {}
  }, [storageKey]);

  const segnaContattato = (chiave: string, valore = true) => {
    setContattati((prev) => {
      const next = { ...prev, [chiave]: valore };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const caricaDati = useCallback(async () => {
    try {
      setCarico(true);
      setErrore(null);
      const res = await fetch("/api/marketing/hub", { cache: "no-store" });
      if (!res.ok) throw new Error("Impossibile leggere i dati marketing");
      const json: DatiHub = await res.json();
      setDati(json);
      if (json.regoleCompleanno) {
        setTipoRegaloRapido(json.regoleCompleanno.tipoValore);
        if (json.regoleCompleanno.percentuale > 0) setValorePercRapido(json.regoleCompleanno.percentuale);
        if (json.regoleCompleanno.importo > 0) setValoreEuroRapido(json.regoleCompleanno.importo);
        if (json.regoleCompleanno.servizio) setServizioRapido(json.regoleCompleanno.servizio);
      }
    } catch (e: any) {
      setErrore(e?.message || "Errore di caricamento");
    } finally {
      setCarico(false);
    }
  }, []);

  useEffect(() => {
    caricaDati();
  }, [caricaDati]);

  const origineApp = typeof window !== "undefined" ? window.location.origin : "";
  const nomeAttivita = dati?.nomeAttivita || "la nostra attività";

  const compleanniFiltrati = useMemo(() => {
    if (!dati) return [];
    const q = ricerca.trim().toLowerCase();
    return dati.compleanni.filter((c) => {
      if (c.giorniMancanti > finestraGiorni) return false;
      if (soloConsenso && !c.consensoMarketing) return false;
      if (q && !c.nome.toLowerCase().includes(q) && !c.telefono.includes(q)) return false;
      return true;
    });
  }, [dati, finestraGiorni, soloConsenso, ricerca]);

  const quasiPremioFiltrati = useMemo(() => {
    if (!dati) return [];
    const q = ricerca.trim().toLowerCase();
    return dati.quasiAPremio.filter((c) => {
      if (soloConsenso && !c.consensoMarketing) return false;
      if (q && !c.nome.toLowerCase().includes(q) && !c.telefono.includes(q)) return false;
      return true;
    });
  }, [dati, soloConsenso, ricerca]);

  const inattiviFiltrati = useMemo(() => {
    if (!dati) return [];
    const q = ricerca.trim().toLowerCase();
    return dati.inattivi.filter((c) => {
      if (soloConsenso && !c.consensoMarketing) return false;
      if (q && !c.nome.toLowerCase().includes(q) && !c.telefono.includes(q)) return false;
      return true;
    });
  }, [dati, soloConsenso, ricerca]);

  const vipFiltrati = useMemo(() => {
    if (!dati) return [];
    const q = ricerca.trim().toLowerCase();
    return dati.vip.filter((c) => {
      if (soloConsenso && !c.consensoMarketing) return false;
      if (q && !c.nome.toLowerCase().includes(q) && !c.telefono.includes(q)) return false;
      return true;
    });
  }, [dati, soloConsenso, ricerca]);

  async function creaBuonoRapido(c: ClienteCompleanno) {
    setCreazioneBuonoId(c.id);
    try {
      const res = await fetch("/api/marketing/hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clienteId: c.id,
          anno: c.annoCompleanno,
          tipoValore: tipoRegaloRapido,
          percentuale: valorePercRapido,
          importo: valoreEuroRapido,
          servizio: servizioRapido,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.buono) {
        alert(json?.error || "Non sono riuscito a creare il buono");
        return;
      }
      setDati((prev) =>
        prev
          ? {
              ...prev,
              compleanni: prev.compleanni.map((x) => (x.id === c.id ? { ...x, buono: json.buono } : x)),
            }
          : prev
      );
    } catch {
      alert("Errore di connessione durante la creazione del buono");
    } finally {
      setCreazioneBuonoId(null);
    }
  }

  function testoCompleannoPerCliente(c: ClienteCompleanno): string {
    const base = compilaTesto(msgCompleanno, {
      nome: primoNome(c.nome),
      attivita: nomeAttivita,
    });
    if (c.buono) {
      const link = c.buono.tokenPubblico && origineApp ? `${origineApp}/buono/${c.buono.tokenPubblico}` : "";
      return link
        ? `${base}\n\n🎁 Il tuo regalo (${c.buono.etichetta}):\n${link}`
        : `${base}\n\n🎁 Il tuo regalo: ${c.buono.etichetta} (codice ${c.buono.codice})`;
    }
    return base;
  }

  function testoPremioPerCliente(c: ClienteQuasiPremio): string {
    const linkTessera = origineApp && c.tokenTessera ? `\n\n📱 La tua tessera punti:\n${origineApp}/tessera/${c.tokenTessera}` : "";
    if (c.puntiMancanti === 0) {
      return `Ciao ${primoNome(c.nome)}! 🎉 Con i tuoi ${c.punti} punti da ${nomeAttivita} hai già sbloccato il premio "${c.premioNome}"! Ti aspettiamo per riscattarlo.${linkTessera}`;
    }
    return `Ciao ${primoNome(c.nome)}! ✨ Sei a quota ${c.punti} punti da ${nomeAttivita}: ti mancano solo ${c.puntiMancanti} punti per raggiungere "${c.premioNome}"!${linkTessera}`;
  }

  function apriWhatsApp(waNumero: string, testo: string, chiaveTraccia: string) {
    if (!waNumero) return;
    segnaContattato(chiaveTraccia, true);
    const url = `https://wa.me/${waNumero}?text=${encodeURIComponent(testo)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function apriEmail(email: string, oggetto: string, testo: string, chiaveTraccia: string) {
    segnaContattato(chiaveTraccia, true);
    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo)}`;
  }

  const stats = dati?.statisticheRubrica;
  const compleanni30Count = dati ? dati.compleanni.filter((c) => c.giorniMancanti <= 30).length : 0;

  return (
    <div className="space-y-6 mkt-mobile-inputs">
      {/* Intestazione + Accesso Studio Grafico AI */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-black tracking-tight flex items-center gap-2 ${suSfondoScuro ? "text-white" : "text-slate-900"}`}>
            <span>📣</span> Promozioni, compleanni e clienti
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${suSfondoScuro ? "text-slate-300" : "text-slate-500"}`}>
            Coccola chi compie gli anni, premia i clienti fedeli e fai tornare chi manca da un po&apos; con messaggi WhatsApp 1-clic personalizzati.
          </p>
        </div>

        <a
          href="/dashboard/marketing/studio"
          className="inline-flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-md shadow-indigo-950/20 transition shrink-0"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xl">🎨</span>
            <div>
              <p className="text-xs font-black uppercase tracking-wide">Studio Grafico AI</p>
              <p className="text-[11px] text-indigo-100">Crea locandine, post e storie da una tua frase</p>
            </div>
          </div>
          <span className="text-xs font-black bg-white/20 px-2.5 py-1 rounded-lg">Apri →</span>
        </a>
      </div>

      {/* Statistiche & Grafico Visite Vetrina (da Taaaac Core) */}
      <VisiteVetrinaCard />

      {/* Salute Rubrica CRM */}
      {stats && (
        <div className="bg-white text-slate-900 border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-600">
            <span>
              👥 <strong className="text-slate-900">{stats.totaleClienti}</strong> clienti in archivio
            </span>
            <span>
              📱 <strong className="text-emerald-700">{stats.conCellulare}</strong> raggiungibili su WhatsApp
            </span>
            <span>
              🎂 <strong className="text-amber-700">{stats.conDataNascita}</strong> con data di nascita
            </span>
            <span>
              ✅ <strong className="text-indigo-700">{stats.conConsensoMarketing}</strong> con consenso promo
            </span>
          </div>
          {stats.senzaDataNascita > 0 && (
            <a href="/dashboard/clienti" className="font-bold text-indigo-600 hover:text-indigo-800">
              + Aggiungi data di nascita a {stats.senzaDataNascita} clienti →
            </a>
          )}
        </div>
      )}

      {/* 4 Schede Operative */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setScheda("COMPLEANNI")}
          className={`text-left p-4 rounded-2xl border transition ${
            scheda === "COMPLEANNI"
              ? "bg-amber-50 border-amber-300 ring-2 ring-amber-200"
              : "bg-white border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xl">🎂</span>
            <span className="text-xl font-black text-amber-700">{carico ? "…" : compleanni30Count}</span>
          </div>
          <p className="font-bold text-sm text-slate-900 mt-2">Compleanni in arrivo</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Nei prossimi 30 giorni</p>
        </button>

        <button
          type="button"
          onClick={() => setScheda("PREMI")}
          className={`text-left p-4 rounded-2xl border transition ${
            scheda === "PREMI"
              ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-200"
              : "bg-white border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xl">🎯</span>
            <span className="text-xl font-black text-emerald-700">{carico ? "…" : dati?.quasiAPremio.length ?? 0}</span>
          </div>
          <p className="font-bold text-sm text-slate-900 mt-2">Quasi a Premio</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Vicini o pronti al riscatto punti</p>
        </button>

        <button
          type="button"
          onClick={() => setScheda("INATTIVI")}
          className={`text-left p-4 rounded-2xl border transition ${
            scheda === "INATTIVI"
              ? "bg-rose-50 border-rose-300 ring-2 ring-rose-200"
              : "bg-white border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xl">💤</span>
            <span className="text-xl font-black text-rose-700">{carico ? "…" : dati?.inattivi.length ?? 0}</span>
          </div>
          <p className="font-bold text-sm text-slate-900 mt-2">Mancano da 45+ giorni</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Clienti da far tornare</p>
        </button>

        <button
          type="button"
          onClick={() => setScheda("VIP")}
          className={`text-left p-4 rounded-2xl border transition ${
            scheda === "VIP"
              ? "bg-indigo-50 border-indigo-300 ring-2 ring-indigo-200"
              : "bg-white border-slate-200 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xl">👑</span>
            <span className="text-xl font-black text-indigo-700">{carico ? "…" : dati?.vip.length ?? 0}</span>
          </div>
          <p className="font-bold text-sm text-slate-900 mt-2">Clienti VIP & Promo</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Inviti e promozioni</p>
        </button>
      </div>

      {/* Barra Ricerca + Filtro Consenso */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white text-slate-900 border border-slate-200 rounded-2xl p-3.5">
        <input
          value={ricerca}
          onChange={(e) => setRicerca(e.target.value)}
          placeholder="🔍 Cerca cliente per nome o telefono in questa lista…"
          className="flex-1 text-sm px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={soloConsenso}
            onChange={(e) => setSoloConsenso(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Mostra solo clienti con consenso marketing
        </label>
      </div>

      {errore && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{errore}</div>
      )}

      {/* ==================== SCHEDA 1: COMPLEANNI ==================== */}
      {scheda === "COMPLEANNI" && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-4 text-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-black text-sm sm:text-base text-amber-950 flex items-center gap-2">
                  <span>🎂</span> Messaggio di Auguri & Regalo Compleanno
                </h2>
                <p className="text-xs text-amber-800 mt-0.5">
                  Usa <code className="bg-white/80 px-1 rounded">{"{nome}"}</code> e{" "}
                  <code className="bg-white/80 px-1 rounded">{"{attivita}"}</code>: se il cliente ha un Buono Compleanno attivo, il link del regalo si allega in automatico!
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {([7, 30, 60] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setFinestraGiorni(g)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      finestraGiorni === g
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-white text-slate-700 border-amber-200 hover:bg-amber-100/50"
                    }`}
                  >
                    Prossimi {g} gg
                  </button>
                ))}
              </div>
            </div>

            <div className="grid lg:grid-cols-[1fr_320px] gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-amber-950">Testo messaggio WhatsApp / Email</label>
                  <button
                    type="button"
                    onClick={() => setMsgCompleanno(testiBase.compleanno)}
                    className="text-[11px] font-semibold text-amber-800 underline"
                  >
                    Ripristina testo
                  </button>
                </div>
                <textarea
                  value={msgCompleanno}
                  rows={3}
                  onChange={(e) => setMsgCompleanno(e.target.value)}
                  className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </div>

              <div className="bg-white border border-amber-200/80 rounded-xl p-3.5 space-y-2.5 text-slate-900">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black text-slate-800">🎁 Regalo per &laquo;Crea Buono&raquo;</p>
                  <a href="/dashboard/impostazioni" className="text-[11px] font-semibold text-indigo-600 hover:underline">
                    Regole auto →
                  </a>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "PERCENTUALE", label: "Sconto %" },
                      { id: "IMPORTO", label: "Buono €" },
                      { id: "SERVIZIO", label: "Omaggio" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTipoRegaloRapido(t.id)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        tipoRegaloRapido === t.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                {tipoRegaloRapido === "PERCENTUALE" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={valorePercRapido}
                      onChange={(e) => setValorePercRapido(Math.max(1, Math.min(100, Number(e.target.value) || 10)))}
                      className="w-24 rounded-lg border border-slate-200 bg-white text-slate-900 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <span className="text-xs text-slate-600 font-semibold">% di sconto</span>
                  </div>
                )}
                {tipoRegaloRapido === "IMPORTO" && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      step="1"
                      value={valoreEuroRapido}
                      onChange={(e) => setValoreEuroRapido(Math.max(1, Number(e.target.value) || 10))}
                      className="w-24 rounded-lg border border-slate-200 bg-white text-slate-900 px-2.5 py-1.5 text-sm font-bold"
                    />
                    <span className="text-xs text-slate-600 font-semibold">€ di buono regalo</span>
                  </div>
                )}
                {tipoRegaloRapido === "SERVIZIO" && (
                  <input
                    value={servizioRapido}
                    maxLength={60}
                    onChange={(e) => setServizioRapido(e.target.value)}
                    placeholder="Es. Omaggio speciale"
                    className="w-full rounded-lg border border-slate-200 bg-white text-slate-900 px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>
            </div>
          </div>

          {carico ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              Caricamento compleanni in corso…
            </div>
          ) : compleanniFiltrati.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2 text-slate-900">
              <p className="text-3xl">🎂</p>
              <p className="font-bold text-slate-800 text-sm">
                Nessun compleanno nei prossimi {finestraGiorni} giorni con i filtri attuali.
              </p>
              <p className="text-xs text-slate-500">
                Prova ad allargare a 60 giorni oppure registra la data di nascita nelle schede clienti!
              </p>
            </div>
          ) : (
            <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {compleanniFiltrati.map((c) => {
                const keySent = `bday_${c.id}_${c.annoCompleanno}`;
                const giaInviato = Boolean(contattati[keySent]);
                const testoPronto = testoCompleannoPerCliente(c);
                return (
                  <div key={c.id} className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                            c.giorniMancanti === 0
                              ? "bg-amber-400 text-slate-950 animate-pulse"
                              : c.giorniMancanti <= 3
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {c.giorniMancanti === 0
                            ? `🎉 OGGI (${c.giornoMese})!`
                            : c.giorniMancanti === 1
                              ? `🎂 Domani (${c.giornoMese})`
                              : `Tra ${c.giorniMancanti} gg · ${c.giornoMese}`}
                        </span>
                        <a href={`/dashboard/clienti/${c.id}`} className="font-bold text-slate-900 hover:text-indigo-600 text-sm sm:text-base">
                          {c.nome}
                        </a>
                        {!c.consensoMarketing && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            Senza consenso promo
                          </span>
                        )}
                        {giaInviato && (
                          <button
                            type="button"
                            onClick={() => segnaContattato(keySent, false)}
                            title="Clicca per togliere il segno di inviato"
                            className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold"
                          >
                            ✓ Già inviato
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        {c.telefono && <span>📞 {c.telefono}</span>}
                        {c.email && <span>✉️ {c.email}</span>}
                        <span>🏅 {c.punti} pt</span>
                        {c.buono ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                            🎁 {c.buono.etichetta} ({c.buono.codice})
                            {c.buono.tokenPubblico && (
                              <a
                                href={`/buono/${c.buono.tokenPubblico}`}
                                target="_blank"
                                rel="noreferrer"
                                className="underline text-[11px]"
                              >
                                apri
                              </a>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">Nessun buono emesso</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!c.buono && (
                        <button
                          type="button"
                          disabled={creazioneBuonoId === c.id}
                          onClick={() => creaBuonoRapido(c)}
                          className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-950 transition disabled:opacity-60"
                        >
                          {creazioneBuonoId === c.id ? "Creazione…" : "🎁 Crea Buono"}
                        </button>
                      )}

                      {c.waNumero ? (
                        <button
                          type="button"
                          onClick={() => apriWhatsApp(c.waNumero, testoPronto, keySent)}
                          className="px-3.5 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition"
                        >
                          📲 Auguri WhatsApp
                        </button>
                      ) : (
                        <span className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-semibold bg-slate-100 text-slate-400">
                          No cellulare WA
                        </span>
                      )}

                      {c.email && (
                        <button
                          type="button"
                          onClick={() => apriEmail(c.email!, `Tanti auguri da ${nomeAttivita}! 🎂`, testoPronto, keySent)}
                          className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
                        >
                          ✉️ Email
                        </button>
                      )}

                      <a
                        href={`/dashboard/clienti/${c.id}`}
                        className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold text-indigo-600 hover:bg-indigo-50"
                      >
                        Scheda →
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SCHEDA 2: QUASI A PREMIO ==================== */}
      {scheda === "PREMI" && (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
            <h2 className="font-black text-sm sm:text-base text-emerald-950">
              🎯 Clienti vicini a un Premio Fedeltà (o già pronti a riscattarlo)
            </h2>
            <p className="text-xs text-emerald-800 mt-0.5">
              Un piccolo promemoria su WhatsApp con il link diretto alla loro Tessera Punti è uno dei modi più efficaci per far tornare subito un cliente!
            </p>
          </div>

          {!dati?.fedeltaAttiva ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2 text-slate-900">
              <p className="font-bold text-slate-800 text-sm">La Raccolta Punti è disattivata nelle Impostazioni.</p>
              <a href="/dashboard/impostazioni" className="inline-block text-xs font-bold text-indigo-600 underline">
                Attivala in Impostazioni →
              </a>
            </div>
          ) : quasiPremioFiltrati.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Nessun cliente è ancora in prossimità della soglia premi con i filtri attuali.
            </div>
          ) : (
            <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {quasiPremioFiltrati.map((c) => {
                const keySent = `rew_${c.id}_${c.puntiRichiesti}`;
                const giaInviato = Boolean(contattati[keySent]);
                const perc = Math.min(100, Math.round((c.punti / Math.max(1, c.puntiRichiesti)) * 100));
                const msg = testoPremioPerCliente(c);
                return (
                  <div key={c.id} className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70">
                    <div className="space-y-1.5 flex-1 max-w-xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <a href={`/dashboard/clienti/${c.id}`} className="font-bold text-slate-900 hover:text-indigo-600 text-sm sm:text-base">
                          {c.nome}
                        </a>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                            c.puntiMancanti === 0 ? "bg-emerald-100 text-emerald-800" : "bg-indigo-50 text-indigo-800"
                          }`}
                        >
                          {c.puntiMancanti === 0
                            ? `🎉 Premio sbloccato: ${c.premioNome}`
                            : `Mancano ${c.puntiMancanti} pt per ${c.premioNome}`}
                        </span>
                        {giaInviato && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            ✓ Avvisato
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${perc}%` }} />
                        </div>
                        <span className="text-xs font-bold text-slate-700 shrink-0">
                          {c.punti} / {c.puntiRichiesti} pt
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {c.waNumero ? (
                        <button
                          type="button"
                          onClick={() => apriWhatsApp(c.waNumero, msg, keySent)}
                          className="px-3.5 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          📲 Invia saldo & tessera
                        </button>
                      ) : (
                        <span className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs bg-slate-100 text-slate-400">No cellulare WA</span>
                      )}
                      <a href={`/dashboard/clienti/${c.id}`} className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold text-indigo-600 hover:bg-indigo-50">
                        Scheda →
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SCHEDA 3: INATTIVI 45+ GIORNI ==================== */}
      {scheda === "INATTIVI" && (
        <div className="space-y-4">
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2.5 text-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm sm:text-base text-rose-950">💤 Messaggio &laquo;Ti aspettiamo!&raquo; (Clienti assenti da 45+ giorni)</h2>
              <button
                type="button"
                onClick={() => setMsgInattivi(testiBase.inattivi)}
                className="text-[11px] font-semibold text-rose-800 underline"
              >
                Ripristina testo
              </button>
            </div>
            <textarea
              value={msgInattivi}
              rows={2}
              onChange={(e) => setMsgInattivi(e.target.value)}
              className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          {inattiviFiltrati.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Ottimo! Nessun cliente abituale risulta assente da oltre 45 giorni con i filtri attuali.
            </div>
          ) : (
            <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {inattiviFiltrati.map((c) => {
                const keySent = `ina_${c.id}`;
                const giaInviato = Boolean(contattati[keySent]);
                const msg = compilaTesto(msgInattivi, { nome: primoNome(c.nome), attivita: nomeAttivita });
                return (
                  <div key={c.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <a href={`/dashboard/clienti/${c.id}`} className="font-bold text-slate-900 hover:text-indigo-600 text-sm sm:text-base">
                          {c.nome}
                        </a>
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                          Manca da {c.giorniAssenza} giorni
                        </span>
                        {!c.consensoMarketing && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            Senza consenso promo
                          </span>
                        )}
                        {giaInviato && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            ✓ Contattato
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {c.telefono ? `📞 ${c.telefono} · ` : ""}Storico: {c.visite} {testiBase.etichettaVisite} · {c.punti} punti
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {c.waNumero ? (
                        <button
                          type="button"
                          onClick={() => apriWhatsApp(c.waNumero, msg, keySent)}
                          className="px-3.5 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          📲 Scrivigli su WhatsApp
                        </button>
                      ) : (
                        <span className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs bg-slate-100 text-slate-400">No cellulare WA</span>
                      )}
                      {c.email && (
                        <button
                          type="button"
                          onClick={() => apriEmail(c.email!, `Ti aspettiamo da ${nomeAttivita}!`, msg, keySent)}
                          className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
                        >
                          ✉️ Email
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SCHEDA 4: VIP & PROMO LIBERA ==================== */}
      {scheda === "VIP" && (
        <div className="space-y-4">
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 space-y-2.5 text-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-sm sm:text-base text-indigo-950">
                  👑 Invito Promo & Novità ai tuoi Clienti Migliori
                </h2>
                <p className="text-xs text-indigo-800">
                  Suggerimento: crea la locandina nello <a href="/dashboard/marketing/studio" className="underline font-bold">Studio Grafico AI</a>, incolla qui sotto la didascalia (usando <code className="bg-white/80 px-1 rounded">{"{nome}"}</code>) e inviala ai tuoi clienti affezionati allegando l&apos;immagine!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMsgVip(testiBase.vip)}
                className="text-[11px] font-semibold text-indigo-800 underline"
              >
                Ripristina testo
              </button>
            </div>
            <textarea
              value={msgVip}
              rows={3}
              onChange={(e) => setMsgVip(e.target.value)}
              className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>

          {vipFiltrati.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Nessun cliente abituale/VIP trovato con i filtri attuali.
            </div>
          ) : (
            <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {vipFiltrati.map((c) => {
                const keySent = `vip_${c.id}`;
                const giaInviato = Boolean(contattati[keySent]);
                const msg = compilaTesto(msgVip, { nome: primoNome(c.nome), attivita: nomeAttivita });
                return (
                  <div key={c.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {c.isVip && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black">
                            ★ VIP
                          </span>
                        )}
                        <a href={`/dashboard/clienti/${c.id}`} className="font-bold text-slate-900 hover:text-indigo-600 text-sm sm:text-base">
                          {c.nome}
                        </a>
                        {!c.consensoMarketing && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            Senza consenso promo
                          </span>
                        )}
                        {giaInviato && (
                          <button
                            type="button"
                            onClick={() => segnaContattato(keySent, false)}
                            className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold"
                          >
                            ✓ Inviato
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {c.telefono ? `📞 ${c.telefono} · ` : ""}{c.visite} {testiBase.etichettaVisite} · {c.punti} punti fedeltà
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {c.waNumero ? (
                        <button
                          type="button"
                          onClick={() => apriWhatsApp(c.waNumero, msg, keySent)}
                          className="px-3.5 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          📲 Invia su WhatsApp
                        </button>
                      ) : (
                        <span className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs bg-slate-100 text-slate-400">No cellulare WA</span>
                      )}
                      {c.email && (
                        <button
                          type="button"
                          onClick={() => apriEmail(c.email!, `Novità speciale da ${nomeAttivita}`, msg, keySent)}
                          className="px-3 py-2.5 sm:py-2 min-h-[40px] sm:min-h-0 rounded-xl text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700"
                        >
                          ✉️ Email
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

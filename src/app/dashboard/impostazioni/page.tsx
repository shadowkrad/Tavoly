"use client";

import { useTenantConfig } from "@/components/providers/TenantConfigProvider";
import { TAAAAC_ADDONS } from "@/lib/taaaac-client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Settings,
  Clock,
  Users,
  UtensilsCrossed,
  Mail,
  Palette,
  Save,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  QrCode,
  MapPin,
  Phone,
  Smartphone,
  ChevronRight,
  ChevronDown,
  ChefHat,
  Tv,
  ShoppingBag,
  Globe,
  Share2,
  MessageCircle,
  Star,
  RefreshCw,
  Sparkles,
  Printer,
} from "lucide-react";
import EmailSettingsCard from "@/components/dashboard/EmailSettingsCard";
import RegisteredDevicesCard from "@/components/dashboard/RegisteredDevicesCard";
import CollaboratoriCard from "@/components/dashboard/CollaboratoriCard";
import ThermalPrinterSettingsCard from "@/components/dashboard/ThermalPrinterSettingsCard";
import { toggleKdsSettingAction } from "@/app/actions";
import { TakeawaySettings, DEFAULT_TAKEAWAY_SETTINGS } from "@/lib/takeaway-rules";
import ShowcaseVisualStudio from "@/components/dashboard/showcase/ShowcaseVisualStudio";
import TelegramHubCard, { TelegramHubData, TelegramPrefsData } from "@/components/dashboard/TelegramHubCard";
import FidelitySettingsPanel, { FidelitySettingsData } from "@/components/dashboard/FidelitySettingsPanel";
import OrariSettimanaliPanel from "@/components/dashboard/OrariSettimanaliPanel";
import { OrariSettimanaliConfig, GIORNI_SETTIMANA_DEFAULT } from "@/lib/orari-settimanali";
import EditorCartaGrafica from "@/components/carta-grafica/EditorCartaGrafica";
import { Send, Award, CreditCard } from "lucide-react";

type SettingsTab = "ristorante" | "turni" | "email" | "whatsapp" | "telegram" | "fidelity" | "cucina" | "asporto" | "stampante" | "dispositivi" | "aspetto" | "carta-grafica";

interface TabItem {
  id: SettingsTab;
  label: string;
  shortLabel: string;
  iconComponent: React.ElementType;
  shortDescription: string;
  description: string;
}

const TABS: TabItem[] = [
  {
    id: "ristorante",
    label: "Il ristorante",
    shortLabel: "Ristorante",
    iconComponent: UtensilsCrossed,
    shortDescription: "Nome, indirizzo e contatti",
    description: "Anagrafica locale, P.IVA, recapiti e indirizzo per i clienti",
  },
  {
    id: "turni",
    label: "Turni e coperti",
    shortLabel: "Turni",
    iconComponent: Clock,
    shortDescription: "Pranzo, cena e tolleranza",
    description: "Orari di servizio pranzo/cena, capienza sale e tolleranza ritardo",
  },
  {
    id: "email",
    label: "Email",
    shortLabel: "Email",
    iconComponent: Mail,
    shortDescription: "Conferme ai clienti",
    description: "Canale email Taaaac Mail Engine e conferme prenotazione tavolo",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    shortLabel: "WhatsApp",
    iconComponent: MessageSquare,
    shortDescription: "Notifiche comande e tavoli",
    description: "Notifiche automatiche WhatsApp di conferma tavolo e stato comande",
  },
  {
    id: "telegram",
    label: "Telegram",
    shortLabel: "Telegram",
    iconComponent: Send,
    shortDescription: "Avvisi allo staff",
    description: "Notifiche comande staff su gruppo Telegram e One-Tap Connect clienti a zero crediti",
  },
  {
    id: "fidelity",
    label: "Fedeltà e punti",
    shortLabel: "Punti",
    iconComponent: Award,
    shortDescription: "Raccolta punti e premi",
    description: "Fidelizzazione clienti con numero di telefono, accredito punti e catalogo premi",
  },
  {
    id: "cucina",
    label: "Schermo cucina",
    shortLabel: "Cucina",
    iconComponent: ChefHat,
    shortDescription: "Comande in cucina",
    description: "Attiva lo schermo della cucina e le comande",
  },
  {
    id: "asporto",
    label: "Asporto",
    shortLabel: "Asporto",
    iconComponent: ShoppingBag,
    shortDescription: "Regole ritiro e capienza",
    description: "Abilitazione asporto, fasce orarie di ritiro, tempo di preparazione e max comande per slot",
  },
  {
    id: "stampante",
    label: "Stampante comande",
    shortLabel: "Stampante",
    iconComponent: Printer,
    shortDescription: "Comande su carta",
    description: "Configurazione stampante termica di rete (porta TCP 9100) per emissione scontrini comanda",
  },
  {
    id: "dispositivi",
    label: "Dispositivi",
    shortLabel: "Dispositivi",
    iconComponent: Smartphone,
    shortDescription: "Telefoni e tablet collegati",
    description: "Accesso biometrico FaceID/PIN e revoca/disconnessione palmari da remoto",
  },
  {
    id: "aspetto",
    label: "Aspetto",
    shortLabel: "Aspetto",
    iconComponent: Palette,
    shortDescription: "Logo, foto e colori",
    description: "Visual Showcase Customizer per editare in tempo reale testi, foto sala, cover hero e colori della vetrina",
  },
  {
    id: "carta-grafica",
    label: "Biglietti e buoni",
    shortLabel: "Biglietti",
    iconComponent: CreditCard,
    shortDescription: "Grafica buoni e biglietto da visita",
    description: "Editor visivo per buoni regalo e biglietti da visita fronte/retro con sfondo personalizzato",
  },
];

// Le sezioni delle impostazioni sono raccolte in pochi gruppi: meno voci, tutto più vicino
interface GruppoImpostazioni {
  id: string;
  label: string;
  shortDescription: string;
  iconComponent: React.ElementType;
  tabs: SettingsTab[];
}

const GRUPPI_BASE: { id: string; label: string; shortDescription: string; tabs: SettingsTab[] }[] = [
  { id: "attivita", label: "Attività", shortDescription: "Sede, orari, turni e coperti", tabs: ["ristorante", "turni"] },
  { id: "notifiche", label: "Notifiche", shortDescription: "Email, WhatsApp e Telegram", tabs: ["email", "whatsapp", "telegram"] },
  { id: "cucina", label: "Cucina e asporto", shortDescription: "Schermo cucina, asporto, stampante", tabs: ["cucina", "asporto", "stampante"] },
  { id: "fidelity", label: "Fedeltà e buoni", shortDescription: "Punti, buoni e biglietti", tabs: ["fidelity", "carta-grafica"] },
  { id: "aspetto", label: "Aspetto", shortDescription: "Logo, colori e vetrina", tabs: ["aspetto"] },
  { id: "dispositivi", label: "Dispositivi", shortDescription: "Palmari e accessi", tabs: ["dispositivi"] },
];

// Fidelity e buoni compaiono solo se almeno una di queste espansioni e' attiva dal Portale; altrimenti
// l'editor dei biglietti da visita resta sotto "Aspetto".
function costruisciGruppi(isAddonActive: (id: any) => boolean): GruppoImpostazioni[] {
  const loyalty = isAddonActive(TAAAAC_ADDONS.LOYALTY_CARD);
  const buoni = isAddonActive(TAAAAC_ADDONS.GIFT_CARDS);
  const fidelityAttivo = loyalty || buoni;
  const risultato: GruppoImpostazioni[] = [];
  for (const g of GRUPPI_BASE) {
    let tabs = [...g.tabs];
    let label = g.label;
    if (g.id === "fidelity") {
      if (!fidelityAttivo) continue;
      tabs = tabs.filter((t) => (t === "fidelity" ? loyalty : true));
      label = loyalty && buoni ? "Fedeltà e buoni" : loyalty ? "Fedeltà" : "Buoni e biglietti";
    }
    if (g.id === "aspetto" && !fidelityAttivo) tabs.push("carta-grafica");
    const prima = TABS.find((t) => t.id === tabs[0]);
    risultato.push({
      id: g.id,
      label,
      shortDescription: g.shortDescription,
      iconComponent: prima?.iconComponent || Settings,
      tabs,
    });
  }
  return risultato;
}

interface NumberStepperProps {
  value: number | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (val: number | string) => void;
}

function NumberStepper({
  value,
  min = 0,
  max = 999,
  step = 1,
  unit,
  onChange,
}: NumberStepperProps) {
  const numVal = typeof value === "number" ? value : parseInt(String(value), 10) || min;

  const handleDec = () => {
    const next = Math.max(min, numVal - step);
    onChange(next);
  };

  const handleInc = () => {
    const next = Math.min(max, numVal + step);
    onChange(next);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === "") {
      onChange("");
      return;
    }
    const clean = raw.replace(/\D/g, "");
    if (clean === "") {
      onChange("");
      return;
    }
    const parsed = parseInt(clean, 10);
    if (!isNaN(parsed)) {
      onChange(Math.max(min, Math.min(max, parsed)));
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={handleDec}
          disabled={numVal <= min}
          className="w-9 h-9 flex items-center justify-center bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-700 font-bold text-base disabled:opacity-40 disabled:cursor-not-allowed select-none transition"
          aria-label="Diminuisci"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={handleChange}
          className="w-14 text-center font-mono font-bold text-slate-900 text-sm border-x border-slate-200 py-1.5 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleInc}
          disabled={numVal >= max}
          className="w-9 h-9 flex items-center justify-center bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-700 font-bold text-base disabled:opacity-40 disabled:cursor-not-allowed select-none transition"
          aria-label="Aumenta"
        >
          +
        </button>
      </div>
      {unit && <span className="text-xs text-slate-500 font-medium select-none">{unit}</span>}
    </div>
  );
}

export default function TavolyImpostazioniPage() {
  const { isAddonActive } = useTenantConfig();
  const gruppi = costruisciGruppi(isAddonActive);
  const [activeGroup, setActiveGroup] = useState<string>("attivita");
  const gruppoAttivo = gruppi.find((g) => g.id === activeGroup) || gruppi[0];
  // dentro un gruppo si vede una sezione alla volta: scegli con i tasti in alto
  const [sezioneScelta, setSezioneScelta] = useState<string>("");
  const sezioneAttiva = gruppoAttivo.tabs.includes(sezioneScelta as SettingsTab) ? sezioneScelta : gruppoAttivo.tabs[0];
  const inGruppo = (t: SettingsTab) => sezioneAttiva === t;
  const titoloSezione = (_t: SettingsTab) => null;
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [kdsSaving, setKdsSaving] = useState(false);
  const [kdsSavedNotice, setKdsSavedNotice] = useState(false);

  // Takeaway Rules State
  const [takeaway, setTakeaway] = useState<TakeawaySettings>(DEFAULT_TAKEAWAY_SETTINGS);
  const [takeawaySaving, setTakeawaySaving] = useState(false);
  const [takeawaySavedNotice, setTakeawaySavedNotice] = useState(false);
  // Telegram & Fidelity State
  const [telegramHub, setTelegramHub] = useState<TelegramHubData | null>(null);
  const [telegramPrefs, setTelegramPrefs] = useState<TelegramPrefsData>({
    prenotazioni: true,
    comande: true,
    asporto: true,
    compleanni: true,
    cancellazioni: true,
    buoniPremi: true,
    festivita: true,
  });

  const [fidelitySettings, setFidelitySettings] = useState<FidelitySettingsData>({
    enabled: false,
    pointsPerEuro: 1,
    welcomeBonusPoints: 10,
    minPointsToRedeem: 50,
    rewards: [],
  });

  const handleToggleTakeaway = async (newVal: boolean) => {
    setTakeaway((prev) => ({ ...prev, enabled: newVal }));
    setTakeawaySaving(true);
    try {
      const { toggleTakeawayEnabledAction } = await import("@/app/actions");
      await toggleTakeawayEnabledAction(newVal);
      setTakeawaySavedNotice(true);
      setTimeout(() => setTakeawaySavedNotice(false), 3000);
    } catch (err) {
      console.error("Errore salvataggio rapido Asporto:", err);
    } finally {
      setTakeawaySaving(false);
    }
  };

  const handleSaveTakeawaySettings = async () => {
    setTakeawaySaving(true);
    try {
      const { saveTakeawaySettingsAction } = await import("@/app/actions");
      await saveTakeawaySettingsAction(takeaway);
      setTakeawaySavedNotice(true);
      setTimeout(() => setTakeawaySavedNotice(false), 3000);
      setFeedback({ type: "success", text: "Regole e orari asporto salvati con successo!" });
    } catch (err) {
      console.error("Errore salvataggio impostazioni Asporto:", err);
      setFeedback({ type: "error", text: "Errore durante il salvataggio dell'asporto." });
    } finally {
      setTakeawaySaving(false);
    }
  };

  const handleToggleKds = async (newVal: boolean) => {
    setForm((prev) => ({ ...prev, kdsEnabled: newVal }));
    if (typeof document !== "undefined") {
      document.cookie = `kds_enabled=${newVal ? "true" : "false"}; path=/; max-age=31536000; SameSite=Lax`;
    }
    setKdsSaving(true);
    try {
      await toggleKdsSettingAction(newVal);
      setKdsSavedNotice(true);
      setTimeout(() => setKdsSavedNotice(false), 3000);
    } catch (err) {
      console.error("Errore salvataggio rapido KDS:", err);
    } finally {
      setKdsSaving(false);
    }
  };

  // Form State
  const [form, setForm] = useState({
    nomeRistorante: "Osteria dei Tavoli",
    indirizzo: "Piazza Grande, 12 - 52100 Arezzo (AR)",
    descrizione: "",
    telefono: "+39 0575 654321",
    email: "prenotazioni@osteriatavoli.it",
    hoursWeekday: "Martedì - Venerdì: 11:00 - 15:00 / 17:00 - 23:00",
    hoursWeekend: "Sabato e Domenica: 16:00 - 23:00",
    hoursNote: "Lunedì Chiuso",
    copertiInterni: "45",
    copertiDehors: "30",
    copertiVeranda: "20",
    pranzoInizio: "12:30",
    pranzoFine: "15:00",
    fasciaPranzo: "12:30 - 15:00",
    cenaPrimoTurno: "19:30 - 22:00",
    cenaSecondoTurno: "", // Opzionale per locali a turno unico
    tolleranzaRitardoMinuti: "15",
    whatsappAbilitato: true,
    colorePrimario: "#064e3b",
    coloreAccento: "#059669",
    logoUrl: "",
    faviconUrl: "",
    menuShowImages: true,
    kdsEnabled: false,
    orariSettimanaliConfig: undefined as OrariSettimanaliConfig | undefined,
  });

  // Brand Assets State & Refs
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActiveLogo, setDragActiveLogo] = useState(false);
  const [dragActiveFavicon, setDragActiveFavicon] = useState(false);
  const [imageProcessing, setImageProcessing] = useState<string | null>(null);

  // Omnichannel State
  const [channelStatus, setChannelStatus] = useState<any>(null);
  const [syncingOmnichannel, setSyncingOmnichannel] = useState(false);

  const handleSyncOmnichannel = async () => {
    setSyncingOmnichannel(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sync/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Gli orari inviati ai canali sono sempre quelli ufficiali dell'attivita' (scelti dal server)
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Errore sincronizzazione con i canali");
      }

      setFeedback({
        type: "success",
        text: "🚀 Orari e turni sincronizzati con successo su Google Maps, Meta e WhatsApp!",
      });
      const st = await fetch("/api/sync/channels").then((r) => r.json()).catch(() => null);
      if (st) setChannelStatus(st);
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Errore durante la sincronizzazione" });
    } finally {
      setSyncingOmnichannel(false);
    }
  };

  useEffect(() => {
    fetch("/api/sync/channels")
      .then((r) => r.json())
      .then((st) => setChannelStatus(st))
      .catch(() => {});

    let cookieKds: boolean | null = null;
    if (typeof document !== "undefined") {
      const match = document.cookie.match(/(?:^|;\s*)kds_enabled=([^;]*)/);
      if (match) {
        cookieKds = match[1] === "true";
      }
    }
    if (cookieKds !== null) {
      setForm((f) => ({ ...f, kdsEnabled: cookieKds! }));
    }

    fetch("/api/impostazioni")
      .then((r) => r.json())
      .then((data) => {
        if (data && !data.error) {
          if (data.telegramHub) setTelegramHub(data.telegramHub);
          if (data.telegramPrefs) setTelegramPrefs(data.telegramPrefs);
          if (data.fidelitySettings) setFidelitySettings(data.fidelitySettings);
          if (data.takeawaySettings) {
            setTakeaway(data.takeawaySettings);
          }
          setForm((f) => {
            const resolvedKds = cookieKds !== null ? cookieKds : Boolean(data.kdsEnabled);
            return {
              ...f,
              nomeRistorante: data.nomeRistorante || f.nomeRistorante,
              logoUrl: data.logoUrl || "",
              faviconUrl: data.faviconUrl || "",
              colorePrimario: data.colorePrimario || f.colorePrimario,
              coloreAccento: data.coloreAccento || f.coloreAccento,
              email: data.email || f.email,
              telefono: data.telefono || f.telefono,
              indirizzo: data.indirizzo || f.indirizzo,
              descrizione: data.descrizione !== undefined ? data.descrizione : f.descrizione,
              hoursWeekday: data.hoursWeekday !== undefined ? data.hoursWeekday : f.hoursWeekday,
              hoursWeekend: data.hoursWeekend !== undefined ? data.hoursWeekend : f.hoursWeekend,
              hoursNote: data.hoursNote !== undefined ? data.hoursNote : f.hoursNote,
              orariSettimanaliConfig: data.orariSettimanaliConfig || f.orariSettimanaliConfig,
              menuShowImages: data.menuShowImages !== undefined ? Boolean(data.menuShowImages) : f.menuShowImages,
              kdsEnabled: resolvedKds,
              whatsappAbilitato: data.whatsappAbilitato !== undefined ? Boolean(data.whatsappAbilitato) : f.whatsappAbilitato,
              copertiInterni: data.copertiInterni || f.copertiInterni,
              copertiDehors: data.copertiDehors || f.copertiDehors,
              copertiVeranda: data.copertiVeranda || f.copertiVeranda,
              cenaPrimoTurno: data.cenaPrimoTurno || f.cenaPrimoTurno,
              cenaSecondoTurno: data.cenaSecondoTurno !== undefined ? data.cenaSecondoTurno : f.cenaSecondoTurno,
              fasciaPranzo: data.fasciaPranzo !== undefined ? data.fasciaPranzo : f.fasciaPranzo,
              tolleranzaRitardoMinuti: data.tolleranzaRitardoMinuti || f.tolleranzaRitardoMinuti,
            };
          });
        }
      })
      .catch((err) => console.error("Errore caricamento impostazioni:", err));
  }, []);

  const processImageFile = (
    file: File,
    maxSize: number,
    format: "image/webp" | "image/png",
    callback: (dataUrl: string) => void
  ) => {
    if (!file.type.startsWith("image/")) {
      setFeedback({ type: "error", text: "Il file selezionato non è un'immagine valida." });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setFeedback({ type: "error", text: "L'immagine supera gli 8MB. Seleziona un file più leggero." });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL(format, format === "image/webp" ? 0.9 : undefined);
        callback(dataUrl);
      };
      img.onerror = () => {
        setFeedback({ type: "error", text: "Impossibile elaborare l'immagine caricata." });
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      if (typeof document !== "undefined") {
        document.cookie = `kds_enabled=${form.kdsEnabled ? "true" : "false"}; path=/; max-age=31536000; SameSite=Lax`;
      }
      const res = await fetch("/api/impostazioni", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Dati dell'attivita' e orari ufficiali (colori e logo si gestiscono solo in Aspetto & Brand)
          nomeRistorante: form.nomeRistorante,
          email: form.email,
          telefono: form.telefono,
          indirizzo: form.indirizzo,
          descrizione: form.descrizione,
          orariSettimanaliConfig: form.orariSettimanaliConfig,
          menuShowImages: form.menuShowImages,
          kdsEnabled: form.kdsEnabled,
          whatsappAbilitato: form.whatsappAbilitato,
          copertiInterni: form.copertiInterni,
          copertiDehors: form.copertiDehors,
          copertiVeranda: form.copertiVeranda,
          cenaPrimoTurno: form.cenaPrimoTurno,
          cenaSecondoTurno: form.cenaSecondoTurno,
          fasciaPranzo: form.fasciaPranzo,
          tolleranzaRitardoMinuti: form.tolleranzaRitardoMinuti,
          takeawaySettings: takeaway,
          fidelitySettings,
        }),
      });

      if (res.ok) {
        setFeedback({ type: "success", text: "Impostazioni del ristorante salvate con successo!" });
      } else {
        setFeedback({ type: "error", text: "Errore durante il salvataggio." });
      }
    } catch {
      setFeedback({ type: "error", text: "Errore durante il salvataggio." });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const ActiveIcon = gruppoAttivo.iconComponent;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-40 md:pb-28 lg:pb-12">
      {/* Intestazione Principale */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Settings className="w-7 h-7 text-emerald-600" />
            Impostazioni
          </h1>
        </div>

        {!gruppoAttivo.tabs.every((t) => t === "aspetto") && (
          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="hidden lg:inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-sm rounded-xl shadow-xs shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Salvataggio...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Salva Modifiche</span>
              </>
            )}
          </button>
        )}
      </div>

      {!gruppoAttivo.tabs.every((t) => t === "aspetto") && (
        <div className="lg:hidden fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-0 z-[45] p-3 bg-white/95 border-t border-slate-200">
          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 text-white font-semibold text-sm rounded-xl disabled:opacity-60"
          >
            {saving ? "Salvataggio..." : "Salva modifiche"}
          </button>
        </div>
      )}

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between shadow-xs ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* LAYOUT A 2 COLONNE: NAVIGAZIONE VERTICALE A SINISTRA + CONTENUTI A DESTRA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNA SINISTRA: MENU SEZIONI IMPOSTAZIONI */}
        <aside className="lg:col-span-4 xl:col-span-3 sticky top-14 lg:top-6 z-30 space-y-3">
          {/* Selettore Dropdown Compatto per Mobile (< lg) */}
          <div className="lg:hidden bg-white border border-slate-200/90 rounded-2xl p-2.5 shadow-sm">
            <label htmlFor="settings-tab-select" className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Sezione Attiva
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-emerald-600">
                <ActiveIcon className="w-4 h-4" />
              </div>
              <select
                id="settings-tab-select"
                value={gruppoAttivo.id}
                onChange={(e) => setActiveGroup(e.target.value)}
                className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none cursor-pointer"
              >
                {gruppi.map((tab) => (
                  <option key={tab.id} value={tab.id} className="bg-white text-slate-800 py-1">
                    {tab.label} — {tab.shortDescription}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Barra di Navigazione Verticale Completa per Desktop (>= lg) */}
          <div className="hidden lg:block bg-white border border-slate-200/90 rounded-2xl p-2 sm:p-2.5 shadow-xs">
            <div className="px-3 py-2 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Sezioni Impostazioni
              </span>
            </div>

            <nav
              className="flex flex-col gap-1.5 pt-2"
              aria-label="Sezioni Impostazioni Tavoly"
            >
              {gruppi.map((tab) => {
                const isActive = gruppoAttivo.id === tab.id;
                const IconComp = tab.iconComponent;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveGroup(tab.id)}
                    className={`group flex items-center justify-between w-full p-2.5 sm:p-3 rounded-xl text-left transition-all cursor-pointer ${
                      isActive
                        ? "bg-emerald-50 text-emerald-950 font-semibold border border-emerald-200/80 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 pr-1">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? "bg-emerald-600 text-white shadow-xs shadow-emerald-600/30"
                            : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"
                        }`}
                      >
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold truncate flex items-center gap-1.5">
                          <span>{tab.label}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-normal truncate">
                          {tab.shortDescription}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isActive
                          ? "text-emerald-600 translate-x-0.5"
                          : "text-slate-300 opacity-0 group-hover:opacity-100"
                      }`}
                    />
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* COLONNA DESTRA: PANNELLO CONTENUTI */}
        <main className="lg:col-span-8 xl:col-span-9 space-y-4 sm:space-y-6 min-w-0">
          {gruppoAttivo.tabs.length > 1 && (
            <div className="grid grid-flow-col auto-cols-fr gap-1.5 sm:gap-2">
              {gruppoAttivo.tabs.map((t) => {
                const on = sezioneAttiva === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSezioneScelta(t)}
                    className={`h-11 px-1 rounded-xl border text-xs sm:text-sm font-semibold min-w-0 truncate cursor-pointer ${
                      on ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {TABS.find((x) => x.id === t)?.shortLabel}
                  </button>
                );
              })}
            </div>
          )}

      {/* CONTENUTO SCHEDE */}

      {/* TAB 1: RISTORANTE & SEDE */}
      {inGruppo("ristorante") && titoloSezione("ristorante")}
      {inGruppo("ristorante") && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nome Ristorante / Insegna</label>
              <input
                type="text"
                value={form.nomeRistorante}
                onChange={(e) => setForm({ ...form, nomeRistorante: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Indirizzo Locale</label>
              <input
                type="text"
                value={form.indirizzo}
                onChange={(e) => setForm({ ...form, indirizzo: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telefono Ristorante (Prenotazioni)</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Pubblica Locale</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Descrizione dell&apos;attività</label>
            <textarea
              rows={4}
              value={form.descrizione}
              onChange={(e) => setForm({ ...form, descrizione: e.target.value })}
              placeholder="Racconta in poche righe chi siete e cosa vi rende speciali"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-hidden resize-none"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Nome, indirizzo, telefono, email, descrizione e orari si modificano solo qui: la vetrina li legge da questa scheda
              (in &quot;Aspetto &amp; Brand&quot; scegli quali mostrare). Colori e logo si gestiscono in &quot;Aspetto &amp; Brand&quot;.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200/80">
            <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
              <strong className="text-slate-700">Orari ufficiali dell&apos;attività:</strong> sono quelli mostrati nella vetrina (fumetto di oggi e piè di pagina)
              e quelli inviati a Google, Facebook e Instagram. I turni di pranzo/cena per le prenotazioni (scheda Turni &amp; Coperti)
              e gli orari di ritiro dell&apos;asporto sono separati e non vengono mai mostrati come orario dell&apos;attività.
            </p>
            <OrariSettimanaliPanel
              initialConfig={form.orariSettimanaliConfig}
              onChange={(newConfig) => {
                setForm((prev) => ({
                  ...prev,
                  orariSettimanaliConfig: newConfig,
                }));
              }}
            />
          </div>
        </div>
      )}

      {/* TAB 2: TURNI & COPERTI */}
      {inGruppo("turni") && titoloSezione("turni")}
      {inGruppo("turni") && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              Capienza Massima Sale
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <label className="block font-semibold text-slate-700 mb-2">Sala Interna</label>
                <NumberStepper
                  value={form.copertiInterni}
                  min={0}
                  max={300}
                  step={5}
                  unit="Coperti"
                  onChange={(val) => setForm({ ...form, copertiInterni: String(val) })}
                />
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <label className="block font-semibold text-slate-700 mb-2">Dehors Estivo</label>
                <NumberStepper
                  value={form.copertiDehors}
                  min={0}
                  max={300}
                  step={5}
                  unit="Coperti"
                  onChange={(val) => setForm({ ...form, copertiDehors: String(val) })}
                />
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <label className="block font-semibold text-slate-700 mb-2">Veranda Panoramica</label>
                <NumberStepper
                  value={form.copertiVeranda}
                  min={0}
                  max={300}
                  step={5}
                  unit="Coperti"
                  onChange={(val) => setForm({ ...form, copertiVeranda: String(val) })}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Fasce Orarie e Turni di Servizio
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="font-bold text-slate-800 block text-xs uppercase tracking-wide">Servizio Cena</span>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-600 block">Primo Turno:</span>
                      <span className="text-[10px] text-slate-400 font-normal">Orario di inizio o primo slot</span>
                    </div>
                    <input
                      type="text"
                      placeholder="19:30 - 22:00"
                      value={form.cenaPrimoTurno}
                      onChange={(e) => setForm({ ...form, cenaPrimoTurno: e.target.value })}
                      className="px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold text-emerald-700 text-xs w-36 text-center"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-600 block">Secondo Turno:</span>
                      <span className="text-[10px] text-slate-400 font-normal">(Opzionale, vuoto per turno unico)</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Opzionale (es. 21:30 - 23:30)"
                      value={form.cenaSecondoTurno}
                      onChange={(e) => setForm({ ...form, cenaSecondoTurno: e.target.value })}
                      className="px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold text-emerald-700 text-xs w-36 text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="font-bold text-slate-800 block text-xs uppercase tracking-wide">Tolleranza & Pranzo</span>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-600">Tolleranza Ritardo:</span>
                    <NumberStepper
                      value={form.tolleranzaRitardoMinuti}
                      min={0}
                      max={60}
                      step={5}
                      unit="minuti"
                      onChange={(val) => setForm({ ...form, tolleranzaRitardoMinuti: String(val) })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-600 block">Fascia Pranzo:</span>
                      <span className="text-[10px] text-slate-400 font-normal">(Lascia vuoto se chiuso a pranzo)</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Es. 12:30 - 15:00 o Chiuso"
                      value={form.fasciaPranzo}
                      onChange={(e) => setForm({ ...form, fasciaPranzo: e.target.value })}
                      className="px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold text-emerald-700 text-xs w-36 text-center"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Hub Sincronizzazione Omnicanale */}
          <div className="pt-4 border-t border-slate-100">
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-emerald-500/30 rounded-2xl p-4 shadow-lg text-white">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      Hub Sincronizzazione Omnicanale
                      <span className="text-[10px] uppercase tracking-wider bg-emerald-500/20 text-emerald-300 font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                        v1.1.0 All'Unisono
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Un solo click aggiorna orari di pranzo e cena su Google Maps, Meta (Facebook & IG) e WhatsApp Business.
                    </p>
                  </div>
                </div>
                {channelStatus?.lastOmnichannelSyncAt && (
                  <div className="text-[11px] text-slate-400">
                    Ultima sinc: <span className="text-slate-200 font-mono">{new Date(channelStatus.lastOmnichannelSyncAt).toLocaleString("it-IT")}</span>
                  </div>
                )}
              </div>

              {/* Canali Connessi */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3">
                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                    <Globe className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">Google Maps</div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${channelStatus?.channels?.google?.enabled ? "bg-emerald-400" : "bg-amber-400"}`} />
                      {channelStatus?.channels?.google?.enabled ? "Collegato" : "Pronto (Core)"}
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <Share2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">Facebook & IG</div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${channelStatus?.channels?.meta?.enabled ? "bg-emerald-400" : "bg-amber-400"}`} />
                      {channelStatus?.channels?.meta?.enabled ? "Collegato" : "Pronto (Core)"}
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <MessageCircle className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">WhatsApp</div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Attivo 1-Click
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Star className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">Review Booster</div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Email 5 Stelle
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={handleSyncOmnichannel}
                  disabled={syncingOmnichannel}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {syncingOmnichannel ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  🚀 Salva e Sincronizza Turni su Google & Canali
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EMAIL & PRENOTAZIONI */}
      {inGruppo("email") && titoloSezione("email")}
      {inGruppo("email") && (
        <div className="space-y-4">
          <EmailSettingsCard />
        </div>
      )}

      {/* TAB 4: WHATSAPP & TAVOLI */}
      {inGruppo("whatsapp") && titoloSezione("whatsapp")}
      {inGruppo("whatsapp") && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="text-sm font-bold text-slate-900">Notifiche Tavolo WhatsApp</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Invia messaggio WhatsApp immediato al cliente alla conferma o modifica della prenotazione del tavolo.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.whatsappAbilitato}
              onChange={(e) => {
                const nextVal = e.target.checked;
                setForm({ ...form, whatsappAbilitato: nextVal });
                fetch("/api/impostazioni", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ whatsappAbilitato: nextVal }),
                }).catch(() => {});
              }}
              className="shrink-0 w-5 h-5 accent-emerald-600 rounded cursor-pointer"
            />
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs text-slate-700 space-y-2">
            <span className="text-emerald-800 font-bold block text-sm">Messaggio Conferma Tavolo:</span>
            <div className="p-3 rounded-lg bg-white font-mono text-[11px] text-slate-800 leading-relaxed border border-emerald-200">
              Gentile &#123;&#123;nome_cliente&#125;&#125;, il tuo tavolo per &#123;&#123;numero_coperti&#125;&#125; persone è confermato per oggi alle ore &#123;&#123;orario&#125;&#125; da Osteria dei Tavoli! Consulta il menù digitale in anteprima: &#123;&#123;link_menu&#125;&#125;
            </div>
          </div>
        </div>
      )}

      {/* TAB TELEGRAM: TELEGRAM HUB & STAFF */}
      {inGruppo("telegram") && titoloSezione("telegram")}
      {inGruppo("telegram") && (
        <div className="space-y-5">
          <TelegramHubCard
            hub={telegramHub}
            prefs={telegramPrefs}
            onTogglePref={(key, nextVal) => {
              const precedenti = telegramPrefs;
              const updated = { ...telegramPrefs, [key]: nextVal };
              setTelegramPrefs(updated);
              const annulla = () => {
                setTelegramPrefs(precedenti);
                setFeedback({ type: "error", text: "Non sono riuscito a salvare la scelta: riprova." });
              };
              fetch("/api/impostazioni", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ telegramPrefs: updated }),
              })
                .then((res) => {
                  if (res.ok) setFeedback({ type: "success", text: "Preferenze notifiche Telegram salvate." });
                  else annulla();
                })
                .catch(annulla);
            }}
          />
        </div>
      )}

      {/* TAB FIDELITY: RACCOLTA PUNTI & PREMI */}
      {inGruppo("fidelity") && titoloSezione("fidelity")}
      {inGruppo("fidelity") && (
        <div className="space-y-5">
          <FidelitySettingsPanel
            data={fidelitySettings}
            onChange={(updated) => {
              const toggled =
                updated.enabled !== fidelitySettings.enabled ||
                Boolean(updated.compleanno?.enabled) !== Boolean(fidelitySettings.compleanno?.enabled) ||
                (updated.rewards?.length || 0) !== (fidelitySettings.rewards?.length || 0);
              setFidelitySettings(updated);
              if (toggled) {
                fetch("/api/impostazioni", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ fidelitySettings: updated }),
                })
                  .then(() => {
                    setFeedback({
                      type: "success",
                      text: updated.enabled
                        ? "Programma Fidelity attivato e salvato!"
                        : "Programma Fidelity disattivato e salvato.",
                    });
                    setTimeout(() => setFeedback(null), 3000);
                  })
                  .catch(() => {});
              }
            }}
          />
        </div>
      )}

      {/* TAB CUCINA: MONITOR CUCINA (KDS) */}
      {inGruppo("cucina") && titoloSezione("cucina")}
      {inGruppo("cucina") && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Schermo cucina
                </h3>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                Fast-Food / Ristorante
              </span>
            </div>

            {/* Switch Attivazione KDS */}
            <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="space-y-1">
                <label
                  htmlFor="kdsEnabledCheckbox"
                  className="text-xs font-bold text-slate-900 cursor-pointer flex items-center gap-2"
                >
                  <span>Attiva lo schermo cucina</span>
                  {form.kdsEnabled && (
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                      Attivo
                    </span>
                  )}
                  {kdsSaving && (
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-amber-100 text-amber-800 animate-pulse">
                      Salvataggio in corso...
                    </span>
                  )}
                  {kdsSavedNotice && (
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                      ✓ Salvato e attivo!
                    </span>
                  )}
                </label>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Mostra la voce «Schermo cucina» nel menu: la cucina vede le comande in ordine di arrivo, con il tempo di attesa a colori e tasti grandi da toccare.
                </p>
              </div>
              <input
                id="kdsEnabledCheckbox"
                type="checkbox"
                checked={form.kdsEnabled}
                disabled={kdsSaving}
                onChange={(e) => handleToggleKds(e.target.checked)}
                className="shrink-0 w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer mt-1"
              />
            </div>

            {/* Box Anteprima & Link Schermo Intero se abilitato */}
            {form.kdsEnabled ? (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tv className="w-4 h-4 text-emerald-700" />
                    <span className="text-xs font-bold text-emerald-900">
                      Schermo cucina pronto
                    </span>
                  </div>
                  <Link
                    href="/cucina"
                    target="_blank"
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <span>Apri Monitor a Tutto Schermo</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <p className="text-[11px] text-emerald-800/80">
                  Puoi aprire questo link su qualsiasi tablet, computer o smart TV presente in cucina per tenere traccia delle comande in arrivo. Il sistema include avviso sonoro per i nuovi ordini in tempo reale.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                ℹ️ Quando il monitor cucina è disattivato, non compare nella barra di navigazione e non occupa risorse di background.
              </div>
            )}

            {/* Tasto dedicato Salva & Applica Stato Monitor KDS */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <span className="text-xs text-slate-500">
                Stato salvato: <strong>{form.kdsEnabled ? "Attivo" : "Disattivato"}</strong>
              </span>
              <button
                type="button"
                onClick={() => handleToggleKds(form.kdsEnabled)}
                disabled={kdsSaving}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{kdsSaving ? "Salvataggio..." : "Salva schermo cucina"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB ASPORTO: REGOLE & CAPACITÀ TAKEAWAY */}
      {inGruppo("asporto") && titoloSezione("asporto")}
      {inGruppo("asporto") && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <span>Gestione Servizio Asporto & Ritiro Ordini</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Configura se accettare ordini per asporto, le fasce orarie consentite e le regole di capacità per la cucina.
              </p>
            </div>
            {/* Toggle Abilitazione Generale Asporto */}
            <div className="flex items-center gap-3 bg-slate-50 p-2.5 px-4 rounded-xl border border-slate-200">
              <span className="text-xs font-bold text-slate-700">
                {takeaway.enabled ? "Asporto Attivo" : "Asporto Disattivato"}
              </span>
              <input
                type="checkbox"
                checked={takeaway.enabled}
                disabled={takeawaySaving}
                onChange={(e) => handleToggleTakeaway(e.target.checked)}
                className="shrink-0 w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
              />
            </div>
          </div>

          {takeawaySavedNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center gap-2">
              <span>✓ Regole Asporto salvate con successo!</span>
            </div>
          )}

          {!takeaway.enabled && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
              <span className="text-base">⚠️</span>
              <div>
                <strong>Il servizio di Asporto è attualmente disattivato.</strong>
                <p className="mt-0.5 text-amber-700">
                  I clienti nella pagina di prenotazione online non potranno ordinare piatti per il ritiro.
                </p>
              </div>
            </div>
          )}

          {/* Sezione 1: Giorni e Fasce Orarie di Ritiro */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Giorni e Orari di Ritiro</span>
            </h4>

            {/* Giorni della settimana */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Giorni della settimana in cui è attivo l&apos;asporto:
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "1", label: "Lunedì" },
                  { id: "2", label: "Martedì" },
                  { id: "3", label: "Mercoledì" },
                  { id: "4", label: "Giovedì" },
                  { id: "5", label: "Venerdì" },
                  { id: "6", label: "Sabato" },
                  { id: "0", label: "Domenica" },
                ].map((d) => {
                  const isChecked = takeaway.days.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        const newDays = isChecked
                          ? takeaway.days.filter((x) => x !== d.id)
                          : [...takeaway.days, d.id];
                        setTakeaway({ ...takeaway, days: newDays });
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        isChecked
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                          : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
                      }`}
                    >
                      {d.label} {isChecked ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Servizio Pranzo e Cena */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Pranzo */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">☀️ Servizio Pranzo</span>
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={takeaway.lunchEnabled}
                      onChange={(e) => setTakeaway({ ...takeaway, lunchEnabled: e.target.checked })}
                      className="shrink-0 w-5 h-5 text-emerald-600 rounded"
                    />
                    <span className="font-semibold text-slate-600">Abilitato</span>
                  </label>
                </div>
                {takeaway.lunchEnabled && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Dalle ore</label>
                      <input
                        type="time"
                        value={takeaway.lunchStart}
                        onChange={(e) => setTakeaway({ ...takeaway, lunchStart: e.target.value })}
                        className="taaaac-input text-xs w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Alle ore</label>
                      <input
                        type="time"
                        value={takeaway.lunchEnd}
                        onChange={(e) => setTakeaway({ ...takeaway, lunchEnd: e.target.value })}
                        className="taaaac-input text-xs w-full"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Cena */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">🌙 Servizio Cena</span>
                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={takeaway.dinnerEnabled}
                      onChange={(e) => setTakeaway({ ...takeaway, dinnerEnabled: e.target.checked })}
                      className="shrink-0 w-5 h-5 text-emerald-600 rounded"
                    />
                    <span className="font-semibold text-slate-600">Abilitato</span>
                  </label>
                </div>
                {takeaway.dinnerEnabled && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Dalle ore</label>
                      <input
                        type="time"
                        value={takeaway.dinnerStart}
                        onChange={(e) => setTakeaway({ ...takeaway, dinnerStart: e.target.value })}
                        className="taaaac-input text-xs w-full"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">Alle ore</label>
                      <input
                        type="time"
                        value={takeaway.dinnerEnd}
                        onChange={(e) => setTakeaway({ ...takeaway, dinnerEnd: e.target.value })}
                        className="taaaac-input text-xs w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sezione 2: Regole di Esecuzione & Capacità Cucina */}
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <span>⚡</span>
              <span>Regole di Esecuzione & Capacità Cucina</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Tempo di preparazione */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Tempo Minimo Preparazione
                </label>
                <NumberStepper
                  value={takeaway.prepTimeMinutes}
                  min={5}
                  max={180}
                  step={5}
                  unit="minuti"
                  onChange={(val) =>
                    setTakeaway({ ...takeaway, prepTimeMinutes: typeof val === "number" ? val : parseInt(String(val), 10) || 30 })
                  }
                />
                <p className="text-[11px] text-slate-500 leading-tight">
                  Preavviso minimo. Gli orari online partono da <strong>ora attuale + questo tempo</strong>.
                </p>
              </div>

              {/* Intervallo slot */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Intervallo Slot di Ritiro
                </label>
                <select
                  value={takeaway.slotIntervalMinutes}
                  onChange={(e) =>
                    setTakeaway({ ...takeaway, slotIntervalMinutes: parseInt(e.target.value, 10) || 15 })
                  }
                  className="taaaac-input text-xs w-full font-bold"
                >
                  <option value={10}>Ogni 10 minuti</option>
                  <option value={15}>Ogni 15 minuti (Consigliato)</option>
                  <option value={20}>Ogni 20 minuti</option>
                  <option value={30}>Ogni 30 minuti</option>
                </select>
                <p className="text-[11px] text-slate-500 leading-tight">
                  Frequenza con cui i clienti possono scaglionare il ritiro al pass.
                </p>
              </div>

              {/* Max comande per slot */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Max Comande per Slot
                </label>
                <NumberStepper
                  value={takeaway.maxOrdersPerSlot}
                  min={1}
                  max={50}
                  step={1}
                  unit="ordini / slot"
                  onChange={(val) =>
                    setTakeaway({ ...takeaway, maxOrdersPerSlot: typeof val === "number" ? val : parseInt(String(val), 10) || 4 })
                  }
                />
                <p className="text-[11px] text-slate-500 leading-tight">
                  Raggiunto questo tetto, lo slot risulta <strong>Completo ❌</strong> per non ingolfare la cucina.
                </p>
              </div>
            </div>
          </div>

          {/* Salvataggio Regole Asporto */}
          <div className="pt-3 flex items-center justify-between border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Modifiche applicate istantaneamente alle prenotazioni online.
            </span>
            <button
              type="button"
              onClick={handleSaveTakeawaySettings}
              disabled={takeawaySaving}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{takeawaySaving ? "Salvataggio..." : "Salva Regole Asporto & Capacità"}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB STAMPANTE TERMICA ESC/POS */}
      {inGruppo("stampante") && titoloSezione("stampante")}
      {inGruppo("stampante") && (
        <div className="space-y-4">
          <ThermalPrinterSettingsCard />
        </div>
      )}

      {/* TAB 5: DISPOSITIVI & PALMARI PWA */}
      {inGruppo("dispositivi") && titoloSezione("dispositivi")}
      {inGruppo("dispositivi") && (
        <div className="space-y-4">
          <CollaboratoriCard />
          <RegisteredDevicesCard />
        </div>
      )}

      {/* TAB 6: ASPETTO & BRAND (SHOWCASE VISUAL STUDIO) */}
      {inGruppo("aspetto") && titoloSezione("aspetto")}
      {inGruppo("aspetto") && (
        <div className="space-y-6">
          <ShowcaseVisualStudio />

          {/* Layout & Fotografie Menù Digitale QR */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>🍽️</span> Layout & Fotografie Menù Digitale QR
              </h3>
            </div>
            <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="space-y-1">
                <label 
                  htmlFor="menuShowImagesCheckbox" 
                  className="text-xs font-bold text-slate-900 block cursor-pointer"
                >
                  Mostra fotografie dei piatti nel menù digitale e nell&apos;asporto
                </label>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Se attivo, i piatti mostrano la fotografia in evidenza sia sul gestionale che per i clienti, nel menù digitale e nella pagina Asporto. Se disattivato, il menù pubblico e la pagina Asporto si reimpostano automaticamente su un layout tipografico elegante stile bistrot/carta d&apos;alta ristorazione senza spazi vuoti.
                </p>
              </div>
              <input
                id="menuShowImagesCheckbox"
                type="checkbox"
                checked={form.menuShowImages}
                onChange={(e) => {
                  const nextVal = e.target.checked;
                  setForm({ ...form, menuShowImages: nextVal });
                  fetch("/api/impostazioni", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ menuShowImages: nextVal }),
                  }).catch(() => {});
                }}
                className="shrink-0 w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer mt-1"
              />
            </div>
          </div>
        </div>
      )}
      {inGruppo("carta-grafica") && titoloSezione("carta-grafica")}
      {inGruppo("carta-grafica") && (
        <div className="space-y-6">
          <EditorCartaGrafica />
        </div>
      )}
        </main>
      </div>
    </div>
  );
}

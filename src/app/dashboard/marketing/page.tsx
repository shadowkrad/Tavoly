import AddonModuleGuard from "@/components/dashboard/AddonModuleGuard";
import MarketingHub from "@/components/marketing/MarketingHub";
import { TAAAAC_ADDONS } from "@/lib/taaaac-client";

export const dynamic = "force-dynamic";

export default function TavolyMarketingPage() {
  return (
    <AddonModuleGuard
      addonId={TAAAAC_ADDONS.MARKETING_1CLICK}
      title="Marketing, Compleanni & Studio Grafico per Ristoranti"
      description="Invia auguri di compleanno con buono regalo, avvisa chi è vicino a un premio fedeltà, riattiva i clienti che mancano da tempo e crea locandine AI."
      icon="📣"
    >
      <MarketingHub settore="ristorazione" />
    </AddonModuleGuard>
  );
}

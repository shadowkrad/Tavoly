import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { fetchTenantConfig, resolveTenantDomain } from "@/lib/taaaac-client";
import { TenantConfigProvider } from "@/components/providers/TenantConfigProvider";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import MaintenanceBanner from "@/components/dashboard/MaintenanceBanner";
import { isStaffAuthenticated, getMaintenanceSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { collaboratoreCorrente } from "@/lib/collaboratori";
import { headers as intestazioni } from "next/headers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = await headers();
  const host = headersList.get("host");
  const tenantDomain = resolveTenantDomain(host);
  const tenantConfig = await fetchTenantConfig(tenantDomain);

  const titolare = await isStaffAuthenticated();
  const collaboratore = titolare ? null : await collaboratoreCorrente();
  if (!titolare && !collaboratore) {
    const dove = (await intestazioni()).get("x-pathname") || "";
    redirect(dove.startsWith("/dashboard") ? `/login?callbackUrl=${encodeURIComponent(dove)}` : "/login");
  }
  if (collaboratore?.ruolo === "CUCINA") {
    redirect("/cucina");
  }
  // un collaboratore apre solo le pagine del lavoro di tutti i giorni
  const percorso = (await intestazioni()).get("x-pathname") || "";
  if (collaboratore && percorso && !["/dashboard", "/dashboard/prenotazioni", "/dashboard/asporto", "/dashboard/cucina"].includes(percorso)) {
    redirect("/dashboard");
  }

  const { getIsKdsEnabled } = await import("@/lib/kds-setting");
  const isKdsEnabled = await getIsKdsEnabled();

  const userMaintenance = await getMaintenanceSession();
  const activeMaintenance = tenantConfig?.activeMaintenance;

  const showMaintenance = Boolean(userMaintenance) || Boolean(activeMaintenance);
  const maintenanceData = userMaintenance
    ? {
        adminNome: userMaintenance.adminNome,
        adminEmail: userMaintenance.adminEmail,
        motivo: userMaintenance.motivo,
        sessionId: userMaintenance.sessionId,
        canExit: true,
      }
    : activeMaintenance
    ? {
        adminNome: activeMaintenance.adminNome,
        adminEmail: activeMaintenance.adminEmail,
        motivo: activeMaintenance.motivo,
        sessionId: activeMaintenance.id,
        canExit: false,
      }
    : null;

  return (
    <TenantConfigProvider config={tenantConfig}>
      <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
        {showMaintenance && maintenanceData && (
          <MaintenanceBanner
            adminNome={maintenanceData.adminNome}
            adminEmail={maintenanceData.adminEmail}
            motivo={maintenanceData.motivo}
            sessionId={maintenanceData.sessionId}
            canExit={maintenanceData.canExit}
          />
        )}
        <div className="flex-1 flex flex-col lg:flex-row">
          {/* Sidebar unificata */}
          <DashboardSidebar kdsEnabled={isKdsEnabled} collaboratore={!titolare} />

          {/* Contenuto Principale con margine sinistro su desktop */}
          <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
            <main className="flex-1 p-3 pb-24 md:pb-6 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
              {children}
            </main>
          </div>
        </div>
      </div>
    </TenantConfigProvider>
  );
}

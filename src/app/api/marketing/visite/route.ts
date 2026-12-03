import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/auth";
import { resolveTenantDomain } from "@/lib/taaaac-client";

export const dynamic = "force-dynamic";

function urlsCore(): string[] {
  return [
    process.env.TAAAAC_INTERNAL_URL || "http://taaaac-core:3000",
    process.env.TAAAAC_CORE_URL || "https://admin.taaaac.eu",
  ];
}

function dominioRichiesta(req: NextRequest): string {
  if (process.env.TAAAAC_TENANT_DOMAIN?.trim()) return process.env.TAAAAC_TENANT_DOMAIN.trim();
  if (process.env.TAAAAC_DOMAIN?.trim()) return process.env.TAAAAC_DOMAIN.trim();
  return resolveTenantDomain(req.headers.get("host"));
}

export async function GET(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ ok: false, error: "Non autorizzato" }, { status: 401 });
  }

  const giorni = [7, 30, 90].includes(Number(req.nextUrl.searchParams.get("giorni")))
    ? Number(req.nextUrl.searchParams.get("giorni"))
    : 30;
  const tenantDomain = dominioRichiesta(req);

  for (const base of urlsCore()) {
    try {
      const url = `${base.replace(/\/$/, "")}/api/internal/visite?tenantDomain=${encodeURIComponent(tenantDomain)}&giorni=${giorni}`;
      const res = await fetch(url, {
        headers: { "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (data && typeof data === "object") {
        return NextResponse.json(data, { status: res.ok ? 200 : res.status });
      }
    } catch {}
  }

  return NextResponse.json({
    ok: false,
    unavailable: true,
    message: "Statistiche visite temporaneamente non disponibili.",
  });
}

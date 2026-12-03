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
  const tenantDomain = dominioRichiesta(req);
  for (const base of urlsCore()) {
    try {
      const res = await fetch(
        `${base.replace(/\/$/, "")}/api/internal/creative/credits?tenantDomain=${encodeURIComponent(tenantDomain)}`,
        {
          headers: { "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }
      );
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (data && typeof data === "object") return NextResponse.json(data, { status: res.ok ? 200 : res.status });
    } catch {}
  }
  return NextResponse.json({ ok: false, unavailable: true });
}

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ ok: false, message: "Non autorizzato" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const payload = {
    tenantDomain: dominioRichiesta(req),
    pacchetto: Number(body?.pacchetto) || 25,
    nota: typeof body?.nota === "string" ? body.nota.slice(0, 300) : "",
  };
  for (const base of urlsCore()) {
    try {
      const res = await fetch(`${base.replace(/\/$/, "")}/api/internal/creative/request-topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-taaaac-key": process.env.TAAAAC_INTERNAL_KEY || "" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 404) continue;
      const data = await res.json().catch(() => null);
      if (data && typeof data === "object") return NextResponse.json(data, { status: res.ok ? 200 : res.status });
    } catch {}
  }
  return NextResponse.json({ ok: false, message: "Impossibile inviare la richiesta in questo momento, riprova tra poco." }, { status: 502 });
}

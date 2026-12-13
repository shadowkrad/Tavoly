import { redirect } from "next/navigation";
import { haSessioneConfigurazione, isStaffAuthenticated } from "@/lib/auth";
import ConfiguraSicurezza from "./ConfiguraSicurezza";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  if (await isStaffAuthenticated()) redirect("/dashboard");
  if (!(await haSessioneConfigurazione())) redirect("/login");
  return <ConfiguraSicurezza />;
}

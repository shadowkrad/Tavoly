import { notFound } from "next/navigation";
import { tesseraAttiva } from "@/lib/richiesta-tessera";
import { nomeAttivita } from "@/lib/tessera-cliente";
import ModuloTessera from "./ModuloTessera";

export const dynamic = "force-dynamic";
export const metadata = { title: "Richiedi la carta fedeltà" };

export default async function CartaFedelta() {
  if (!(await tesseraAttiva())) notFound();
  return <ModuloTessera attivita={await nomeAttivita()} />;
}

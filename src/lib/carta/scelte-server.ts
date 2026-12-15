import { leggiShowcase, scriviShowcase } from "./archivio-showcase";
import { normalizzaScelte, type ScelteSalvate } from "./scelte";

/** Scelte del nuovo stile; null = l'esercente non ha ancora scelto, resta la grafica Classica. */
export async function leggiScelteCarta(): Promise<ScelteSalvate | null> {
  const { raw, coloreAccento } = await leggiShowcase();
  return normalizzaScelte(raw.cartaGraficaV2, coloreAccento);
}

/** Salva le scelte (o le toglie con null, tornando al Classico). Non tocca la vecchia configurazione. */
export async function salvaScelteCarta(nuove: unknown): Promise<ScelteSalvate | null> {
  const { raw, coloreAccento } = await leggiShowcase();
  const pulite = normalizzaScelte(nuove, coloreAccento);
  if (pulite) raw.cartaGraficaV2 = pulite;
  else delete raw.cartaGraficaV2;
  await scriviShowcase(raw);
  return pulite;
}

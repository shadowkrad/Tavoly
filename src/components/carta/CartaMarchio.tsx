import type { AttivitaCarta } from "./tipi";
import { iniziali } from "./tipi";

/** Logo dell'attività, o un monogramma se non c'è. */
export function CartaMarchio({ attivita }: { attivita: AttivitaCarta }) {
  return (
    <div className="cg-brand">
      {attivita.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="cg-logo" src={attivita.logoUrl} alt="" crossOrigin="anonymous" />
      ) : (
        <span className="cg-logo">{iniziali(attivita.nome)}</span>
      )}
      <span className="cg-nome">{attivita.nome}</span>
    </div>
  );
}

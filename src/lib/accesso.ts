// Chi può fare cosa. Regola: un collaboratore non può NIENTE, salvo dove c'è scritto puoOperare() o puoCucina().
// Tutto il resto continua a chiedere il titolare.
import { isStaffAuthenticated } from "./auth";
import { collaboratoreCorrente } from "./collaboratori";

/** Lavoro di tutti i giorni: titolare, oppure collaboratore (non il monitor di cucina). */
export async function puoOperare(): Promise<boolean> {
  if (await isStaffAuthenticated()) return true;
  return (await collaboratoreCorrente())?.ruolo === "COLLABORATORE";
}

/** Monitor di lavoro: titolare e qualsiasi collaboratore, compreso il profilo "cucina". */
export async function puoCucina(): Promise<boolean> {
  if (await isStaffAuthenticated()) return true;
  return Boolean(await collaboratoreCorrente());
}

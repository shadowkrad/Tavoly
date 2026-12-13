// Testo scritto da chiunque sul sito: senza < e >, così non può diventare codice o link nelle email inviate.
export function senzaTag<T>(v: T): T {
  if (typeof v === "string") return v.replace(/[<>]/g, "") as T;
  if (Array.isArray(v)) return v.map((x) => senzaTag(x)) as T;
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, senzaTag(x)])) as T;
  }
  return v;
}

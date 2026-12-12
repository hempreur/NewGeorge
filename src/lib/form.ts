/** Petits utilitaires de lecture de FormData pour les actions d'administration. */
export const str = (f: FormData, k: string, max = 5000) => String(f.get(k) ?? "").trim().slice(0, max);
export const optStr = (f: FormData, k: string, max = 5000) => str(f, k, max) || null;
export const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";
export function int(f: FormData, k: string, min = -Infinity, max = Infinity): number | null {
  const v = String(f.get(k) ?? "").trim();
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`Valeur invalide pour « ${k} ».`);
  return n;
}
/** « 12,50 » ou « 12.5 » → 1250 centimes. */
export function cents(f: FormData, k: string): number | null {
  const v = String(f.get(k) ?? "").trim().replace(",", ".").replace(/\s|€/g, "");
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) throw new Error(`Montant invalide pour « ${k} ».`);
  return Math.round(n * 100);
}
export const centsToInput = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
export function errMsg(e: unknown) {
  return e instanceof Error ? e.message : "Erreur inattendue.";
}

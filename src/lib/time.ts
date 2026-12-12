/** Fuseau du restaurant : toutes les dates/heures saisies sont en heure de Paris. */
export const TZ = "Europe/Paris";

const pad = (n: number) => String(n).padStart(2, "0");

/** Décalage (minutes) de Paris par rapport à UTC à un instant donné. */
function offsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Convertit une date (YYYY-MM-DD) et une heure (HH:MM) de Paris en instant UTC. */
export function parisToDate(day: string, time: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  const off = offsetMinutes(new Date(guess));
  let ts = guess - off * 60000;
  const off2 = offsetMinutes(new Date(ts));
  if (off2 !== off) ts = guess - off2 * 60000;
  return new Date(ts);
}

/** Date du jour à Paris au format YYYY-MM-DD. */
export function todayParis(at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(at);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Jour de la semaine (0 = dimanche) d'une date calendaire. */
export function dayOfWeek(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h! * 60 + m!;
}

export function fromMinutes(n: number): string {
  return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
}

export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Jours fériés français (métropole). */
export function frenchHolidays(year: number): Map<string, string> {
  // Calcul de Pâques (algorithme de Meeus/Jones/Butcher)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = `${year}-${pad(month)}-${pad(day)}`;
  const map = new Map<string, string>([
    [`${year}-01-01`, "Jour de l'an"],
    [addDays(easter, 1), "Lundi de Pâques"],
    [`${year}-05-01`, "Fête du Travail"],
    [`${year}-05-08`, "Victoire 1945"],
    [addDays(easter, 39), "Ascension"],
    [addDays(easter, 50), "Lundi de Pentecôte"],
    [`${year}-07-14`, "Fête nationale"],
    [`${year}-08-15`, "Assomption"],
    [`${year}-11-01`, "Toussaint"],
    [`${year}-11-11`, "Armistice"],
    [`${year}-12-25`, "Noël"],
  ]);
  return map;
}

export function holidayName(day: string): string | null {
  return frenchHolidays(Number(day.slice(0, 4))).get(day) ?? null;
}

const DAY_FMT = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return DAY_FMT.format(new Date(Date.UTC(y!, m! - 1, d!)));
}

export function formatTime(t: string): string {
  return t.replace(":", "h");
}

export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: TZ,
  }).format(d);
}

export function formatEuros(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** Instant → valeur d'un champ datetime-local, en heure de Paris. */
export function toParisInput(d: Date | null): string {
  if (!d) return "";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return p.replace(" ", "T");
}

/** Valeur d'un champ datetime-local (heure de Paris) → instant. */
export function fromParisInput(v: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(v);
  return m ? parisToDate(m[1]!, m[2]!) : null;
}

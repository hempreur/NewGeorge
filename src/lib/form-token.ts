import "server-only";
import { createHmac } from "node:crypto";
import { safeEqual } from "./security";

function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET doit contenir au moins 32 caractères.");
  return s;
}

/** Jeton anti-robot : horodatage signé, vérifié à la soumission (délai minimum et maximum). */
export function issueFormToken(scope: string): string {
  const ts = Date.now().toString(36);
  const sig = createHmac("sha256", secret()).update(`${scope}.${ts}`).digest("base64url").slice(0, 32);
  return `${ts}.${sig}`;
}

export function checkFormToken(scope: string, token: unknown, minMs = 2500, maxMs = 3 * 3600_000): boolean {
  if (typeof token !== "string") return false;
  const [ts, sig] = token.split(".");
  if (!ts || !sig) return false;
  const expected = createHmac("sha256", secret()).update(`${scope}.${ts}`).digest("base64url").slice(0, 32);
  if (!safeEqual(sig, expected)) return false;
  const age = Date.now() - parseInt(ts, 36);
  return age >= minMs && age <= maxMs;
}

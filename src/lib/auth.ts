import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { getClientIp, getUserAgent, randomToken, sha256 } from "./security";

/** Paramètres Argon2id (recommandations OWASP 2023+). */
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export const hashSecret = (s: string) => hash(s, ARGON);
export async function verifySecret(hashValue: string, s: string) {
  try {
    return await verify(hashValue, s);
  } catch {
    return false;
  }
}

/** Hachage factice pour égaliser les temps de réponse quand l'utilisateur n'existe pas. */
let dummyHash: Promise<string> | null = null;
export async function burnTime(s: string) {
  dummyHash ??= hashSecret("dummy-password-for-timing");
  await verifySecret(await dummyHash, s);
}

export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" && (process.env.APP_URL ?? "").startsWith("https://")
    ? "__Host-ng_admin"
    : "ng_admin";
const SESSION_HOURS = 12;
const IDLE_MINUTES = 120;

export function passwordProblems(pw: string, username?: string): string | null {
  if (pw.length < 12) return "Le mot de passe doit contenir au moins 12 caractères.";
  if (pw.length > 200) return "Le mot de passe est trop long.";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (classes < 3)
    return "Utilisez au moins trois types de caractères parmi : minuscules, majuscules, chiffres, symboles.";
  if (username && pw.toLowerCase().includes(username.toLowerCase()))
    return "Le mot de passe ne doit pas contenir l'identifiant.";
  return null;
}

/* ----------------------------- Code de récupération ------------------------------ */
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // sans caractères ambigus

/** 6 groupes de 5 caractères ≈ 147 bits d'entropie (CSPRNG). */
export function generateRecoveryCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < 6; g++) {
    let s = "";
    for (let i = 0; i < 5; i++) s += ALPHABET[randomInt(ALPHABET.length)];
    groups.push(s);
  }
  return groups.join("-");
}
export const normalizeRecoveryCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");

/* ----------------------------------- Sessions ------------------------------------ */
export async function createSession(userId: number) {
  const token = randomToken(32);
  const now = new Date();
  await db.insert(schema.adminSessions).values({
    id: sha256(token),
    userId,
    expiresAt: new Date(now.getTime() + SESSION_HOURS * 3600_000),
    ip: await getClientIp(),
    userAgent: await getUserAgent(),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SESSION_COOKIE.startsWith("__Host-"),
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: number) {
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.userId, userId));
}

export type AdminUser = typeof schema.adminUsers.$inferSelect;

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const now = new Date();
  const rows = await db
    .select({ s: schema.adminSessions, u: schema.adminUsers })
    .from(schema.adminSessions)
    .innerJoin(schema.adminUsers, eq(schema.adminUsers.id, schema.adminSessions.userId))
    .where(and(eq(schema.adminSessions.id, id), gt(schema.adminSessions.expiresAt, now)))
    .limit(1);
  const row = rows[0];
  if (!row || !row.u.active) return null;
  if (now.getTime() - row.s.lastSeenAt.getTime() > IDLE_MINUTES * 60_000) {
    await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, id));
    return null;
  }
  if (now.getTime() - row.s.lastSeenAt.getTime() > 60_000) {
    await db
      .update(schema.adminSessions)
      .set({ lastSeenAt: now })
      .where(eq(schema.adminSessions.id, id));
  }
  return row.u;
}

export async function requireAdmin(role?: "OWNER"): Promise<AdminUser> {
  const user = await getCurrentAdmin();
  if (!user) redirect("/administration/connexion");
  if (role === "OWNER" && user.role !== "OWNER") redirect("/administration?refus=1");
  return user;
}

export async function isSetupDone(): Promise<boolean> {
  const rows = await db.select({ id: schema.adminUsers.id }).from(schema.adminUsers).limit(1);
  return rows.length > 0;
}

export async function purgeExpiredSessions() {
  await db.delete(schema.adminSessions).where(lt(schema.adminSessions.expiresAt, new Date()));
}

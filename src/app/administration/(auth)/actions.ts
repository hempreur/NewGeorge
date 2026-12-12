"use server";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  burnTime,
  createSession,
  destroyAllSessions,
  destroySession,
  generateRecoveryCode,
  hashSecret,
  normalizeRecoveryCode,
  passwordProblems,
  verifySecret,
} from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getClientIp, safeEqual, sha256 } from "@/lib/security";
import { rateLimit, clearRateLimit } from "@/lib/rate-limit";
import { renderMail, sendMail } from "@/lib/email";
import { str } from "@/lib/form";
import type { ActionState } from "@/components/admin/ActionForm";

const USERNAME = /^[a-zA-Z0-9._-]{3,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* -------------------------------- Première installation -------------------------------- */
export async function setupAction(_: ActionState, f: FormData): Promise<ActionState> {
  const ip = await getClientIp();
  if (!(await rateLimit(`setup:${sha256(ip)}`, 10, 3600))) return { error: "Trop de tentatives. Réessayez plus tard." };

  const expected = process.env.SETUP_TOKEN;
  if (expected && !safeEqual(str(f, "setupToken"), expected))
    return { error: "Le jeton d'installation est incorrect (variable SETUP_TOKEN du serveur)." };

  const username = str(f, "username", 40);
  const email = str(f, "email", 200).toLowerCase();
  const password = String(f.get("password") ?? "");
  const confirm = String(f.get("confirm") ?? "");
  if (!USERNAME.test(username)) return { error: "Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -)." };
  if (!EMAIL.test(email)) return { error: "Adresse e-mail de récupération invalide." };
  const pb = passwordProblems(password, username);
  if (pb) return { error: pb };
  if (password !== confirm) return { error: "Les deux mots de passe ne correspondent pas." };

  const code = generateRecoveryCode();
  const [pwHash, codeHash] = await Promise.all([hashSecret(password), hashSecret(normalizeRecoveryCode(code))]);

  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('admin-setup'))`);
    const locked = await tx.select().from(schema.settings).where(eq(schema.settings.key, "internal:setupCompletedAt"));
    const anyUser = await tx.select({ id: schema.adminUsers.id }).from(schema.adminUsers).limit(1);
    if (locked.length || anyUser.length) return null;
    const [u] = await tx
      .insert(schema.adminUsers)
      .values({ username, email, passwordHash: pwHash, role: "OWNER", recoveryCodeHash: codeHash, recoveryCodeCreatedAt: new Date() })
      .returning();
    await tx.insert(schema.settings).values({ key: "internal:setupCompletedAt", value: new Date().toISOString() });
    return u!;
  });
  if (!created) return { error: "L'installation a déjà été effectuée. Connectez-vous." };
  // Pas de connexion automatique : le code doit rester affiché jusqu'à ce que
  // le propriétaire confirme l'avoir conservé, puis il se connecte.
  await audit(created, "Installation initiale : compte propriétaire créé");
  return { ok: "Compte créé.", data: { code, username } };
}

/* ----------------------------------------- Connexion ----------------------------------------- */
export async function loginAction(_: ActionState, f: FormData): Promise<ActionState> {
  const ip = await getClientIp();
  const username = str(f, "username", 40);
  const password = String(f.get("password") ?? "").slice(0, 200);
  const generic = { error: "Identifiant ou mot de passe incorrect." };
  if (!(await rateLimit(`login-ip:${sha256(ip)}`, 10, 900)))
    return { error: "Trop de tentatives depuis cette connexion. Patientez 15 minutes." };

  const u = (await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.username, username)).limit(1))[0];
  if (!u || !u.active) {
    await burnTime(password);
    return generic;
  }
  if (u.lockedUntil && u.lockedUntil.getTime() > Date.now()) {
    await burnTime(password);
    return { error: "Compte temporairement verrouillé après plusieurs échecs. Réessayez dans 15 minutes ou utilisez le code de récupération." };
  }
  const ok = await verifySecret(u.passwordHash, password);
  if (!ok) {
    const fails = u.failedLogins + 1;
    await db
      .update(schema.adminUsers)
      .set({ failedLogins: fails >= 5 ? 0 : fails, lockedUntil: fails >= 5 ? new Date(Date.now() + 15 * 60_000) : u.lockedUntil })
      .where(eq(schema.adminUsers.id, u.id));
    await audit(null, "Échec de connexion", "admin", u.id, { username });
    return generic;
  }
  await db
    .update(schema.adminUsers)
    .set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(schema.adminUsers.id, u.id));
  await clearRateLimit(`login-ip:${sha256(ip)}`);
  await createSession(u.id);
  await audit(u, "Connexion");
  redirect("/administration");
}

export async function logoutAction() {
  await destroySession();
  redirect("/administration/connexion");
}

/* --------------------------------- Récupération par code --------------------------------- */
export async function recoveryAction(_: ActionState, f: FormData): Promise<ActionState> {
  const ip = await getClientIp();
  const username = str(f, "username", 40);
  const code = normalizeRecoveryCode(str(f, "code", 80));
  const password = String(f.get("password") ?? "");
  const confirm = String(f.get("confirm") ?? "");
  if (!(await rateLimit(`recovery-ip:${sha256(ip)}`, 5, 3600)) || !(await rateLimit(`recovery-user:${sha256(username)}`, 5, 3600)))
    return { error: "Trop de tentatives de récupération. Réessayez dans une heure." };
  const generic = { error: "Identifiant ou code de récupération incorrect." };
  const u = (await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.username, username)).limit(1))[0];
  if (!u || !u.recoveryCodeHash || code.length !== 30) {
    await burnTime(code);
    return generic;
  }
  if (!(await verifySecret(u.recoveryCodeHash, code))) {
    await audit(null, "Échec de récupération", "admin", u.id);
    return generic;
  }
  const pb = passwordProblems(password, username);
  if (pb) return { error: pb };
  if (password !== confirm) return { error: "Les deux mots de passe ne correspondent pas." };

  // Code à usage unique : invalidé et remplacé immédiatement.
  const newCode = generateRecoveryCode();
  const [pwHash, codeHash] = await Promise.all([hashSecret(password), hashSecret(normalizeRecoveryCode(newCode))]);
  const upd = await db
    .update(schema.adminUsers)
    .set({ passwordHash: pwHash, recoveryCodeHash: codeHash, recoveryCodeCreatedAt: new Date(), failedLogins: 0, lockedUntil: null })
    .where(sql`${schema.adminUsers.id} = ${u.id} AND ${schema.adminUsers.recoveryCodeHash} = ${u.recoveryCodeHash}`)
    .returning({ id: schema.adminUsers.id });
  if (upd.length === 0) return generic; // code déjà consommé par une requête concurrente
  await destroyAllSessions(u.id);
  await createSession(u.id);
  await audit(u, "Mot de passe réinitialisé avec le code de récupération ; nouveau code généré");
  const mail = renderMail({
    title: "Mot de passe administrateur réinitialisé",
    intro: `Le mot de passe du compte « ${u.username} » vient d'être réinitialisé avec le code de récupération. Un nouveau code a été généré.`,
    paragraphs: ["Si vous n'êtes pas à l'origine de cette opération, contactez immédiatement votre prestataire technique."],
  });
  await sendMail({ to: u.email, subject: "Sécurité : mot de passe réinitialisé", template: "RECOVERY", ...mail });
  return { ok: "Mot de passe modifié.", data: { code: newCode, username: u.username } };
}

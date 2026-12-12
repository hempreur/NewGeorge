"use server";
import { cookies } from "next/headers";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  generateRecoveryCode,
  hashSecret,
  normalizeRecoveryCode,
  passwordProblems,
  requireAdmin,
  SESSION_COOKIE,
  verifySecret,
} from "@/lib/auth";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { sha256 } from "@/lib/security";
import type { ActionState } from "@/components/admin/ActionForm";

async function currentSessionId() {
  const t = (await cookies()).get(SESSION_COOKIE)?.value;
  return t ? sha256(t) : "";
}

export async function changePasswordAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!(await rateLimit(`pwchange:${admin.id}`, 5, 900))) return { error: "Trop de tentatives. Patientez 15 minutes." };
  if (!(await verifySecret(admin.passwordHash, String(f.get("current") ?? "")))) return { error: "Mot de passe actuel incorrect." };
  const pw = String(f.get("password") ?? "");
  if (pw !== String(f.get("confirm") ?? "")) return { error: "Les deux mots de passe ne correspondent pas." };
  const pb = passwordProblems(pw, admin.username);
  if (pb) return { error: pb };
  await db.update(schema.adminUsers).set({ passwordHash: await hashSecret(pw) }).where(eq(schema.adminUsers.id, admin.id));
  await db.delete(schema.adminSessions).where(and(eq(schema.adminSessions.userId, admin.id), ne(schema.adminSessions.id, await currentSessionId())));
  await audit(admin, "Mot de passe modifié (autres sessions fermées)");
  return { ok: "Mot de passe modifié. Vos autres sessions ont été déconnectées." };
}

export async function regenerateCodeAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!(await rateLimit(`regen:${admin.id}`, 5, 900))) return { error: "Trop de tentatives. Patientez 15 minutes." };
  if (!(await verifySecret(admin.passwordHash, String(f.get("current") ?? "")))) return { error: "Mot de passe incorrect." };
  const code = generateRecoveryCode();
  await db
    .update(schema.adminUsers)
    .set({ recoveryCodeHash: await hashSecret(normalizeRecoveryCode(code)), recoveryCodeCreatedAt: new Date() })
    .where(eq(schema.adminUsers.id, admin.id));
  await audit(admin, "Code de récupération régénéré (l'ancien est invalidé)");
  return { ok: "Nouveau code généré.", data: { code, username: admin.username } };
}

export async function revokeOtherSessionsAction(): Promise<ActionState> {
  const admin = await requireAdmin();
  await db.delete(schema.adminSessions).where(and(eq(schema.adminSessions.userId, admin.id), ne(schema.adminSessions.id, await currentSessionId())));
  await audit(admin, "Autres sessions déconnectées");
  return { ok: "Les autres sessions ont été déconnectées." };
}

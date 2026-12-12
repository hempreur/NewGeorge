"use server";
import { revalidatePath } from "next/cache";
import { and, eq, ne, count } from "drizzle-orm";
import { db, schema } from "@/db";
import { destroyAllSessions, hashSecret, passwordProblems, requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { errMsg, int, str } from "@/lib/form";
import type { ActionState } from "@/components/admin/ActionForm";

export async function addUserAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  try {
    const username = str(f, "username", 40);
    const email = str(f, "email", 200).toLowerCase();
    const password = String(f.get("password") ?? "");
    const role = str(f, "role") === "OWNER" ? "OWNER" : "STAFF";
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return { error: "Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -)." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "E-mail invalide." };
    const pb = passwordProblems(password, username);
    if (pb) return { error: pb };
    const exists = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.username, username));
    if (exists.length) return { error: "Cet identifiant existe déjà." };
    await db.insert(schema.adminUsers).values({ username, email, role, passwordHash: await hashSecret(password) });
    await audit(admin, "Compte d'administration créé", "admin", null, { username, role });
    revalidatePath("/administration/equipe");
    return { ok: `Compte « ${username} » créé. Transmettez le mot de passe de vive voix ; la personne pourra le changer et générer son code de récupération dans « Mon compte ».` };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function userAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  const id = int(f, "id", 1)!;
  const op = str(f, "op");
  if (id === admin.id && op !== "password") return { error: "Vous ne pouvez pas modifier votre propre compte ici." };
  const target = (await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.id, id)))[0];
  if (!target) return { error: "Compte introuvable." };
  if (target.role === "OWNER" && (op === "disable" || op === "delete")) {
    const [owners] = await db.select({ n: count() }).from(schema.adminUsers).where(and(eq(schema.adminUsers.role, "OWNER"), eq(schema.adminUsers.active, true), ne(schema.adminUsers.id, id)));
    if (Number(owners?.n ?? 0) === 0) return { error: "Il doit rester au moins un compte propriétaire actif." };
  }
  if (op === "disable" || op === "enable") {
    await db.update(schema.adminUsers).set({ active: op === "enable" }).where(eq(schema.adminUsers.id, id));
    if (op === "disable") await destroyAllSessions(id);
  } else if (op === "delete") {
    await db.delete(schema.adminUsers).where(eq(schema.adminUsers.id, id));
  } else if (op === "password") {
    const pw = String(f.get("password") ?? "");
    const pb = passwordProblems(pw, target.username);
    if (pb) return { error: pb };
    await db.update(schema.adminUsers).set({ passwordHash: await hashSecret(pw), failedLogins: 0, lockedUntil: null }).where(eq(schema.adminUsers.id, id));
    await destroyAllSessions(id);
  } else return { error: "Opération inconnue." };
  await audit(admin, `Compte d'administration : ${op}`, "admin", id, { username: target.username });
  revalidatePath("/administration/equipe");
  return { ok: "Modification enregistrée." };
}

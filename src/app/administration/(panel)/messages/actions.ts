"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { bool, int } from "@/lib/form";
import type { ActionState } from "@/components/admin/ActionForm";

export async function messageAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  if (bool(f, "delete")) {
    await db.delete(schema.contactMessages).where(eq(schema.contactMessages.id, id));
    await audit(admin, "Message supprimé", "contact_message", id);
  } else {
    await db.update(schema.contactMessages).set({ handled: bool(f, "handled") }).where(eq(schema.contactMessages.id, id));
  }
  revalidatePath("/administration/messages");
  return { ok: "Enregistré." };
}

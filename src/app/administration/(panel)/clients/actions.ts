"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { anonymizeCustomers } from "@/lib/maintenance";
import { errMsg, int, optStr, str } from "@/lib/form";
import { emailField, nameField, phoneField } from "@/lib/validation";
import { todayParis } from "@/lib/time";
import type { ActionState } from "@/components/admin/ActionForm";

export async function updateCustomerAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1)!;
    const data = {
      firstName: nameField.parse(str(f, "firstName")),
      lastName: nameField.parse(str(f, "lastName")),
      email: emailField.parse(str(f, "email")),
      phone: phoneField.parse(str(f, "phone")),
      notes: optStr(f, "notes", 2000),
      updatedAt: new Date(),
    };
    await db.update(schema.customers).set(data).where(eq(schema.customers.id, id));
    await audit(admin, "Fiche client modifiée", "customer", id);
    revalidatePath(`/administration/clients/${id}`);
    return { ok: "Fiche enregistrée." };
  } catch (e) {
    const m = errMsg(e);
    return { error: m.includes("customers_email_uq") ? "Un autre client utilise déjà cette adresse e-mail." : m.startsWith("[") ? "Données invalides." : m };
  }
}

export async function anonymizeCustomerAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  const id = int(f, "id", 1)!;
  const upcoming = await db
    .select({ id: schema.reservations.id })
    .from(schema.reservations)
    .where(
      and(
        eq(schema.reservations.customerId, id),
        gte(schema.reservations.date, todayParis()),
        inArray(schema.reservations.status, ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"]),
      ),
    )
    .limit(1);
  if (upcoming.length) return { error: "Ce client a une réservation à venir : annulez-la avant d'effacer ses données." };
  await anonymizeCustomers([id]);
  await audit(admin, "Données client effacées (anonymisation RGPD)", "customer", id);
  revalidatePath(`/administration/clients/${id}`);
  return { ok: "Données personnelles effacées. Les montants restent conservés pour la comptabilité." };
}

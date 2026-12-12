"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fileFromForm, saveUpload } from "@/lib/media";
import { bool, cents, errMsg, int, optStr, slugify, str } from "@/lib/form";
import { isDay, isTime } from "@/lib/time";
import type { ActionState } from "@/components/admin/ActionForm";

const KINDS = ["KARAOKE", "SPECIAL", "THEME", "PRIVATE"] as const;

export async function saveEventAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  let id = int(f, "id", 1);
  try {
    const title = str(f, "title", 140);
    const date = str(f, "date");
    const startTime = str(f, "startTime");
    const endTime = optStr(f, "endTime");
    const kind = str(f, "kind") as (typeof KINDS)[number];
    if (!title) return { error: "Titre obligatoire." };
    if (!isDay(date) || !isTime(startTime) || (endTime && !isTime(endTime))) return { error: "Date ou horaires invalides." };
    if (!KINDS.includes(kind)) return { error: "Type d'événement invalide." };
    const capacity = int(f, "capacity", 1, 2000);
    const bookingEnabled = bool(f, "bookingEnabled");
    const data: Partial<typeof schema.events.$inferInsert> = {
      title,
      kind,
      date,
      startTime,
      endTime,
      summary: str(f, "summary", 300),
      description: str(f, "description", 6000),
      capacity,
      bookingEnabled,
      pricePerPersonCents: cents(f, "price"),
      depositPerPersonCents: str(f, "depositMode") === "custom" ? (cents(f, "deposit") ?? 0) : null,
      closesRegularBooking: bool(f, "closesRegularBooking"),
      published: bool(f, "published"),
      updatedAt: new Date(),
    };
    const poster = await fileFromForm(f, "poster");
    if (poster) data.posterMediaId = await saveUpload(poster, { alt: title, maxWidth: 1600 });
    if (bool(f, "removePoster")) data.posterMediaId = null;

    let slug = slugify(`${title}-${date}`) || `evenement-${date}`;
    const clash = await db
      .select({ id: schema.events.id })
      .from(schema.events)
      .where(and(eq(schema.events.slug, slug), id ? ne(schema.events.id, id) : undefined));
    if (clash.length) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    data.slug = slug;

    if (id) {
      await db.update(schema.events).set(data).where(eq(schema.events.id, id));
      await audit(admin, "Événement modifié", "event", id, { titre: title });
    } else {
      const [row] = await db.insert(schema.events).values(data as typeof schema.events.$inferInsert).returning();
      id = row!.id;
      await audit(admin, "Événement créé", "event", id, { titre: title });
    }
  } catch (e) {
    return { error: errMsg(e) };
  }
  revalidatePath("/administration/evenements");
  revalidatePath("/evenements");
  redirect(`/administration/evenements/${id}?ok=1`);
}

export async function deleteEventAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  const active = await db
    .select({ id: schema.reservations.id })
    .from(schema.reservations)
    .where(and(eq(schema.reservations.eventId, id), inArray(schema.reservations.status, ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED"])))
    .limit(1);
  if (active.length)
    return { error: "Des réservations actives sont liées à cet événement. Annulez-les ou dépubliez l'événement." };
  await db.delete(schema.events).where(eq(schema.events.id, id));
  await audit(admin, "Événement supprimé", "event", id);
  revalidatePath("/evenements");
  redirect("/administration/evenements");
}

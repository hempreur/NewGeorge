"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getSettings, saveSettings } from "@/lib/settings";
import { bool, errMsg, int, optStr, str } from "@/lib/form";
import { isDay, isTime, toMinutes } from "@/lib/time";
import type { ActionState } from "@/components/admin/ActionForm";

function done(msg: string): ActionState {
  revalidatePath("/administration/capacites");
  revalidatePath("/administration/planning");
  return { ok: msg };
}

export async function saveBookingRulesAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const s = await getSettings();
    const mode = str(f, "capacityMode") === "ROLLING" ? "ROLLING" : "SERVICE";
    const next = {
      ...s.booking,
      enabled: bool(f, "enabled"),
      capacityMode: mode as "SERVICE" | "ROLLING",
      totalCapacity: int(f, "totalCapacity", 1, 2000)!,
      averageDurationMinutes: int(f, "averageDurationMinutes", 30, 600)!,
      holdMinutes: int(f, "holdMinutes", 30, 1380)!,
      minNoticeMinutes: int(f, "minNoticeMinutes", 0, 10080)!,
      maxDaysAhead: int(f, "maxDaysAhead", 1, 730)!,
      minPartySize: int(f, "minPartySize", 1, 50)!,
      maxPartySizeOnline: int(f, "maxPartySizeOnline", 1, 500)!,
      autoConfirmAfterPayment: bool(f, "autoConfirmAfterPayment"),
      autoConfirmWithoutDeposit: bool(f, "autoConfirmWithoutDeposit"),
      closedOnPublicHolidays: bool(f, "closedOnPublicHolidays"),
      largeGroupMessage: str(f, "largeGroupMessage", 300),
    };
    await saveSettings("booking", next);
    await audit(admin, "Règles de réservation modifiées", "settings", "booking");
    return done("Règles de réservation enregistrées.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

function readService(f: FormData) {
  const name = str(f, "name", 40);
  const firstSeating = str(f, "firstSeating");
  const lastSeating = str(f, "lastSeating");
  if (!name) throw new Error("Nom du service obligatoire.");
  if (!isTime(firstSeating) || !isTime(lastSeating) || toMinutes(lastSeating) < toMinutes(firstSeating))
    throw new Error("Horaires invalides : la dernière arrivée doit suivre la première.");
  return {
    name,
    firstSeating,
    lastSeating,
    slotMinutes: int(f, "slotMinutes", 5, 240)!,
    capacity: int(f, "capacity", 0, 2000)!,
    active: bool(f, "active"),
  };
}

export async function addServiceAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const base = readService(f);
    const days = f.getAll("days").map(Number).filter((d) => d >= 0 && d <= 6);
    if (days.length === 0) return { error: "Choisissez au moins un jour." };
    await db.insert(schema.services).values(days.map((d) => ({ ...base, dayOfWeek: d })));
    await audit(admin, "Service ajouté", "service", null, { ...base, jours: days });
    return done("Service ajouté.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function updateServiceAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1)!;
    const data = readService(f);
    await db.update(schema.services).set(data).where(eq(schema.services.id, id));
    await audit(admin, "Service modifié", "service", id, data);
    return done("Service mis à jour.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteServiceAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  await db.delete(schema.services).where(eq(schema.services.id, id));
  await audit(admin, "Service supprimé", "service", id);
  return done("Service supprimé.");
}

export async function addOverrideAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const from = str(f, "date");
    const to = str(f, "dateTo") || from;
    if (!isDay(from) || !isDay(to) || to < from) return { error: "Dates invalides." };
    const closed = str(f, "kind") === "closed";
    const capacity = closed ? null : int(f, "capacity", 0, 2000);
    if (!closed && capacity == null) return { error: "Indiquez la capacité spéciale." };
    const rows = [];
    for (let d = new Date(from + "T00:00:00Z"); d <= new Date(to + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1)) {
      rows.push({ date: d.toISOString().slice(0, 10), serviceName: optStr(f, "serviceName", 40), closed, capacity, reason: optStr(f, "reason", 200) });
      if (rows.length > 366) return { error: "Période trop longue (366 jours maximum)." };
    }
    await db.insert(schema.dateOverrides).values(rows);
    await audit(admin, closed ? "Fermeture exceptionnelle ajoutée" : "Capacité spéciale ajoutée", "date_override", null, { du: from, au: to });
    return done(closed ? "Fermeture enregistrée." : "Capacité spéciale enregistrée.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteOverrideAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  await db.delete(schema.dateOverrides).where(eq(schema.dateOverrides.id, id));
  await audit(admin, "Exception de calendrier supprimée", "date_override", id);
  return done("Exception supprimée.");
}

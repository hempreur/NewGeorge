"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import {
  adminSetStatus,
  adminUpdateReservation,
  BookingError,
  createReservation,
  notifyReservation,
  refundReservation,
  rotateManageToken,
} from "@/lib/reservations";
import { RESERVATION_STATUSES, type ReservationStatus } from "@/db/schema";
import { reservationSchema } from "@/lib/validation";
import { cents, errMsg, int, optStr, str } from "@/lib/form";
import { isDay, isTime, formatEuros } from "@/lib/time";
import { stripeConfigured } from "@/lib/stripe";
import type { ActionState } from "@/components/admin/ActionForm";

export async function createAdminReservationAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const mode = str(f, "mode");
  const parsed = reservationSchema
    .omit({ token: true, website: true, termsAccepted: true })
    .safeParse({
      date: str(f, "date"),
      time: str(f, "time"),
      partySize: str(f, "partySize"),
      firstName: str(f, "firstName"),
      lastName: str(f, "lastName"),
      email: str(f, "email"),
      phone: str(f, "phone"),
      comment: optStr(f, "comment"),
      eventId: str(f, "eventId") || null,
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Données invalides." };
  if (mode === "DEPOSIT" && !stripeConfigured()) return { error: "Stripe n'est pas configuré : impossible de demander un acompte." };
  let id: number;
  try {
    const status: ReservationStatus | undefined = mode === "PENDING" ? "PENDING_CONFIRMATION" : mode === "DEPOSIT" ? undefined : "CONFIRMED";
    const { reservation, manageToken } = await createReservation(
      { ...parsed.data, termsAccepted: false },
      { source: "ADMIN", adminId: admin.id, status, skipDeposit: mode !== "DEPOSIT", holdMinutes: mode === "DEPOSIT" ? 23 * 60 : undefined },
    );
    id = reservation.id;
    const note = optStr(f, "internalNote", 2000);
    if (note) await db.update(schema.reservations).set({ internalNote: note }).where(eq(schema.reservations.id, id));
    await audit(admin, "Réservation ajoutée manuellement", "reservation", id, { reference: reservation.reference });
    if (f.get("notify") === "on" || mode === "DEPOSIT") {
      await notifyReservation(id, reservation.status === "CONFIRMED" ? "CONFIRMED" : "RECEIVED", { manageToken });
    }
  } catch (e) {
    return { error: e instanceof BookingError ? e.message : errMsg(e) };
  }
  revalidatePath("/administration/reservations");
  redirect(`/administration/reservations/${id}?cree=1`);
}

export async function setStatusAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  const status = str(f, "status") as ReservationStatus;
  if (!RESERVATION_STATUSES.includes(status)) return { error: "Statut invalide." };
  try {
    await adminSetStatus(id, status, admin.id, optStr(f, "reason", 500) ?? undefined);
    await audit(admin, `Statut de réservation : ${status}`, "reservation", id);
    if ((status === "REFUSED" || (status === "CANCELLED" && f.get("refund") === "on")) && stripeConfigured()) {
      if (admin.role !== "OWNER" && status === "CANCELLED")
        return { ok: "Statut mis à jour. Le remboursement doit être effectué par le propriétaire." };
      const done = await refundReservation(id, "ALL", { adminId: admin.id, reason: status === "REFUSED" ? "Réservation refusée" : "Annulation par le restaurant" });
      if (done > 0) await audit(admin, "Remboursement", "reservation", id, { montant: done });
    }
  } catch (e) {
    return { error: errMsg(e) };
  }
  revalidatePath(`/administration/reservations/${id}`);
  return { ok: "Statut mis à jour." };
}

export async function updateReservationAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  const date = str(f, "date");
  const time = str(f, "time");
  if (!isDay(date) || !isTime(time)) return { error: "Date ou heure invalide." };
  try {
    const partySize = int(f, "partySize", 1, 500)!;
    const res = await adminUpdateReservation(
      id,
      { date, time, partySize, comment: optStr(f, "comment", 1000), internalNote: optStr(f, "internalNote", 2000) },
      admin.id,
    );
    if (!res.changed) return { ok: "Aucune modification." };
    await audit(admin, "Réservation modifiée", "reservation", id);
    if (res.moved && f.get("notify") === "on") {
      await notifyReservation(id, "MODIFIED", { manageToken: await rotateManageToken(id) });
    }
  } catch (e) {
    return { error: errMsg(e) };
  }
  revalidatePath(`/administration/reservations/${id}`);
  return { ok: "Réservation mise à jour." };
}

export async function refundAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  if (admin.role !== "OWNER") return { error: "Seul le compte propriétaire peut effectuer un remboursement." };
  const id = int(f, "id", 1)!;
  try {
    const amount = f.get("all") === "on" ? "ALL" : cents(f, "amount");
    if (amount === null || amount === 0) return { error: "Indiquez un montant." };
    const done = await refundReservation(id, amount, { adminId: admin.id, reason: optStr(f, "reason", 300) ?? undefined });
    if (done === 0) return { error: "Aucun montant remboursable sur cette réservation." };
    await audit(admin, "Remboursement", "reservation", id, { montant: done });
    revalidatePath(`/administration/reservations/${id}`);
    return { ok: `Remboursement de ${formatEuros(done)} demandé à Stripe.` };
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function resendAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  const r = (await db.select().from(schema.reservations).where(eq(schema.reservations.id, id)))[0];
  if (!r) return { error: "Réservation introuvable." };
  const kind = r.status === "CONFIRMED" ? "CONFIRMED" : r.status === "CANCELLED" ? "CANCELLED" : r.status === "REFUSED" ? "REFUSED" : "RECEIVED";
  await notifyReservation(id, kind, { manageToken: await rotateManageToken(id) });
  await audit(admin, "E-mail de réservation renvoyé", "reservation", id);
  return { ok: "E-mail renvoyé au client (un nouveau lien de gestion a été généré)." };
}

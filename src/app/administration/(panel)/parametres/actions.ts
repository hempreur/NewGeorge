"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getSettings, saveSettings } from "@/lib/settings";
import { LEGAL_SLUGS } from "@/lib/legal";
import { bool, cents, errMsg, int, str } from "@/lib/form";
import type { ActionState } from "@/components/admin/ActionForm";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const url = (v: string) => {
  if (v && !/^https:\/\/[^\s]+$/.test(v)) throw new Error("Les liens des réseaux sociaux doivent commencer par https://");
  return v;
};
const email = (v: string) => {
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error(`Adresse e-mail invalide : ${v}`);
  return v;
};

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

export async function saveContactAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  try {
    const s = await getSettings();
    await saveSettings("contact", {
      ...s.contact,
      address: str(f, "address", 200),
      postalCode: str(f, "postalCode", 10),
      city: str(f, "city", 80),
      phone: str(f, "phone", 30),
      email: email(str(f, "email", 200)),
      access: str(f, "access", 300),
      facebook: url(str(f, "facebook", 300)),
      instagram: url(str(f, "instagram", 300)),
      tiktok: url(str(f, "tiktok", 300)),
      hours: DAYS.map((day, i) => ({ day, text: str(f, `hours${i}`, 80) || "Fermé" })),
    });
    await audit(admin, "Coordonnées et horaires modifiés", "settings", "contact");
    return done("Coordonnées enregistrées.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveNotificationsAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  try {
    await saveSettings("notifications", {
      restaurantEmail: email(str(f, "restaurantEmail", 200)),
      sendCustomerEmails: bool(f, "sendCustomerEmails"),
    });
    await audit(admin, "Notifications modifiées", "settings", "notifications");
    return done("Notifications enregistrées.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveDepositAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  try {
    const mode = str(f, "mode");
    if (!["NONE", "PER_PERSON", "PER_RESERVATION", "PERCENT"].includes(mode)) return { error: "Mode invalide." };
    const next = {
      mode: mode as "NONE",
      amountCents: cents(f, "amount") ?? 0,
      percent: int(f, "percent", 1, 100) ?? 30,
      estimatedSpendPerPersonCents: cents(f, "estimatedSpend") ?? 0,
      minimumCents: cents(f, "minimum") ?? 0,
      deductedFromBill: bool(f, "deductedFromBill"),
    };
    if ((mode === "PER_PERSON" || mode === "PER_RESERVATION") && next.amountCents < 50)
      return { error: "Le montant de l'acompte doit être d'au moins 0,50 €." };
    if (mode === "PERCENT" && next.estimatedSpendPerPersonCents <= 0)
      return { error: "Indiquez le panier moyen estimé par personne pour calculer le pourcentage." };
    const s = await getSettings();
    await saveSettings("deposit", next);
    await audit(admin, "Règles d'acompte modifiées", "settings", "deposit", { avant: s.deposit, après: next });
    return done("Règles d'acompte enregistrées.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveCancellationAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  try {
    const s = await getSettings();
    await saveSettings("booking", {
      ...s.booking,
      cancellationDeadlineHours: int(f, "cancellationDeadlineHours", 0, 720)!,
      autoRefundOnTimelyCancellation: bool(f, "autoRefundOnTimelyCancellation"),
      retentionMonths: int(f, "retentionMonths", 6, 120)!,
    });
    await saveSettings("texts", {
      cancellationPolicy: str(f, "cancellationPolicy", 3000),
      bookingNote: str(f, "bookingNote", 600),
    });
    await audit(admin, "Conditions d'annulation modifiées", "settings", "texts");
    return done("Conditions enregistrées.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveLegalAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin("OWNER");
  const s = await getSettings();
  const keys = ["companyName", "legalForm", "shareCapital", "siret", "rcs", "vatNumber", "director", "hostName", "hostAddress", "mediator", "lastUpdated"] as const;
  const legal = { ...s.legal };
  for (const k of keys) legal[k] = str(f, k, 300);
  await saveSettings("legal", legal);
  const pages: Record<string, string> = {};
  for (const slug of LEGAL_SLUGS) pages[slug] = str(f, `page_${slug}`, 30000);
  await saveSettings("legalPages", pages);
  await audit(admin, "Informations légales modifiées", "settings", "legal");
  return done("Informations légales enregistrées.");
}

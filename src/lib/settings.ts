import "server-only";
import { cache } from "react";
import { db, schema } from "@/db";
import { inArray } from "drizzle-orm";

/**
 * Tous les réglages modifiables depuis l'administration.
 * Les valeurs par défaut proviennent d'informations publiques vérifiées
 * (annuaires PagesJaunes / 118712 / Privateaser, décembre 2026) ou restent
 * vides lorsqu'elles n'ont pas pu être vérifiées : elles sont alors à
 * compléter dans Administration › Paramètres.
 */
export const DEFAULT_SETTINGS = {
  general: {
    siteName: "NEW GEORGE'S",
    tagline: "Bien plus qu'un restaurant… une expérience",
    logoMediaId: null as string | null,
    heroMediaId: null as string | null,
    aboutMediaId: null as string | null,
    karaokeMediaId: null as string | null,
    heroTitle: "Une expérience culinaire inoubliable",
    heroText:
      "Une table franco-portugaise généreuse à Aulnay-sous-Bois, et des soirées où toute la salle finit par chanter.",
    aboutTitle: "Une maison franco-portugaise",
    aboutText:
      "Au New George's, on vient pour la cuisine portugaise authentique et les plats traditionnels français, servis dans un cadre chaleureux avec terrasse.\n\nAnniversaires, baptêmes, repas d'affaires : la maison accueille aussi les groupes, avec des menus adaptés ou sur mesure à demander à la direction.",
    cuisineTitle: "La cuisine portugaise",
    cuisineText:
      "Des spécialités portugaises généreuses, des plats traditionnels et des pizzas, pour tous les appétits et tous les budgets.",
    karaokeTitle: "Les soirées karaoké",
    karaokeText:
      "Le mercredi, le vendredi, le samedi et le dimanche, le micro passe de table en table. Playlists variées, ambiance festive : ici, tout le monde chante.",
    eventsTitle: "Vos événements",
    eventsText:
      "Anniversaire, baptême, repas d'entreprise, soirée entre amis : parlez-nous de votre projet, nous construisons le menu avec vous.",
    showReviews: true,
    showGallery: true,
    showFeaturedDishes: true,
    infoMessage: "",
  },
  contact: {
    address: "6 avenue de la Gare de l'Abbaye",
    postalCode: "93600",
    city: "Aulnay-sous-Bois",
    phone: "",
    email: "",
    access: "Tramway T4 : arrêt L'Abbaye. RER B : gare d'Aulnay-sous-Bois.",
    facebook: "",
    instagram: "",
    tiktok: "",
    hours: [
      { day: "Lundi", text: "Fermé" },
      { day: "Mardi", text: "10h – minuit" },
      { day: "Mercredi", text: "10h – minuit (karaoké)" },
      { day: "Jeudi", text: "10h – minuit" },
      { day: "Vendredi", text: "10h – minuit (karaoké)" },
      { day: "Samedi", text: "10h – 2h (karaoké)" },
      { day: "Dimanche", text: "10h – 2h (karaoké)" },
    ],
  },
  notifications: {
    restaurantEmail: "",
    sendCustomerEmails: true,
  },
  booking: {
    enabled: true,
    holdMinutes: 30,
    minPartySize: 1,
    maxPartySizeOnline: 20,
    maxDaysAhead: 90,
    minNoticeMinutes: 120,
    capacityMode: "SERVICE" as "SERVICE" | "ROLLING",
    averageDurationMinutes: 120,
    totalCapacity: 100,
    autoConfirmAfterPayment: true,
    autoConfirmWithoutDeposit: false,
    closedOnPublicHolidays: false,
    cancellationDeadlineHours: 48,
    autoRefundOnTimelyCancellation: true,
    largeGroupMessage:
      "Pour un groupe plus important ou une privatisation, contactez-nous directement.",
    retentionMonths: 36,
  },
  deposit: {
    mode: "PER_PERSON" as "NONE" | "PER_PERSON" | "PER_RESERVATION" | "PERCENT",
    amountCents: 1000,
    percent: 30,
    estimatedSpendPerPersonCents: 3500,
    minimumCents: 0,
    deductedFromBill: true,
  },
  texts: {
    cancellationPolicy:
      "Annulation gratuite jusqu'à 48 heures avant l'heure de la réservation : l'acompte est remboursé intégralement sur le moyen de paiement utilisé.\nEn cas d'annulation moins de 48 heures avant, ou d'absence sans prévenir, l'acompte reste acquis au restaurant.\nL'acompte est déduit de l'addition le jour de votre venue.",
    bookingNote:
      "Votre table est gardée 15 minutes après l'heure réservée. Prévenez-nous en cas de retard.",
  },
  legal: {
    companyName: "",
    legalForm: "SARL",
    shareCapital: "",
    siret: "440 550 499 00014",
    rcs: "",
    vatNumber: "",
    director: "",
    hostName: "",
    hostAddress: "",
    mediator: "",
    lastUpdated: "",
  },
  /** Textes juridiques personnalisés (vides = modèle généré automatiquement). */
  legalPages: {
    "mentions-legales": "",
    cgu: "",
    "conditions-reservation": "",
    annulation: "",
    confidentialite: "",
    cookies: "",
  } as Record<string, string>,
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingsKey = keyof Settings;

function merge<T>(defaults: T, stored: unknown): T {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return defaults;
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
    if (k in out) out[k] = v;
  }
  return out as T;
}

export const getSettings = cache(async (): Promise<Settings> => {
  const keys = Object.keys(DEFAULT_SETTINGS) as SettingsKey[];
  const rows = await db
    .select()
    .from(schema.settings)
    .where(inArray(schema.settings.key, keys));
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const result = {} as Record<string, unknown>;
  for (const k of keys) result[k] = merge(DEFAULT_SETTINGS[k], map.get(k));
  return result as Settings;
});

export async function saveSettings<K extends SettingsKey>(key: K, value: Settings[K]) {
  await db
    .insert(schema.settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.settings.key,
      set: { value, updatedAt: new Date() },
    });
}

/** Valeurs internes non éditables (état d'installation). */
export async function getInternal(key: string): Promise<unknown> {
  const rows = await db
    .select()
    .from(schema.settings)
    .where(inArray(schema.settings.key, [`internal:${key}`]));
  return rows[0]?.value ?? null;
}

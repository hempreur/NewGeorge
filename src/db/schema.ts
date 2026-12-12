import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  uuid,
  index,
  uniqueIndex,
  customType,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/* ------------------------------------------------------------------ */
/* Paramètres (clé / valeur JSON, valeurs par défaut dans lib/settings) */
/* ------------------------------------------------------------------ */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Administration                                                      */
/* ------------------------------------------------------------------ */
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["OWNER", "STAFF"] }).notNull().default("STAFF"),
  recoveryCodeHash: text("recovery_code_hash"),
  recoveryCodeCreatedAt: ts("recovery_code_created_at"),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  lastLoginAt: ts("last_login_at"),
  active: boolean("active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(), // SHA-256 du jeton envoyé en cookie
    userId: integer("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    ip: text("ip"),
    userAgent: text("user_agent"),
  },
  (t) => [index("admin_sessions_user_idx").on(t.userId)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: ts("reset_at").notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
    adminName: text("admin_name"),
    action: text("action").notNull(),
    entity: text("entity"),
    entityId: text("entity_id"),
    details: jsonb("details"),
    ip: text("ip"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Médias (stockés en base : sauvegardés avec elle, portables)         */
/* ------------------------------------------------------------------ */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  width: integer("width"),
  height: integer("height"),
  sizeBytes: integer("size_bytes").notNull(),
  alt: text("alt").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Clients & réservations                                              */
/* ------------------------------------------------------------------ */
export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    notes: text("notes"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    anonymizedAt: ts("anonymized_at"),
  },
  (t) => [uniqueIndex("customers_email_uq").on(sql`lower(${t.email})`)],
);

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // « Midi », « Soir »…
  dayOfWeek: integer("day_of_week").notNull(), // 0 = dimanche … 6 = samedi
  firstSeating: text("first_seating").notNull(), // HH:MM
  lastSeating: text("last_seating").notNull(), // HH:MM
  slotMinutes: integer("slot_minutes").notNull().default(30),
  capacity: integer("capacity").notNull(),
  active: boolean("active").notNull().default(true),
});

export const dateOverrides = pgTable(
  "date_overrides",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    serviceName: text("service_name"), // null = toute la journée
    closed: boolean("closed").notNull().default(false),
    capacity: integer("capacity"),
    reason: text("reason"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("date_overrides_date_idx").on(t.date)],
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    kind: text("kind", { enum: ["KARAOKE", "SPECIAL", "THEME", "PRIVATE"] }).notNull(),
    summary: text("summary").notNull().default(""),
    description: text("description").notNull().default(""),
    posterMediaId: uuid("poster_media_id").references(() => media.id, { onDelete: "set null" }),
    date: date("date", { mode: "string" }).notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time"),
    capacity: integer("capacity"),
    bookingEnabled: boolean("booking_enabled").notNull().default(true),
    pricePerPersonCents: integer("price_per_person_cents"),
    depositPerPersonCents: integer("deposit_per_person_cents"), // surcharge éventuelle de l'acompte
    closesRegularBooking: boolean("closes_regular_booking").notNull().default(false),
    published: boolean("published").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("events_date_idx").on(t.date)],
);

export const RESERVATION_STATUSES = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CANCELLED",
  "REFUSED",
  "COMPLETED",
  "NO_SHOW",
  "EXPIRED",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const reservations = pgTable(
  "reservations",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    serviceName: text("service_name"),
    date: date("date", { mode: "string" }).notNull(),
    time: text("time").notNull(),
    partySize: integer("party_size").notNull(),
    status: text("status", { enum: RESERVATION_STATUSES }).notNull(),
    comment: text("comment"),
    internalNote: text("internal_note"),
    source: text("source", { enum: ["ONLINE", "ADMIN"] }).notNull().default("ONLINE"),
    depositDueCents: integer("deposit_due_cents").notNull().default(0),
    depositPaidCents: integer("deposit_paid_cents").notNull().default(0),
    refundedCents: integer("refunded_cents").notNull().default(0),
    holdExpiresAt: ts("hold_expires_at"),
    manageTokenHash: text("manage_token_hash").notNull().unique(),
    termsAcceptedAt: ts("terms_accepted_at"),
    cancellationRequestedAt: ts("cancellation_requested_at"),
    confirmedAt: ts("confirmed_at"),
    cancelledAt: ts("cancelled_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("reservations_date_idx").on(t.date),
    index("reservations_status_idx").on(t.status),
    index("reservations_customer_idx").on(t.customerId),
  ],
);

export const reservationHistory = pgTable(
  "reservation_history",
  {
    id: serial("id").primaryKey(),
    reservationId: integer("reservation_id")
      .notNull()
      .references(() => reservations.id, { onDelete: "cascade" }),
    actor: text("actor", { enum: ["ADMIN", "CUSTOMER", "SYSTEM"] }).notNull(),
    adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    changes: jsonb("changes"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("reservation_history_res_idx").on(t.reservationId)],
);

/* ------------------------------------------------------------------ */
/* Paiements Stripe                                                    */
/* ------------------------------------------------------------------ */
export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    reservationId: integer("reservation_id")
      .notNull()
      .references(() => reservations.id),
    stripeCheckoutSessionId: text("stripe_checkout_session_id").notNull().unique(),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("eur"),
    status: text("status", {
      enum: ["OPEN", "PAID", "FAILED", "EXPIRED", "REFUNDED", "PARTIALLY_REFUNDED"],
    }).notNull(),
    refundedCents: integer("refunded_cents").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("payments_reservation_idx").on(t.reservationId)],
);

export const refunds = pgTable("refunds", {
  id: serial("id").primaryKey(),
  paymentId: integer("payment_id")
    .notNull()
    .references(() => payments.id),
  stripeRefundId: text("stripe_refund_id").notNull().unique(),
  amountCents: integer("amount_cents").notNull(),
  reason: text("reason"),
  status: text("status").notNull(),
  adminId: integer("admin_id").references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  processedAt: ts("processed_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Carte                                                               */
/* ------------------------------------------------------------------ */
export const menuCategories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
});

export const menuItems = pgTable(
  "menu_items",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => menuCategories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    priceCents: integer("price_cents"),
    photoMediaId: uuid("photo_media_id").references(() => media.id, { onDelete: "set null" }),
    allergens: text("allergens").array().notNull().default(sql`'{}'::text[]`),
    available: boolean("available").notNull().default(true),
    visible: boolean("visible").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    sort: integer("sort").notNull().default(0),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("menu_items_category_idx").on(t.categoryId)],
);

/* ------------------------------------------------------------------ */
/* Contenus                                                            */
/* ------------------------------------------------------------------ */
export const galleryItems = pgTable("gallery_items", {
  id: serial("id").primaryKey(),
  mediaId: uuid("media_id")
    .notNull()
    .references(() => media.id, { onDelete: "cascade" }),
  caption: text("caption").notNull().default(""),
  category: text("category", { enum: ["SALLE", "PLATS", "KARAOKE", "EVENEMENTS"] })
    .notNull()
    .default("SALLE"),
  sort: integer("sort").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
});

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  kind: text("kind", { enum: ["PROMO", "INFO", "ALERTE"] }).notNull().default("INFO"),
  message: text("message").notNull(),
  linkUrl: text("link_url"),
  linkLabel: text("link_label"),
  startsAt: ts("starts_at"),
  endsAt: ts("ends_at"),
  active: boolean("active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  author: text("author").notNull(),
  rating: integer("rating").notNull(),
  text: text("text").notNull(),
  source: text("source").notNull(), // ex. « Google », « PagesJaunes »
  sourceUrl: text("source_url"),
  reviewDate: date("review_date", { mode: "string" }),
  visible: boolean("visible").notNull().default(true),
});

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  handled: boolean("handled").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const emailLog = pgTable("email_log", {
  id: serial("id").primaryKey(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  template: text("template").notNull(),
  status: text("status", { enum: ["SENT", "FAILED", "SKIPPED"] }).notNull(),
  error: text("error"),
  reservationId: integer("reservation_id").references(() => reservations.id, {
    onDelete: "set null",
  }),
  createdAt: ts("created_at").notNull().defaultNow(),
});

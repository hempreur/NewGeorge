import { z } from "zod";

const clean = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""));

export const nameField = clean(80).pipe(z.string().min(1, "Champ obligatoire"));
export const emailField = z.string().trim().toLowerCase().max(200).email("Adresse e-mail invalide");
export const phoneField = z
  .string()
  .trim()
  .max(30)
  .regex(/^\+?[0-9 ().-]{8,}$/, "Numéro de téléphone invalide");

export const contactSchema = z.object({
  name: nameField,
  email: emailField,
  phone: z.union([phoneField, z.literal("")]).optional(),
  subject: clean(120).pipe(z.string().min(2, "Indiquez un objet")),
  message: clean(4000).pipe(z.string().min(10, "Votre message est trop court")),
  consent: z.literal(true, { error: "Votre accord est nécessaire pour traiter votre demande" }),
  website: z.string().max(0).optional(), // pot de miel
  token: z.string(),
});

export const reservationSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  partySize: z.coerce.number().int().min(1).max(500),
  firstName: nameField,
  lastName: nameField,
  email: emailField,
  phone: phoneField,
  comment: clean(1000).optional().nullable(),
  eventId: z.coerce.number().int().positive().optional().nullable(),
  termsAccepted: z.literal(true, { error: "Vous devez accepter les conditions de réservation" }),
  website: z.string().max(0).optional(),
  token: z.string(),
});

export function firstIssue(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Données invalides";
}

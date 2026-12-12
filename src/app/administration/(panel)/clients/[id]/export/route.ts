import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";

/** Export des données d'un client (droit d'accès / portabilité). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return new Response("Non autorisé", { status: 401 });
  const id = Number((await params).id);
  const c = (await db.select().from(schema.customers).where(eq(schema.customers.id, id)))[0];
  if (!c) return new Response("Introuvable", { status: 404 });
  const res = await db.select().from(schema.reservations).where(eq(schema.reservations.customerId, id));
  await audit(admin, "Export des données d'un client", "customer", id);
  const data = {
    exportéLe: new Date().toISOString(),
    client: { prénom: c.firstName, nom: c.lastName, email: c.email, téléphone: c.phone, crééLe: c.createdAt },
    réservations: res.map((r) => ({
      référence: r.reference, date: r.date, heure: r.time, personnes: r.partySize, statut: r.status,
      demande: r.comment, acompteDûCentimes: r.depositDueCents, acomptePayéCentimes: r.depositPaidCents,
      rembourséCentimes: r.refundedCents, crééeLe: r.createdAt,
    })),
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="client-${id}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

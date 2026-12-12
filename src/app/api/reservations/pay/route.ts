import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isSameOrigin, sha256, getClientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { BookingError, expireHolds, startCheckout } from "@/lib/reservations";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  if (!(await rateLimit(`pay:${sha256(await getClientIp())}`, 20, 3600)))
    return NextResponse.json({ error: "Trop de tentatives." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token || body.token.length > 100) return NextResponse.json({ error: "Lien invalide." }, { status: 400 });
  await expireHolds();
  const r = (
    await db.select().from(schema.reservations).where(eq(schema.reservations.manageTokenHash, sha256(body.token))).limit(1)
  )[0];
  if (!r) return NextResponse.json({ error: "Réservation introuvable." }, { status: 404 });
  try {
    return NextResponse.json({ redirect: await startCheckout(r.id, body.token) });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[pay]", e);
    return NextResponse.json({ error: "Le paiement n'a pas pu être lancé. Réessayez dans un instant." }, { status: 502 });
  }
}

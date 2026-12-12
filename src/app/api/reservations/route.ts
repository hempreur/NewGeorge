import { NextResponse } from "next/server";
import { reservationSchema, firstIssue } from "@/lib/validation";
import { getClientIp, isSameOrigin, sha256 } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { checkFormToken } from "@/lib/form-token";
import {
  BookingError,
  createReservation,
  expireHolds,
  notifyReservation,
  startCheckout,
} from "@/lib/reservations";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const ip = await getClientIp();
  if (!(await rateLimit(`resa:${sha256(ip)}`, 20, 3600)))
    return NextResponse.json(
      { error: "Trop de tentatives de réservation depuis cette connexion. Réessayez plus tard ou appelez-nous." },
      { status: 429 },
    );
  const parsed = reservationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });
  const d = parsed.data;
  if (d.website || !checkFormToken("reservation", d.token, 3000, 6 * 3600_000))
    return NextResponse.json({ error: "La page a expiré. Rechargez-la puis recommencez." }, { status: 400 });
  if (!(await rateLimit(`resa-mail:${sha256(d.email)}`, 5, 3600)))
    return NextResponse.json({ error: "Trop de réservations pour cette adresse e-mail. Contactez-nous." }, { status: 429 });

  await expireHolds();
  try {
    const { reservation, manageToken } = await createReservation(
      {
        date: d.date,
        time: d.time,
        partySize: d.partySize,
        firstName: d.firstName,
        lastName: d.lastName,
        email: d.email,
        phone: d.phone,
        comment: d.comment ?? null,
        eventId: d.eventId ?? null,
        termsAccepted: d.termsAccepted,
      },
      { source: "ONLINE" },
    );
    if (reservation.status === "PENDING_PAYMENT") {
      try {
        const url = await startCheckout(reservation.id, manageToken);
        return NextResponse.json({ redirect: url, reference: reservation.reference });
      } catch (e) {
        console.error("[checkout]", e);
        return NextResponse.json({
          redirect: `/reservation/gerer/${manageToken}?paiement=erreur`,
          reference: reservation.reference,
        });
      }
    }
    await notifyReservation(reservation.id, reservation.status === "CONFIRMED" ? "CONFIRMED" : "RECEIVED", {
      manageToken,
    });
    return NextResponse.json({ redirect: `/reservation/gerer/${manageToken}?nouvelle=1`, reference: reservation.reference });
  } catch (e) {
    if (e instanceof BookingError)
      return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "UNAVAILABLE" ? 409 : 400 });
    console.error("[reservation]", e);
    return NextResponse.json({ error: "Une erreur est survenue. Votre réservation n'a pas été enregistrée." }, { status: 500 });
  }
}

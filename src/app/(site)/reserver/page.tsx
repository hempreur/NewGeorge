import type { Metadata } from "next";
import { and, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/form-token";
import { BookingWizard } from "@/components/site/BookingWizard";
import { eventRemaining } from "@/lib/availability";
import { computeDeposit } from "@/lib/reservations";
import { formatDay, formatTime, todayParis } from "@/lib/time";
import { stripeConfigured } from "@/lib/stripe";
import { PageHero } from "@/components/site/PageHero";
import { VITRINE } from "@/lib/base-path";

export const metadata: Metadata = {
  title: "Réserver une table",
  description: "Réservez votre table au New George's en quelques clics : choisissez la date, l'heure et le nombre de personnes.",
};

export default async function ReservePage({
  searchParams,
}: {
  searchParams: Promise<{ evenement?: string; paiement?: string }>;
}) {
  const sp = await searchParams;
  const s = await getSettings();
  let event = null;
  const evId = Number(sp.evenement);
  if (evId) {
    const e = (
      await db
        .select()
        .from(schema.events)
        .where(and(eq(schema.events.id, evId), eq(schema.events.published, true), gte(schema.events.date, todayParis())))
        .limit(1)
    )[0];
    if (e && e.bookingEnabled) {
      event = {
        id: e.id,
        title: e.title,
        dateLabel: formatDay(e.date),
        timeLabel: formatTime(e.startTime),
        remaining: await eventRemaining(e),
        depositPerPerson: computeDeposit(s, 1, e) > 0 ? Math.round(computeDeposit(s, 10, e) / 10) : 0,
      };
    }
  }
  const depositNeeded = s.deposit.mode !== "NONE" || (event?.depositPerPerson ?? 0) > 0;
  const paymentsDown = depositNeeded && !stripeConfigured();

  return (
    <>
    <PageHero kicker={event ? event.title : "Votre soirée commence ici"} title={event ? "Réserver pour l'événement" : "Réserver une table"} />
    <div className="section pb-10 pt-4">
      {VITRINE ? (
        <div className="card-lux mx-auto max-w-xl p-8 text-center">
          <p className="font-script text-4xl text-or-pale">Très bientôt</p>
          <p className="mt-3 text-lg">La réservation en ligne ouvrira avec le lancement officiel du site.</p>
          <p className="mt-2 text-creme-dim">D&apos;ici là, réservez par téléphone ou directement au restaurant.</p>
        </div>
      ) : !s.booking.enabled || paymentsDown ? (
        <div className="max-w-xl border border-or/30 p-8">
          <p className="text-lg">La réservation en ligne est momentanément indisponible.</p>
          <p className="mt-2 text-creme-dim">
            Contactez-nous {s.contact.phone ? <>au <a className="text-or-clair" href={`tel:${s.contact.phone.replace(/\s/g, "")}`}>{s.contact.phone}</a></> : "par téléphone"} pour réserver.
          </p>
        </div>
      ) : (
        <BookingWizard
          token={issueFormToken("reservation")}
          maxParty={s.booking.maxPartySizeOnline}
          minParty={s.booking.minPartySize}
          largeGroupMessage={s.booking.largeGroupMessage}
          cancellationPolicy={s.texts.cancellationPolicy.split("\n").filter(Boolean)}
          bookingNote={s.texts.bookingNote}
          depositMode={s.deposit.mode}
          holdMinutes={Math.max(30, s.booking.holdMinutes)}
          event={event}
          phone={s.contact.phone}
          paymentCancelled={sp.paiement === "annule"}
        />
      )}
    </div>
    </>
  );
}

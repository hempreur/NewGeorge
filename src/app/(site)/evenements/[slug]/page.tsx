import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { mediaUrl } from "@/lib/media";
import { formatDay, formatEuros, formatTime, todayParis } from "@/lib/time";
import { eventRemaining } from "@/lib/availability";
import { EventDate } from "@/components/site/EventDate";
import { Paragraphs } from "@/components/site/Paragraphs";
import { getSettings } from "@/lib/settings";
import { computeDeposit } from "@/lib/reservations";

async function load(slug: string) {
  const rows = await db
    .select()
    .from(schema.events)
    .where(and(eq(schema.events.slug, slug), eq(schema.events.published, true)))
    .limit(1);
  return rows[0];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await load((await params).slug);
  return e ? { title: e.title, description: e.summary || undefined } : {};
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const [rem, settings] = await Promise.all([eventRemaining(e), getSettings()]);
  const past = e.date < todayParis();
  const depositPP = computeDeposit(settings, 1, e);
  const poster = mediaUrl(e.posterMediaId);
  return (
    <article className="section grid gap-12 pb-10 pt-16 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <Link href="/evenements" className="text-sm text-cendre hover:text-or-clair">Tous les événements</Link>
        <div className="mt-6 flex items-start gap-6">
          <EventDate date={e.date} large />
          <div>
            <h1 className="text-5xl sm:text-6xl">{e.title}</h1>
            <p className="mt-3 text-creme-dim">
              {formatDay(e.date)}, {formatTime(e.startTime)}
              {e.endTime ? ` – ${formatTime(e.endTime)}` : ""}
            </p>
          </div>
        </div>
        <div className="mt-10 max-w-prose">
          <Paragraphs text={e.description || e.summary} className="mb-4 text-lg text-creme-dim" />
        </div>
        <dl className="mt-10 grid max-w-md grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-t border-anthracite-line pt-6 text-sm">
          {e.pricePerPersonCents != null && (<><dt className="text-cendre">Prix</dt><dd>{formatEuros(e.pricePerPersonCents)} par personne</dd></>)}
          {depositPP > 0 && (<><dt className="text-cendre">Acompte</dt><dd>{formatEuros(depositPP)} par personne à la réservation</dd></>)}
          {rem != null && (<><dt className="text-cendre">Places</dt><dd>{rem === 0 ? "Complet" : `${rem} disponible(s)`}</dd></>)}
        </dl>
        <div className="mt-10">
          {past ? (
            <p className="text-cendre">Cet événement est terminé.</p>
          ) : e.bookingEnabled && rem !== 0 ? (
            <Link href={`/reserver?evenement=${e.id}`} className="btn-gold">Réserver pour cet événement</Link>
          ) : rem === 0 ? (
            <p className="text-or-clair">Cet événement est complet.</p>
          ) : (
            <p className="text-creme-dim">Réservations par téléphone ou via le <Link href="/contact" className="underline">formulaire de contact</Link>.</p>
          )}
        </div>
      </div>
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt={`Affiche : ${e.title}`} className="w-full self-start border border-or/25" />
      )}
    </article>
  );
}

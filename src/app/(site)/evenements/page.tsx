import type { Metadata } from "next";
import Link from "next/link";
import { upcomingEvents } from "@/lib/public-data";
import { mediaUrl } from "@/lib/media";
import { formatEuros, formatTime } from "@/lib/time";
import { EventDate } from "@/components/site/EventDate";
import { eventRemaining } from "@/lib/availability";
import { PageHero } from "@/components/site/PageHero";
import { Chevron } from "@/components/site/Icons";

export const metadata: Metadata = {
  title: "Événements & soirées karaoké",
  description: "Soirées karaoké, soirées à thème et événements privés au New George's, Aulnay-sous-Bois.",
};

const KIND = { KARAOKE: "Soirée karaoké", SPECIAL: "Événement spécial", THEME: "Soirée à thème", PRIVATE: "Événement privé" };

export default async function EventsPage() {
  const events = await upcomingEvents();
  const remaining = await Promise.all(events.map((e) => eventRemaining(e)));
  return (
    <>
    <PageHero kicker="Soirées animées" title="Événements">
        <p>
          Karaoké le mercredi, le vendredi, le samedi et le dimanche, soirées à thème et événements spéciaux.
          Vous préparez un anniversaire, un baptême ou un repas d&apos;entreprise ?{" "}
          <Link href="/contact?sujet=evenement" className="text-or-clair underline underline-offset-4">Parlons-en</Link>.
        </p>
    </PageHero>
    <div className="section pb-10">
      {events.length === 0 ? (
        <p className="mt-4 text-center text-cendre">Aucun événement n&apos;est programmé pour le moment. Revenez bientôt.</p>
      ) : (
        <ul className="mt-4 space-y-6">
          {events.map((e, i) => {
            const rem = remaining[i];
            const full = rem === 0;
            return (
              <li key={e.id} className="card-lux grid gap-6 p-5 transition-shadow hover:shadow-[0_0_40px_-12px_rgba(230,201,119,.55)] sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-7">
                <div className="flex items-center gap-5">
                  <EventDate date={e.date} />
                  {e.posterMediaId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(e.posterMediaId)!} alt="" loading="lazy" className="hidden h-24 w-20 object-cover sm:block" />
                  )}
                </div>
                <div>
                  <p className="text-sm text-or">{KIND[e.kind]}</p>
                  <h2 className="text-3xl">
                    <Link href={`/evenements/${e.slug}`} className="hover:text-or-clair">{e.title}</Link>
                  </h2>
                  <p className="mt-1 text-sm text-cendre">
                    {formatTime(e.startTime)}
                    {e.endTime ? ` – ${formatTime(e.endTime)}` : ""}
                    {e.pricePerPersonCents != null ? `, ${formatEuros(e.pricePerPersonCents)} par personne` : ""}
                    {rem != null && !full && rem <= 15 ? `, plus que ${rem} places` : ""}
                  </p>
                  {e.summary && <p className="mt-2 max-w-prose text-creme-dim">{e.summary}</p>}
                </div>
                <div className="flex flex-wrap gap-3">
                  {e.bookingEnabled && !full ? (
                    <Link href={`/reserver?evenement=${e.id}`} className="btn-gold">Réserver pour cet événement</Link>
                  ) : full ? (
                    <span className="btn border border-anthracite-line text-cendre">Complet</span>
                  ) : null}
                  <Link href={`/evenements/${e.slug}`} className="btn-outline">Détails<Chevron /></Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </>
  );
}

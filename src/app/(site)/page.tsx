import Link from "next/link";
import { cookies } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSiteChrome, upcomingEvents } from "@/lib/public-data";
import { mediaUrl } from "@/lib/media";
import { formatEuros, formatTime } from "@/lib/time";
import { EntryGate } from "@/components/site/EntryGate";
import { Logo } from "@/components/site/Logo";
import { AzulejoPattern, AzulejoTile } from "@/components/site/Azulejo";
import { Paragraphs } from "@/components/site/Paragraphs";
import { MapEmbed } from "@/components/site/MapEmbed";
import { EventDate } from "@/components/site/EventDate";

export default async function HomePage() {
  const jar = await cookies();
  const showGate = !jar.get("ng_entree");
  const { settings, logoUrl } = await getSiteChrome();
  const g = settings.general;
  const c = settings.contact;

  const [featured, events, gallery, reviews] = await Promise.all([
    g.showFeaturedDishes
      ? db
          .select()
          .from(schema.menuItems)
          .where(and(eq(schema.menuItems.featured, true), eq(schema.menuItems.visible, true)))
          .orderBy(asc(schema.menuItems.sort))
          .limit(6)
      : [],
    upcomingEvents(3),
    g.showGallery
      ? db.select().from(schema.galleryItems).where(eq(schema.galleryItems.visible, true)).orderBy(asc(schema.galleryItems.sort)).limit(12)
      : [],
    g.showReviews ? db.select().from(schema.reviews).where(eq(schema.reviews.visible, true)).limit(6) : [],
  ]);

  const hero = mediaUrl(g.heroMediaId);
  const about = mediaUrl(g.aboutMediaId);
  const karaoke = mediaUrl(g.karaokeMediaId);
  const fullAddress = `${c.address}, ${c.postalCode} ${c.city}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: "New George's",
    servesCuisine: ["Portugaise", "Française"],
    address: {
      "@type": "PostalAddress",
      streetAddress: c.address,
      postalCode: c.postalCode,
      addressLocality: c.city,
      addressCountry: "FR",
    },
    telephone: c.phone || undefined,
    acceptsReservations: true,
  };

  return (
    <>
      {showGate && <EntryGate logoUrl={logoUrl} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* ---------------- Bannière ---------------- */}
      <section className="relative -mt-20 flex min-h-[100svh] items-end overflow-hidden pb-20 pt-32 sm:items-center sm:pb-0">
        {hero ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-r from-noir via-noir/75 to-noir/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-noir via-transparent to-noir/60" />
          </>
        ) : (
          <>
            <AzulejoPattern className="absolute inset-0" opacity={0.1} size={140} />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(201,162,74,.18),transparent_55%)]" />
            <AzulejoTile strokeWidth={0.3} className="absolute -right-[10vmin] top-1/2 hidden h-[80vmin] w-[80vmin] -translate-y-1/2 opacity-60 lg:block" />
          </>
        )}
        <div className="section relative">
          <div className="max-w-2xl">
            {logoUrl && <Logo logoUrl={logoUrl} size="md" className="mb-8 block" />}
            <h1 className="text-5xl leading-[1.02] sm:text-7xl">{g.heroTitle}</h1>
            <p className="mt-6 max-w-xl text-lg text-creme-dim">{g.heroText}</p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/reserver" className="btn-gold">Réserver une table</Link>
              <Link href="/menu" className="btn-outline">Découvrir notre menu</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Présentation ---------------- */}
      <section className="section grid items-center gap-12 py-24 md:grid-cols-2 md:gap-20">
        <div className="relative order-2 md:order-1">
          {about ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={about} alt="La salle du New George's" loading="lazy" className="aspect-[4/5] w-full object-cover" />
          ) : (
            <div className="relative flex aspect-[4/5] items-center justify-center border border-or/25 bg-anthracite">
              <AzulejoTile strokeWidth={0.5} className="h-2/3 w-2/3 opacity-80" />
            </div>
          )}
          <div aria-hidden className="absolute -bottom-4 -right-4 -z-10 h-full w-full border border-or/30" />
        </div>
        <div className="order-1 md:order-2">
          <h2 className="text-4xl sm:text-5xl">{g.aboutTitle}</h2>
          <div className="rule-gold my-6 w-24" />
          <Paragraphs text={g.aboutText} className="mb-4 max-w-prose text-creme-dim" />
          <h3 className="mt-10 text-2xl text-or-clair">{g.cuisineTitle}</h3>
          <Paragraphs text={g.cuisineText} className="mt-2 max-w-prose text-creme-dim" />
        </div>
      </section>

      {/* ---------------- Spécialités ---------------- */}
      {featured.length > 0 && (
        <section className="border-y border-or/15 bg-anthracite/40 py-24">
          <div className="section">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
              <h2 className="text-4xl sm:text-5xl">Quelques spécialités</h2>
              <Link href="/menu" className="text-or-clair underline-offset-8 hover:underline">Voir toute la carte</Link>
            </div>
            <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((d) => (
                <li key={d.id}>
                  {d.photoMediaId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(d.photoMediaId)!} alt={d.name} loading="lazy" className="mb-5 aspect-[4/3] w-full object-cover" />
                  )}
                  <div className="flex items-baseline gap-3">
                    <h3 className="text-2xl">{d.name}</h3>
                    <span aria-hidden className="flex-1 border-b border-dotted border-or/40" />
                    {d.priceCents != null && <span className="text-or-clair">{formatEuros(d.priceCents)}</span>}
                  </div>
                  {d.description && <p className="mt-2 text-sm text-cendre">{d.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ---------------- Karaoké ---------------- */}
      <section className="relative overflow-hidden py-28">
        {karaoke ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={karaoke} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-40" />
            <div className="absolute inset-0 bg-gradient-to-b from-noir via-noir/60 to-noir" />
          </>
        ) : (
          <div aria-hidden className="absolute left-1/2 top-0 h-[140%] w-[70%] -translate-x-1/2 bg-[conic-gradient(from_180deg_at_50%_0%,transparent_160deg,rgba(230,201,119,.13)_180deg,transparent_200deg)]" />
        )}
        <div className="section relative text-center">
          <h2 className="text-5xl sm:text-6xl">{g.karaokeTitle}</h2>
          <Paragraphs text={g.karaokeText} className="mx-auto mt-6 max-w-2xl text-lg text-creme-dim" />
          <Link href="/evenements" className="btn-outline mt-10">Voir les prochaines soirées</Link>
        </div>
      </section>

      {/* ---------------- Événements ---------------- */}
      <section className="section py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="text-4xl sm:text-5xl">{g.eventsTitle}</h2>
            <Paragraphs text={g.eventsText} className="mt-6 max-w-prose text-creme-dim" />
            <Link href="/contact?sujet=evenement" className="btn-outline mt-8">Organiser un événement</Link>
          </div>
          {events.length > 0 ? (
            <ul className="divide-y divide-anthracite-line border-y border-anthracite-line">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/evenements/${e.slug}`} className="group flex items-center gap-6 py-6">
                    <EventDate date={e.date} />
                    <div className="flex-1">
                      <h3 className="text-2xl transition-colors group-hover:text-or-clair">{e.title}</h3>
                      <p className="text-sm text-cendre">
                        À partir de {formatTime(e.startTime)}
                        {e.summary ? `. ${e.summary}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="self-center text-cendre">
              Le programme des prochaines soirées sera bientôt annoncé. Suivez-nous ou appelez-nous pour en savoir plus.
            </p>
          )}
        </div>
      </section>

      {/* ---------------- Galerie ---------------- */}
      {gallery.length > 0 && (
        <section className="py-16" aria-labelledby="galerie">
          <h2 id="galerie" className="section mb-10 text-4xl sm:text-5xl">En images</h2>
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((p, i) => (
              <li key={p.id} className={i % 7 === 0 ? "sm:col-span-2 sm:row-span-2" : ""}>
                <figure className="group relative h-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mediaUrl(p.mediaId)!}
                    alt={p.caption || "Photographie du New George's"}
                    loading="lazy"
                    className="aspect-square h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  {p.caption && (
                    <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-noir/90 to-transparent p-4 text-sm text-creme opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      {p.caption}
                    </figcaption>
                  )}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------- Avis ---------------- */}
      {reviews.length > 0 && (
        <section className="section py-20">
          <h2 className="mb-10 text-4xl sm:text-5xl">Ils en parlent</h2>
          <ul className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id} className="border-l border-or/50 pl-6">
                <p className="text-or-clair" aria-label={`${r.rating} sur 5`}>{"★".repeat(r.rating)}<span className="text-anthracite-line">{"★".repeat(5 - r.rating)}</span></p>
                <blockquote className="mt-3 font-display text-xl italic leading-snug">« {r.text} »</blockquote>
                <p className="mt-3 text-sm text-cendre">
                  {r.author}, avis publié sur{" "}
                  {r.sourceUrl ? (
                    <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-or-clair">{r.source}</a>
                  ) : (
                    r.source
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------------- Accès ---------------- */}
      <section className="section grid gap-12 py-24 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-4xl sm:text-5xl">Venir chez nous</h2>
          <address className="mt-6 not-italic text-lg leading-8 text-creme">
            {c.address}
            <br />
            {c.postalCode} {c.city}
          </address>
          {c.access && <p className="mt-3 text-creme-dim">{c.access}</p>}
          {c.phone && (
            <p className="mt-6">
              <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="font-display text-3xl text-or-clair hover:text-or-pale">{c.phone}</a>
            </p>
          )}
          <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-8 gap-y-1.5 text-sm">
            {c.hours.map((h) => (
              <div key={h.day} className="contents">
                <dt className="text-creme-dim">{h.day}</dt>
                <dd className="text-cendre">{h.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <MapEmbed query={`New George's, ${fullAddress}`} label={fullAddress} />
      </section>
    </>
  );
}

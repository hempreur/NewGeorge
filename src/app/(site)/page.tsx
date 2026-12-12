import Link from "next/link";
import { asset } from "@/lib/base-path";
import { cookies } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSiteChrome, upcomingEvents } from "@/lib/public-data";
import { mediaUrl } from "@/lib/media";
import { formatEuros, formatTime } from "@/lib/time";
import { EntryGate } from "@/components/site/EntryGate";
import { Ornament } from "@/components/site/Ornament";
import { Chevron, IconCalendar, IconCloche, IconMicro, IconStar } from "@/components/site/Icons";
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

  // Photos téléversées dans l'administration, sinon visuels d'ambiance par défaut.
  const hero = mediaUrl(g.heroMediaId) ?? asset("/ambiance/salle.webp");
  const about = mediaUrl(g.aboutMediaId) ?? asset("/ambiance/salle.webp");
  const karaoke = mediaUrl(g.karaokeMediaId);
  const dishImg = featured.find((d) => d.photoMediaId)?.photoMediaId;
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
      <section className="relative -mt-24 overflow-hidden pt-24">
        <div className="absolute inset-y-0 right-0 w-full lg:w-[68%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero} alt="" className="h-full w-full object-cover" fetchPriority="high" />
          <div className="absolute inset-0 bg-gradient-to-r from-noir via-noir/70 to-transparent lg:via-noir/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-noir via-transparent to-noir/70" />
        </div>
        <div aria-hidden className="absolute -left-40 top-1/3 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(201,162,74,.14),transparent_65%)]" />
        <div className="section relative flex min-h-[78svh] items-center py-20">
          <div className="max-w-2xl">
            <p className="font-script text-5xl text-creme glow-text sm:text-6xl">Bienvenue chez</p>
            <h1 className="mt-1 font-brand text-[2.6rem] font-semibold leading-none tracking-wide text-metal sm:whitespace-nowrap sm:text-6xl lg:text-7xl">
              NEW GEORGE&apos;S
            </h1>
            <p className="mt-4 font-script text-3xl text-creme/90 sm:text-4xl">{g.heroTitle}</p>
            <Ornament className="mt-5" width="w-56" />
            <p className="mt-5 max-w-lg text-lg text-creme-dim">{g.heroText}</p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link href="/reserver" className="btn-gold">
                <IconCalendar className="h-4 w-4" />
                Réserver une table
              </Link>
              <Link href="/menu" className="btn-outline">
                Découvrir notre menu
                <Chevron />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Atouts ---------------- */}
      <section aria-label="Nos atouts" className="relative border-y border-or/25 bg-gradient-to-b from-anthracite/60 to-noir">
        <ul className="section grid grid-cols-2 lg:grid-cols-4">
          {[
            { icon: IconCloche, label: "Cuisine portugaise", href: "/menu" },
            { icon: IconMicro, label: "Soirées karaoké", href: "/evenements" },
            { icon: IconCalendar, label: "Réservation en ligne", href: "/reserver" },
            { icon: IconStar, label: "Événements privés", href: "/contact?sujet=evenement" },
          ].map((f, i) => (
            <li key={f.label} className={`${i % 2 ? "border-l" : ""} ${i === 2 ? "lg:border-l" : ""} border-or/25 ${i > 1 ? "border-t lg:border-t-0" : ""}`}>
              <Link href={f.href} className="group flex flex-col items-center gap-3 px-4 py-8 text-center">
                <f.icon className="h-10 w-10 text-or-clair drop-shadow-[0_0_10px_rgba(230,201,119,.5)] transition-transform duration-300 group-hover:-translate-y-0.5" />
                <span className="font-display text-xl text-creme transition-colors group-hover:text-or-clair">{f.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- Cartes ---------------- */}
      <section className="section grid gap-6 py-20 lg:grid-cols-[1.7fr_1fr]">
        <Link href="/menu" className="card-lux group grid min-h-72 sm:grid-cols-[1fr_1.1fr]">
          <div className="relative z-10 flex flex-col justify-center p-8 sm:p-10">
            <h2 className="font-script text-5xl font-normal text-or-pale glow-text sm:text-6xl">Notre carte</h2>
            <p className="mt-3 max-w-xs text-creme-dim">{g.cuisineText}</p>
            <span className="btn-outline mt-6 self-start px-5 py-2 text-sm">
              Voir le menu
              <Chevron />
            </span>
          </div>
          <div className="relative min-h-56">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={dishImg ? mediaUrl(dishImg)! : asset("/ambiance/plat.webp")} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1a160e] via-transparent to-transparent sm:from-[#16130c]" />
          </div>
        </Link>
        <Link href="/reserver" className="card-lux group flex flex-col items-center justify-center p-8 text-center sm:p-10">
          <IconCalendar className="h-12 w-12 text-or-clair drop-shadow-[0_0_10px_rgba(230,201,119,.5)]" />
          <h2 className="mt-4 font-display text-3xl text-or-pale">Réservez votre table</h2>
          <p className="mt-2 max-w-xs text-creme-dim">En quelques clics, choisissez votre date, votre heure et le nombre de convives.</p>
          <span className="btn-outline mt-6 px-5 py-2 text-sm">
            Réserver maintenant
            <Chevron />
          </span>
        </Link>
      </section>

      {/* ---------------- Présentation ---------------- */}
      <section className="section grid items-center gap-12 py-16 md:grid-cols-2 md:gap-20">
        <div className="relative order-2 md:order-1">
          <div className="overflow-hidden rounded-t-full border border-or/50 p-2 shadow-[0_0_50px_-20px_rgba(230,201,119,.6)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={about} alt="La salle du New George's" loading="lazy" className="aspect-[4/5] w-full rounded-t-full object-cover" />
          </div>
        </div>
        <div className="order-1 md:order-2">
          <p className="font-script text-4xl text-or-clair">Notre maison</p>
          <h2 className="mt-1 text-4xl sm:text-5xl">{g.aboutTitle}</h2>
          <Ornament className="my-6" width="w-48" />
          <Paragraphs text={g.aboutText} className="mb-4 max-w-prose text-creme-dim" />
          <h3 className="mt-8 text-2xl text-or-clair">{g.cuisineTitle}</h3>
          <Paragraphs text={g.cuisineText} className="mt-2 max-w-prose text-creme-dim" />
          <Link href="/menu" className="btn-outline mt-8">
            Découvrir la carte
            <Chevron />
          </Link>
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
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/ambiance/salle-flou.webp")} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-50" />
            <div className="absolute inset-0 bg-gradient-to-b from-noir via-noir/40 to-noir" />
          </>
        )}
        <div aria-hidden className="absolute left-1/2 top-0 h-[140%] w-[70%] -translate-x-1/2 bg-[conic-gradient(from_180deg_at_50%_0%,transparent_160deg,rgba(230,201,119,.16)_180deg,transparent_200deg)]" />
        <div className="section relative text-center">
          <IconMicro className="mx-auto mb-4 h-12 w-12 text-or-clair drop-shadow-[0_0_14px_rgba(230,201,119,.6)]" />
          <h2 className="font-script text-6xl font-normal text-or-pale glow-text sm:text-7xl">{g.karaokeTitle}</h2>
          <Ornament className="mx-auto mt-4" width="w-60" />
          <Paragraphs text={g.karaokeText} className="mx-auto mt-6 max-w-2xl text-lg text-creme-dim" />
          <Link href="/evenements" className="btn-outline mt-10">Voir les prochaines soirées<Chevron /></Link>
        </div>
      </section>

      {/* ---------------- Événements ---------------- */}
      <section className="section py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="font-script text-4xl text-or-clair">Fêtes &amp; réceptions</p>
            <h2 className="mt-1 text-4xl sm:text-5xl">{g.eventsTitle}</h2>
            <Paragraphs text={g.eventsText} className="mt-6 max-w-prose text-creme-dim" />
            <Link href="/contact?sujet=evenement" className="btn-outline mt-8">Organiser un événement<Chevron /></Link>
          </div>
          {events.length > 0 ? (
            <ul className="card-lux divide-y divide-or/15 self-start px-6">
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
          <h2 id="galerie" className="section mb-10 font-script text-6xl font-normal text-or-pale">En images</h2>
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
          <h2 className="mb-10 font-script text-6xl font-normal text-or-pale">Ils en parlent</h2>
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
          <p className="font-script text-4xl text-or-clair">À bientôt</p>
          <h2 className="mt-1 text-4xl sm:text-5xl">Venir chez nous</h2>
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

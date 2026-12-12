import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { issueFormToken } from "@/lib/form-token";
import { ContactForm } from "@/components/site/ContactForm";
import { MapEmbed } from "@/components/site/MapEmbed";
import { PageHero } from "@/components/site/PageHero";
import { VITRINE } from "@/lib/base-path";

export const metadata: Metadata = {
  title: "Contact & accès",
  description: "Adresse, horaires et contact du New George's, 6 avenue de la Gare de l'Abbaye, Aulnay-sous-Bois.",
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sujet?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const c = s.contact;
  const full = `${c.address}, ${c.postalCode} ${c.city}`;
  const socials = [
    { href: c.facebook, label: "Facebook" },
    { href: c.instagram, label: "Instagram" },
    { href: c.tiktok, label: "TikTok" },
  ].filter((x) => x.href);
  return (
    <>
    <PageHero kicker="Au plaisir de vous recevoir" title="Contact" />
    <div className="section pb-10">
      <div className="mt-4 grid gap-16 lg:grid-cols-[1fr_1.5fr]">
        <div className="card-lux space-y-10 self-start p-8">
          <section>
            <h2 className="text-2xl text-or-clair">Adresse</h2>
            <address className="mt-2 not-italic text-lg leading-8">{c.address}<br />{c.postalCode} {c.city}</address>
            {c.access && <p className="mt-2 text-sm text-creme-dim">{c.access}</p>}
          </section>
          {(c.phone || c.email) && (
            <section>
              <h2 className="text-2xl text-or-clair">Nous joindre</h2>
              {c.phone && <p className="mt-2 text-lg"><a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-or-clair">{c.phone}</a></p>}
              {c.email && <p className="mt-1"><a href={`mailto:${c.email}`} className="text-creme-dim hover:text-or-clair">{c.email}</a></p>}
            </section>
          )}
          <section>
            <h2 className="text-2xl text-or-clair">Horaires d&apos;ouverture</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-8 gap-y-1.5">
              {c.hours.map((h) => (
                <div key={h.day} className="contents">
                  <dt className="text-creme-dim">{h.day}</dt>
                  <dd className="text-cendre">{h.text}</dd>
                </div>
              ))}
            </dl>
          </section>
          {socials.length > 0 && (
            <section>
              <h2 className="text-2xl text-or-clair">Réseaux sociaux</h2>
              <ul className="mt-2 flex gap-5">
                {socials.map((x) => (
                  <li key={x.label}><a href={x.href} target="_blank" rel="noopener noreferrer" className="text-creme-dim underline-offset-4 hover:text-or-clair hover:underline">{x.label}</a></li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="space-y-12">
          <MapEmbed query={`New George's, ${full}`} label={full} />
          <section>
            <h2 className="mb-6 text-3xl">Écrire au restaurant</h2>
            {VITRINE ? (
              <p className="card-lux p-6 text-creme-dim">
                Le formulaire de contact sera disponible à l&apos;ouverture du site. En attendant, appelez-nous ou passez nous voir.
              </p>
            ) : (
              <ContactForm
                token={issueFormToken("contact")}
                defaultSubject={sp.sujet === "evenement" ? "Organisation d'un événement" : undefined}
              />
            )}
          </section>
        </div>
      </div>
    </div>
    </>
  );
}

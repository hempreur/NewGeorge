import Link from "next/link";
import type { Settings } from "@/lib/settings";
import { Logo } from "./Logo";
import { Ornament } from "./Ornament";

export function Footer({ settings, logoUrl }: { settings: Settings; logoUrl: string | null }) {
  const c = settings.contact;
  const socials = [
    { href: c.facebook, label: "Facebook" },
    { href: c.instagram, label: "Instagram" },
    { href: c.tiktok, label: "TikTok" },
  ].filter((s) => s.href);
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-or/40 bg-gradient-to-b from-[#0d0b07] to-noir">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-64 w-[60rem] -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,rgba(201,162,74,.16),transparent_70%)]" />
      <div className="section relative flex flex-col items-center pt-14 text-center">
        <Ornament width="w-80" />
        <p className="mt-3 font-brand text-2xl tracking-[0.3em] text-metal">NEW GEORGE&apos;S</p>
        <p className="mt-1 font-script text-3xl text-creme/90">{settings.general.tagline}</p>
      </div>
      <div className="section relative grid gap-12 py-16 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <Logo logoUrl={logoUrl} size="md" />
          <p className="mt-4 max-w-xs text-sm text-cendre">Restaurant franco-portugais &amp; soirées karaoké à Aulnay-sous-Bois.</p>
        </div>
        <div>
          <h2 className="mb-3 font-brand text-sm tracking-[0.2em] text-or-clair">Nous trouver</h2>
          <address className="not-italic text-sm leading-7 text-creme-dim">
            {c.address}
            <br />
            {c.postalCode} {c.city}
            {c.phone && (
              <>
                <br />
                <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:text-or-clair">{c.phone}</a>
              </>
            )}
            {c.email && (
              <>
                <br />
                <a href={`mailto:${c.email}`} className="hover:text-or-clair">{c.email}</a>
              </>
            )}
          </address>
        </div>
        <div>
          <h2 className="mb-3 font-brand text-sm tracking-[0.2em] text-or-clair">Horaires</h2>
          <ul className="space-y-1 text-sm text-creme-dim">
            {c.hours.map((h) => (
              <li key={h.day} className="flex justify-between gap-4">
                <span>{h.day}</span>
                <span className="text-right text-cendre">{h.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-brand text-sm tracking-[0.2em] text-or-clair">Le site</h2>
          <ul className="space-y-1.5 text-sm text-creme-dim">
            <li><Link className="hover:text-or-clair" href="/reserver">Réserver</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/mentions-legales">Mentions légales</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/cgu">Conditions d&apos;utilisation</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/conditions-reservation">Conditions de réservation</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/annulation">Conditions d&apos;annulation</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/confidentialite">Confidentialité</Link></li>
            <li><Link className="hover:text-or-clair" href="/legal/cookies">Cookies</Link></li>
          </ul>
          {socials.length > 0 && (
            <ul className="mt-5 flex gap-4 text-sm">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-or hover:text-or-clair">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="rule-gold opacity-40" />
      <p className="section relative py-6 text-xs text-cendre">
        © {new Date().getFullYear()} New George&apos;s, Aulnay-sous-Bois. L&apos;abus d&apos;alcool est dangereux pour la santé, à consommer avec modération.
      </p>
    </footer>
  );
}

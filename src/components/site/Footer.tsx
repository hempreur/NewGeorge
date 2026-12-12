import Link from "next/link";
import type { Settings } from "@/lib/settings";
import { Logo } from "./Logo";
import { AzulejoPattern } from "./Azulejo";

export function Footer({ settings, logoUrl }: { settings: Settings; logoUrl: string | null }) {
  const c = settings.contact;
  const socials = [
    { href: c.facebook, label: "Facebook" },
    { href: c.instagram, label: "Instagram" },
    { href: c.tiktok, label: "TikTok" },
  ].filter((s) => s.href);
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-or/25 bg-noir">
      <AzulejoPattern className="pointer-events-none absolute inset-0" opacity={0.06} size={90} />
      <div className="section relative grid gap-12 py-16 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <Logo logoUrl={logoUrl} size="md" />
          <p className="mt-4 max-w-xs text-sm text-cendre">{settings.general.tagline}</p>
        </div>
        <div>
          <h2 className="mb-3 font-display text-xl text-or-clair">Nous trouver</h2>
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
          <h2 className="mb-3 font-display text-xl text-or-clair">Horaires</h2>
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
          <h2 className="mb-3 font-display text-xl text-or-clair">Le site</h2>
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

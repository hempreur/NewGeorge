"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Accueil" },
  { href: "/menu", label: "La carte" },
  { href: "/evenements", label: "Événements" },
  { href: "/contact", label: "Contact" },
];

export function Header({ logoUrl }: { logoUrl: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-500 ${
        scrolled || open ? "border-b border-or/20 bg-noir/90 backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="section flex h-20 items-center justify-between gap-6">
        <Link href="/" aria-label="New George's, retour à l'accueil" className="shrink-0">
          <Logo logoUrl={logoUrl} size="sm" />
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-9 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`relative py-2 text-[15px] transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-or after:transition-transform after:duration-300 hover:text-or-clair hover:after:scale-x-100 ${
                active(n.href) ? "text-or-clair after:scale-x-100" : "text-creme-dim"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/reserver" className="btn-outline px-5 py-2.5">
            Réserver une table
          </Link>
        </nav>
        <button
          type="button"
          className="relative z-50 flex h-11 w-11 items-center justify-center md:hidden"
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
          <span aria-hidden className="relative block h-3 w-6">
            <span className={`absolute left-0 h-px w-6 bg-or-clair transition-all duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-px w-6 bg-or-clair transition-all duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
        </button>
      </div>
      <div
        id="menu-mobile"
        hidden={!open}
        className="fixed inset-0 top-20 z-40 bg-noir px-6 pt-10 md:hidden"
      >
        <nav aria-label="Navigation mobile" className="flex flex-col gap-2">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`border-b border-anthracite-line py-4 font-display text-3xl ${active(n.href) ? "text-or-clair" : "text-creme"}`}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/reserver" className="btn-gold mt-8">
            Réserver une table
          </Link>
        </nav>
      </div>
    </header>
  );
}

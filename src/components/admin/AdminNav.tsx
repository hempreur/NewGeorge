"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const GROUPS: { title: string; items: { href: string; label: string; owner?: boolean }[] }[] = [
  {
    title: "Service",
    items: [
      { href: "/administration", label: "Tableau de bord" },
      { href: "/administration/reservations", label: "Réservations" },
      { href: "/administration/planning", label: "Planning" },
      { href: "/administration/clients", label: "Clients" },
      { href: "/administration/messages", label: "Messages" },
    ],
  },
  {
    title: "Établissement",
    items: [
      { href: "/administration/capacites", label: "Capacités & créneaux" },
      { href: "/administration/carte", label: "Carte" },
      { href: "/administration/evenements", label: "Événements" },
      { href: "/administration/contenus", label: "Contenus & galerie" },
    ],
  },
  {
    title: "Gestion",
    items: [
      { href: "/administration/paiements", label: "Paiements" },
      { href: "/administration/parametres", label: "Paramètres", owner: true },
      { href: "/administration/equipe", label: "Équipe", owner: true },
      { href: "/administration/journal", label: "Journal d'activité" },
      { href: "/administration/securite", label: "Mon compte & sécurité" },
    ],
  },
];

export function AdminNav({ isOwner, username, badges }: { isOwner: boolean; username: string; badges: Record<string, number> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (h: string) => (h === "/administration" ? path === h : path.startsWith(h));
  const nav = (
    <nav aria-label="Administration" className="space-y-7">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="mb-2 px-3 text-xs text-cendre">{g.title}</p>
          <ul>
            {g.items
              .filter((i) => !i.owner || isOwner)
              .map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active(i.href) ? "page" : undefined}
                    className={`flex min-h-11 items-center justify-between px-3 text-[15px] transition-colors ${
                      active(i.href) ? "border-l-2 border-or bg-or/10 text-or-clair" : "border-l-2 border-transparent text-creme-dim hover:bg-anthracite-light hover:text-creme"
                    }`}
                  >
                    {i.label}
                    {badges[i.href] ? <span className="min-w-6 bg-or px-1.5 text-center text-xs text-noir">{badges[i.href]}</span> : null}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <div className="sticky top-0 z-40 flex h-16 print:hidden items-center justify-between border-b border-anthracite-line bg-noir/95 px-4 backdrop-blur lg:hidden">
        <span className="font-display text-xl tracking-[0.12em] text-metal">NEW GEORGE&apos;S</span>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="btn-outline px-4 py-2">
          {open ? "Fermer" : "Menu"}
        </button>
      </div>
      {open && <div className="fixed inset-0 top-16 z-30 overflow-y-auto bg-noir p-4 lg:hidden">{nav}</div>}
      <aside className="sticky top-0 hidden print:!hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-anthracite-line bg-anthracite/40 p-4 lg:flex">
        <Link href="/administration" className="mb-8 px-3 pt-2 font-display text-2xl tracking-[0.12em] text-metal">NEW GEORGE&apos;S</Link>
        {nav}
        <div className="mt-auto px-3 pt-8 text-xs text-cendre">
          Connecté : {username}
          <br />
          <Link href="/" target="_blank" className="hover:text-or-clair">Voir le site public</Link>
        </div>
      </aside>
    </>
  );
}

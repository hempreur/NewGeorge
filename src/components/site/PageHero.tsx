import { Ornament } from "./Ornament";
import { asset } from "@/lib/base-path";

/** En-tête des pages intérieures : ambiance floutée, sur-titre manuscrit, titre et filet doré. */
export function PageHero({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="relative -mt-24 overflow-hidden pb-14 pt-40 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/ambiance/salle-flou.webp")} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-noir/80 via-noir/50 to-noir" />
      <div className="section relative">
        <p className="font-script text-4xl text-or-clair glow-text sm:text-5xl">{kicker}</p>
        <h1 className="mt-1 text-5xl sm:text-7xl">{title}</h1>
        <Ornament className="mx-auto mt-6" width="w-64" />
        {children && <div className="mx-auto mt-6 max-w-2xl text-lg text-creme-dim">{children}</div>}
      </div>
    </header>
  );
}

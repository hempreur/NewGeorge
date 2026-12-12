"use client";
import { useState } from "react";

/** Carte Google Maps chargée uniquement sur action de l'utilisateur (aucun cookie tiers avant). */
export function MapEmbed({ query, label }: { query: string; label: string }) {
  const [load, setLoad] = useState(false);
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`;
  const link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden border border-or/25 bg-anthracite sm:aspect-[16/10]">
      {load ? (
        <iframe
          title={`Carte : ${label}`}
          src={src}
          className="h-full w-full grayscale invert-[.9] hue-rotate-180 contrast-[.9]"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="max-w-sm text-sm text-creme-dim">
            La carte interactive est fournie par Google Maps, qui peut déposer des cookies.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setLoad(true)} className="btn-outline">
              Afficher la carte
            </button>
            <a href={link} target="_blank" rel="noopener noreferrer" className="btn px-4 text-or-clair underline-offset-4 hover:underline">
              Ouvrir l&apos;itinéraire
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

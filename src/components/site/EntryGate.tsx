"use client";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/base-path";
import { Logo } from "./Logo";
import { Ornament } from "./Ornament";
import { Chevron } from "./Icons";

/**
 * Page d'entrée immersive affichée à la première visite.
 * Passable (bouton « Passer », touche Échap), accessible au clavier,
 * respecte « réduire les animations ». Mémorisée par un cookie fonctionnel.
 */
export function EntryGate({ logoUrl }: { logoUrl: string | null }) {
  const [state, setState] = useState<"shown" | "leaving" | "gone">("shown");
  const btn = useRef<HTMLButtonElement>(null);

  const enter = () => {
    document.cookie = "ng_entree=1; path=/; max-age=2592000; samesite=lax";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setState("gone");
    setState("leaving");
    window.setTimeout(() => setState("gone"), 1100);
  };

  useEffect(() => {
    // Version figée (vitrine) : le HTML contient toujours l'introduction, on la masque si déjà vue.
    if (state === "shown" && document.cookie.includes("ng_entree=1")) setState("gone");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state !== "shown") return;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => btn.current?.focus({ preventScroll: true }), 1800);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && enter();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [state]);

  if (state === "gone") return null;
  return (
    <>
    <div
      id="ng-gate"
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenue chez New George's"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-noir transition-[opacity,clip-path] duration-1000 ease-[cubic-bezier(.7,0,.2,1)] ${
        state === "leaving" ? "pointer-events-none opacity-0 [clip-path:inset(50%_0_50%_0)]" : "opacity-100 [clip-path:inset(0_0_0_0)]"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/ambiance/salle-flou.webp")} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70" />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,.35)_0%,rgba(0,0,0,.8)_55%,#000_100%)]" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[42%] h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(230,201,119,.22) 0%, rgba(201,162,74,.06) 40%, transparent 65%)" }}
      />
      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="animate-logo-in drop-shadow-[0_0_40px_rgba(230,201,119,.45)]">
          <Logo logoUrl={logoUrl} size="xl" animated />
        </div>
        <p className="mt-6 animate-fade-in font-script text-4xl text-creme glow-text [animation-delay:1.3s] sm:text-5xl">
          Une expérience culinaire inoubliable
        </p>
        <Ornament className="mt-4 animate-fade-in [animation-delay:1.5s]" width="w-72" />
        <button
          ref={btn}
          type="button"
          onClick={enter}
          className="btn-outline mt-8 animate-fade-in px-12 py-4 font-brand text-lg tracking-[0.25em] [animation-delay:1.8s]"
        >
          ENTRER
          <Chevron className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={enter}
        className="absolute bottom-6 right-6 animate-fade-in text-sm text-cendre underline-offset-4 hover:text-or-clair hover:underline [animation-delay:.6s]"
      >
        Passer l&apos;introduction
      </button>
    </div>
    <script
      // Masque l'introduction avant l'affichage si le visiteur l'a déjà passée.
      dangerouslySetInnerHTML={{ __html: "if(document.cookie.indexOf('ng_entree=1')>-1){var g=document.getElementById('ng-gate');if(g)g.style.display='none';}" }}
    />
    </>
  );
}
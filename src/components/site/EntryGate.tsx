"use client";
import { useEffect, useRef, useState } from "react";
import { AzulejoTile } from "./Azulejo";
import { Logo } from "./Logo";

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenue chez New George's"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-noir transition-[opacity,clip-path] duration-1000 ease-[cubic-bezier(.7,0,.2,1)] ${
        state === "leaving" ? "pointer-events-none opacity-0 [clip-path:inset(50%_0_50%_0)]" : "opacity-100 [clip-path:inset(0_0_0_0)]"
      }`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
        style={{ background: "radial-gradient(circle, rgba(201,162,74,.16) 0%, rgba(201,162,74,.04) 35%, transparent 65%)" }}
      />
      <AzulejoTile
        animated
        strokeWidth={0.35}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[86vmin] w-[86vmin] -translate-x-1/2 -translate-y-1/2 opacity-[.22]"
      />
      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="animate-logo-in">
          <Logo logoUrl={logoUrl} size="xl" />
        </div>
        <p className="mt-6 animate-fade-in font-display text-xl italic text-creme-dim [animation-delay:1.4s] sm:text-2xl">
          Cuisine portugaise &amp; soirées karaoké
        </p>
        <button
          ref={btn}
          type="button"
          onClick={enter}
          className="btn-outline mt-12 animate-fade-in px-14 py-4 text-base tracking-[0.35em] [animation-delay:1.8s]"
        >
          ENTRER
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
  );
}

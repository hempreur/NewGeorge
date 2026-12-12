"use client";
import { useState } from "react";
import Link from "next/link";

export function ContactForm({ token, defaultSubject }: { token: string; defaultSubject?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setState("sending");
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        email: f.get("email"),
        phone: f.get("phone"),
        subject: f.get("subject"),
        message: f.get("message"),
        consent: f.get("consent") === "on",
        website: f.get("website"),
        token,
      }),
    }).catch(() => null);
    if (res?.ok) return setState("sent");
    const data = await res?.json().catch(() => null);
    setError(data?.error ?? "Le message n'a pas pu être envoyé. Vérifiez votre connexion et réessayez.");
    setState("idle");
  }

  if (state === "sent")
    return (
      <div role="status" className="border border-or/40 p-8">
        <h2 className="text-3xl">Message envoyé</h2>
        <p className="mt-3 text-creme-dim">Merci, nous vous répondrons dans les meilleurs délais.</p>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2" noValidate={false}>
      <div>
        <label className="label" htmlFor="c-name">Nom et prénom</label>
        <input id="c-name" name="name" required maxLength={80} autoComplete="name" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="c-email">E-mail</label>
        <input id="c-email" name="email" type="email" required maxLength={200} autoComplete="email" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="c-phone">Téléphone (facultatif)</label>
        <input id="c-phone" name="phone" type="tel" maxLength={30} autoComplete="tel" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="c-subject">Objet</label>
        <input id="c-subject" name="subject" required maxLength={120} defaultValue={defaultSubject} className="field" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="c-message">Message</label>
        <textarea id="c-message" name="message" required minLength={10} maxLength={4000} rows={6} className="field" />
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="c-website">Ne pas remplir</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex gap-3 text-sm text-creme-dim sm:col-span-2">
        <input type="checkbox" name="consent" required className="mt-1 h-4 w-4 accent-[#c9a24a]" />
        <span>
          J&apos;accepte que mes données soient utilisées pour répondre à ma demande, conformément à la{" "}
          <Link href="/legal/confidentialite" className="text-or-clair underline underline-offset-4">politique de confidentialité</Link>.
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-[#f0a090] sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={state === "sending"} className="btn-gold">
          {state === "sending" ? "Envoi en cours…" : "Envoyer le message"}
        </button>
      </div>
    </form>
  );
}

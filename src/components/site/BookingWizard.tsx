"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type EventInfo = {
  id: number;
  title: string;
  dateLabel: string;
  timeLabel: string;
  remaining: number | null;
  depositPerPerson: number;
};
type Props = {
  token: string;
  maxParty: number;
  minParty: number;
  largeGroupMessage: string;
  cancellationPolicy: string[];
  bookingNote: string;
  depositMode: "NONE" | "PER_PERSON" | "PER_RESERVATION" | "PERCENT";
  holdMinutes: number;
  event: EventInfo | null;
  phone: string;
  paymentCancelled: boolean;
};

type DayInfo = { open: boolean; reason?: string };
type Slot = { time: string; remaining: number };
type Service = { name: string; closedReason?: string; slots: Slot[] };

const euros = (c: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(c / 100);
const WEEK = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}`;

function longDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y!, m! - 1, day!)),
  );
}

export function BookingWizard(p: Props) {
  const [party, setParty] = useState(2);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() };
  });
  const [days, setDays] = useState<Record<string, DayInfo>>({});
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [services, setServices] = useState<Service[] | null>(null);
  const [dayReason, setDayReason] = useState<string | null>(null);
  const [deposit, setDeposit] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  const isEvent = Boolean(p.event);
  const eventDeposit = p.event ? p.event.depositPerPerson * party : 0;
  const shownDeposit = isEvent ? eventDeposit : deposit;
  const tooMany = party > p.maxParty;

  /* -------- calendrier -------- */
  const loadMonth = useCallback(async () => {
    if (isEvent) return;
    setLoadingMonth(true);
    try {
      const res = await fetch(`/api/availability?month=${monthKey(cursor.y, cursor.m)}&party=${party}`);
      const data = await res.json();
      setDays(data.days ?? {});
    } finally {
      setLoadingMonth(false);
    }
  }, [cursor, party, isEvent]);
  useEffect(() => {
    if (!tooMany) loadMonth();
  }, [loadMonth, tooMany]);

  /* -------- créneaux du jour -------- */
  useEffect(() => {
    if (!date || isEvent) return;
    let stop = false;
    setServices(null);
    setDayReason(null);
    fetch(`/api/availability?date=${date}&party=${party}`)
      .then((r) => r.json())
      .then((d) => {
        if (stop) return;
        setServices(d.services ?? []);
        setDayReason(d.open ? null : (d.closedReason ?? "Aucun créneau disponible."));
        setDeposit(d.deposit ?? 0);
        if (time && !(d.services ?? []).some((s: Service) => s.slots.some((x) => x.time === time))) setTime(null);
      });
    return () => {
      stop = true;
    };
  }, [date, party, isEvent, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const grid = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const cells: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= count; d++) cells.push(`${monthKey(cursor.y, cursor.m)}-${pad(d)}`);
    return cells;
  }, [cursor]);
  const now = new Date();
  const canPrev = cursor.y > now.getFullYear() || (cursor.y === now.getFullYear() && cursor.m > now.getMonth());
  const shift = (n: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const ready = isEvent ? !tooMany : Boolean(date && time) && !tooMany;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    setSubmitting(true);
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: date ?? "2000-01-01",
        time: time ?? "00:00",
        partySize: party,
        eventId: p.event?.id ?? null,
        firstName: f.get("firstName"),
        lastName: f.get("lastName"),
        email: f.get("email"),
        phone: f.get("phone"),
        comment: f.get("comment"),
        termsAccepted: f.get("terms") === "on",
        website: f.get("website"),
        token: p.token,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.redirect) {
      window.location.assign(data.redirect);
      return;
    }
    setSubmitting(false);
    setError(data?.error ?? "La réservation n'a pas pu être envoyée. Vérifiez votre connexion.");
    if (res?.status === 409 && !isEvent) {
      setTime(null);
      loadMonth();
      setRefresh((x) => x + 1);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-12 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-12">
        {p.paymentCancelled && (
          <p role="status" className="border border-or/40 p-4 text-sm text-creme-dim">
            Le paiement a été interrompu. Votre réservation n&apos;est pas validée et les places seront libérées automatiquement.
          </p>
        )}

        {/* ---- Nombre de personnes ---- */}
        <fieldset>
          <legend className="mb-4 font-display text-3xl">Combien serez-vous&nbsp;?</legend>
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: Math.min(10, p.maxParty) }, (_, i) => i + Math.max(1, p.minParty)).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={party === n}
                onClick={() => setParty(n)}
                className={`h-12 w-12 rounded-full border text-lg transition-colors ${
                  party === n ? "border-or bg-or text-noir" : "border-anthracite-line hover:border-or/60"
                }`}
              >
                {n}
              </button>
            ))}
            <label className="ml-2 flex items-center gap-2 text-sm text-creme-dim">
              Autre
              <input
                type="number"
                min={p.minParty}
                max={500}
                value={party}
                onChange={(e) => setParty(Math.max(1, Number(e.target.value) || 1))}
                className="field w-24 py-2"
                aria-label="Nombre de personnes"
              />
            </label>
          </div>
          {tooMany && (
            <p role="alert" className="mt-4 text-or-clair">
              {p.largeGroupMessage}{" "}
              {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="underline">{p.phone}</a>}{" "}
              <Link href="/contact?sujet=evenement" className="underline">Formulaire de contact</Link>
            </p>
          )}
          {isEvent && p.event!.remaining != null && party > p.event!.remaining && (
            <p role="alert" className="mt-4 text-or-clair">Il reste {p.event!.remaining} place(s) pour cet événement.</p>
          )}
        </fieldset>

        {/* ---- Date ---- */}
        {!isEvent && !tooMany && (
          <fieldset>
            <legend className="mb-4 font-display text-3xl">Quel jour&nbsp;?</legend>
            <div className="card-lux max-w-md p-4">
              <div className="mb-3 flex items-center justify-between">
                <button type="button" onClick={() => shift(-1)} disabled={!canPrev} className="px-3 py-1 text-or-clair disabled:opacity-30" aria-label="Mois précédent">‹</button>
                <p className="font-display text-xl capitalize" aria-live="polite">
                  {new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(cursor.y, cursor.m, 1))}
                </p>
                <button type="button" onClick={() => shift(1)} className="px-3 py-1 text-or-clair" aria-label="Mois suivant">›</button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-cendre">
                {WEEK.map((w) => <span key={w} className="py-1">{w}</span>)}
              </div>
              <div className={`grid grid-cols-7 gap-1 ${loadingMonth ? "opacity-50" : ""}`}>
                {grid.map((d, i) =>
                  d ? (
                    <button
                      key={d}
                      type="button"
                      disabled={!days[d]?.open}
                      onClick={() => {
                        setDate(d);
                        setTime(null);
                      }}
                      aria-pressed={date === d}
                      aria-label={`${longDate(d)}${days[d]?.open ? "" : ", indisponible"}`}
                      className={`aspect-square rounded-full text-sm transition-colors ${
                        date === d
                          ? "bg-or text-noir"
                          : days[d]?.open
                            ? "border border-or/30 hover:border-or hover:bg-or/10"
                            : "text-anthracite-line line-through"
                      }`}
                    >
                      {Number(d.slice(8))}
                    </button>
                  ) : (
                    <span key={`e${i}`} />
                  ),
                )}
              </div>
            </div>
          </fieldset>
        )}

        {/* ---- Horaire ---- */}
        {!isEvent && date && !tooMany && (
          <fieldset>
            <legend className="mb-4 font-display text-3xl">À quelle heure&nbsp;?</legend>
            {services === null ? (
              <p className="text-cendre">Recherche des créneaux…</p>
            ) : dayReason ? (
              <p className="text-creme-dim">{dayReason}</p>
            ) : (
              <div className="space-y-6">
                {services.map((s) => (
                  <div key={s.name}>
                    <p className="mb-2 text-sm text-cendre">{s.name}</p>
                    {s.closedReason ? (
                      <p className="text-sm text-creme-dim">{s.closedReason}</p>
                    ) : s.slots.length === 0 ? (
                      <p className="text-sm text-creme-dim">Complet</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {s.slots.map((x) => (
                          <button
                            key={x.time}
                            type="button"
                            aria-pressed={time === x.time}
                            onClick={() => setTime(x.time)}
                            className={`min-w-20 rounded-full border px-4 py-2.5 transition-colors ${
                              time === x.time ? "border-or bg-or text-noir" : "border-anthracite-line hover:border-or/60"
                            }`}
                          >
                            {x.time.replace(":", "h")}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {/* ---- Coordonnées ---- */}
        {ready && (
          <fieldset className="grid gap-5 sm:grid-cols-2">
            <legend className="mb-4 font-display text-3xl">Vos coordonnées</legend>
            <div>
              <label htmlFor="b-first" className="label">Prénom</label>
              <input id="b-first" name="firstName" required maxLength={80} autoComplete="given-name" className="field" />
            </div>
            <div>
              <label htmlFor="b-last" className="label">Nom</label>
              <input id="b-last" name="lastName" required maxLength={80} autoComplete="family-name" className="field" />
            </div>
            <div>
              <label htmlFor="b-phone" className="label">Téléphone</label>
              <input id="b-phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" className="field" />
            </div>
            <div>
              <label htmlFor="b-email" className="label">E-mail</label>
              <input id="b-email" name="email" type="email" required maxLength={200} autoComplete="email" className="field" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="b-comment" className="label">Demande particulière (facultatif)</label>
              <textarea id="b-comment" name="comment" rows={3} maxLength={1000} className="field" placeholder="Anniversaire, chaise bébé, allergie…" />
            </div>
            <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="b-website">Ne pas remplir</label>
              <input id="b-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
          </fieldset>
        )}
      </div>

      {/* ---- Récapitulatif ---- */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card-lux p-6 sm:p-8">
          <h2 className="font-script text-4xl font-normal text-or-pale">Votre réservation</h2>
          <dl className="mt-6 space-y-3 text-[15px]">
            {p.event && (
              <div className="flex justify-between gap-4"><dt className="text-cendre">Événement</dt><dd className="text-right">{p.event.title}</dd></div>
            )}
            <div className="flex justify-between gap-4"><dt className="text-cendre">Personnes</dt><dd>{party}</dd></div>
            <div className="flex justify-between gap-4">
              <dt className="text-cendre">Date</dt>
              <dd className="text-right first-letter:uppercase">{p.event ? p.event.dateLabel : date ? longDate(date) : "À choisir"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cendre">Heure</dt>
              <dd>{p.event ? p.event.timeLabel : time ? time.replace(":", "h") : "À choisir"}</dd>
            </div>
            <div className="rule-gold !my-5 opacity-40" />
            <div className="flex justify-between gap-4 text-lg">
              <dt>Acompte à régler</dt>
              <dd className="text-or-clair">{shownDeposit > 0 ? euros(shownDeposit) : "Aucun"}</dd>
            </div>
          </dl>
          {shownDeposit > 0 && (
            <p className="mt-3 text-sm text-cendre">
              Paiement sécurisé par Stripe. Les places sont bloquées {p.holdMinutes} minutes le temps du paiement. Le solde se règle sur place.
            </p>
          )}
          <details className="mt-6 border-t border-anthracite-line pt-4 text-sm text-creme-dim" open={shownDeposit > 0}>
            <summary className="cursor-pointer text-creme">Conditions d&apos;annulation et de remboursement</summary>
            <div className="mt-3 space-y-2">
              {p.cancellationPolicy.map((l, i) => <p key={i}>{l}</p>)}
              {p.bookingNote && <p>{p.bookingNote}</p>}
            </div>
          </details>
          {ready && (
            <>
              <label className="mt-6 flex gap-3 text-sm text-creme-dim">
                <input type="checkbox" name="terms" required className="mt-1 h-4 w-4 shrink-0 accent-[#c9a24a]" />
                <span>
                  J&apos;accepte les{" "}
                  <Link href="/legal/conditions-reservation" target="_blank" className="text-or-clair underline underline-offset-4">conditions de réservation</Link>, les{" "}
                  <Link href="/legal/annulation" target="_blank" className="text-or-clair underline underline-offset-4">conditions d&apos;annulation</Link> et la{" "}
                  <Link href="/legal/confidentialite" target="_blank" className="text-or-clair underline underline-offset-4">politique de confidentialité</Link>.
                </span>
              </label>
              {error && <p role="alert" className="mt-4 text-sm text-[#f0a090]">{error}</p>}
              <button type="submit" disabled={submitting} className="btn-gold mt-6 w-full">
                {submitting
                  ? "Un instant…"
                  : shownDeposit > 0
                    ? `Payer l'acompte de ${euros(shownDeposit)}`
                    : "Envoyer ma réservation"}
              </button>
            </>
          )}
        </div>
      </aside>
    </form>
  );
}

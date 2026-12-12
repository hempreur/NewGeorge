import { formatDay, formatEuros, formatTime } from "@/lib/time";

export function ReservationSummary({
  r,
  eventTitle,
  statusLabel,
  balanceNote,
}: {
  r: { reference: string; date: string; time: string; partySize: number; depositPaidCents: number; refundedCents: number; depositDueCents: number; comment: string | null };
  eventTitle?: string | null;
  statusLabel: string;
  balanceNote?: string;
}) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-10 gap-y-3 border-y border-anthracite-line py-6 text-[15px]">
      <dt className="text-cendre">Numéro</dt>
      <dd className="font-display text-2xl tracking-wider text-or-clair">{r.reference}</dd>
      <dt className="text-cendre">Statut</dt>
      <dd>{statusLabel}</dd>
      {eventTitle && (<><dt className="text-cendre">Événement</dt><dd>{eventTitle}</dd></>)}
      <dt className="text-cendre">Date</dt>
      <dd className="first-letter:uppercase">{formatDay(r.date)}</dd>
      <dt className="text-cendre">Heure</dt>
      <dd>{formatTime(r.time)}</dd>
      <dt className="text-cendre">Personnes</dt>
      <dd>{r.partySize}</dd>
      {r.depositDueCents > 0 && (<><dt className="text-cendre">Acompte</dt><dd>{r.depositPaidCents > 0 ? `${formatEuros(r.depositPaidCents)} payé` : `${formatEuros(r.depositDueCents)} à régler`}</dd></>)}
      {r.refundedCents > 0 && (<><dt className="text-cendre">Remboursé</dt><dd>{formatEuros(r.refundedCents)}</dd></>)}
      {balanceNote && (<><dt className="text-cendre">Solde</dt><dd>{balanceNote}</dd></>)}
      {r.comment && (<><dt className="text-cendre">Votre demande</dt><dd className="whitespace-pre-line">{r.comment}</dd></>)}
    </dl>
  );
}

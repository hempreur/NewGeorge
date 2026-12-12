import { requireAdmin } from "@/lib/auth";
import { listReservations } from "@/lib/admin-queries";
import { STATUS_LABELS } from "@/lib/reservations";
import { formatDay, formatTime, todayParis } from "@/lib/time";
import { PrintButton } from "@/components/admin/PrintButton";

export const metadata = { title: "Impression des réservations" };

export default async function PrintPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const from = sp.from || todayParis();
  const rows = await listReservations({ from, to: sp.to || from, status: sp.status ?? "PENDING_CONFIRMATION,CONFIRMED", q: sp.q }, 2000);
  const days = [...new Set(rows.map((x) => x.r.date))];
  return (
    <div className="bg-white p-6 text-black print:p-0 [&_*]:!text-black">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <p>Aperçu avant impression</p>
        <PrintButton />
      </div>
      <h1 className="font-display text-3xl">New George&apos;s – Réservations</h1>
      {days.length === 0 && <p className="mt-6">Aucune réservation sur la période.</p>}
      {days.map((d) => {
        const list = rows.filter((x) => x.r.date === d);
        return (
          <section key={d} className="mt-6 break-inside-avoid">
            <h2 className="border-b border-black pb-1 text-xl first-letter:uppercase">
              {formatDay(d)} – {list.reduce((a, x) => a + x.r.partySize, 0)} couverts
            </h2>
            <table className="mt-2 w-full text-[13px]">
              <thead><tr className="text-left"><th>Heure</th><th>Nom</th><th>Pers.</th><th>Téléphone</th><th>Statut</th><th>Demande / note</th><th>✓</th></tr></thead>
              <tbody>
                {list.map(({ r, c, e }) => (
                  <tr key={r.id} className="border-b border-gray-300 align-top">
                    <td className="py-1 pr-2">{formatTime(r.time)}</td>
                    <td className="pr-2">{c.lastName.toUpperCase()} {c.firstName}{e ? ` (${e.title})` : ""}</td>
                    <td className="pr-2">{r.partySize}</td>
                    <td className="pr-2">{c.phone}</td>
                    <td className="pr-2">{STATUS_LABELS[r.status]}</td>
                    <td className="pr-2">{[r.comment, r.internalNote].filter(Boolean).join(" / ")}</td>
                    <td className="w-8">☐</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}

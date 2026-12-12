import Link from "next/link";
import { and, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatEuros, isDay, parisToDate, addDays } from "@/lib/time";
import { PageTitle, Stat, Empty } from "@/components/admin/ui";

export const metadata = { title: "Paiements" };
const LABEL: Record<string, string> = { OPEN: "En cours", PAID: "Payé", FAILED: "Échoué", EXPIRED: "Expiré", REFUNDED: "Remboursé", PARTIALLY_REFUNDED: "Remb. partiel" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const conds: SQL[] = [];
  if (sp.from && isDay(sp.from)) conds.push(gte(schema.payments.createdAt, parisToDate(sp.from, "00:00")));
  if (sp.to && isDay(sp.to)) conds.push(lte(schema.payments.createdAt, parisToDate(addDays(sp.to, 1), "00:00")));
  if (sp.status && sp.status in LABEL) conds.push(eq(schema.payments.status, sp.status as "PAID"));
  const where = conds.length ? and(...conds) : undefined;
  const [rows, [tot]] = await Promise.all([
    db
      .select({ p: schema.payments, r: schema.reservations, c: schema.customers })
      .from(schema.payments)
      .innerJoin(schema.reservations, eq(schema.reservations.id, schema.payments.reservationId))
      .innerJoin(schema.customers, eq(schema.customers.id, schema.reservations.customerId))
      .where(where)
      .orderBy(desc(schema.payments.createdAt))
      .limit(300),
    db
      .select({
        paid: sql<number>`coalesce(sum(${schema.payments.amountCents}) filter (where ${inArray(schema.payments.status, ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"])}),0)::int`,
        refunded: sql<number>`coalesce(sum(${schema.payments.refundedCents}),0)::int`,
        failed: sql<number>`count(*) filter (where ${schema.payments.status} = 'FAILED')::int`,
      })
      .from(schema.payments)
      .where(where),
  ]);
  return (
    <>
      <PageTitle>Historique des transactions</PageTitle>
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="pf">Du</label><input id="pf" name="from" type="date" defaultValue={sp.from} className="field" /></div>
        <div><label className="label" htmlFor="pt">Au</label><input id="pt" name="to" type="date" defaultValue={sp.to} className="field" /></div>
        <div>
          <label className="label" htmlFor="ps">Statut</label>
          <select id="ps" name="status" defaultValue={sp.status ?? ""} className="field">
            <option value="">Tous</option>
            {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button className="btn-gold">Filtrer</button>
      </form>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Encaissé" value={formatEuros(Number(tot?.paid ?? 0))} />
        <Stat label="Remboursé" value={formatEuros(Number(tot?.refunded ?? 0))} />
        <Stat label="Net" value={formatEuros(Number(tot?.paid ?? 0) - Number(tot?.refunded ?? 0))} />
        <Stat label="Paiements échoués" value={Number(tot?.failed ?? 0)} />
      </div>
      {rows.length === 0 ? (
        <Empty>Aucune transaction.</Empty>
      ) : (
        <div className="overflow-x-auto border border-anthracite-line">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-anthracite text-left text-cendre">
              <tr><th className="p-3 font-normal">Date</th><th className="p-3 font-normal">Réservation</th><th className="p-3 font-normal">Client</th><th className="p-3 font-normal">Montant</th><th className="p-3 font-normal">Remboursé</th><th className="p-3 font-normal">Statut</th></tr>
            </thead>
            <tbody className="divide-y divide-anthracite-line">
              {rows.map(({ p, r, c }) => (
                <tr key={p.id}>
                  <td className="p-3">{formatDateTime(p.createdAt)}</td>
                  <td className="p-3"><Link href={`/administration/reservations/${r.id}`} className="font-mono text-or-clair hover:underline">{r.reference}</Link></td>
                  <td className="p-3">{c.lastName.toUpperCase()} {c.firstName}</td>
                  <td className="p-3">{formatEuros(p.amountCents)}</td>
                  <td className="p-3">{p.refundedCents ? formatEuros(p.refundedCents) : "–"}</td>
                  <td className="p-3">{LABEL[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-cendre">Aucune donnée de carte bancaire n&apos;est stockée par le site : les paiements sont traités et conservés par Stripe.</p>
    </>
  );
}

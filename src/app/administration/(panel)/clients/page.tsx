import Link from "next/link";
import { desc, ilike, isNull, or, sql, and } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatEuros } from "@/lib/time";
import { PageTitle, Empty } from "@/components/admin/ui";

export const metadata = { title: "Clients" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim() ? `%${sp.q.trim().replace(/[%_\\]/g, (m) => `\\${m}`).slice(0, 80)}%` : null;
  const rows = await db
    .select({
      c: schema.customers,
      total: sql<number>`count(${schema.reservations.id})::int`,
      cancelled: sql<number>`count(*) filter (where ${schema.reservations.status} in ('CANCELLED','NO_SHOW'))::int`,
      deposits: sql<number>`coalesce(sum(${schema.reservations.depositPaidCents} - ${schema.reservations.refundedCents}),0)::int`,
      last: sql<string | null>`max(${schema.reservations.date})::text`,
    })
    .from(schema.customers)
    .leftJoin(schema.reservations, sql`${schema.reservations.customerId} = ${schema.customers.id} and ${schema.reservations.status} <> 'EXPIRED'`)
    .where(
      and(
        isNull(schema.customers.anonymizedAt),
        q ? or(ilike(schema.customers.lastName, q), ilike(schema.customers.firstName, q), ilike(schema.customers.email, q), ilike(schema.customers.phone, q)) : undefined,
      ),
    )
    .groupBy(schema.customers.id)
    .orderBy(desc(sql`max(${schema.reservations.date})`), desc(schema.customers.id))
    .limit(51)
    .offset((page - 1) * 50);
  const list = rows.slice(0, 50);
  return (
    <>
      <PageTitle>Clients</PageTitle>
      <form role="search" className="mb-6 flex max-w-xl gap-2">
        <label htmlFor="cq" className="sr-only">Rechercher</label>
        <input id="cq" name="q" defaultValue={sp.q} placeholder="Nom, e-mail ou téléphone" className="field" />
        <button className="btn-gold">Rechercher</button>
      </form>
      {list.length === 0 ? (
        <Empty>Aucun client trouvé.</Empty>
      ) : (
        <div className="overflow-x-auto border border-anthracite-line">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-anthracite text-left text-cendre">
              <tr>
                <th className="p-3 font-normal">Client</th>
                <th className="p-3 font-normal">Coordonnées</th>
                <th className="p-3 font-normal">Réservations</th>
                <th className="p-3 font-normal">Annulations / absences</th>
                <th className="p-3 font-normal">Acomptes nets</th>
                <th className="p-3 font-normal">Dernière venue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-anthracite-line">
              {list.map(({ c, total, cancelled, deposits, last }) => (
                <tr key={c.id} className="hover:bg-anthracite-light/40">
                  <td className="p-3"><Link href={`/administration/clients/${c.id}`} className="hover:text-or-clair">{c.lastName.toUpperCase()} {c.firstName}</Link></td>
                  <td className="p-3 text-creme-dim">{c.phone}<br /><span className="text-xs">{c.email}</span></td>
                  <td className="p-3">{total}</td>
                  <td className="p-3">{cancelled}</td>
                  <td className="p-3">{formatEuros(deposits)}</td>
                  <td className="p-3 text-cendre">{last ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex justify-between text-sm">
        {page > 1 ? <Link href={`?q=${encodeURIComponent(sp.q ?? "")}&page=${page - 1}`} className="text-or-clair">Page précédente</Link> : <span />}
        {rows.length > 50 && <Link href={`?q=${encodeURIComponent(sp.q ?? "")}&page=${page + 1}`} className="text-or-clair">Page suivante</Link>}
      </div>
      <p className="mt-8 max-w-prose text-xs text-cendre">
        Les clients sans réservation depuis la durée de conservation configurée sont anonymisés automatiquement (RGPD).
      </p>
    </>
  );
}

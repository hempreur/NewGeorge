import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { PageTitle } from "@/components/admin/ui";

export const metadata = { title: "Journal d'activité" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rows = await db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(101).offset((page - 1) * 100);
  return (
    <>
      <PageTitle>Journal d&apos;activité</PageTitle>
      <p className="mb-6 text-sm text-cendre">Toutes les actions effectuées dans l&apos;administration, conservées 24 mois. Le journal ne peut pas être modifié depuis l&apos;interface.</p>
      <div className="overflow-x-auto border border-anthracite-line">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-anthracite text-left text-cendre">
            <tr><th className="p-3 font-normal">Date</th><th className="p-3 font-normal">Utilisateur</th><th className="p-3 font-normal">Action</th><th className="p-3 font-normal">Objet</th><th className="p-3 font-normal">IP</th></tr>
          </thead>
          <tbody className="divide-y divide-anthracite-line">
            {rows.slice(0, 100).map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap p-3">{formatDateTime(a.createdAt)}</td>
                <td className="p-3">{a.adminName ?? "–"}</td>
                <td className="p-3">{a.action}</td>
                <td className="p-3 text-cendre">
                  {a.entity === "reservation" && a.entityId ? <Link href={`/administration/reservations/${a.entityId}`} className="text-or-clair hover:underline">réservation n° {a.entityId}</Link> : [a.entity, a.entityId].filter(Boolean).join(" ")}
                </td>
                <td className="p-3 font-mono text-xs text-cendre">{a.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex justify-between text-sm">
        {page > 1 ? <Link href={`?page=${page - 1}`} className="text-or-clair">Plus récents</Link> : <span />}
        {rows.length > 100 && <Link href={`?page=${page + 1}`} className="text-or-clair">Plus anciens</Link>}
      </div>
    </>
  );
}

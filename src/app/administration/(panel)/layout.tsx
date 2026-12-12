import { and, count, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { logoutAction } from "../(auth)/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const [[pending], [msgs]] = await Promise.all([
    db.select({ n: count() }).from(schema.reservations).where(inArray(schema.reservations.status, ["PENDING_CONFIRMATION"])),
    db.select({ n: count() }).from(schema.contactMessages).where(and(eq(schema.contactMessages.handled, false))),
  ]);
  return (
    <div className="lg:flex">
      <AdminNav
        isOwner={user.role === "OWNER"}
        username={user.username}
        badges={{ "/administration/reservations": Number(pending?.n ?? 0), "/administration/messages": Number(msgs?.n ?? 0) }}
      />
      <div className="min-w-0 flex-1">
        <div className="flex justify-end border-b border-anthracite-line px-5 py-3 sm:px-8 print:hidden">
          <form action={logoutAction}>
            <button type="submit" className="min-h-11 px-3 text-sm text-cendre hover:text-or-clair">Se déconnecter</button>
          </form>
        </div>
        <main className="px-5 py-8 sm:px-8 lg:py-10 print:p-0">{children}</main>
      </div>
    </div>
  );
}

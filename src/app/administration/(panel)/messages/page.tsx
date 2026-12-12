import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { PageTitle, Panel, Empty } from "@/components/admin/ui";
import { messageAction } from "./actions";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  await requireAdmin();
  const rows = await db.select().from(schema.contactMessages).orderBy(schema.contactMessages.handled, desc(schema.contactMessages.createdAt)).limit(200);
  return (
    <>
      <PageTitle>Messages du formulaire de contact</PageTitle>
      {rows.length === 0 ? (
        <Empty>Aucun message.</Empty>
      ) : (
        <div className="space-y-4">
          {rows.map((m) => (
            <Panel key={m.id} className={m.handled ? "opacity-60" : ""}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl">{m.subject}</p>
                  <p className="text-sm text-creme-dim">
                    {m.name} – <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + m.subject)}`} className="text-or-clair hover:underline">{m.email}</a>
                    {m.phone && <> – <a href={`tel:${m.phone.replace(/\s/g, "")}`} className="text-or-clair">{m.phone}</a></>}
                  </p>
                  <p className="text-xs text-cendre">{formatDateTime(m.createdAt)}</p>
                </div>
                <div className="flex gap-2">
                  <ActionForm action={messageAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="handled" value={m.handled ? "" : "on"} />
                    <Submit className="btn-outline px-4 py-2" pending="…">{m.handled ? "Marquer non traité" : "Marquer traité"}</Submit>
                  </ActionForm>
                  <ActionForm action={messageAction} confirm="Supprimer ce message ?">
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="delete" value="on" />
                    <Submit className="btn px-3 py-2 text-[#f0a090]" pending="…">Supprimer</Submit>
                  </ActionForm>
                </div>
              </div>
              <p className="mt-4 whitespace-pre-line text-creme-dim">{m.message}</p>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}

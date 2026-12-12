import { asc, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDay, todayParis } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel, TextArea } from "@/components/admin/ui";
import { createAdminReservationAction } from "../actions";

export const metadata = { title: "Nouvelle réservation" };

export default async function NewReservation({ searchParams }: { searchParams: Promise<{ date?: string; time?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const events = await db.select().from(schema.events).where(gte(schema.events.date, todayParis())).orderBy(asc(schema.events.date));
  return (
    <>
      <PageTitle>Ajouter une réservation</PageTitle>
      <ActionForm action={createAdminReservationAction} className="max-w-3xl space-y-6">
        <Panel title="Créneau">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date" name="date" type="date" required defaultValue={sp.date ?? todayParis()} />
            <Field label="Heure" name="time" type="time" required step={300} defaultValue={sp.time ?? "20:00"} hint="Doit correspondre à un créneau d'un service." />
            <Field label="Personnes" name="partySize" type="number" min={1} max={500} required defaultValue={2} />
          </div>
          <div className="mt-4">
            <label htmlFor="f-eventId" className="label">Événement (facultatif)</label>
            <select id="f-eventId" name="eventId" className="field" defaultValue="">
              <option value="">Réservation classique</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.title} – {formatDay(e.date)}</option>)}
            </select>
            <p className="mt-1 text-xs text-cendre">Pour un événement, la date et l&apos;heure de l&apos;événement s&apos;appliquent.</p>
          </div>
          <p className="mt-4 text-sm text-cendre">La capacité est vérifiée : une réservation ne peut jamais dépasser les places disponibles.</p>
        </Panel>
        <Panel title="Client">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom" name="firstName" required />
            <Field label="Nom" name="lastName" required />
            <Field label="Téléphone" name="phone" type="tel" required />
            <Field label="E-mail" name="email" type="email" required />
          </div>
          <div className="mt-4 grid gap-4">
            <TextArea label="Demande du client" name="comment" rows={2} />
            <TextArea label="Note interne (non visible du client)" name="internalNote" rows={2} />
          </div>
        </Panel>
        <Panel title="Validation">
          <fieldset className="space-y-2 text-sm">
            <legend className="sr-only">Mode de validation</legend>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="mode" value="CONFIRMED" defaultChecked className="h-5 w-5 accent-[#c9a24a]" /> Confirmée, sans acompte</label>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="mode" value="PENDING" className="h-5 w-5 accent-[#c9a24a]" /> En attente de confirmation</label>
            <label className="flex min-h-11 items-center gap-3"><input type="radio" name="mode" value="DEPOSIT" className="h-5 w-5 accent-[#c9a24a]" /> Acompte demandé : le client reçoit un lien de paiement sécurisé</label>
          </fieldset>
          <Check name="notify" label="Envoyer un e-mail récapitulatif au client" defaultChecked />
        </Panel>
        <Submit>Enregistrer la réservation</Submit>
      </ActionForm>
    </>
  );
}

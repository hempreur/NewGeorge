import { asc, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { addDays, formatDay, frenchHolidays, todayParis } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel, Select } from "@/components/admin/ui";
import {
  addOverrideAction,
  addServiceAction,
  deleteOverrideAction,
  deleteServiceAction,
  saveBookingRulesAction,
  updateServiceAction,
} from "./actions";

export const metadata = { title: "Capacités & créneaux" };
const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default async function CapacityPage() {
  await requireAdmin();
  const s = await getSettings();
  const b = s.booking;
  const today = todayParis();
  const [services, overrides] = await Promise.all([
    db.select().from(schema.services).orderBy(asc(schema.services.dayOfWeek), asc(schema.services.firstSeating)),
    db.select().from(schema.dateOverrides).where(gte(schema.dateOverrides.date, today)).orderBy(asc(schema.dateOverrides.date)),
  ]);
  const serviceNames = [...new Set(services.map((x) => x.name))];
  const y = Number(today.slice(0, 4));
  const holidays = [...frenchHolidays(y), ...frenchHolidays(y + 1)].filter(([d]) => d >= today && d <= addDays(today, 365));

  return (
    <>
      <PageTitle>Capacités &amp; créneaux</PageTitle>
      <div className="space-y-8">
        <Panel title="Règles de réservation">
          <ActionForm action={saveBookingRulesAction} className="space-y-5">
            <Check name="enabled" label="Réservations en ligne ouvertes" defaultChecked={b.enabled} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Capacité totale de la salle" name="totalCapacity" type="number" min={1} defaultValue={b.totalCapacity} hint="Plafond absolu, quel que soit le service." />
              <Select
                label="Calcul de la capacité"
                name="capacityMode"
                defaultValue={b.capacityMode}
                options={[
                  { value: "SERVICE", label: "Par service (un seul passage)" },
                  { value: "ROLLING", label: "En continu (rotation des tables)" },
                ]}
              />
              <Field label="Durée moyenne d'un repas (min)" name="averageDurationMinutes" type="number" min={30} defaultValue={b.averageDurationMinutes} hint="Utilisée en mode « en continu »." />
              <Field label="Blocage des places pendant le paiement (min)" name="holdMinutes" type="number" min={30} max={1380} defaultValue={b.holdMinutes} hint="30 minutes minimum (contrainte Stripe)." />
              <Field label="Délai minimum avant le créneau (min)" name="minNoticeMinutes" type="number" min={0} defaultValue={b.minNoticeMinutes} />
              <Field label="Réservable jusqu'à (jours à l'avance)" name="maxDaysAhead" type="number" min={1} defaultValue={b.maxDaysAhead} />
              <Field label="Personnes minimum" name="minPartySize" type="number" min={1} defaultValue={b.minPartySize} />
              <Field label="Personnes maximum en ligne" name="maxPartySizeOnline" type="number" min={1} defaultValue={b.maxPartySizeOnline} />
            </div>
            <Field label="Message pour les grands groupes" name="largeGroupMessage" defaultValue={b.largeGroupMessage} />
            <div className="grid gap-1 sm:grid-cols-2">
              <Check name="autoConfirmAfterPayment" label="Confirmer automatiquement après paiement de l'acompte" defaultChecked={b.autoConfirmAfterPayment} />
              <Check name="autoConfirmWithoutDeposit" label="Confirmer automatiquement quand aucun acompte n'est demandé" defaultChecked={b.autoConfirmWithoutDeposit} />
              <Check name="closedOnPublicHolidays" label="Fermé les jours fériés" hint="Pour ouvrir un jour férié précis, ajoutez-lui une capacité spéciale ci-dessous." defaultChecked={b.closedOnPublicHolidays} />
            </div>
            <Submit>Enregistrer les règles</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Services et créneaux par jour">
          <p className="mb-4 text-sm text-cendre">
            Chaque service définit la plage d&apos;arrivée proposée aux clients, l&apos;intervalle entre deux créneaux et le nombre de places.
            Un jour sans service actif n&apos;est pas réservable.
          </p>
          <div className="space-y-6">
            {ORDER.map((d) => {
              const list = services.filter((x) => x.dayOfWeek === d);
              return (
                <div key={d}>
                  <h3 className="mb-2 text-xl text-or-clair">{DAYS[d]}</h3>
                  {list.length === 0 && <p className="text-sm text-cendre">Pas de réservation ce jour-là.</p>}
                  <div className="space-y-2">
                    {list.map((x) => (
                      <div key={x.id} className="flex flex-wrap items-end gap-2 border border-anthracite-line p-3">
                        <ActionForm action={updateServiceAction} className="flex flex-1 flex-wrap items-end gap-2">
                          <input type="hidden" name="id" value={x.id} />
                          <Field label="Service" name="name" defaultValue={x.name} className="w-32" />
                          <Field label="1re arrivée" name="firstSeating" type="time" defaultValue={x.firstSeating} className="w-32" />
                          <Field label="Dernière arrivée" name="lastSeating" type="time" defaultValue={x.lastSeating} className="w-32" />
                          <Field label="Intervalle (min)" name="slotMinutes" type="number" min={5} defaultValue={x.slotMinutes} className="w-28" />
                          <Field label="Places" name="capacity" type="number" min={0} defaultValue={x.capacity} className="w-24" />
                          <Check name="active" label="Actif" defaultChecked={x.active} />
                          <Submit className="btn-outline px-4 py-3" pending="…">Enregistrer</Submit>
                        </ActionForm>
                        <ActionForm action={deleteServiceAction} confirm={`Supprimer le service ${x.name} du ${DAYS[d]} ?`}>
                          <input type="hidden" name="id" value={x.id} />
                          <Submit className="btn px-4 py-3 text-[#f0a090]" pending="…">Supprimer</Submit>
                        </ActionForm>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <ActionForm action={addServiceAction} className="mt-8 border-t border-anthracite-line pt-6" resetOnSuccess>
            <h3 className="mb-3 text-xl">Ajouter un service</h3>
            <fieldset className="mb-3 flex flex-wrap gap-x-5">
              <legend className="label">Jours</legend>
              {ORDER.map((d) => (
                <label key={d} className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="days" value={d} className="h-5 w-5 accent-[#c9a24a]" /> {DAYS[d]}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Nom" name="name" defaultValue="Soir" className="w-32" required />
              <Field label="1re arrivée" name="firstSeating" type="time" defaultValue="19:00" className="w-32" />
              <Field label="Dernière arrivée" name="lastSeating" type="time" defaultValue="21:30" className="w-32" />
              <Field label="Intervalle (min)" name="slotMinutes" type="number" defaultValue={30} className="w-28" />
              <Field label="Places" name="capacity" type="number" defaultValue={80} className="w-24" />
              <input type="hidden" name="active" value="on" />
              <Submit className="btn-gold">Ajouter</Submit>
            </div>
          </ActionForm>
        </Panel>

        <Panel title="Fermetures exceptionnelles et capacités spéciales">
          <ActionForm action={addOverrideAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" resetOnSuccess>
            <Field label="Du" name="date" type="date" required min={today} />
            <Field label="Au (facultatif)" name="dateTo" type="date" min={today} />
            <Select
              label="Service concerné"
              name="serviceName"
              options={[{ value: "", label: "Toute la journée" }, ...serviceNames.map((n) => ({ value: n, label: n }))]}
            />
            <Select
              label="Type"
              name="kind"
              options={[
                { value: "closed", label: "Fermeture" },
                { value: "capacity", label: "Capacité spéciale" },
              ]}
            />
            <Field label="Capacité spéciale (places)" name="capacity" type="number" min={0} hint="Uniquement pour une capacité spéciale." />
            <Field label="Motif (affiché aux clients si fermé)" name="reason" placeholder="Congés annuels, privatisation…" />
            <div className="sm:col-span-2 lg:col-span-3"><Submit>Ajouter</Submit></div>
          </ActionForm>
          {overrides.length > 0 && (
            <ul className="mt-6 divide-y divide-anthracite-line border-t border-anthracite-line">
              {overrides.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span>
                    <span className="first-letter:uppercase">{formatDay(o.date)}</span>
                    {o.serviceName ? ` – ${o.serviceName}` : " – toute la journée"} :{" "}
                    <span className={o.closed ? "text-[#f0a090]" : "text-or-clair"}>{o.closed ? "fermé" : `${o.capacity} places`}</span>
                    {o.reason && <span className="text-cendre"> ({o.reason})</span>}
                  </span>
                  <ActionForm action={deleteOverrideAction}>
                    <input type="hidden" name="id" value={o.id} />
                    <Submit className="btn px-3 py-2 text-[#f0a090]" pending="…">Retirer</Submit>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Jours fériés à venir">
          <p className="mb-3 text-sm text-cendre">
            {b.closedOnPublicHolidays
              ? "Le restaurant est configuré comme fermé les jours fériés."
              : "Le restaurant reste ouvert les jours fériés (selon ses services habituels). Ajoutez une fermeture pour un jour précis si besoin."}
          </p>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {holidays.map(([d, name]) => (
              <li key={d} className="flex justify-between gap-3 border-b border-anthracite-line py-1.5">
                <span>{name}</span>
                <span className="text-cendre first-letter:uppercase">{formatDay(d)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

import { centsToInput } from "@/lib/form";
import { ActionForm, Submit } from "./ActionForm";
import { Check, Field, Select, TextArea } from "./ui";
import { saveEventAction } from "@/app/administration/(panel)/evenements/actions";

type Ev = {
  id: number; title: string; kind: string; date: string; startTime: string; endTime: string | null;
  summary: string; description: string; capacity: number | null; bookingEnabled: boolean;
  pricePerPersonCents: number | null; depositPerPersonCents: number | null; closesRegularBooking: boolean;
  published: boolean; posterMediaId: string | null;
};

export function EventForm({ ev }: { ev?: Ev }) {
  return (
    <ActionForm action={saveEventAction} className="space-y-5">
      {ev && <input type="hidden" name="id" value={ev.id} />}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label="Titre" name="title" defaultValue={ev?.title} required />
        <Select
          label="Type"
          name="kind"
          defaultValue={ev?.kind ?? "KARAOKE"}
          options={[
            { value: "KARAOKE", label: "Soirée karaoké" },
            { value: "SPECIAL", label: "Événement spécial" },
            { value: "THEME", label: "Soirée à thème" },
            { value: "PRIVATE", label: "Événement privé" },
          ]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" name="date" type="date" defaultValue={ev?.date} required />
        <Field label="Début" name="startTime" type="time" defaultValue={ev?.startTime ?? "20:00"} required />
        <Field label="Fin (facultatif)" name="endTime" type="time" defaultValue={ev?.endTime} />
      </div>
      <Field label="Accroche (une phrase)" name="summary" defaultValue={ev?.summary} maxLength={300} />
      <TextArea label="Description" name="description" rows={6} defaultValue={ev?.description} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Capacité (places)" name="capacity" type="number" min={1} defaultValue={ev?.capacity} hint="Vide : l'événement utilise la capacité du service." />
        <Field label="Prix par personne (€, facultatif)" name="price" inputMode="decimal" defaultValue={centsToInput(ev?.pricePerPersonCents)} />
        <div>
          <Select
            label="Acompte"
            name="depositMode"
            defaultValue={ev?.depositPerPersonCents != null ? "custom" : "default"}
            options={[
              { value: "default", label: "Règle générale du restaurant" },
              { value: "custom", label: "Montant spécifique par personne" },
            ]}
          />
          <Field label="Acompte spécifique (€ / pers., 0 = aucun)" name="deposit" inputMode="decimal" defaultValue={centsToInput(ev?.depositPerPersonCents)} className="mt-2" />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="label" htmlFor="ev-poster">Affiche / photographie</label>
          <input id="ev-poster" name="poster" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm file:mr-3 file:border file:border-or/60 file:bg-transparent file:px-3 file:py-2 file:text-or-clair" />
        </div>
        {ev?.posterMediaId && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/${ev.posterMediaId}`} alt="" className="h-20 w-16 object-cover" />
            <Check name="removePoster" label="Retirer l'affiche" />
          </>
        )}
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        <Check name="published" label="Publié sur le site" defaultChecked={ev?.published ?? true} />
        <Check name="bookingEnabled" label="Réservations en ligne ouvertes" defaultChecked={ev?.bookingEnabled ?? true} />
        <Check name="closesRegularBooking" label="Bloque les réservations classiques pendant l'événement" hint="Pour une privatisation ou une soirée sur réservation uniquement." defaultChecked={ev?.closesRegularBooking ?? false} />
      </div>
      <Submit>{ev ? "Enregistrer l'événement" : "Créer l'événement"}</Submit>
    </ActionForm>
  );
}

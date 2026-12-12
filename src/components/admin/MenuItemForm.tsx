import { ALLERGENS } from "@/lib/allergens";
import { centsToInput } from "@/lib/form";
import { ActionForm, Submit } from "./ActionForm";
import { Check, Field, TextArea } from "./ui";
import { saveItemAction } from "@/app/administration/(panel)/carte/actions";

type Item = {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  priceCents: number | null;
  photoMediaId: string | null;
  allergens: string[];
  available: boolean;
  visible: boolean;
  featured: boolean;
  sort: number;
};

export function MenuItemForm({ item, categoryId, categories }: { item?: Item; categoryId: number; categories: { id: number; name: string }[] }) {
  const k = item ? `i${item.id}` : `n${categoryId}`;
  return (
    <ActionForm action={saveItemAction} className="space-y-4" resetOnSuccess={!item}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Nom du plat" name="name" defaultValue={item?.name} required id={`${k}-name`} />
        <Field label="Prix (€)" name="price" inputMode="decimal" defaultValue={centsToInput(item?.priceCents)} placeholder="Laisser vide si non affiché" id={`${k}-price`} />
        <div>
          <label className="label" htmlFor={`${k}-cat`}>Catégorie</label>
          <select id={`${k}-cat`} name="categoryId" defaultValue={item?.categoryId ?? categoryId} className="field">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <TextArea label="Description" name="description" rows={2} defaultValue={item?.description} />
      <fieldset>
        <legend className="label">Allergènes</legend>
        <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4 lg:grid-cols-7">
          {ALLERGENS.map((a) => (
            <label key={a} className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="allergens" value={a} defaultChecked={item?.allergens.includes(a)} className="h-4 w-4 accent-[#c9a24a]" />
              {a}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="label" htmlFor={`${k}-photo`}>Photographie</label>
          <input id={`${k}-photo`} name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm file:mr-3 file:border file:border-or/60 file:bg-transparent file:px-3 file:py-2 file:text-or-clair" />
        </div>
        {item?.photoMediaId && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/${item.photoMediaId}`} alt="" className="h-16 w-16 object-cover" />
            <Check name="removePhoto" label="Retirer la photo" />
          </>
        )}
        <Field label="Ordre" name="sort" type="number" defaultValue={item?.sort ?? 0} className="w-24" id={`${k}-sort`} />
      </div>
      <div className="flex flex-wrap gap-x-6">
        <Check name="available" label="Disponible" defaultChecked={item?.available ?? true} />
        <Check name="visible" label="Affiché sur la carte" defaultChecked={item?.visible ?? true} />
        <Check name="featured" label="Mis en avant sur l'accueil" defaultChecked={item?.featured ?? false} />
      </div>
      <Submit>{item ? "Enregistrer le plat" : "Ajouter le plat"}</Submit>
    </ActionForm>
  );
}

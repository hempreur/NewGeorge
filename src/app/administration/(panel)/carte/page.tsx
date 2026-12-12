import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatEuros } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel } from "@/components/admin/ui";
import { MenuItemForm } from "@/components/admin/MenuItemForm";
import { deleteCategoryAction, deleteItemAction, saveCategoryAction } from "./actions";

export const metadata = { title: "Carte" };

export default async function MenuAdmin() {
  await requireAdmin();
  const cats = await db.select().from(schema.menuCategories).orderBy(asc(schema.menuCategories.sort), asc(schema.menuCategories.id));
  const items = await db.select().from(schema.menuItems).orderBy(asc(schema.menuItems.sort), asc(schema.menuItems.id));
  const catList = cats.map((c) => ({ id: c.id, name: c.name }));
  return (
    <>
      <PageTitle>Carte</PageTitle>
      <p className="mb-8 max-w-prose text-sm text-cendre">
        Ajoutez les plats avec leurs prix réels. Un plat « indisponible » reste visible mais grisé ; un plat non affiché est masqué du site.
      </p>
      <div className="space-y-8">
        {cats.map((c) => {
          const list = items.filter((i) => i.categoryId === c.id);
          return (
            <Panel key={c.id} title={`${c.name}${c.visible ? "" : " (masquée)"}`}>
              <details className="mb-4 text-sm">
                <summary className="cursor-pointer text-cendre hover:text-or-clair">Modifier la catégorie</summary>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <ActionForm action={saveCategoryAction} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="id" value={c.id} />
                    <Field label="Nom" name="name" defaultValue={c.name} id={`c${c.id}-name`} />
                    <Field label="Ordre" name="sort" type="number" defaultValue={c.sort} className="w-24" id={`c${c.id}-sort`} />
                    <Check name="visible" label="Visible" defaultChecked={c.visible} />
                    <Submit className="btn-outline" pending="…">Enregistrer</Submit>
                  </ActionForm>
                  <ActionForm action={deleteCategoryAction} confirm={`Supprimer la catégorie « ${c.name} » et ses ${list.length} plat(s) ?`}>
                    <input type="hidden" name="id" value={c.id} />
                    <Submit className="btn text-[#f0a090]" pending="…">Supprimer</Submit>
                  </ActionForm>
                </div>
              </details>
              {list.length === 0 && <p className="mb-4 text-sm text-cendre">Aucun plat dans cette catégorie.</p>}
              <ul className="divide-y divide-anthracite-line border-y border-anthracite-line">
                {list.map((i) => (
                  <li key={i.id}>
                    <details>
                      <summary className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                        <span className={`flex-1 ${i.visible ? "" : "text-cendre line-through"}`}>{i.name}</span>
                        {!i.available && <span className="text-xs text-or">indisponible</span>}
                        {i.featured && <span className="text-xs text-or-clair">accueil</span>}
                        <span className="text-sm text-creme-dim">{i.priceCents != null ? formatEuros(i.priceCents) : "–"}</span>
                      </summary>
                      <div className="pb-5 pt-2">
                        <MenuItemForm item={i} categoryId={c.id} categories={catList} />
                        <ActionForm action={deleteItemAction} className="mt-3" confirm={`Supprimer « ${i.name} » ?`}>
                          <input type="hidden" name="id" value={i.id} />
                          <Submit className="btn px-0 text-sm text-[#f0a090]" pending="…">Supprimer ce plat</Submit>
                        </ActionForm>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
              <details className="mt-4">
                <summary className="cursor-pointer text-or-clair">Ajouter un plat dans « {c.name} »</summary>
                <div className="mt-4"><MenuItemForm categoryId={c.id} categories={catList} /></div>
              </details>
            </Panel>
          );
        })}
        <Panel title="Nouvelle catégorie">
          <ActionForm action={saveCategoryAction} className="flex flex-wrap items-end gap-3" resetOnSuccess>
            <Field label="Nom" name="name" required id="nc-name" />
            <Field label="Ordre" name="sort" type="number" defaultValue={(cats.at(-1)?.sort ?? 0) + 10} className="w-24" id="nc-sort" />
            <input type="hidden" name="visible" value="on" />
            <Submit className="btn-gold">Ajouter la catégorie</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}

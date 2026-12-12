"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ALLERGENS } from "@/lib/allergens";
import { fileFromForm, saveUpload } from "@/lib/media";
import { bool, cents, errMsg, int, str } from "@/lib/form";
import type { ActionState } from "@/components/admin/ActionForm";

function done(msg: string): ActionState {
  revalidatePath("/administration/carte");
  revalidatePath("/menu");
  revalidatePath("/");
  return { ok: msg };
}

export async function saveCategoryAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1);
    const data = { name: str(f, "name", 80), sort: int(f, "sort", -10000, 10000) ?? 0, visible: bool(f, "visible") };
    if (!data.name) return { error: "Nom obligatoire." };
    if (id) await db.update(schema.menuCategories).set(data).where(eq(schema.menuCategories.id, id));
    else await db.insert(schema.menuCategories).values(data);
    await audit(admin, id ? "Catégorie modifiée" : "Catégorie ajoutée", "menu_category", id, data);
    return done("Catégorie enregistrée.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteCategoryAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  await db.delete(schema.menuCategories).where(eq(schema.menuCategories.id, id));
  await audit(admin, "Catégorie supprimée (avec ses plats)", "menu_category", id);
  return done("Catégorie supprimée.");
}

export async function saveItemAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1);
    const allergens = f.getAll("allergens").map(String).filter((a) => (ALLERGENS as readonly string[]).includes(a));
    const data: Partial<typeof schema.menuItems.$inferInsert> = {
      categoryId: int(f, "categoryId", 1)!,
      name: str(f, "name", 120),
      description: str(f, "description", 600),
      priceCents: cents(f, "price"),
      allergens,
      available: bool(f, "available"),
      visible: bool(f, "visible"),
      featured: bool(f, "featured"),
      sort: int(f, "sort", -10000, 10000) ?? 0,
      updatedAt: new Date(),
    };
    if (!data.name) return { error: "Nom du plat obligatoire." };
    const photo = await fileFromForm(f, "photo");
    if (photo) data.photoMediaId = await saveUpload(photo, { alt: data.name, maxWidth: 1400 });
    if (bool(f, "removePhoto")) data.photoMediaId = null;
    if (id) {
      const before = (await db.select().from(schema.menuItems).where(eq(schema.menuItems.id, id)))[0];
      await db.update(schema.menuItems).set(data).where(eq(schema.menuItems.id, id));
      await audit(admin, "Plat modifié", "menu_item", id, {
        nom: data.name,
        ...(before && before.priceCents !== data.priceCents ? { prix: [before.priceCents, data.priceCents] } : {}),
      });
    } else {
      await db.insert(schema.menuItems).values(data as typeof schema.menuItems.$inferInsert);
      await audit(admin, "Plat ajouté", "menu_item", null, { nom: data.name });
    }
    return done("Plat enregistré.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function deleteItemAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  await db.delete(schema.menuItems).where(eq(schema.menuItems.id, id));
  await audit(admin, "Plat supprimé", "menu_item", id);
  return done("Plat supprimé.");
}

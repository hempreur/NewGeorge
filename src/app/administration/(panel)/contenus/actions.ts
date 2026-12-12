"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getSettings, saveSettings } from "@/lib/settings";
import { fileFromForm, saveUpload } from "@/lib/media";
import { bool, errMsg, int, optStr, str } from "@/lib/form";
import { fromParisInput } from "@/lib/time";
import type { ActionState } from "@/components/admin/ActionForm";

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

const IMAGE_SLOTS = { logo: "logoMediaId", hero: "heroMediaId", about: "aboutMediaId", karaoke: "karaokeMediaId" } as const;

export async function saveImageAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const slot = str(f, "slot") as keyof typeof IMAGE_SLOTS;
    if (!(slot in IMAGE_SLOTS)) return { error: "Emplacement inconnu." };
    const s = await getSettings();
    const g = { ...s.general };
    if (bool(f, "remove")) {
      g[IMAGE_SLOTS[slot]] = null;
    } else {
      const file = await fileFromForm(f, "file");
      if (!file) return { error: "Choisissez une image." };
      g[IMAGE_SLOTS[slot]] = await saveUpload(file, { alt: slot, maxWidth: slot === "logo" ? 1200 : 2400 });
    }
    await saveSettings("general", g);
    await audit(admin, `Image « ${slot} » ${bool(f, "remove") ? "retirée" : "mise à jour"}`, "settings", "general");
    return done("Image enregistrée.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveTextsAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const s = await getSettings();
  const keys = ["tagline", "heroTitle", "heroText", "aboutTitle", "aboutText", "cuisineTitle", "cuisineText", "karaokeTitle", "karaokeText", "eventsTitle", "eventsText", "infoMessage"] as const;
  const g = { ...s.general };
  for (const k of keys) g[k] = str(f, k, 3000);
  g.showReviews = bool(f, "showReviews");
  g.showGallery = bool(f, "showGallery");
  g.showFeaturedDishes = bool(f, "showFeaturedDishes");
  await saveSettings("general", g);
  await audit(admin, "Textes du site modifiés", "settings", "general");
  return done("Textes enregistrés.");
}

export async function addGalleryAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const files = f.getAll("files").filter((x): x is File => x instanceof File && x.size > 0);
    if (files.length === 0) return { error: "Choisissez au moins une photo." };
    if (files.length > 20) return { error: "20 photos maximum par envoi." };
    const category = (["SALLE", "PLATS", "KARAOKE", "EVENEMENTS"].includes(str(f, "category")) ? str(f, "category") : "SALLE") as "SALLE";
    for (const file of files) {
      const mediaId = await saveUpload(file, { alt: str(f, "caption", 200) });
      await db.insert(schema.galleryItems).values({ mediaId, caption: str(f, "caption", 200), category, sort: Date.now() % 1_000_000 });
    }
    await audit(admin, "Photos ajoutées à la galerie", "gallery", null, { nombre: files.length });
    return done(`${files.length} photo(s) ajoutée(s).`);
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function updateGalleryAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = int(f, "id", 1)!;
  if (bool(f, "delete")) {
    const row = (await db.select().from(schema.galleryItems).where(eq(schema.galleryItems.id, id)))[0];
    await db.delete(schema.galleryItems).where(eq(schema.galleryItems.id, id));
    if (row) await db.delete(schema.media).where(eq(schema.media.id, row.mediaId));
    await audit(admin, "Photo supprimée de la galerie", "gallery", id);
    return done("Photo supprimée.");
  }
  await db
    .update(schema.galleryItems)
    .set({ caption: str(f, "caption", 200), sort: int(f, "sort", -1e7, 1e7) ?? 0, visible: bool(f, "visible") })
    .where(eq(schema.galleryItems.id, id));
  return done("Photo mise à jour.");
}

export async function saveBannerAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1);
    if (id && bool(f, "delete")) {
      await db.delete(schema.banners).where(eq(schema.banners.id, id));
      await audit(admin, "Bannière supprimée", "banner", id);
      return done("Bannière supprimée.");
    }
    const link = optStr(f, "linkUrl", 300);
    if (link && !/^(\/|https:\/\/)/.test(link)) return { error: "Le lien doit commencer par / ou https://" };
    const startsAt = str(f, "startsAt");
    const endsAt = str(f, "endsAt");
    const data = {
      kind: (["PROMO", "INFO", "ALERTE"].includes(str(f, "kind")) ? str(f, "kind") : "INFO") as "INFO",
      message: str(f, "message", 300),
      linkUrl: link,
      linkLabel: optStr(f, "linkLabel", 60),
      startsAt: fromParisInput(startsAt),
      endsAt: fromParisInput(endsAt),
      active: bool(f, "active"),
    };
    if (!data.message) return { error: "Message obligatoire." };
    if (id) await db.update(schema.banners).set(data).where(eq(schema.banners.id, id));
    else await db.insert(schema.banners).values(data);
    await audit(admin, id ? "Bannière modifiée" : "Bannière créée", "banner", id);
    return done("Bannière enregistrée.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

export async function saveReviewAction(_: ActionState, f: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    const id = int(f, "id", 1);
    if (id && bool(f, "delete")) {
      await db.delete(schema.reviews).where(eq(schema.reviews.id, id));
      return done("Avis supprimé.");
    }
    const sourceUrl = optStr(f, "sourceUrl", 400);
    if (sourceUrl && !sourceUrl.startsWith("https://")) return { error: "Le lien de la source doit commencer par https://" };
    const data = {
      author: str(f, "author", 80),
      rating: int(f, "rating", 1, 5)!,
      text: str(f, "text", 800),
      source: str(f, "source", 60),
      sourceUrl,
      reviewDate: optStr(f, "reviewDate", 10),
      visible: bool(f, "visible"),
    };
    if (!data.author || !data.text || !data.source) return { error: "Auteur, texte et source sont obligatoires." };
    if (id) await db.update(schema.reviews).set(data).where(eq(schema.reviews.id, id));
    else await db.insert(schema.reviews).values(data);
    await audit(admin, id ? "Avis modifié" : "Avis ajouté", "review", id);
    return done("Avis enregistré.");
  } catch (e) {
    return { error: errMsg(e) };
  }
}

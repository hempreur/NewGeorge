import { asc, desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { mediaUrl } from "@/lib/media";
import { toParisInput } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel, Select, TextArea } from "@/components/admin/ui";
import { addGalleryAction, saveBannerAction, saveImageAction, saveReviewAction, saveTextsAction, updateGalleryAction } from "./actions";

export const metadata = { title: "Contenus & galerie" };

const SLOTS = [
  { slot: "logo", label: "Logo officiel", hint: "PNG ou WebP à fond transparent de préférence. Utilisez le logo noir et doré officiel." },
  { slot: "hero", label: "Photo de la bannière d'accueil", hint: "Format paysage, 2000 px de large minimum." },
  { slot: "about", label: "Photo « présentation du restaurant »", hint: "Format portrait." },
  { slot: "karaoke", label: "Photo des soirées karaoké", hint: "Affichée en fond, assombrie." },
] as const;


function Banner({ b }: { b?: typeof schema.banners.$inferSelect }) {
  return (
    <ActionForm action={saveBannerAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" resetOnSuccess={!b}>
      {b && <input type="hidden" name="id" value={b.id} />}
      <TextArea label="Message" name="message" rows={2} defaultValue={b?.message} className="sm:col-span-2 lg:col-span-3" required />
      <Select label="Type" name="kind" defaultValue={b?.kind ?? "INFO"} options={[{ value: "INFO", label: "Information" }, { value: "PROMO", label: "Promotion" }, { value: "ALERTE", label: "Alerte" }]} />
      <Field label="Lien (facultatif)" name="linkUrl" defaultValue={b?.linkUrl} placeholder="/evenements" />
      <Field label="Texte du lien" name="linkLabel" defaultValue={b?.linkLabel} />
      <Field label="Début d'affichage" name="startsAt" type="datetime-local" defaultValue={toParisInput(b?.startsAt ?? null)} />
      <Field label="Fin d'affichage" name="endsAt" type="datetime-local" defaultValue={toParisInput(b?.endsAt ?? null)} />
      <div className="flex items-end gap-4">
        <Check name="active" label="Active" defaultChecked={b?.active ?? true} />
        {b && <Check name="delete" label="Supprimer" />}
      </div>
      <div className="sm:col-span-2 lg:col-span-3"><Submit className={b ? "btn-outline" : "btn-gold"}>{b ? "Enregistrer" : "Créer la bannière"}</Submit></div>
    </ActionForm>
  );
}

function Review({ r }: { r?: typeof schema.reviews.$inferSelect }) {
  return (
    <ActionForm action={saveReviewAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" resetOnSuccess={!r}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Auteur (tel que publié)" name="author" defaultValue={r?.author} required />
      <Field label="Note (1 à 5)" name="rating" type="number" min={1} max={5} defaultValue={r?.rating ?? 5} required />
      <Field label="Source" name="source" defaultValue={r?.source} placeholder="Google, PagesJaunes…" required />
      <Field label="Date de l'avis" name="reviewDate" type="date" defaultValue={r?.reviewDate} />
      <TextArea label="Texte exact de l'avis" name="text" rows={2} defaultValue={r?.text} className="sm:col-span-2 lg:col-span-3" required />
      <Field label="Lien vers l'avis (https)" name="sourceUrl" defaultValue={r?.sourceUrl} />
      <div className="flex items-end gap-4 sm:col-span-2 lg:col-span-4">
        <Check name="visible" label="Affiché" defaultChecked={r?.visible ?? true} />
        {r && <Check name="delete" label="Supprimer" />}
        <Submit className={r ? "btn-outline" : "btn-gold"}>{r ? "Enregistrer" : "Ajouter l'avis"}</Submit>
      </div>
    </ActionForm>
  );
}

export default async function ContentPage() {
  await requireAdmin();
  const s = await getSettings();
  const g = s.general;
  const [gallery, banners, reviews] = await Promise.all([
    db.select().from(schema.galleryItems).orderBy(asc(schema.galleryItems.sort), asc(schema.galleryItems.id)),
    db.select().from(schema.banners).orderBy(desc(schema.banners.id)),
    db.select().from(schema.reviews).orderBy(desc(schema.reviews.id)),
  ]);
  const ids: Record<string, string | null> = { logo: g.logoMediaId, hero: g.heroMediaId, about: g.aboutMediaId, karaoke: g.karaokeMediaId };

  return (
    <>
      <PageTitle>Contenus &amp; galerie</PageTitle>
      <div className="space-y-8">
        <Panel title="Logo et photos principales">
          <p className="mb-4 text-sm text-cendre">
            N&apos;utilisez que des photos qui appartiennent au restaurant ou dont vous avez l&apos;autorisation. Les images sont automatiquement compressées et nettoyées de leurs métadonnées.
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {SLOTS.map((x) => (
              <div key={x.slot} className="border border-anthracite-line p-4">
                <p className="font-display text-xl">{x.label}</p>
                <p className="mb-3 text-xs text-cendre">{x.hint}</p>
                <div className="mb-3 flex h-32 items-center justify-center bg-noir">
                  {ids[x.slot] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(ids[x.slot])!} alt="" className="max-h-32 max-w-full object-contain" />
                  ) : (
                    <span className="text-sm text-cendre">Aucune image</span>
                  )}
                </div>
                <ActionForm action={saveImageAction} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="slot" value={x.slot} />
                  <label className="sr-only" htmlFor={`img-${x.slot}`}>{x.label}</label>
                  <input id={`img-${x.slot}`} name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="max-w-full text-sm file:mr-3 file:border file:border-or/60 file:bg-transparent file:px-3 file:py-2 file:text-or-clair" />
                  <Submit className="btn-outline px-4 py-2" pending="Envoi…">Téléverser</Submit>
                </ActionForm>
                {ids[x.slot] && (
                  <ActionForm action={saveImageAction} className="mt-2">
                    <input type="hidden" name="slot" value={x.slot} />
                    <input type="hidden" name="remove" value="on" />
                    <Submit className="text-sm text-[#f0a090]" pending="…">Retirer</Submit>
                  </ActionForm>
                )}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Textes du site">
          <ActionForm action={saveTextsAction} className="space-y-4">
            <Field label="Message d'information (bandeau en haut de toutes les pages, vide = masqué)" name="infoMessage" defaultValue={g.infoMessage} />
            <Field label="Signature (pied de page, en écriture manuscrite)" name="tagline" defaultValue={g.tagline} />
            <div className="grid gap-4 lg:grid-cols-2">
              <Field label="Slogan d'accueil (sous « Bienvenue chez NEW GEORGE'S »)" name="heroTitle" defaultValue={g.heroTitle} />
              <TextArea label="Texte d'accueil" name="heroText" defaultValue={g.heroText} rows={2} />
              <Field label="Titre « présentation »" name="aboutTitle" defaultValue={g.aboutTitle} />
              <TextArea label="Présentation du restaurant" name="aboutText" defaultValue={g.aboutText} rows={5} />
              <Field label="Titre « cuisine »" name="cuisineTitle" defaultValue={g.cuisineTitle} />
              <TextArea label="La cuisine portugaise" name="cuisineText" defaultValue={g.cuisineText} rows={3} />
              <Field label="Titre « karaoké »" name="karaokeTitle" defaultValue={g.karaokeTitle} />
              <TextArea label="Les soirées karaoké" name="karaokeText" defaultValue={g.karaokeText} rows={3} />
              <Field label="Titre « événements »" name="eventsTitle" defaultValue={g.eventsTitle} />
              <TextArea label="Vos événements" name="eventsText" defaultValue={g.eventsText} rows={3} />
            </div>
            <div className="flex flex-wrap gap-x-6">
              <Check name="showFeaturedDishes" label="Afficher les spécialités sur l'accueil" defaultChecked={g.showFeaturedDishes} />
              <Check name="showGallery" label="Afficher la galerie" defaultChecked={g.showGallery} />
              <Check name="showReviews" label="Afficher les avis clients" defaultChecked={g.showReviews} />
            </div>
            <Submit>Enregistrer les textes</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Galerie photos">
          <ActionForm action={addGalleryAction} className="mb-6 flex flex-wrap items-end gap-3" resetOnSuccess>
            <div>
              <label className="label" htmlFor="gal-files">Photos (20 maximum)</label>
              <input id="gal-files" name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm file:mr-3 file:border file:border-or/60 file:bg-transparent file:px-3 file:py-2 file:text-or-clair" />
            </div>
            <Select label="Catégorie" name="category" options={[{ value: "SALLE", label: "Salle" }, { value: "PLATS", label: "Plats" }, { value: "KARAOKE", label: "Karaoké" }, { value: "EVENEMENTS", label: "Événements" }]} />
            <Field label="Légende" name="caption" />
            <Submit className="btn-gold" pending="Envoi…">Ajouter</Submit>
          </ActionForm>
          {gallery.length === 0 ? (
            <p className="text-sm text-cendre">La galerie est vide : elle n&apos;apparaît pas sur le site tant qu&apos;aucune photo n&apos;est ajoutée.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {gallery.map((p) => (
                <li key={p.id} className="border border-anthracite-line p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(p.mediaId)!} alt="" className={`aspect-square w-full object-cover ${p.visible ? "" : "opacity-40"}`} loading="lazy" />
                  <ActionForm action={updateGalleryAction} className="mt-2 space-y-2">
                    <input type="hidden" name="id" value={p.id} />
                    <Field label="Légende" name="caption" defaultValue={p.caption} />
                    <Field label="Ordre" name="sort" type="number" defaultValue={p.sort} />
                    <div className="flex flex-wrap gap-x-4">
                      <Check name="visible" label="Visible" defaultChecked={p.visible} />
                      <Check name="delete" label="Supprimer" />
                    </div>
                    <Submit className="btn-outline px-3 py-2 text-sm" pending="…">Enregistrer</Submit>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Bannières promotionnelles et messages">
          <div className="space-y-6">
            {banners.map((b) => <div key={b.id} className="border-b border-anthracite-line pb-6"><Banner b={b} /></div>)}
            <div><h3 className="mb-3 text-xl">Nouvelle bannière</h3><Banner /></div>
          </div>
        </Panel>

        <Panel title="Avis clients">
          <p className="mb-4 text-sm text-cendre">
            Ajoutez uniquement des avis réels et vérifiables, recopiés sans modification, avec leur source. Ils ne s&apos;affichent que si cette section est activée.
          </p>
          <div className="space-y-6">
            {reviews.map((r) => <div key={r.id} className="border-b border-anthracite-line pb-6"><Review r={r} /></div>)}
            <div><h3 className="mb-3 text-xl">Ajouter un avis</h3><Review /></div>
          </div>
        </Panel>
      </div>
    </>
  );
}

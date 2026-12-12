import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { LEGAL_SLUGS, LEGAL_TITLES } from "@/lib/legal";
import { centsToInput } from "@/lib/form";
import { stripeMode } from "@/lib/stripe";
import { emailConfigured } from "@/lib/email";
import { appUrl } from "@/lib/security";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Check, Field, PageTitle, Panel, Select, TextArea } from "@/components/admin/ui";
import { saveCancellationAction, saveContactAction, saveDepositAction, saveLegalAction, saveNotificationsAction } from "./actions";

export const metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  await requireAdmin("OWNER");
  const s = await getSettings();
  const c = s.contact;
  const d = s.deposit;
  const mode = stripeMode();
  return (
    <>
      <PageTitle>Paramètres</PageTitle>
      <nav aria-label="Sections" className="mb-8 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {[["coordonnees", "Coordonnées"], ["notifications", "Notifications"], ["paiement", "Paiement & acompte"], ["annulation", "Annulation"], ["legal", "Informations légales"]].map(([id, l]) => (
          <a key={id} href={`#${id}`} className="text-or-clair hover:underline">{l}</a>
        ))}
      </nav>
      <div className="space-y-8">
        <Panel title="Coordonnées, horaires et réseaux sociaux">
          <div id="coordonnees" className="scroll-mt-24" />
          <ActionForm action={saveContactAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
              <Field label="Adresse" name="address" defaultValue={c.address} required />
              <Field label="Code postal" name="postalCode" defaultValue={c.postalCode} required />
              <Field label="Ville" name="city" defaultValue={c.city} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Téléphone" name="phone" type="tel" defaultValue={c.phone} />
              <Field label="E-mail public" name="email" type="email" defaultValue={c.email} />
            </div>
            <Field label="Accès (transports, parking)" name="access" defaultValue={c.access} />
            <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <legend className="label">Horaires d&apos;ouverture affichés</legend>
              {c.hours.map((h, i) => <Field key={h.day} label={h.day} name={`hours${i}`} defaultValue={h.text} />)}
            </fieldset>
            <p className="text-xs text-cendre">Ces horaires sont informatifs. Les créneaux réservables se règlent dans « Capacités &amp; créneaux ».</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Facebook (lien https)" name="facebook" defaultValue={c.facebook} />
              <Field label="Instagram (lien https)" name="instagram" defaultValue={c.instagram} />
              <Field label="TikTok (lien https)" name="tiktok" defaultValue={c.tiktok} />
            </div>
            <Submit>Enregistrer</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Notifications">
          <div id="notifications" className="scroll-mt-24" />
          <ActionForm action={saveNotificationsAction} className="space-y-4">
            <Field label="E-mail qui reçoit les réservations et messages" name="restaurantEmail" type="email" defaultValue={s.notifications.restaurantEmail} />
            <Check name="sendCustomerEmails" label="Envoyer les e-mails de confirmation, modification et annulation aux clients" defaultChecked={s.notifications.sendCustomerEmails} />
            <p className={`text-sm ${emailConfigured() ? "text-[#9fd3a9]" : "text-[#f0a090]"}`}>
              {emailConfigured() ? "Envoi d'e-mails configuré sur le serveur." : "Aucun serveur d'envoi (SMTP) n'est configuré : les e-mails ne partent pas. Voir le README."}
            </p>
            <Submit>Enregistrer</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Paiement et acompte">
          <div id="paiement" className="scroll-mt-24" />
          <p className={`mb-4 text-sm ${mode === "live" ? "text-[#9fd3a9]" : mode === "test" ? "text-or-clair" : "text-[#f0a090]"}`}>
            {mode === "live" && "Stripe est configuré en mode réel."}
            {mode === "test" && "Stripe est en mode test : aucun paiement réel."}
            {mode === "absent" && "Stripe n'est pas configuré : les réservations avec acompte sont désactivées."}{" "}
            Adresse du webhook à déclarer dans Stripe : <code className="text-creme">{appUrl()}/api/stripe/webhook</code>
          </p>
          <ActionForm action={saveDepositAction} className="space-y-4">
            <Select
              label="Acompte demandé"
              name="mode"
              defaultValue={d.mode}
              options={[
                { value: "NONE", label: "Aucun acompte" },
                { value: "PER_PERSON", label: "Montant fixe par personne" },
                { value: "PER_RESERVATION", label: "Montant fixe par réservation" },
                { value: "PERCENT", label: "Pourcentage du montant estimé" },
              ]}
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Montant fixe (€)" name="amount" inputMode="decimal" defaultValue={centsToInput(d.amountCents)} hint="Par personne ou par réservation selon le choix." />
              <Field label="Pourcentage (%)" name="percent" type="number" min={1} max={100} defaultValue={d.percent} />
              <Field label="Panier moyen estimé / pers. (€)" name="estimatedSpend" inputMode="decimal" defaultValue={centsToInput(d.estimatedSpendPerPersonCents)} hint="Base du pourcentage hors événement à prix fixe." />
              <Field label="Acompte minimum (€)" name="minimum" inputMode="decimal" defaultValue={centsToInput(d.minimumCents)} />
            </div>
            <Check name="deductedFromBill" label="L'acompte est déduit de l'addition" defaultChecked={d.deductedFromBill} />
            <Submit>Enregistrer</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Conditions d'annulation et données">
          <div id="annulation" className="scroll-mt-24" />
          <ActionForm action={saveCancellationAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Annulation remboursée jusqu'à (heures avant)" name="cancellationDeadlineHours" type="number" min={0} defaultValue={s.booking.cancellationDeadlineHours} />
              <Field label="Conservation des données clients (mois)" name="retentionMonths" type="number" min={6} max={120} defaultValue={s.booking.retentionMonths} />
            </div>
            <Check name="autoRefundOnTimelyCancellation" label="Rembourser automatiquement l'acompte quand le client annule dans les délais" defaultChecked={s.booking.autoRefundOnTimelyCancellation} />
            <TextArea label="Conditions d'annulation (affichées avant le paiement et dans les e-mails)" name="cancellationPolicy" rows={5} defaultValue={s.texts.cancellationPolicy} hint="Une ligne par paragraphe. Gardez-les cohérentes avec le délai ci-dessus." />
            <TextArea label="Note de réservation (retard, accueil…)" name="bookingNote" rows={2} defaultValue={s.texts.bookingNote} />
            <Submit>Enregistrer</Submit>
          </ActionForm>
        </Panel>

        <Panel title="Informations légales">
          <div id="legal" className="scroll-mt-24" />
          <p className="mb-4 text-sm text-or-clair">
            Les pages légales sont générées à partir de modèles adaptés au droit français et au RGPD. Faites-les valider par un professionnel du droit avant la mise en ligne.
          </p>
          <ActionForm action={saveLegalAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Raison sociale" name="companyName" defaultValue={s.legal.companyName} />
              <Field label="Forme juridique" name="legalForm" defaultValue={s.legal.legalForm} />
              <Field label="Capital social" name="shareCapital" defaultValue={s.legal.shareCapital} />
              <Field label="SIRET" name="siret" defaultValue={s.legal.siret} />
              <Field label="RCS" name="rcs" defaultValue={s.legal.rcs} placeholder="RCS Bobigny …" />
              <Field label="N° TVA intracommunautaire" name="vatNumber" defaultValue={s.legal.vatNumber} />
              <Field label="Directeur de la publication" name="director" defaultValue={s.legal.director} />
              <Field label="Hébergeur (nom)" name="hostName" defaultValue={s.legal.hostName} />
              <Field label="Hébergeur (adresse)" name="hostAddress" defaultValue={s.legal.hostAddress} />
              <Field label="Médiateur de la consommation" name="mediator" defaultValue={s.legal.mediator} />
              <Field label="Date de dernière mise à jour" name="lastUpdated" defaultValue={s.legal.lastUpdated} placeholder="12 décembre 2026" />
            </div>
            <details className="border-t border-anthracite-line pt-4">
              <summary className="cursor-pointer text-or-clair">Remplacer le texte d&apos;une page légale (avancé)</summary>
              <p className="my-3 text-sm text-cendre">
                Laissez vide pour utiliser le modèle automatique. Syntaxe : « ## » en début de ligne pour un titre, « - » pour une puce, sinon un paragraphe par ligne.
              </p>
              <div className="space-y-4">
                {LEGAL_SLUGS.map((slug) => (
                  <TextArea key={slug} label={LEGAL_TITLES[slug]!} name={`page_${slug}`} rows={4} defaultValue={s.legalPages[slug] ?? ""} />
                ))}
              </div>
            </details>
            <Submit>Enregistrer</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}

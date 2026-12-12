import type { Settings } from "./settings";
import { formatEuros } from "./time";

export type LegalBlock = { h?: string; p?: string[]; ul?: string[] };
export type LegalPage = { slug: string; title: string; blocks: LegalBlock[] };

export const LEGAL_SLUGS = [
  "mentions-legales",
  "cgu",
  "conditions-reservation",
  "annulation",
  "confidentialite",
  "cookies",
] as const;

export const LEGAL_TITLES: Record<string, string> = {
  "mentions-legales": "Mentions légales",
  cgu: "Conditions générales d'utilisation",
  "conditions-reservation": "Conditions générales de réservation",
  annulation: "Conditions d'annulation",
  confidentialite: "Politique de confidentialité",
  cookies: "Politique relative aux cookies",
};

const fill = (v: string) => (v && v.trim() ? v : "[à compléter dans l'administration]");

/** Convertit un texte saisi (## titre, - puce, paragraphes) en blocs. */
export function parseLegalText(text: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let cur: LegalBlock = {};
  const push = () => {
    if (cur.h || cur.p?.length || cur.ul?.length) blocks.push(cur);
    cur = {};
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      push();
      cur.h = line.slice(3);
    } else if (line.startsWith("- ")) {
      (cur.ul ??= []).push(line.slice(2));
    } else {
      (cur.p ??= []).push(line);
    }
  }
  push();
  return blocks;
}

export function buildLegalPage(slug: string, s: Settings): LegalPage | null {
  if (!(LEGAL_SLUGS as readonly string[]).includes(slug)) return null;
  const custom = s.legalPages[slug];
  if (custom && custom.trim()) return { slug, title: LEGAL_TITLES[slug]!, blocks: parseLegalText(custom) };

  const L = s.legal;
  const c = s.contact;
  const site = process.env.APP_URL ?? "le présent site";
  const address = `${c.address}, ${c.postalCode} ${c.city}`;
  const contactEmail = fill(c.email);
  const b = s.booking;
  const d = s.deposit;
  const depositText =
    d.mode === "NONE"
      ? "Aucun acompte n'est demandé pour les réservations classiques. Un acompte peut toutefois être demandé pour certains événements ; son montant est alors indiqué avant toute validation."
      : d.mode === "PER_PERSON"
        ? `Un acompte de ${formatEuros(d.amountCents)} par personne est demandé pour valider la réservation.`
        : d.mode === "PER_RESERVATION"
          ? `Un acompte forfaitaire de ${formatEuros(d.amountCents)} par réservation est demandé pour la valider.`
          : `Un acompte de ${d.percent} % du montant estimé de la réservation est demandé pour la valider.`;

  const pages: Record<string, LegalBlock[]> = {
    "mentions-legales": [
      { h: "Éditeur du site", ul: [
        `Raison sociale : ${fill(L.companyName)}`,
        `Nom commercial : New George's`,
        `Forme juridique : ${fill(L.legalForm)}${L.shareCapital ? `, au capital de ${L.shareCapital}` : ""}`,
        `Siège social : ${address}`,
        `SIRET : ${fill(L.siret)}`,
        `RCS : ${fill(L.rcs)}`,
        `N° de TVA intracommunautaire : ${fill(L.vatNumber)}`,
        `Directeur de la publication : ${fill(L.director)}`,
        `Téléphone : ${fill(c.phone)}`,
        `E-mail : ${contactEmail}`,
      ] },
      { h: "Hébergement", ul: [`Hébergeur : ${fill(L.hostName)}`, `Adresse : ${fill(L.hostAddress)}`] },
      { h: "Propriété intellectuelle", p: [
        "Le nom, le logo, les textes et les photographies présents sur ce site sont la propriété de l'éditeur ou utilisés avec l'autorisation de leurs auteurs. Toute reproduction sans autorisation écrite préalable est interdite.",
      ] },
      { h: "Paiement en ligne", p: [
        "Les paiements d'acompte sont traités par Stripe Payments Europe Ltd. Le restaurant n'a jamais accès à vos données de carte bancaire et ne les conserve pas.",
      ] },
      { h: "Médiation de la consommation", p: [
        `Conformément à l'article L.612-1 du Code de la consommation, le client peut recourir gratuitement au médiateur de la consommation suivant : ${fill(L.mediator)}.`,
      ] },
    ],
    cgu: [
      { h: "Objet", p: [`Les présentes conditions encadrent l'utilisation du site ${site}, édité par ${fill(L.companyName)} pour le restaurant New George's. En naviguant sur le site, vous les acceptez.`] },
      { h: "Accès au site", p: ["Le site est accessible gratuitement. L'éditeur s'efforce d'en assurer la disponibilité mais peut l'interrompre pour maintenance ou pour toute raison technique, sans indemnité."] },
      { h: "Informations publiées", p: ["La carte, les prix, les horaires et le programme des événements sont donnés à titre indicatif et peuvent évoluer. En cas de différence, les informations affichées au restaurant font foi."] },
      { h: "Comportement des utilisateurs", p: ["Il est interdit d'utiliser les formulaires du site pour envoyer des contenus illicites, injurieux ou publicitaires, ou de tenter de perturber le fonctionnement du site. L'éditeur peut bloquer tout usage abusif."] },
      { h: "Responsabilité", p: ["L'éditeur ne saurait être tenu responsable des dommages résultant d'une indisponibilité du site ou de l'utilisation des sites tiers vers lesquels il renvoie (réseaux sociaux, cartographie, paiement)."] },
      { h: "Droit applicable", p: ["Les présentes conditions sont soumises au droit français. En cas de litige, et après tentative de résolution amiable, les tribunaux français sont compétents."] },
    ],
    "conditions-reservation": [
      { h: "Réservation en ligne", p: [
        "La réservation se fait sans création de compte. Le client choisit une date, un horaire disponible et un nombre de personnes, puis renseigne ses coordonnées. Les disponibilités affichées sont calculées en temps réel.",
        `Les réservations en ligne sont ouvertes jusqu'à ${b.maxDaysAhead} jours à l'avance et au plus tard ${Math.round(b.minNoticeMinutes / 60)} heure(s) avant le créneau. Au-delà de ${b.maxPartySizeOnline} personnes, la réservation se fait directement auprès du restaurant.`,
      ] },
      { h: "Acompte", p: [
        depositText,
        `Le paiement s'effectue de façon sécurisée via Stripe. Les places sont bloquées pendant ${b.holdMinutes} minutes le temps du paiement ; passé ce délai sans paiement, elles sont libérées et la réservation n'est pas enregistrée.`,
        d.deductedFromBill ? "L'acompte est déduit de l'addition le jour de la venue." : "L'acompte n'est pas déduit de l'addition.",
      ] },
      { h: "Confirmation", p: [
        "Une réservation est définitive à réception de l'e-mail de confirmation, qui comporte un numéro de réservation unique et un lien sécurisé pour consulter ou annuler la réservation.",
        "Le restaurant se réserve le droit de refuser une réservation ; tout acompte versé est alors intégralement remboursé.",
      ] },
      { h: "Accueil", p: [s.texts.bookingNote].filter(Boolean) as string[] },
      { h: "Annulation", p: ["Les conditions d'annulation et de remboursement sont détaillées sur la page « Conditions d'annulation »."] },
      { h: "Droit de rétractation", p: ["Conformément à l'article L.221-28 12° du Code de la consommation, le droit de rétractation ne s'applique pas aux prestations de restauration fournies à une date déterminée."] },
    ],
    annulation: [
      { h: "Annulation par le client", p: s.texts.cancellationPolicy.split("\n").filter(Boolean) },
      { h: "Comment annuler", p: [
        "Utilisez le lien sécurisé reçu dans votre e-mail de confirmation, ou contactez directement le restaurant.",
        `Délai d'annulation avec remboursement : ${b.cancellationDeadlineHours} heures avant l'heure réservée.`,
      ] },
      { h: "Annulation par le restaurant", p: ["En cas d'annulation à l'initiative du restaurant (fermeture exceptionnelle, cas de force majeure), l'acompte est intégralement remboursé."] },
      { h: "Délai de remboursement", p: ["Les remboursements sont effectués sur le moyen de paiement utilisé. Selon votre banque, ils apparaissent sous 5 à 10 jours ouvrés."] },
    ],
    confidentialite: [
      { h: "Responsable du traitement", p: [`${fill(L.companyName)}, ${address}. Contact : ${contactEmail}.`] },
      { h: "Données collectées", ul: [
        "Réservation : nom, prénom, téléphone, e-mail, date, heure, nombre de personnes, demande particulière.",
        "Formulaire de contact : nom, e-mail, téléphone (facultatif), message.",
        "Paiement : traité par Stripe ; le restaurant reçoit uniquement le statut et le montant du paiement, jamais les numéros de carte.",
        "Données techniques : adresse IP (sécurité et lutte contre les abus).",
      ] },
      { h: "Finalités et bases légales", ul: [
        "Gestion des réservations et des acomptes : exécution du contrat.",
        "Réponse aux demandes de contact : consentement.",
        "Sécurité du site et prévention de la fraude : intérêt légitime.",
        "Conservation des pièces comptables : obligation légale.",
      ] },
      { h: "Durées de conservation", ul: [
        `Données clients et historique des réservations : ${b.retentionMonths} mois après la dernière réservation, puis anonymisation.`,
        "Messages de contact : 12 mois.",
        "Données de paiement et pièces comptables : 10 ans (obligation légale).",
        "Journaux de sécurité : 12 mois.",
      ] },
      { h: "Destinataires", p: ["Les données sont destinées au seul personnel du restaurant et à ses sous-traitants techniques : hébergeur, prestataire d'envoi d'e-mails, Stripe pour les paiements. Elles ne sont ni vendues ni cédées."] },
      { h: "Vos droits", p: [
        `Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité. Pour les exercer : ${contactEmail}.`,
        "Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr).",
      ] },
    ],
    cookies: [
      { h: "Cookies utilisés par le site", ul: [
        "ng_entree : mémorise que vous avez passé la page d'entrée (30 jours). Cookie fonctionnel.",
        "ng_admin : session de l'espace d'administration, réservé au personnel. Cookie strictement nécessaire.",
      ], p: ["Ces cookies sont exemptés de consentement. Le site n'utilise aucun cookie publicitaire ni de mesure d'audience."] },
      { h: "Services tiers", ul: [
        "Google Maps : la carte n'est chargée que si vous cliquez sur « Afficher la carte ». Google peut alors déposer ses propres cookies.",
        "Stripe : la page de paiement, hébergée par Stripe, utilise des cookies nécessaires à la sécurité des paiements et à la lutte contre la fraude.",
      ] },
      { h: "Gérer les cookies", p: ["Vous pouvez supprimer les cookies à tout moment depuis les réglages de votre navigateur."] },
    ],
  };
  return { slug, title: LEGAL_TITLES[slug]!, blocks: pages[slug]! };
}

# New George's – site officiel et système de réservation

Site du restaurant **New George's** (cuisine franco-portugaise et soirées karaoké, 6 avenue de la Gare de l'Abbaye, 93600 Aulnay-sous-Bois) : site public, réservation en ligne avec acompte Stripe, espace d'administration complet.

---

## Aperçu rapide depuis GitHub (Codespaces)

1. Sur la page du dépôt GitHub, cliquez sur **Code › Codespaces › Create codespace on main**.
2. Patientez 3 à 5 minutes la première fois : GitHub installe les dépendances, crée la base de données et lance le site.
3. L'aperçu s'ouvre automatiquement. Sinon, ouvrez l'onglet **Ports** et cliquez sur l'adresse du port **3000**.
4. Pour l'administration, ajoutez `/administration` à l'adresse : l'assistant de première configuration s'affiche.

Dans l'aperçu, Stripe et les e-mails ne sont pas configurés : l'acompte est désactivé pour pouvoir tester le parcours de réservation. L'adresse de l'aperçu n'est accessible qu'à vous (connecté à GitHub). Pensez à arrêter le codespace après usage (**Code › Codespaces › … › Stop**) pour ne pas consommer votre quota gratuit.

## Vitrine publique sur GitHub Pages

À chaque modification de la branche `main`, l'action GitHub [`vitrine.yml`](.github/workflows/vitrine.yml) construit le site public avec une base temporaire, le fige en pages statiques et le publie sur **https://hempreur.github.io/NewGeorge/**.

Cette vitrine sert d'aperçu à partager : la réservation, le formulaire de contact et l'administration n'y fonctionnent pas, et elle n'est pas indexée par les moteurs de recherche. Son contenu correspond aux valeurs par défaut du code (textes, photos d'ambiance) : ce que vous saisirez plus tard dans l'administration du vrai site n'y apparaîtra pas.

## Mise en ligne depuis GitHub (Render)

Le fichier [`render.yaml`](render.yaml) crée automatiquement le site, la base PostgreSQL et la tâche planifiée :

1. Créez un compte sur <https://render.com> avec votre compte GitHub.
2. **New › Blueprint**, puis choisissez le dépôt `NewGeorge`.
3. Renseignez les valeurs demandées : `APP_URL` (par exemple `https://newgeorges.onrender.com`, à remplacer plus tard par votre domaine, et à saisir aussi pour la tâche de maintenance), `SETUP_TOKEN`, les clés Stripe et le SMTP. Choisissez les offres (le plan gratuit de base de données est limité dans le temps : prenez une offre payante pour la production).
4. Validez. À chaque modification poussée sur `main`, Render redéploie le site.
5. Ouvrez `/administration` pour la première configuration, puis déclarez le webhook Stripe (section 6).

---

## Sommaire

1. [Fonctionnalités](#1-fonctionnalités)
2. [Architecture technique](#2-architecture-technique)
3. [Installation locale](#3-installation-locale)
4. [Variables d'environnement](#4-variables-denvironnement)
5. [Première configuration de l'administration](#5-première-configuration-de-ladministration)
6. [Configuration Stripe](#6-configuration-stripe)
7. [Configuration des e-mails](#7-configuration-des-e-mails)
8. [Déploiement](#8-déploiement)
9. [Tâche planifiée](#9-tâche-planifiée)
10. [Sauvegarde et restauration](#10-sauvegarde-et-restauration)
11. [Sécurité](#11-sécurité)
12. [Tests](#12-tests)
13. [À compléter avant la mise en ligne](#13-à-compléter-avant-la-mise-en-ligne)
14. [Structure du code](#14-structure-du-code)

---

## 1. Fonctionnalités

**Site public**
- Page d'entrée immersive (logo, carreau d'azulejo doré tracé en animation, bouton « ENTRER »), passable, mémorisée 30 jours, compatible « réduire les animations ».
- Accueil : bannière, présentation, cuisine portugaise, spécialités mises en avant, karaoké, événements, galerie, avis vérifiés, accès et carte.
- Carte du restaurant par catégories (prix, photos, 14 allergènes réglementaires, disponibilité).
- Événements (karaoké, soirées à thème, événements spéciaux et privés), avec réservation dédiée.
- Contact : coordonnées, horaires, carte Google Maps chargée sur consentement, formulaire anti-spam.
- Pages légales générées depuis les informations saisies : mentions légales, CGU, conditions de réservation, conditions d'annulation, confidentialité (RGPD), cookies.
- SEO : métadonnées, données structurées `Restaurant`, `sitemap.xml`, `robots.txt`.

**Réservation**
- Parcours : nombre de personnes, date (calendrier des jours disponibles), créneau, coordonnées, demande particulière, acceptation des conditions, paiement de l'acompte, confirmation.
- Sans compte client. Numéro unique (`NG-XXXXXX`) et lien sécurisé pour consulter, payer ou annuler.
- Disponibilités calculées côté serveur : jours et services, créneaux, capacité par service et plafond de salle, réservations actives, paiements en cours, événements, fermetures exceptionnelles, jours fériés, délai de prévenance, horizon de réservation.
- Deux modes de capacité : **par service** (un passage) ou **en continu** (rotation selon la durée moyenne d'un repas).
- Verrou transactionnel PostgreSQL par journée : deux réservations simultanées ne peuvent jamais dépasser la capacité.
- Places bloquées pendant le paiement (durée configurable, 30 min minimum), libérées automatiquement à l'expiration.

**Paiement (Stripe Checkout)**
- Acompte fixe par personne, fixe par réservation, en pourcentage d'un montant estimé, avec minimum, ou désactivé. Montant spécifique possible par événement.
- Validation **uniquement** par webhook signé. Événements traités une seule fois. Une seule session de paiement ouverte par réservation.
- Paiement arrivé après expiration : réactivé si la place est libre, sinon remboursé automatiquement.
- Remboursements totaux ou partiels depuis l'administration (compte propriétaire), remboursement automatique en cas d'annulation dans les délais ou de refus, synchronisation des remboursements faits depuis Stripe.
- Aucune donnée de carte bancaire ne transite par le serveur du restaurant.

**Administration (`/administration`)**
- Assistant de première configuration (aucun identifiant par défaut), verrouillé définitivement ensuite.
- Code de récupération imprimable et téléchargeable en PDF, affiché une seule fois, haché (Argon2id), à usage unique et régénéré après utilisation.
- Tableau de bord : réservations du jour, en attente, confirmées, annulations, couverts, places restantes, acomptes encaissés, graphique sur 14 jours, prochaines réservations, liste de ce qui reste à configurer.
- Réservations : recherche, filtres, fiche détaillée, confirmation, refus, annulation, modification (date, heure, personnes) avec contrôle de capacité, ajout manuel, statuts complets, historique, e-mails envoyés, paiements, remboursements, export CSV, impression.
- Planning mensuel visuel et détail par service (capacité, réservées, restantes).
- Capacités : règles de réservation, services et créneaux par jour, fermetures exceptionnelles, capacités spéciales, jours fériés.
- Carte, événements (avec liste des participants), clients (historique, acomptes, annulations, export et effacement RGPD), contenus (logo, photos, textes, galerie, bannières, avis), messages de contact, transactions, paramètres, équipe (rôles Propriétaire / Équipe), journal d'activité, sécurité du compte.

## 2. Architecture technique

| Couche | Choix |
|---|---|
| Framework | Next.js 15 (App Router, Server Actions) + TypeScript |
| Interface | Tailwind CSS, polices Cormorant Garamond et Manrope (auto-hébergées) |
| Base de données | PostgreSQL 14+ |
| ORM / migrations | **Drizzle ORM** + drizzle-kit (migrations SQL versionnées dans `drizzle/`) |
| Paiement | Stripe Checkout + webhooks |
| E-mails | Nodemailer (SMTP ou fournisseur transactionnel) |
| Mots de passe | Argon2id (`@node-rs/argon2`) |
| Images | Sharp (validation, suppression EXIF, compression WebP), stockées en base |

**Pourquoi Drizzle plutôt que Prisma ?** Drizzle est en TypeScript pur, sans moteur binaire à télécharger. Les migrations sont de simples fichiers SQL relus et versionnés. Le code est plus léger à déployer, et les requêtes avancées utilisées ici (verrous consultatifs `pg_advisory_xact_lock`, `SELECT … FOR UPDATE`) restent lisibles.

**Pourquoi les images en base ?** Elles sont incluses dans les sauvegardes PostgreSQL et le site fonctionne sur tout hébergeur, y compris sans disque persistant. Elles sont compressées (WebP, ≤ 2 000 px) et servies avec un cache navigateur d'un an.

## 3. Installation locale

Prérequis : Node.js 20.9 ou plus récent, PostgreSQL 14 ou plus récent.

```bash
git clone https://github.com/hempreur/NewGeorge.git
cd NewGeorge
npm ci
cp .env.example .env          # puis complétez .env
createdb newgeorges            # ou via votre outil PostgreSQL
npm run db:migrate            # crée les tables
npm run db:seed               # services par défaut + catégories de la carte
npm run dev                   # http://localhost:3000
```

Pour générer une nouvelle migration après modification de `src/db/schema.ts` : `npm run db:generate`.

## 4. Variables d'environnement

Toutes sont décrites dans [`.env.example`](.env.example). Points importants :
- `APP_URL` : adresse publique exacte (https en production). Elle sert aux liens des e-mails, aux redirections Stripe et à la protection CSRF.
- `APP_SECRET` : au moins 32 caractères aléatoires (`openssl rand -base64 48`).
- `SETUP_TOKEN` : fortement recommandé en production. Sans lui, la première personne qui ouvre `/administration` après le déploiement pourrait créer le compte propriétaire.

## 5. Première configuration de l'administration

1. Ouvrez `https://votre-site/administration`. Tant qu'aucun compte n'existe, l'assistant s'affiche.
2. Saisissez le jeton d'installation (`SETUP_TOKEN`), l'identifiant, l'e-mail de récupération et le mot de passe (12 caractères minimum, trois types de caractères).
3. Le **code de récupération** s'affiche une seule fois. Imprimez-le ou téléchargez le PDF, cochez la confirmation, puis connectez-vous.
4. L'assistant est ensuite verrouillé définitivement.
5. Suivez la liste « À compléter avant la mise en ligne » du tableau de bord.

**Mot de passe oublié** : « Mot de passe oublié ? » sur la page de connexion, puis identifiant, code de récupération et nouveau mot de passe. L'ancien code devient invalide et un nouveau code est affiché, à conserver à son tour. Toutes les sessions sont fermées et un e-mail d'alerte est envoyé.

**Code de récupération perdu, mais vous êtes connecté** : allez dans « Mon compte & sécurité » puis « Générer un nouveau code ».

**Dernier recours (mot de passe et code perdus)**, avec accès au serveur : `npm run admin:reset-setup -- --confirmer`. Les comptes d'administration sont supprimés et l'assistant est rouvert. Les données du restaurant sont conservées.

## 6. Configuration Stripe

1. Créez ou ouvrez le compte Stripe du restaurant : <https://dashboard.stripe.com>. Activez le compte (informations de l'entreprise, IBAN) pour recevoir les paiements réels.
2. **Clés API** (Développeurs › Clés API) : copiez la clé secrète dans `STRIPE_SECRET_KEY`. Commencez avec `sk_test_…`.
3. **Webhook** (Développeurs › Webhooks › Ajouter un point de terminaison) :
   - URL : `https://votre-site/api/stripe/webhook`
   - Événements à cocher :
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `checkout.session.async_payment_failed`
     - `checkout.session.expired`
     - `payment_intent.payment_failed`
     - `refund.created`, `refund.updated`, `refund.failed`
   - Copiez le « secret de signature » (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET`.
4. **Tester en local** avec la [Stripe CLI](https://docs.stripe.com/stripe-cli) :
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook   # affiche un whsec_… à mettre dans .env
   ```
   Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque. Paiement refusé : `4000 0000 0000 0002`.
5. **Passage en production** : remplacez par la clé `sk_live_…`, créez le webhook en mode live (secret différent) et redémarrez l'application. Le tableau de bord signale le mode test tant qu'il est actif.
6. Réglez le montant de l'acompte dans **Paramètres › Paiement et acompte**.

Le site n'utilise jamais `STRIPE_SECRET_KEY` côté navigateur. Le paiement a lieu sur la page sécurisée de Stripe.

## 7. Configuration des e-mails

Renseignez `SMTP_*` et `MAIL_FROM` avec un fournisseur transactionnel (Brevo, Mailjet, Postmark, Amazon SES…) ou le SMTP de votre messagerie professionnelle. Authentifiez le domaine expéditeur (SPF, DKIM, DMARC) pour éviter les spams.

E-mails envoyés : demande reçue, réservation confirmée, modifiée, annulée ou refusée, remboursement de paiement tardif, notification au restaurant, messages de contact, alerte de réinitialisation du mot de passe.

Sans SMTP configuré, rien n'est envoyé. Chaque tentative est tracée (« non envoyé ») dans la fiche de réservation.

## 8. Déploiement

### Option A : serveur (VPS) avec Docker

```bash
cp .env.example .env    # complétez-le, ajoutez POSTGRES_PASSWORD=…
docker compose up -d --build
```
Les migrations et l'initialisation s'exécutent au démarrage. Placez un reverse proxy HTTPS devant `127.0.0.1:3000`. Exemple avec Caddy :
```
www.votre-domaine.fr {
    reverse_proxy 127.0.0.1:3000
}
```

### Option B : serveur sans Docker (PM2 + Nginx)

```bash
npm ci && npm run build
npm run db:migrate && npm run db:seed
pm2 start "npm start" --name newgeorges
```

### Option C : plateforme managée (Vercel, Render, Railway…)

- Base PostgreSQL managée (Neon, Supabase, Railway…) avec `DATABASE_SSL=true` si nécessaire.
- Commande de build : `npm run build`. Avant la première mise en ligne : `npm run db:migrate && npm run db:seed`.
- Déclarez toutes les variables de `.env.example`.
- Les images étant stockées en base, aucun stockage de fichiers n'est nécessaire.

Dans tous les cas, utilisez HTTPS : cookies `__Host-`, HSTS et `upgrade-insecure-requests` sont activés en production.

## 9. Tâche planifiée

Toutes les 5 minutes, appelez :
```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://votre-site/api/cron/cleanup
```
Cet appel libère les places des paiements expirés, passe en « Terminée » les réservations confirmées des jours passés, purge les sessions et limiteurs expirés, anonymise les clients inactifs au-delà de la durée de conservation (RGPD) et supprime les messages de contact de plus de 12 mois.

Exemple de crontab : `*/5 * * * * curl -fsS -H "Authorization: Bearer XXXX" https://www.votre-domaine.fr/api/cron/cleanup > /dev/null`

L'expiration des paiements est aussi vérifiée à chaque consultation des disponibilités. La tâche reste toutefois nécessaire pour les autres traitements.

## 10. Sauvegarde et restauration

La base contient toutes les données : réservations, clients, paramètres, images.

**Sauvegarde** (conserve les 30 dernières) :
```bash
DATABASE_URL=… ./scripts/backup.sh /chemin/vers/sauvegardes
```
Planifiez-la chaque nuit (`0 3 * * * …`) et copiez les fichiers hors du serveur (stockage externe chiffré). Avec Docker : `docker compose exec db pg_dump -U newgeorges -Fc newgeorges > sauvegarde.dump`.

**Restauration** (remplace les données actuelles après confirmation) :
```bash
DATABASE_URL=… ./scripts/restore.sh /chemin/vers/newgeorges-AAAAMMJJ-HHMMSS.dump
```
Testez une restauration sur une base de test au moins une fois par trimestre.

## 11. Sécurité

- Mots de passe et codes de récupération hachés en Argon2id. Aucun identifiant par défaut.
- Sessions aléatoires de 256 bits, stockées hachées, cookie `HttpOnly`, `Secure`, `SameSite=Strict`. Expiration après 12 h, ou 2 h d'inactivité.
- Verrouillage après 5 échecs (15 min). Limitation par adresse IP de la connexion, de la récupération, des réservations, du contact et des API. Temps de réponse égalisés pour ne pas révéler l'existence d'un compte.
- CSRF : contrôle d'origine natif des Server Actions, et vérification de l'en-tête `Origin` sur les API publiques.
- XSS : rendu React échappé, en-tête Content-Security-Policy, images ré-encodées, SVG refusés.
- Injections SQL : requêtes paramétrées (Drizzle). Export CSV protégé contre l'injection de formules.
- Validation de toutes les entrées côté serveur (Zod), anti-robot (jeton signé horodaté et champ piège).
- Webhooks Stripe vérifiés par signature et rendus idempotents.
- Rôles : Propriétaire (paramètres, remboursements, équipe, effacement RGPD) et Équipe.
- Journal d'administration non modifiable depuis l'interface. Historique de chaque réservation.
- En-têtes : HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Administration non indexée et non mise en cache.

## 12. Tests

Les scénarios du cahier des charges sont couverts par trois suites (Python + Playwright) à lancer sur un serveur de test (port 3100, variables de `/tmp/test.env` : clés Stripe factices et secret de webhook de test) :

| Suite | Scénarios |
|---|---|
| `tests/admin_flow.py` | Première installation, jeton d'installation, code de récupération et PDF, verrouillage de l'assistant, connexion, refus, récupération, usage unique du code |
| `tests/booking_api.py` | Disponibilités, réservation classique, annulation, deux réservations simultanées, capacité, fermeture, acompte, paiement réussi et rejoué, paiement échoué ou expiré, paiement tardif, remboursement, événements, anti-spam, CSRF, limitation, tâche planifiée |
| `tests/ui_flow.py` | Page d'entrée, pages publiques, réservation complète via l'interface, affichage mobile, toutes les pages d'administration, confirmation, modification avec contrôle de capacité, ajout d'un plat, création d'événement, paramètres, export CSV |

Les paiements y sont simulés par des **webhooks signés** avec un secret de test, car Stripe n'est pas joignable depuis l'environnement de test. Avant l'ouverture, faites un essai de bout en bout avec vos vraies clés de test Stripe (section 6).

## 13. À compléter avant la mise en ligne

Recherches effectuées en décembre 2026. Ce qui a été trouvé et vérifié dans des annuaires publics (PagesJaunes, 118712, Privateaser) est pré-rempli : adresse, accès (T4 L'Abbaye, RER B), karaoké les mercredis, vendredis, samedis et dimanches, horaires publiés, SIRET.

Ce qui reste **à fournir par le restaurant** depuis l'administration :
- **Logo officiel** (Contenus & galerie) : tant qu'aucun fichier n'est téléversé, le site affiche l'emblème vectoriel rond avec l'arbre doré, dessiné d'après la maquette fournie par le restaurant.
- **Photos d'ambiance par défaut** (`public/ambiance/`) : extraites de cette même maquette, qui est une illustration. Remplacez-les par de vraies photos du restaurant (Contenus & galerie) avant l'ouverture, pour ne pas montrer aux clients une salle qui n'est pas la vôtre.
- **Photographies** de la salle, des plats et des soirées karaoké : uniquement celles dont le restaurant détient les droits.
- **Téléphone** et **e-mail** (non vérifiables publiquement), liens Facebook et Instagram.
- **Carte et prix** : aucun plat n'est inventé. Les catégories sont créées, les plats sont à saisir.
- **Capacités et créneaux** : valeurs par défaut (mardi à dimanche, 12h–13h30 et 19h–21h30, 80 places par service) à ajuster.
- **Horaires** : à confirmer.
- **Informations légales** : raison sociale, directeur de la publication, hébergeur, médiateur. Les textes juridiques sont des modèles à **faire valider par un professionnel du droit**.
- **Avis clients** : à ajouter seulement s'ils sont réels, recopiés sans modification et accompagnés de leur source.

## 14. Structure du code

```
drizzle/                    migrations SQL
scripts/                    migrate, seed, maintenance, sauvegarde, restauration, réinitialisation
src/db/schema.ts            schéma de la base
src/lib/availability.ts     moteur de disponibilités et verrous
src/lib/reservations.ts     création, paiement, webhooks, remboursements, notifications
src/lib/auth.ts             sessions, Argon2id, codes de récupération
src/lib/settings.ts         paramètres modifiables et valeurs par défaut
src/lib/legal.ts            modèles des pages juridiques
src/app/(site)/             site public
src/app/administration/     espace d'administration
src/app/api/                API publiques (disponibilités, réservation, contact, webhook, cron)
tests/                      scénarios de test de bout en bout
```

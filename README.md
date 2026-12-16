# Hallyu Ready · marketplace V1

**La marketplace 100 % Hallyu.** Marketplace des fans de culture coréenne : photocards, albums, lightsticks, merch, mode, K-drama, beauté, livres.

**Ce qui est inclus**
- Comptes (18+), annonces avec photos, 6 univers, filtres fans (groupe → membre → album/ère → version, état, officiel, vente/échange)
- Catégorie Photocards mise en avant par groupe, avec comeback du moment et cartes les plus recherchées
- Achat protégé : paiement Stripe bloqué jusqu'à la confirmation de réception, puis virement au vendeur (Stripe Connect)
- Échange sécurisé : proposition, acceptation, suivi des deux colis, double confirmation
- **Recherche inversée « Je cherche » (WTB)** : un fan publie ce qu'il cherche avec son budget ; les vendeurs qui ont l'article sont prévenus et lui proposent une annonce (existante ou créée depuis un formulaire pré-rempli) ; le fan retient l'offre et achète ou échange
- Pages villes (Paris, Lille, Marseille, Bordeaux, Montpellier, Dijon) : annonces locales, chiffres réels, réassurance, FAQ locale ; option « remise en main propre » sur les annonces
- Blog (3 guides), FAQ, mentions légales, CGV, CGU, confidentialité, RGPD, médiation (modèles à compléter : éléments entre crochets)
- **Dashboard d'administration séparé** sur `/admin` (accès réservé à `ADMIN_EMAIL`) : tableau de bord, modération des annonces, commandes, utilisateurs, recherches, catalogue et comebacks, apparence
- Univers **Créations & fait-main** (fanart, bijoux, crochet, tenues de doll, customisation de toploaders, stickers, déco), annonces automatiquement marquées « non officiel »
- Admin › Apparence : photo de fond du hero (avec réglage d'assombrissement), visuel à droite du hero, photos des deux vignettes, textes et lien du bouton du hero
- Bouton « + Vendre » dans le header et flottant sur mobile
- **Boutiques personnalisées** : photo de profil, bannière, nom de boutique, couleur, présentation, @pseudo modifiable ; adresse courte `hallyu-ready.com/@pseudo` ; pseudos et noms évoquant la plateforme (admin, support, Hallyu Ready…) refusés
- Photos sans Vercel Blob : stockées en base (1,5 Mo max) et servies par `/api/media/[id]`
- **Messagerie** acheteur / vendeur par annonce, messages non lus dans le header, alerte automatique si un message parle de paiement ou de contact hors plateforme (PayPal entre amis, virement, téléphone…)
- **Tunnel d'achat complet** (/acheter) : livraison (point relais Mondial Relay, domicile, main propre), coordonnées, récapitulatif et paiement, puis page de suivi de commande
- **Hallyu Ready Protect** : frais de protection acheteur réglables dans l'admin (taux, part fixe, minimum, maximum, offert sous un prix), par univers et par annonce (Auto / Toujours / Offert, aussi en lot)
- **Livraison** : grille de tarifs réglable dans l'admin, ou tarifs en direct via l'API Packlink PRO (avec marge) et création automatique du brouillon d'envoi
- **Étiquettes Mondial Relay** : éditées automatiquement par l'API Mondial Relay dès que la commande est payée (jamais avant) ; le vendeur la télécharge depuis ses ventes. Sinon Packlink, ou lien ajouté à la main par l'admin
- **Répartition** : le vendeur reçoit le prix de l'article ; la livraison et Hallyu Ready Protect sont encaissés par Hallyu Ready, qui paie l'étiquette
- **Wallet** : les ventes sont créditées sur le wallet, utilisable pour payer un achat (en tout ou en partie) ; retrait vers la banque uniquement avec Stripe Connect validé
- **Remise en main propre par QR code** : chacun a un QR code et un code de secours ; le scan par l'autre partie débloque le paiement immédiatement
- **Inscription** : acceptation obligatoire des CGV (horodatée), newsletter facultative (modifiable dans le profil, export CSV dans l'admin)
- **Informations de livraison** enregistrées dans le profil (adresse et relais habituel), préremplies au paiement ; bloc livraison sur chaque annonce
- **Séquestre** : l'argent reste bloqué jusqu'à la confirmation de l'acheteur, au délai réglable (libération automatique chaque matin) ou à la décision de l'admin
- **Litiges** : l'acheteur signale un problème avec photos, échanges acheteur / vendeur / Hallyu Ready, décision de l'admin (remboursement total ou partiel, paiement du vendeur, clôture)
- **Remboursements** via Stripe, totaux ou partiels, avec remise en ligne de l'annonce et reprise de la somme au vendeur si besoin
- **Revenus et marges** : Hallyu Ready Protect, marge livraison, volume, remboursements, par mois et par univers
- **Modération des articles** : vérification des nouveaux vendeurs ou de toutes les annonces, mots surveillés, paiement hors plateforme, approbation ou refus motivé
- **Faire une offre** : l'acheteur propose un prix (minimum 40 %), le vendeur accepte, refuse ou fait une contre-offre ; une offre acceptée permet d'acheter à ce prix pendant 48 h
- **Favoris** (cœur sur chaque annonce), page Mes favoris, alerte en cas de baisse de prix
- **Modification complète d'une annonce** (titre, description, photos, état, mode de vente, prix, ville)
- **Prêt pour Google** : sitemap.xml, robots.txt, données structurées Product / Breadcrumb / WebSite, image de partage, icône
- **Mode lancement** : tant qu'il n'y a aucune annonce, l'accueil et les pages villes affichent un bloc d'ouverture au lieu de compteurs à zéro
- **Signalements** d'annonces et file de modération dans l'admin
- Wishlist avec alertes automatiques, suivi des groupes
- Binder : collection par album et membre, taux de complétion, cases vides → recherche de la carte
- Avis vendeurs, notifications, admin (comebacks, ajout de groupes et d'albums), sitemap et SEO
- **Mode démo** : sans clé Stripe, les achats sont simulés. Pratique pour tester avant d'activer les paiements.

Stack : Next.js 15 · TypeScript · Tailwind · Drizzle ORM · Postgres (Neon) · Stripe Connect · Vercel Blob.

---

## Mise en ligne, étape par étape (sans rien installer)

### 1. GitHub
1. Crée un dépôt **privé** sur github.com (ex. `hallyu-ready`).
2. Clique sur **« uploading an existing file »** et glisse tout le contenu de ce dossier (sauf `node_modules` s'il existe). Valide avec **Commit changes**.

### 2. Neon (base de données)
1. Sur neon.tech, crée un projet, région **Europe (Frankfurt)**.
2. Ouvre **SQL Editor**, colle le contenu de `sql/01_schema.sql`, puis **Run**.
3. Recommence avec `sql/02_catalogue.sql` (12 groupes, leurs membres et albums).
4. Dans **Connect**, copie la chaîne de connexion **pooled** (elle contient `-pooler` et finit par `?sslmode=require`).

### 3. Vercel
1. Sur vercel.com : **Add New → Project**, importe le dépôt GitHub.
2. Dans **Environment Variables**, ajoute (voir `.env.example`) :
   - `DATABASE_URL` : la chaîne Neon
   - `AUTH_SECRET` : une longue chaîne aléatoire (40 caractères ou plus)
   - `NEXT_PUBLIC_SITE_URL` : `https://hallyu-ready.com`
   - `ADMIN_EMAIL` : l'e-mail avec lequel tu créeras ton compte (accès à `/admin`)
3. **Deploy**. Le site est en ligne sur une adresse `xxx.vercel.app`.
4. **Photos** : onglet **Storage → Create → Blob**, relie-le au projet (la variable `BLOB_READ_WRITE_TOKEN` s'ajoute toute seule), puis **Redeploy**.

### 4. Domaine hallyu-ready.com
1. Vercel → projet → **Settings → Domains** → ajoute `hallyu-ready.com` et `www.hallyu-ready.com`.
2. Chez ton registrar, remplace les enregistrements indiqués par Vercel (A `76.76.21.21` et CNAME `www` → `cname.vercel-dns.com`, à vérifier sur l'écran Vercel).
3. **Ne touche pas aux enregistrements MX** si tu as des e-mails sur ce domaine.
4. Fais une sauvegarde de ton WordPress avant la bascule.

### 5. Stripe (quand tu es prêt à encaisser)
1. Sur stripe.com, active **Connect** (type de compte : Express, plateforme de marketplace).
2. Commence en **mode test** : copie la clé `sk_test_...` dans `STRIPE_SECRET_KEY` sur Vercel.
3. **Developers → Webhooks → Add endpoint** : `https://hallyu-ready.com/api/stripe/webhook`, événements `checkout.session.completed` et `checkout.session.expired`. Copie le secret `whsec_...` dans `STRIPE_WEBHOOK_SECRET`.
4. Redeploy. Chaque vendeur active ses paiements depuis **Mon compte** (vérification d'identité par Stripe).
5. Tests réussis ? Remplace par les clés live.

Frais par défaut (modifiables dans les variables) : protection acheteur 5 % + 0,70 €, envoi 4,50 €, 0 % côté vendeur.

---

## Développement local (optionnel)
```bash
npm install
cp .env.example .env      # renseigne DATABASE_URL et AUTH_SECRET
npm run db:push           # crée les tables
npm run db:seed:demo      # catalogue + comptes de démo (mot de passe demo1234)
npm run dev
```
`npm run db:seed` ajoute le catalogue seul (sans démo) : c'est la commande pour la production.

## À faire avant l'ouverture publique
- Faire relire les CGU (`app/cgu/page.tsx`), ajouter mentions légales et politique de confidentialité.
- Compléter le catalogue depuis `/admin` (groupes, albums récents).
- Brancher Mondial Relay ou un équivalent pour générer les étiquettes (aujourd'hui, le vendeur saisit son numéro de suivi).
- Prévoir un e-mail transactionnel (Resend par exemple) pour doubler les notifications.


> Si tu as déjà créé les tables avec une version précédente, relance `sql/01_schema.sql` sur une base vide, ou exécute `npm run db:push` en local : il ajoute les nouvelles tables `requests` et `request_offers` sans toucher aux données.


## Livraison et Hallyu Ready Protect

Tout se règle dans l'admin : **Hallyu Ready Protect** (taux, plancher, plafond, univers, annonces) et **Livraison** (modes, grille, marge).

Variables d'environnement facultatives (Vercel → Settings → Environment Variables) :

| Variable | Rôle |
| --- | --- |
| `PACKLINK_API_KEY` | Clé API Packlink PRO (pro.packlink.com → Paramètres → Packlink PRO API key). Active les tarifs en direct et les bordereaux prépayés. Choisis ensuite « Packlink PRO » dans Admin → Livraison. |
| `MONDIAL_RELAY_ENSEIGNE` / `MONDIAL_RELAY_PRIVATE_KEY` | Code enseigne et clé privée de ton contrat Mondial Relay : édition automatique des étiquettes. Test de connexion : `/api/admin/mondial-relay-test` (connecté en admin). |
| `CRON_SECRET` | Protège la libération automatique du séquestre (tâche quotidienne Vercel définie dans `vercel.json`). |
| `NEXT_PUBLIC_MONDIAL_RELAY_BRAND` | Ton code enseigne Mondial Relay, pour le widget de choix du point relais. Sans lui, le code de test Mondial Relay est utilisé. |

Sans Packlink : l'acheteur paie les frais de port de ta grille, le vendeur achète l'envoi lui-même et ces frais lui sont reversés à la réception.
Avec Packlink : les frais de port reviennent à la plateforme, qui paie le bordereau dans Packlink PRO ; le vendeur télécharge le bordereau depuis ses ventes.

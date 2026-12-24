# Espace membre — base Supabase

Ce dossier décrit la base de données de l’espace membre (comptes, inscriptions aux sessions, adhésions).
Il ne contient **aucun secret**.

## Fichiers

- `schema.sql` : tables, règles d’accès (chaque personne ne voit que ses données) et fonctions
  (`s_inscrire`, `annuler_inscription`, `demander_adhesion`, `supprimer_mon_compte`, `places_restantes`).
- `sessions.sql` : les sessions, générées depuis `_source/sessions.json` avec
  `python3 _source/supabase/generer_sessions.py`. Ne pas modifier à la main.
- `admin.sql` : espace admin — liste des comptes (`admin_comptes`), demandes des formulaires (`demandes`)
  et messagerie (`messages`, `marquer_messages_lus`, Realtime). À coller une fois après `schema.sql` (peut être rejoué).
- `retractation.sql` : « Renoncer au contrat ici » (art. VI.61/2 CDE) — table `retractations` (preuve gardée même
  si le compte est supprimé), fonction `renoncer_contrat` (délai de 14 jours, heure de Bruxelles ; annule l’inscription
  ou l’adhésion). À coller une fois après `admin.sql` (peut être rejoué).
- `fonctions/accuse-retractation/index.ts` : fonction Supabase (Edge Function) qui envoie tout de suite l’accusé de
  réception par e-mail (SMTP OVH, copie à contact@). À créer dans Edge Functions > Deploy a new function > Via Editor,
  nom `accuse-retractation`, « Verify JWT » laissé activé (réglage par défaut ; la fonction vérifie aussi la connexion).
  Secret à ajouter (Edge Functions > Secrets) par la fondatrice : `SMTP_MOT_DE_PASSE`.
  Si l’e-mail ne part pas, la rétractation reste enregistrée et l’espace admin indique « accusé PAS envoyé ».
- `pieces.sql` : « Mes tickets et factures » (décision du 12/12/2026) — table `suivis` (clients du suivi administratif,
  gérés dans l’onglet « Tickets » de l’admin, avec l’e-mail du comptable), table `pieces` et espace de stockage privé
  `pieces` (fichiers rangés dans `<compte>/<mois>/`). Accès (indépendants uniquement) : suivi en cours, ou adhésion Professionnel active avec le profil « indépendant » ;
  lecture seule pendant 3 mois après la fin, puis effacement par l’admin (« À effacer »). L’admin ne voit que les pièces
  des clients du suivi. À coller une fois après `retractation.sql` (peut être rejoué).
- `tests/verifier.sh` : rejoue tout sur un PostgreSQL local jetable et vérifie les accès
  (les lignes « ERROR » du test sont attendues : ce sont les refus voulus).

## Mise en route (une seule fois, avec la fondatrice)

1. Projet Supabase au nom de la fondatrice, région UE (Paris ou Frankfurt).
2. SQL Editor : coller et exécuter `schema.sql`, puis `sessions.sql`.
3. Authentication > URL Configuration :
   - Site URL : l’adresse du site (préprod : `https://stellakashara.github.io/stell-academy/`).
   - Redirect URLs : `https://stellakashara.github.io/stell-academy/mon-espace/**`
     (et plus tard l’adresse sur stellacademy.com).
4. Authentication > Sign In / Providers > Email : laisser « Email » activé, « Confirm email » activé,
   longueur minimale du mot de passe : 8.
5. Authentication > Emails : envoyer les e-mails depuis `contact@stellacademy.com`
   (SMTP OVH) et traduire en français les modèles « Confirm signup », « Magic Link » et « Reset Password ». Le service d’e-mail
   inclus par défaut chez Supabase est limité à quelques messages par heure : le
   remplacer avant d’ouvrir les comptes au public.
6. Désigner l’administratrice (après qu’elle a créé son compte sur le site) :
   `insert into public.admins (utilisateur) select id from auth.users where email = 'contact@stellacademy.com';`
7. Dans `assets/js/compte/config.js`, renseigner `SUPABASE_URL` et `SUPABASE_CLE_PUBLIQUE`
   (clé « publishable » ou « anon public » uniquement).

Tant que `config.js` est vide, la page « Mon espace » affiche « bientôt disponible » et propose
de réserver par le formulaire de contact. L’aperçu privé montre un mode démonstration.

## Espace admin (page /admin/, non référencée)

- Accessible depuis « Mon espace » quand le compte connecté figure dans `public.admins`.
- Vue d’ensemble, sessions (inscrits, paiement à payer / payé / offert, annulation, modification et ajout
  de sessions), adhésions (activer après paiement, offrir, refuser, mettre fin), comptes (export CSV,
  liste « actualités » pour Klaviyo), personnes ayant accepté d’être recontactées, demandes des formulaires,
  messagerie (une conversation par compte ; « Mes messages » dans Mon espace ; réponses en direct).
- **Depuis l’espace admin, la base fait foi pour les sessions** : les tableaux des pages pôles et
  « Mon espace » lisent les dates, lieux, prix et places dans la base (`assets/js/compte/places.js`).
  `_source/sessions.json` ne sert plus que de secours (page sans réseau) et pour l’aperçu.
  Ne pas rejouer `sessions.sql` après des modifications faites dans l’espace admin : il les écraserait.

## Règles

- Connexion au choix : e-mail + mot de passe (8 caractères au minimum, « mot de passe oublié »),
  ou lien de connexion envoyé par e-mail (sans mot de passe). Un compte créé par lien peut ensuite
  choisir un mot de passe depuis « Mon profil ».
- Le site reste entièrement ouvert ; le compte sert à s’inscrire, suivre ses inscriptions et son adhésion.
- Prix : le plus avantageux entre tarif public, tarif membre (adhésion active) et tarif étudiant.
  La base fait foi (fonction `s_inscrire`) ; `assets/js/compte/logique.js` applique la même règle pour l’affichage.
- Annulation en ligne jusqu’à la veille de la session.
- Paiement : en ligne par Stripe (Bancontact, carte) une fois activé, ou par virement ; l’administratrice peut toujours marquer « payé » à la main.
- Suppression du compte : efface profil, inscriptions et adhésions (droit à l’effacement).

## Paiement en ligne (Stripe) — mise en route, avec la fondatrice

Fichiers : `paiements.sql` (tables `paiements` et `acces_outils`, fonctions `confirmer_paiement` et `a_acces_outil`),
`fonctions/creer-paiement/index.ts`, `fonctions/stripe-webhook/index.ts`. Aucun secret dans le dépôt.
Le montant est TOUJOURS calculé côté serveur (base ou tarifs de la fonction) ; seul le webhook signé par Stripe confirme un paiement.

1. **Stripe** : créer le compte (nom de la fondatrice, BCE 1046.245.463, IBAN BNP Paribas Fortis), activer **Bancontact**
   (Paramètres > Moyens de paiement). Rester d’abord en **mode test**.
2. **Supabase > SQL Editor** : coller et exécuter `paiements.sql` (après `pieces.sql` ; peut être rejoué).
3. **Supabase > Edge Functions > Deploy a new function > Via Editor** :
   - `creer-paiement` : coller `fonctions/creer-paiement/index.ts`, « Verify JWT » **activé** (par défaut).
   - `stripe-webhook` : coller `fonctions/stripe-webhook/index.ts`, « Verify JWT » **désactivé**.
4. **Stripe > Développeurs > Webhooks > Ajouter un endpoint** :
   adresse `https://fseqcgpfuzrvrwfsbhnb.supabase.co/functions/v1/stripe-webhook`, événements
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`,
   `checkout.session.expired`. Stripe affiche alors le « secret de signature » (`whsec_…`).
5. **Supabase > Edge Functions > Secrets** (tapés par la fondatrice, jamais envoyés par message) :
   `STRIPE_CLE_SECRETE` = clé secrète Stripe (`sk_test_…`), `STRIPE_SECRET_WEBHOOK` = `whsec_…`.
6. Prévenir Claude : `STRIPE.actif` passe à `true` dans `assets/js/compte/config.js` (le bouton « Payer en ligne »
   apparaît dans Mon espace), puis essai complet avec les cartes de test Stripe (ex. 4242 4242 4242 4242) et Bancontact test.
7. Quand tout est bon : refaire les étapes 4 et 5 en **mode réel** (`sk_live_…` et nouveau `whsec_…`).

Offres des simulateurs (grille choisie le 24/12/2026 : `assets/js/outils-offres.js`, recopiée dans `creer-paiement`
et `stripe-webhook`, vérifiée par `tests/offres-outils.test.js`) : « aperçu gratuit, puis paiement » géré par
`assets/js/compte/acces-outils.js` (`objet: "offre_outil"`, offre `outil` pour un seul simulateur pendant 30 jours,
ou `pass7`, `mensuel`, `annuel`, `etudiant`). Après une modification de la grille, recoller les deux fonctions.
Paiements uniques, sans renouvellement automatique (comme les adhésions).

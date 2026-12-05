# Espace membre — base Supabase

Ce dossier décrit la base de données de l’espace membre (comptes, inscriptions aux sessions, adhésions).
Il ne contient **aucun secret**.

## Fichiers

- `schema.sql` : tables, règles d’accès (chaque personne ne voit que ses données) et fonctions
  (`s_inscrire`, `annuler_inscription`, `demander_adhesion`, `supprimer_mon_compte`, `places_restantes`).
- `sessions.sql` : les sessions, générées depuis `_source/sessions.json` avec
  `python3 _source/supabase/generer_sessions.py`. Ne pas modifier à la main.
- `tests/verifier.sh` : rejoue tout sur un PostgreSQL local jetable et vérifie les accès
  (les lignes « ERROR » du test sont attendues : ce sont les refus voulus).

## Mise en route (une seule fois, avec la fondatrice)

1. Projet Supabase au nom de la fondatrice, région **Central EU (Frankfurt)**.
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

## Règles

- Connexion au choix : e-mail + mot de passe (8 caractères au minimum, « mot de passe oublié »),
  ou lien de connexion envoyé par e-mail (sans mot de passe). Un compte créé par lien peut ensuite
  choisir un mot de passe depuis « Mon profil ».
- Le site reste entièrement ouvert ; le compte sert à s’inscrire, suivre ses inscriptions et son adhésion.
- Prix : le plus avantageux entre tarif public, tarif membre (adhésion active) et tarif étudiant.
  La base fait foi (fonction `s_inscrire`) ; `assets/js/compte/logique.js` applique la même règle pour l’affichage.
- Annulation en ligne jusqu’à la veille de la session.
- Paiement : virement en attendant Stripe ; l’administratrice marque « payé » dans la base.
- Suppression du compte : efface profil, inscriptions et adhésions (droit à l’effacement).

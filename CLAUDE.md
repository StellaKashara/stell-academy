# Site Stell’ A-cademy — consignes de travail

- Site statique publié par GitHub Pages depuis la branche `main` (dossier racine).
- Les pages se modifient dans `_source/` (gabarit commun + une page par fichier dans `_source/pages/`),
  puis on reconstruit le site : `python3 _source/construire.py`. Ne pas modifier les `index.html` générés à la main.
- `[[texte]]` dans une page source affiche un emplacement « À COMPLÉTER » : ne jamais inventer
  coordonnées, numéros légaux, logo, témoignages ou références clients.
- Le logo officiel n’est pas encore fourni : le nom reste en texte, ne pas recréer de logo.
- Git : Claude gère les branches, commits, fusions et envois. Travail sur `version-test`,
  aperçu privé (Artifact « Aperçu Stell’ A-cademy ») envoyé à la fondatrice, puis fusion dans `main`.
- Site en ligne sur https://stellacademy.com depuis le 13/12/2026 (GitHub Pages, branche `main`, fichier `CNAME`).
  Zone DNS chez OVH : 4 entrées A vers 185.199.108-111.153 et `www` en CNAME vers stellakashara.github.io ;
  ne jamais toucher aux entrées MX, SPF et ovhmo-selector (e-mail). Chaque fusion dans `main` met le site à jour.
- Ne jamais ajouter au dépôt (public) le cahier des charges ou toute information interne.
- Explications à la fondatrice : en français, simples, groupées, sans jargon (elle travaille sur iPad).
- Nom : toujours « Stell’ A-cademy » (apostrophe courbe + espace insécable dans le HTML).
- Thème sombre sur tout le site (suit le réglage de l’appareil) : utiliser les variables de rôle
  (--fond, --fond-alt, --surface, --fond-sombre, --texte, --lien), pas les couleurs de la palette en dur.
- Simulateurs & Outils : voir `_source/OUTILS.md`. Calculs dans le navigateur, sans compte ni stockage
  (pas de serveur tant que la fondatrice ne l’a pas décidé). `npm test` avant chaque envoi.
  Aucune mission réservée (loi du 17 mars 2019) : les outils fiscaux/sociaux restent hors ligne
  jusqu’à validation par son expert ITAA et son juriste. Le cahier des charges des outils reste hors du dépôt.
  Pilote en français ; NL/EN après validation du pilote. Pas de mascotte pour l’instant.
- Comptes (décision de la fondatrice du 04/12/2026) : Supabase (région UE) au nom de la fondatrice, Stripe plus tard
  (après numéro BCE). Le site reste entièrement ouvert ; le compte est facultatif (sauvegarde, inscriptions, progression
  Permis multi-appareils) et obligatoire seulement pour s’inscrire à une session. Supports d’ateliers : participants + membres.
  Seule la clé publique (publishable/anon) peut aller dans le dépôt ; jamais la clé secrète ni le mot de passe de la base.
- Permis de conduire – Théorie : voir `_source/permis/LISEZMOI.md`. Aucune question publiée sans validation humaine
  et source officielle ; ne jamais inventer de règle de circulation. Progression gardée sur l’appareil (accord de la fondatrice
  du 02/12/2026). Ne jamais afficher le nom ni le rôle du validateur : seulement « exercices préparatoires,
  à vérifier avec une personne agréée ». Le cahier des charges Permis reste hors du dépôt.
  Décision de la fondatrice (02/12/2026) : Claude valide et publie les lots de questions sur la préprod sans attendre
  la personne agréée, sous la responsabilité de la fondatrice ; toute question douteuse est écartée, jamais devinée ;
  les dossiers de relecture continuent d’être préparés hors dépôt pour une validation agréée ultérieure.

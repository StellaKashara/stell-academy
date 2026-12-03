# Rubrique « Permis de conduire – Théorie » — documentation technique

## Principes
- Site statique, sans serveur ni compte : les calculs (corrections, scores, séries, révisions, progression) se font dans le navigateur.
- La progression de l’élève (région, réponses, erreurs à revoir, favoris) reste **sur son appareil** (`localStorage`, clé `stell-permis-v1`), avec un bouton « Tout effacer ». Rien n’est envoyé.
- **Aucune question n’est publiée sans validation humaine.** Une question n’apparaît sur le site que si : statut `published`, au moins une source (référence + date de consultation), validations pédagogique, réglementaire et linguistique, validateur, date de vérification, date d’effet, gravité vérifiée, explication de chaque réponse. Le contrôle est fait deux fois : à la construction (`construire.py`, `question_publiable`) et dans le navigateur (`assets/permis/moteurs/validation.js`). Le test « Construction » de `tests/permis.test.js` vérifie qu’aucune question non publiable ne sort.
- Aucune règle de circulation ni référence réglementaire n’est inventée. Les questions de démonstration (`questions/demo.json`, `demo: true`) ont un contenu fictif et ne servent qu’à l’aperçu privé.

## Fichiers
- `referentiel.json` : pays, régions, catégories (B seule active), langues (NL inactif), 20 chapitres et objectifs (total 1 000), statut de la rubrique (`revue` = aperçu privé seulement ; `test` ou `publie` = site public).
- `profils-examen.json` : paramètres d’examen par région, versionnés. Tant que `verifie` est `false`, le mode strict reste désactivé et les examens blancs sont présentés comme des entraînements non comparables.
- `questions/*.json` : banque de questions (un fichier par chapitre ou par lot). Format : voir les champs de `CHAMPS_OBLIGATOIRES` dans `validation.js` ; un champ qui ne s’applique pas vaut `null`.
- `assets/permis/moteurs/` : modules purs testés — `validation` (E5, M4, M7), `scoring` (F7, G3, G6), `adaptatif` (F2, F4), `revision` (F5), `progression` (J3 à J7), `distance` (I5).
- `assets/permis/` : interfaces (`accueil.js`, `entrainement.js`) et mémoire locale (`stockage.js`).
- Pages : `_source/pages/permis*.html` (en-tête `rubrique: permis`).

## Ajouter ou modifier une question
1. Rédiger la question originale à partir du texte officiel, avec sa source exacte (`reference`, `url`, `consulteLe`).
2. Statut `draft` ; faire relire par le validateur (dossier de relecture hors dépôt).
3. Après accord : remplir `validation`, `validator`, `verifiedOn`, `effectiveFrom`, passer le statut à `published`.
4. Toute modification importante : `version` + 1 et nouvelles validations.
5. `npm test`, puis `python3 _source/construire.py`.

## Reporté (nécessite un serveur ou une décision)
Comptes et synchronisation, administration en ligne, assistant IA, rappels par e-mail, paiements, horloge serveur des examens, néerlandais et autres langues, autres catégories.

## Textes de référence (lus le 02-12-2026, versions consolidées Justel)
- Jusqu’au 31 mai 2027 : arrêté royal du 1er décembre 1975 (code de la route), n° 1975120109, avec ses articles propres à chaque région. Questions : `effectiveUntil: "2027-06-01"`.
- À partir du 1er juin 2027 : arrêté royal du 3 juin 2024 relatif au Code de la voie publique, n° 2024005817 (art. 86 : entrée en vigueur reportée au 1er juin 2027), et, pour la Wallonie, l’arrêté du Gouvernement wallon du 17 juillet 2025 relatif aux règles régionalisées, n° 2025006266 (art. 30 : 1er juin 2027). Questions : `effectiveFrom: "2027-06-01"`.
- Bruxelles : arrêté du Gouvernement de la Région de Bruxelles-Capitale du 29 août 2024 (Code bruxellois de la voie publique), n° 2024009236 (art. 26 : 1er juin 2027).
- Flandre : arrêté du Gouvernement flamand du 19 juillet 2024 établissant le code de la route flamand, n° 2024008489 (art. 62 : 1er juin 2027, modifié par l’AGF du 26 juin 2026, n° 2026005267). Attention : en Flandre, zones de rencontre à l’allure du pas (20 km/h en Wallonie et à Bruxelles).
- Les brouillons et les dossiers de relecture restent hors du dépôt ; une question n’entre dans `questions/` qu’une fois validée.

## Aperçu privé des questions en relecture
Les questions relues par la fondatrice mais pas encore validées par une personne agréée ont le statut `review` et restent hors du dépôt. Elles n’apparaissent que dans l’aperçu privé :
`PERMIS_RELECTURE=<dossier> python3 _source/construire.py --apercu <sortie>`.
Dans l’aperçu, `?date=AAAA-MM-JJ` permet de tester les règles qui entrent en vigueur plus tard (par exemple `?date=2027-06-01`).
Gravité « grave » proposée pour les questions sur les limites de vitesse (dépassement de la vitesse maximale), « ordinaire » pour les autres : à confirmer par la personne agréée.

## Pages générées et fonctions (02-12-2026)
- `_source/permis_pages.py` : leçons par chapitre (`permis/lecons/<chapitre>/`, fiche PDF) et bibliothèque des panneaux (`permis/panneaux/`), générées par `construire.py` uniquement à partir des questions publiées et de leurs extraits officiels.
- Entraînement : modes au hasard, chapitre, difficulté, sur mesure, erreurs à revoir, fautes graves, favoris, défi du jour ; lecture à voix haute (voix de l’appareil), texte agrandi et lecture facilitée (réglages gardés sur l’appareil).
- `permis/situations/` : carrefour illustré, explications sourcées selon la date (règles actuelles / Code de la voie publique).
- `permis/infos-examen/` : uniquement des informations vérifiées sur les sites officiels, avec leur source.

## Images des panneaux

- Fichiers : `assets/permis/panneaux/*.svg` ; correspondance code → image par période : `_source/permis/panneaux-images.json`.
- Origine : modèles officiels belges (arrêté royal du 3 juin 2024), reproductions SVG publiées sur Wikimedia Commons (catégorie « SVG road signs in Belgium »), reprises via le paquet npm `@road-signs/be` 0.1.2 (licence MIT). Licence de chaque fichier Commons à confirmer avant la mise en production.
- Chaque image a été comparée à la signification officielle de chaque période. Une image n'est affichée que pour la période où elle correspond (ex. A9 « pont mobile » seulement pour le code de 1975 ; C22, C23, D10, D11, D13 seulement pour le Code de la voie publique). Les tests vérifient ces exclusions et l'absence de script dans les SVG.
- PDF : `preparerImagesPDF` (assets/outils/commun/pdf.js) convertit les images et dessins en JPEG au chargement de la page ; la fiche PDF les intègre.

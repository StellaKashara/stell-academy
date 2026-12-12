# Simulateurs & Outils — documentation technique

## Principes
- Chaque outil calcule **dans le navigateur** : aucun compte, aucun envoi réseau, aucun montant stocké. Seule exception : la monnaie choisie dans les simulateurs de budget (un code de trois lettres) est gardée sur l’appareil.
- Le **moteur** (`assets/outils/moteurs/<outil>.js`) est un module pur et déterministe, sans lien avec l’interface ni avec une IA. Il renvoie `{ ok, engineVersion, output, assumptions, formulaIds, warnings, etapes }` ou `{ ok: false, erreurs }`.
- L’**interface** (`assets/outils/<outil>.js`) lit le formulaire, appelle le moteur et affiche les résultats, les formules, les hypothèses et les limites.
- Modules communs : `assets/outils/commun/format.js` (formats belges, lecture des saisies), `assets/outils/commun/ui.js` (listes répétables, erreurs, chiffres clés, tableaux, barres, bloc « Comment c’est calculé », PDF) et `assets/outils/commun/graphique.js` (graphiques SVG aux couleurs de la charte, toujours accompagnés d’un tableau équivalent).
- Aucun NaN ni Infinity n’est affiché. Les saisies invalides donnent des erreurs explicites, sans résultat trompeur.
- Les montants sont calculés en nombres à virgule flottante : l’arrondi à 2 décimales sert uniquement à l’affichage. Aucune règle fiscale n’est utilisée sans registre de règles validé.

## Registre des outils
`_source/outils.json` contient, pour chaque outil : identifiant, nom, catégorie, pôles liés, publics, niveau, accès, **statut**, sensibilité juridique et version.
Statuts : `brouillon`, `test`, `revue`, `publie`, `suspendu`, `archive`. Seuls les statuts listés dans `statuts_publies` apparaissent sur le site ; un outil `test` porte le badge « Version de test ».
Un outil sensible (fiscalité, social…) ne passe jamais en `test` ou `publie` sur la préprod sans validation par un professionnel habilité.

## Ajouter un outil
1. Moteur, avec ses tests dans `tests/<outil>.test.js` : cas nominal, zéro, bornes, entrées invalides, scénarios.
2. Page source `_source/pages/outil-<slug>.html` : `{{outil-hero:<slug>}}`, `{{avertissement-outil}}`, le formulaire, `{{outil-resultats:<slug>}}` (zone `#res`, bouton `#pdf`), le guide essentiel, `{{outil-appel}}`.
3. Interface `assets/outils/<slug>.js`.
4. Entrée dans `_source/outils.json`.
5. `npm test`, puis `python3 _source/construire.py`, puis vérification dans le navigateur (390, 768 et 1440 px, thème clair et sombre, PDF).

## Tests
`npm test` lance les tests Node, sans dépendance externe. GitHub Actions les relance à chaque envoi et vérifie que les pages générées sont à jour.

## Choix de la monnaie (vie quotidienne)
- `assets/outils/commun/monnaie.js` : menu « Monnaie » ajouté en tête du formulaire par `brancherMonnaie({ outil, form, zone, onChange })`, avant le premier calcul.
- Concernés : Budget, Saving, Credit, Dettes, Partage (aucune règle belge). Immo, Auto Finance et les outils fiscaux/sociaux restent en euros. Déménagement n’a pas de montant.
- Aucune conversion : la personne saisit ses montants dans sa monnaie. `euros()` affiche la monnaie choisie (euro par défaut) ; les « € » écrits dans la zone de l’outil (unités, messages des moteurs) sont remplacés à l’affichage.
- Un choix par simulateur, gardé sur l’appareil (`localStorage`, clé `stell-monnaie:<outil>`, effacée si l’euro est choisi). Dans le PDF, un symbole absent de la police (₹, ₦…) est remplacé par le code de la monnaie.

# À compléter — site Stell’ A-cademy

État au 24/12/2026. Sur le site, un emplacement à remplir apparaît en jaune : **[À COMPLÉTER : …]**.
Il n’en reste qu’un (rubrique Permis). Envoyez les informations : elles seront intégrées puis le site reconstruit.

## 1. Paiement en ligne (Stripe)
- [x] Compte Stripe créé, Bancontact activé (24/12/2026).
- [ ] Terminer l’activation du compte Stripe (numéro BCE, pièce d’identité, IBAN BNP Paribas Fortis).
- [x] (mode test, 24/12/2026) Coller la clé secrète Stripe et le secret du webhook dans Supabase (Edge Functions > Secrets) : voir `_source/supabase/LISEZMOI.md`, section « Paiement en ligne ». Ne jamais les envoyer par message ni les mettre dans le dépôt.
- [x] Paiement test réussi par carte (24/12/2026).
- [ ] Passer en mode réel : clé sk_live, nouveau webhook réel et son secret, puis afficher le bouton à tous (STRIPE.actif).
- [x] Prix des offres des Simulateurs validés le 24/12/2026, en euros : 2,99 €, 6,99 €, 14,99 €, 9,99 €, 79,99 € et 4,99 € (voir `_source/offres-outils.json`). Adaptation par pays plus tard.
- [ ] Virement : nom exact du titulaire du compte Fortis (tel qu’écrit par la banque), pour activer le paiement par virement.

## 2. Simulateurs payants : ce qui est inclus
- [ ] Préciser les « plus » payants. La sauvegarde des simulations et le PDF simple sont aujourd’hui gratuits avec un compte : ils le restent sauf décision contraire.

## 3. Agendas
- [ ] Pôle 2 : dates des rencontres réseau de février 2027 (affichées « date à confirmer »).

## 4. Permis de conduire
- [ ] Mention légale de la rubrique (en relecture chez le juriste) : seul emplacement jaune du site.
- [ ] Questions : 724 publiées sur 1 000 prévues (chapitres à compléter : conduite responsable, documents, distances, conditions difficiles, transports en commun, comportement, accidents, position, manœuvres, autoroutes, priorités).
- [ ] Règles des examens par région (nombre de questions, fautes permises) à vérifier sur les sites officiels : en attendant, les examens blancs sont présentés comme des entraînements.
- [ ] Licences des images de panneaux (Wikimedia Commons) à confirmer.
- [ ] Validation des questions par une personne agréée (dossiers de relecture prêts, hors dépôt).

## 5. Plus tard
- Néerlandais et anglais (après validation de la version française).
- Autres catégories de permis que la B, synchronisation de la progression Permis entre appareils.

## 6. Actualités
Mises à jour chaque lundi par Claude (validation avant publication) dans `_source/actualites.json`.
Vos propres nouvelles (atelier, offre, événement) : envoyez-les, elles passent en tête de page.

## Déjà fait (pour mémoire)
Coordonnées et mentions légales, BCE et TVA (franchise), photos, partenaires, pages légales (confidentialité,
conditions générales, cookies), À propos, prix des ateliers et des adhésions, comptes (Supabase), nom de domaine stellacademy.com.

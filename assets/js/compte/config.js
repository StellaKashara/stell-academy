// Connexion à la base Supabase de Stell’ A-cademy.
// Seules l’adresse du projet et la clé PUBLIQUE (« publishable » ou « anon ») vont ici :
// elles sont faites pour être visibles dans le navigateur. La sécurité repose sur les règles
// de la base (_source/supabase/schema.sql). Ne jamais mettre ici la clé « secret » / « service_role ».
//
// Tant que ces deux valeurs sont vides, l’espace membre affiche « bientôt disponible »
// (et un mode démonstration dans l’aperçu privé).
export const SUPABASE_URL = "https://fseqcgpfuzrvrwfsbhnb.supabase.co";
export const SUPABASE_CLE_PUBLIQUE = "sb_publishable_ANxdwuXlQmKJXlAxbUnj_g_YFl89Uz5";

// Bibliothèque officielle Supabase, chargée seulement quand la connexion est configurée.
export const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const estConfigure = () => Boolean(SUPABASE_URL && SUPABASE_CLE_PUBLIQUE);

// Paiement par virement (compte professionnel BNP Paribas Fortis, réservé le 08/12/2026).
// Rien ne s’affiche tant que « actif » vaut false : à activer quand la banque confirme l’ouverture du compte,
// avec le nom EXACT du titulaire (la banque du payeur vérifie que le nom correspond à l’IBAN).
export const VIREMENT = {
  actif: false,
  iban: "BE82 0020 4566 8968",
  bic: "GEBABEBB",
  beneficiaire: "",
};
export const virementPret = () => Boolean(VIREMENT.actif && VIREMENT.iban && VIREMENT.beneficiaire);

/** Pôles dont les dates ne sont pas encore fixées (à garder identique à « poles_dates_a_confirmer » de _source/sessions.json) :
 *  leurs sessions ne sont pas proposées à l’inscription dans Mon espace. */
export const POLES_DATES_A_CONFIRMER = [2];

// Paiement en ligne par Stripe (Bancontact et carte), via les fonctions Supabase « creer-paiement » et « stripe-webhook ».
// Rien ne s’affiche tant que « actif » vaut false : à passer à true quand les secrets Stripe sont posés dans Supabase
// et que le paiement a été testé en mode test (voir _source/supabase/LISEZMOI.md, « Paiement en ligne »).
export const STRIPE = { actif: false };
// Mode essai : tant que « actif » vaut false, le bouton n’apparaît que sur l’appareil où l’on a ouvert
// une page avec « ?stripe-test=1 » dans l’adresse (« ?stripe-test=0 » pour l’enlever). Les visiteurs ne le voient pas.
const CLE_ESSAI_STRIPE = "stell-stripe-test";
function essaiStripe() {
  try {
    const p = new URLSearchParams(location.search).get("stripe-test");
    if (p === "1") localStorage.setItem(CLE_ESSAI_STRIPE, "1");
    if (p === "0") localStorage.removeItem(CLE_ESSAI_STRIPE);
    return localStorage.getItem(CLE_ESSAI_STRIPE) === "1";
  } catch {
    return false;
  }
}
export const paiementEnLignePret = () => Boolean(STRIPE.actif) || essaiStripe();

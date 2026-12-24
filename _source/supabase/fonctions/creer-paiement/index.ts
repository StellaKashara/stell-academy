// Stell’ A-cademy — création d’un paiement Stripe (page de paiement Bancontact / carte).
// Fonction Supabase (Edge Function) nommée « creer-paiement », « Verify JWT » ACTIVÉ (réglage par défaut).
//
// Secrets à créer dans Supabase (Edge Functions > Secrets), tapés par la fondatrice elle-même :
//   STRIPE_CLE_SECRETE = la clé secrète Stripe (sk_test_… pour les essais, puis sk_live_…)
//   SITE_URL           = https://stellacademy.com   (facultatif : c’est la valeur par défaut)
// SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
// Ce fichier ne contient aucun secret.
//
// Le navigateur dit seulement QUOI payer (une inscription, une adhésion ou une offre des simulateurs) :
// le MONTANT est toujours lu ici, dans la base ou dans les tarifs ci-dessous, jamais envoyé par le navigateur.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

// Tarifs des adhésions (identiques à assets/js/compte/logique.js) et offres des simulateurs
// (identiques à _source/offres-outils.json). Prix en euros, sans TVA (régime de la franchise).
const ADHESIONS: Record<string, { nom: string; mensuel: number | null; annuel: number }> = {
  etudiant: { nom: "Membre Étudiant", mensuel: 5, annuel: 50 },
  professionnel: { nom: "Membre Professionnel", mensuel: 15, annuel: 150 },
  entreprise: { nom: "Membre Entreprise", mensuel: null, annuel: 450 },
};
const OFFRES: Record<string, { nom: string; prix: number; reserve?: string }> = {
  rapport: { nom: "Rapport détaillé d’un simulateur", prix: 2.99 },
  pass7: { nom: "Pass 7 jours, tous les simulateurs", prix: 6.99 },
  "business-plan": { nom: "Business Plan complet (Word et PDF)", prix: 14.99 },
  mensuel: { nom: "Accès 1 mois, tous les simulateurs", prix: 9.99 },
  annuel: { nom: "Accès 12 mois, tous les simulateurs", prix: 79.99 },
  etudiant: { nom: "Accès 1 mois étudiant, tous les simulateurs", prix: 4.99, reserve: "etudiant" },
};
const RENONCIATION = "En payant, vous demandez l’accès immédiat au contenu numérique et reconnaissez perdre votre droit de rétractation dès qu’il vous est fourni.";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CLE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

async function base(chemin: string, options: RequestInit = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${chemin}`, {
    ...options,
    headers: { apikey: CLE_SERVICE, Authorization: `Bearer ${CLE_SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation", ...(options.headers || {}) },
  });
  if (!r.ok) throw new Error(`base_${r.status}`);
  return r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);
  const cleStripe = Deno.env.get("STRIPE_CLE_SECRETE");
  if (!cleStripe) return json({ erreur: "paiement_non_configure" }, 503);

  // 1. Qui paie ? (la session de la personne connectée)
  const jeton = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const u = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: CLE_ANON, Authorization: `Bearer ${jeton}` } });
  if (!u.ok) return json({ erreur: "connexion_requise" }, 401);
  const utilisateur = await u.json();

  let demande: { objet?: string; id?: string; offre?: string; outil?: string };
  try { demande = await req.json(); } catch { return json({ erreur: "demande_invalide" }, 400); }

  // 2. Quoi, et combien ? (lu dans la base ou dans les tarifs, jamais dans la demande)
  let libelle = "", montant = 0, reference: string | null = null, offre: string | null = null, outil: string | null = null;
  try {
    if (demande.objet === "inscription") {
      const [i] = await base(`inscriptions?id=eq.${encodeURIComponent(demande.id || "")}&utilisateur=eq.${utilisateur.id}&select=id,montant,paiement,statut,sessions(titre,jour)`);
      if (!i || i.statut !== "inscrite" || i.paiement !== "a_payer" || !(Number(i.montant) > 0)) return json({ erreur: "rien_a_payer" }, 400);
      libelle = `Inscription : ${i.sessions?.titre || "session"} (${i.sessions?.jour || ""})`;
      montant = Number(i.montant); reference = i.id;
    } else if (demande.objet === "adhesion") {
      const [a] = await base(`adhesions?id=eq.${encodeURIComponent(demande.id || "")}&utilisateur=eq.${utilisateur.id}&select=id,formule,rythme,statut,paiement`);
      const t = a && ADHESIONS[a.formule];
      const prix = t && (a.rythme === "mensuel" ? t.mensuel : t.annuel);
      if (!a || a.statut !== "demandee" || a.paiement !== "a_payer" || !prix) return json({ erreur: "rien_a_payer" }, 400);
      libelle = `${t.nom}, ${a.rythme === "mensuel" ? "1 mois" : "12 mois"}`;
      montant = prix; reference = a.id;
    } else if (demande.objet === "offre_outil") {
      const o = OFFRES[demande.offre || ""];
      if (!o) return json({ erreur: "offre_inconnue" }, 400);
      if (demande.offre === "rapport" && !/^[a-z0-9-]{2,40}$/.test(demande.outil || "")) return json({ erreur: "outil_inconnu" }, 400);
      if (o.reserve) {
        const [p] = await base(`profils?id=eq.${utilisateur.id}&select=profil`);
        if (!p || p.profil !== o.reserve) return json({ erreur: "reserve_etudiants" }, 403);
      }
      libelle = demande.offre === "rapport" ? `${o.nom} (${demande.outil})` : o.nom;
      montant = o.prix; offre = demande.offre!; outil = demande.offre === "rapport" ? demande.outil! : null;
    } else {
      return json({ erreur: "demande_invalide" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ erreur: "base_indisponible" }, 502);
  }

  // 3. La page de paiement Stripe
  const site = (Deno.env.get("SITE_URL") || "https://stellacademy.com").replace(/\/$/, "");
  const idPaiement = crypto.randomUUID();
  const f = new URLSearchParams({
    mode: "payment",
    "allowed_payment_method_types[0]": "bancontact",
    "allowed_payment_method_types[1]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(Math.round(montant * 100)),
    "line_items[0][price_data][product_data][name]": libelle,
    customer_email: utilisateur.email || "",
    client_reference_id: utilisateur.id,
    locale: "fr",
    "metadata[paiement]": idPaiement,
    success_url: `${site}/mon-espace/?paiement=ok`,
    cancel_url: `${site}/mon-espace/?paiement=annule`,
  });
  if (demande.objet === "offre_outil") f.set("custom_text[submit][message]", RENONCIATION);
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cleStripe}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": idPaiement },
    body: f,
  });
  const session = await r.json();
  if (!r.ok) { console.error(session); return json({ erreur: "stripe_refus" }, 502); }

  // 4. On garde la trace du paiement « en attente » (confirmé ensuite par stripe-webhook)
  try {
    await base("paiements", {
      method: "POST",
      body: JSON.stringify({ id: idPaiement, utilisateur: utilisateur.id, objet: demande.objet, reference, offre, outil, libelle, montant, stripe_session: session.id }),
    });
  } catch (e) {
    console.error(e);
    return json({ erreur: "base_indisponible" }, 502);
  }
  return json({ url: session.url });
});

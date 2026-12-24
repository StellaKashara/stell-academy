// Stell’ A-cademy — confirmation des paiements Stripe (webhook).
// Fonction Supabase (Edge Function) nommée « stripe-webhook », « Verify JWT » DÉSACTIVÉ
// (c’est Stripe qui l’appelle : la sécurité repose sur la signature vérifiée ci-dessous).
//
// Secrets à créer dans Supabase (Edge Functions > Secrets), tapés par la fondatrice elle-même :
//   STRIPE_SECRET_WEBHOOK = le « secret de signature » du webhook (whsec_…), affiché par Stripe
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
// Ce fichier ne contient aucun secret.
//
// Dans Stripe (Développeurs > Webhooks), adresse : https://<projet>.supabase.co/functions/v1/stripe-webhook
// Événements : checkout.session.completed, checkout.session.async_payment_succeeded,
//              checkout.session.async_payment_failed, checkout.session.expired

// Durée et portée des offres des simulateurs (identiques à assets/js/outils-offres.js).
// « outil » : un seul simulateur (celui noté dans le paiement) ; les autres : tous les simulateurs.
const OFFRES: Record<string, { jours: number; portee: string }> = {
  outil: { jours: 30, portee: "outil" },
  pass7: { jours: 7, portee: "tous" },
  mensuel: { jours: 31, portee: "tous" },
  annuel: { jours: 366, portee: "tous" },
  etudiant: { jours: 31, portee: "tous" },
};
const TOLERANCE_SECONDES = 300;

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const enTetes = { apikey: CLE_SERVICE, Authorization: `Bearer ${CLE_SERVICE}`, "Content-Type": "application/json" };

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
function egal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Vérifie l’en-tête Stripe-Signature (HMAC-SHA256 de « horodatage.corps »). */
async function signatureValide(corps: string, entete: string, secret: string) {
  const parts = Object.fromEntries(entete.split(",").map((p) => p.split("=")).filter((p) => p.length === 2)) as Record<string, string>;
  const signatures = entete.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || !signatures.length || Math.abs(Date.now() / 1000 - t) > TOLERANCE_SECONDES) return false;
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const attendu = hex(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(`${t}.${corps}`)));
  return signatures.some((s) => egal(s, attendu));
}

async function confirmer(sessionStripe: string) {
  const r = await fetch(`${URL_BASE}/rest/v1/paiements?stripe_session=eq.${encodeURIComponent(sessionStripe)}&select=id,offre,outil`, { headers: enTetes });
  const [p] = r.ok ? await r.json() : [];
  if (!p) throw new Error("paiement_inconnu");
  const o = p.offre ? OFFRES[p.offre] : null;
  const corps = o
    ? { session_stripe: sessionStripe, duree_jours: o.jours, portee_acces: o.portee === "outil" ? p.outil : o.portee }
    : { session_stripe: sessionStripe };
  const c = await fetch(`${URL_BASE}/rest/v1/rpc/confirmer_paiement`, { method: "POST", headers: enTetes, body: JSON.stringify(corps) });
  if (!c.ok) throw new Error(`confirmation_${c.status}: ${await c.text()}`);
}

async function echec(sessionStripe: string) {
  await fetch(`${URL_BASE}/rest/v1/paiements?stripe_session=eq.${encodeURIComponent(sessionStripe)}&statut=eq.en_attente`, {
    method: "PATCH", headers: enTetes, body: JSON.stringify({ statut: "echoue" }),
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("methode", { status: 405 });
  const secret = Deno.env.get("STRIPE_SECRET_WEBHOOK");
  if (!secret) return new Response("non_configure", { status: 503 });
  const corps = await req.text();
  if (!(await signatureValide(corps, req.headers.get("Stripe-Signature") || "", secret))) return new Response("signature", { status: 400 });

  const evenement = JSON.parse(corps);
  const session = evenement.data?.object || {};
  try {
    if (evenement.type === "checkout.session.completed" && session.payment_status === "paid") await confirmer(session.id);
    else if (evenement.type === "checkout.session.async_payment_succeeded") await confirmer(session.id);
    else if (evenement.type === "checkout.session.async_payment_failed" || evenement.type === "checkout.session.expired") await echec(session.id);
  } catch (e) {
    console.error(e);
    return new Response("erreur", { status: 500 }); // Stripe réessaiera plus tard
  }
  return new Response(JSON.stringify({ recu: true }), { headers: { "Content-Type": "application/json" } });
});

// Stell’ A-cademy — accusé de réception d’une rétractation (« Renoncer au contrat ici »).
// Fonction Supabase (Edge Function) nommée « accuse-retractation ».
// Envoie tout de suite un e-mail à la personne (copie à contact@) puis note l’heure d’envoi.
//
// Secret à créer dans Supabase (Edge Functions > Secrets), tapé par la fondatrice elle-même :
//   SMTP_MOT_DE_PASSE = le mot de passe de la boîte contact@stellacademy.com
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
// Ce fichier ne contient aucun secret.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const EXPEDITEUR = "contact@stellacademy.com";
const NOM = "Stell’ A-cademy";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

function horodatage(iso: string) {
  const d = new Date(iso);
  const jour = d.toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Brussels" });
  const heure = d.toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" });
  return `${jour} à ${heure}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);

  const jeton = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: qui, error: erreurQui } = await admin.auth.getUser(jeton);
  if (erreurQui || !qui?.user) return json({ erreur: "connexion_requise" }, 401);

  let id = "";
  try { id = String((await req.json()).id || ""); } catch { /* corps vide */ }
  const { data: r } = await admin.from("retractations").select("*").eq("id", id).maybeSingle();
  if (!r || r.utilisateur !== qui.user.id) return json({ erreur: "contrat_inconnu" }, 404);
  if (r.accuse_envoye_le) return json({ envoye_le: r.accuse_envoye_le });

  const quand = horodatage(r.recue_le);
  const lignes = [
    `Bonjour ${r.nom},`,
    "",
    "Nous avons bien reçu votre rétractation (« Renoncer au contrat ici ») :",
    "",
    `• Contrat : ${r.libelle}`,
    `• Déclarée par : ${r.nom} (${r.email})`,
    `• Reçue le : ${quand} (heure de Bruxelles)`,
    "",
    "Votre inscription ou votre adhésion est annulée. Si vous avez déjà payé, vous êtes remboursé·e dans les 14 jours,",
    "par virement sur le compte qui a servi au paiement (moins la partie déjà suivie, si la session avait commencé à votre demande).",
    "",
    "Gardez cet e-mail : il vaut accusé de réception.",
    "",
    NOM,
    EXPEDITEUR,
  ];

  try {
    const transport = nodemailer.createTransport({
      host: "smtp.mail.ovh.net", port: 465, secure: true,
      auth: { user: EXPEDITEUR, pass: Deno.env.get("SMTP_MOT_DE_PASSE") },
    });
    await transport.sendMail({
      from: `"${NOM}" <${EXPEDITEUR}>`,
      to: r.email,
      bcc: EXPEDITEUR,
      subject: "Accusé de réception de votre rétractation — Stell’ A-cademy",
      text: lignes.join("\n"),
    });
  } catch (e) {
    console.error("envoi impossible", e);
    return json({ erreur: "envoi_impossible" }, 502);
  }

  const maintenant = new Date().toISOString();
  await admin.from("retractations").update({ accuse_envoye_le: maintenant }).eq("id", r.id);
  return json({ envoye_le: maintenant });
});

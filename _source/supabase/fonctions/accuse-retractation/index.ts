// Stell’ A-cademy — accusé de réception d’une rétractation (« Renoncer au contrat ici »).
// Fonction Supabase (Edge Function) nommée « accuse-retractation ».
// Envoie tout de suite un e-mail à la personne (copie à contact@) puis note l’heure d’envoi.
//
// Secret à créer dans Supabase (Edge Functions > Secrets), tapé par la fondatrice elle-même :
//   SMTP_MOT_DE_PASSE = le mot de passe de la boîte contact@stellacademy.com
// SUPABASE_URL et la clé secrète du projet sont fournis automatiquement par Supabase.
// Les appels à la base se font avec l’en-tête « apikey » seul (les nouvelles clés sb_secret ne passent pas en « Bearer »).
// L’administratrice peut aussi demander l’envoi (bouton « Renvoyer l’e-mail » de l’espace admin).
// Ce fichier ne contient aucun secret.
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

// --- Gabarit de l’e-mail (couleurs et typographie de Stell’ A-cademy) -------- DEBUT-GABARIT
const echapper = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function courrielHtml({ prenom, titre, intro, lignes, apres, pied }) {
  const TITRE = "font-family:'Bodoni 72','Bodoni Moda',Didot,'Didot LT STD',Georgia,'Times New Roman',serif;";
  const TEXTE = "font-family:'Avenir Next',Manrope,'Helvetica Neue',Helvetica,Arial,sans-serif;";
  const detail = lignes.map(([cle, val]) => `
          <tr>
            <td style="${TEXTE}padding:12px 0;border-top:1px solid #E2D6C4;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#6B4A36;width:38%;vertical-align:top;">${echapper(cle)}</td>
            <td style="${TEXTE}padding:12px 0 12px 12px;border-top:1px solid #E2D6C4;font-size:15px;line-height:22px;color:#2E211A;vertical-align:top;">${echapper(val)}</td>
          </tr>`).join("");
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${echapper(titre)}</title></head>
<body style="margin:0;padding:0;background:#F6F0E6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F0E6;">
    <tr><td align="center" style="padding:32px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td align="center" style="background:#2E211A;padding:34px 24px 28px;">
          <div style="${TITRE}font-size:30px;line-height:34px;color:#F6F0E6;">Stell&#8217;&nbsp;A-cademy</div>
          <div style="${TEXTE}font-size:10px;letter-spacing:4px;color:#D9B9A0;padding-top:10px;">EXCEPTION IS YOU</div>
        </td></tr>
        <tr><td style="background:#FFFDF9;padding:38px 34px 30px;border-left:1px solid #E2D6C4;border-right:1px solid #E2D6C4;">
          <div style="${TEXTE}font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#6B4A36;">${echapper(titre)}</div>
          <div style="${TITRE}font-size:28px;line-height:34px;color:#2E211A;padding:12px 0 18px;">Bonjour <i>${echapper(prenom)}.</i></div>
          <div style="${TEXTE}font-size:15px;line-height:24px;color:#4A362A;">${echapper(intro)}</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 6px;border-bottom:1px solid #E2D6C4;">${detail}
          </table>
          ${apres.map((p) => `<div style="${TEXTE}font-size:15px;line-height:24px;color:#4A362A;padding-top:16px;">${echapper(p)}</div>`).join("")}
          <div style="${TITRE}font-size:18px;font-style:italic;color:#6B4A36;padding-top:28px;">Stell&#8217;&nbsp;A-cademy</div>
        </td></tr>
        <tr><td align="center" style="background:#E8DCCB;padding:20px 24px;${TEXTE}font-size:12px;line-height:19px;color:#5E4636;">
          ${echapper(pied)}<br>
          <a href="mailto:contact@stellacademy.com" style="color:#6B4A36;">contact@stellacademy.com</a>
          &nbsp;·&nbsp; <a href="https://www.instagram.com/stell_a_cademy/" style="color:#6B4A36;">@stell_a_cademy</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}
// --- FIN-GABARIT

const URL_PROJET = Deno.env.get("SUPABASE_URL")!;
function cleSecrete() {
  try {
    const cles = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const premiere = cles.default || Object.values(cles)[0];
    if (premiere) return String(premiere);
  } catch { /* ancien système */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
const CLE = cleSecrete();
const base = (chemin: string, init: RequestInit = {}) =>
  fetch(`${URL_PROJET}${chemin}`, { ...init, headers: { apikey: CLE, "Content-Type": "application/json", ...(init.headers || {}) } });

async function utilisateurDuJeton(jeton: string) {
  const rep = await base("/auth/v1/user", { headers: { Authorization: `Bearer ${jeton}` } });
  if (!rep.ok) { console.error("jeton refusé", rep.status, await rep.text()); return null; }
  return await rep.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);

  const jeton = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const qui = jeton ? await utilisateurDuJeton(jeton) : null;
  if (!qui?.id) return json({ erreur: "connexion_requise" }, 401);

  let id = "";
  try { id = String((await req.json()).id || ""); } catch { /* corps vide */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ erreur: "contrat_inconnu" }, 404);

  const repR = await base(`/rest/v1/retractations?id=eq.${id}&select=*`);
  if (!repR.ok) { console.error("lecture impossible", repR.status, await repR.text()); return json({ erreur: "lecture_impossible" }, 500); }
  const r = (await repR.json())[0];
  if (!r) { console.error("rétractation introuvable", id); return json({ erreur: "contrat_inconnu" }, 404); }
  if (r.utilisateur !== qui.id) {
    const repA = await base(`/rest/v1/admins?utilisateur=eq.${qui.id}&select=utilisateur`);
    const estAdmin = repA.ok && (await repA.json()).length > 0;
    if (!estAdmin) { console.error("demande refusée pour", id); return json({ erreur: "contrat_inconnu" }, 404); }
  }
  const renvoi = r.utilisateur !== qui.id;
  if (r.accuse_envoye_le && !renvoi) return json({ envoye_le: r.accuse_envoye_le });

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

  const prenom = String(r.nom).trim().split(/\s+/)[0] || r.nom;
  const html = courrielHtml({
    prenom,
    titre: "Accusé de réception · Rétractation",
    intro: "Nous avons bien reçu votre rétractation (« Renoncer au contrat ici »). Votre inscription ou votre adhésion est annulée.",
    lignes: [["Contrat", r.libelle], ["Déclarée par", `${r.nom} (${r.email})`], ["Reçue le", `${quand} (heure de Bruxelles)`]],
    apres: [
      "Si vous avez déjà payé, vous êtes remboursé·e dans les 14 jours, par virement sur le compte qui a servi au paiement (moins la partie déjà suivie, si la session avait commencé à votre demande).",
      "Gardez cet e-mail : il vaut accusé de réception.",
    ],
    pied: "Vous recevez cet e-mail parce que vous avez utilisé « Renoncer au contrat ici » dans votre espace.",
  });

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
      html,
    });
  } catch (e) {
    console.error("envoi impossible", e);
    return json({ erreur: "envoi_impossible" }, 502);
  }

  const maintenant = new Date().toISOString();
  const repM = await base(`/rest/v1/retractations?id=eq.${r.id}`, { method: "PATCH", body: JSON.stringify({ accuse_envoye_le: maintenant }) });
  if (!repM.ok) console.error("heure d’envoi non notée", repM.status, await repM.text());
  return json({ envoye_le: maintenant });
});

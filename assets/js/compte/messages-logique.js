// Messagerie : règles pures (sans navigateur ni réseau), testées par tests/messages.test.js.

export const MESSAGE_MAX = 4000;

/** Découpe un texte en morceaux { texte } et { lien } (adresses http/https), pour les afficher sans HTML. */
export function segmenterLiens(texte) {
  const morceaux = [];
  const motif = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)»]/g;
  let dernier = 0;
  for (const m of String(texte || "").matchAll(motif)) {
    if (m.index > dernier) morceaux.push({ texte: texte.slice(dernier, m.index) });
    morceaux.push({ lien: m[0] });
    dernier = m.index + m[0].length;
  }
  if (dernier < String(texte || "").length) morceaux.push({ texte: texte.slice(dernier) });
  return morceaux;
}

/** Message valide : texte non vide, 4 000 caractères au maximum. Renvoie un message d’erreur ou "". */
export function erreurMessage(texte) {
  const t = String(texte || "").trim();
  if (!t) return "Écrivez votre message.";
  if (t.length > MESSAGE_MAX) return `Message trop long (${t.length} caractères, ${MESSAGE_MAX} au maximum).`;
  return "";
}

/** Début de message proposé quand on arrive depuis un outil ou une simulation. */
export function debutQuestion({ aide, outil, titre } = {}) {
  const nom = outil ? `« ${outil} »` : "cet outil";
  if (aide === "comparer") return `J’hésite entre deux résultats avec l’outil ${nom}.\nMes deux options : \nMa question : `;
  if (aide === "simulation") return `Ma question sur ma simulation${titre ? ` « ${titre} »` : ""} : `;
  if (aide === "montrer") return `Pouvez-vous m’expliquer comment utiliser l’outil ${nom} ?\nCe que je cherche à calculer : `;
  return "";
}

/** Conversations pour l’espace admin : une par personne, non lues d’abord, puis les plus récentes. */
export function regrouperConversations(messages, comptesParId = {}) {
  const parPersonne = new Map();
  for (const m of messages) {
    const c = parPersonne.get(m.utilisateur) || { utilisateur: m.utilisateur, compte: comptesParId[m.utilisateur] || null, messages: [], nonLus: 0 };
    c.messages.push(m);
    if (!m.de_admin && !m.lu) c.nonLus += 1;
    parPersonne.set(m.utilisateur, c);
  }
  const liste = [...parPersonne.values()].map((c) => {
    c.messages.sort((a, b) => a.cree_le.localeCompare(b.cree_le));
    c.dernier = c.messages[c.messages.length - 1];
    c.enAttente = !c.dernier.de_admin;
    return c;
  });
  return liste.sort((a, b) => (b.nonLus > 0) - (a.nonLus > 0) || b.dernier.cree_le.localeCompare(a.dernier.cree_le));
}

/** Réponse toute prête « Proposer un rendez-vous ». */
export function texteRendezVous(lien) {
  return `Merci pour votre question ! Elle mérite qu’on prenne le temps d’en parler ensemble, avec votre situation sous les yeux.\nJe vous propose de commencer par une consultation découverte gratuite de 30 minutes : ${lien}\nSi une analyse détaillée est utile ensuite, elle se fait lors d’un rendez-vous payant, dont le tarif vous est communiqué à l’avance.\nÀ très vite,\nStell’ A-cademy`;
}

/** Heure ou date courte d’un message : « 14:05 » aujourd’hui, sinon « 04/12 14:05 ». */
export function horodatage(iso, maintenant = new Date()) {
  const d = new Date(iso);
  const deux = (n) => String(n).padStart(2, "0");
  const heure = `${deux(d.getHours())}:${deux(d.getMinutes())}`;
  const memeJour = d.toDateString() === maintenant.toDateString();
  return memeJour ? heure : `${deux(d.getDate())}/${deux(d.getMonth() + 1)} ${heure}`;
}

/** Réponse type prête à insérer : {prenom} remplacé par le prénom (ou retiré proprement s’il manque). */
export function appliquerModele(texte, compte) {
  const prenom = String(compte?.prenom || "").trim();
  const t = String(texte || "");
  return (prenom ? t.replace(/\{prenom\}/g, prenom) : t.replace(/ ?\{prenom\}/g, "")).replace(/[ \t]+\n/g, "\n");
}

/** Ajoute une réponse type au texte déjà écrit (à la suite, séparée par une ligne vide). */
export function insererModele(actuel, ajout) {
  const a = String(actuel || "").trimEnd();
  return a ? `${a}\n\n${ajout}` : ajout;
}

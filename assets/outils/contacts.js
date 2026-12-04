// Stell’ A-cademy — « Stell’ Contacts » : suivre ses contacts et ses relances. Rien n'est enregistré ni envoyé.
import { listeDynamique, chiffre, chiffres, tableau, barres, brancherPDF, esc, nombre, confirmerEffacement, enregistrerFichier } from "./commun/ui.js";
import { ics, csv } from "./commun/export.js";

const VERSION = "contacts 1.0.0";
const MAX = 40;
const TYPES = { client: "Client", prospect: "Prospect", partenaire: "Partenaire", mentor: "Mentor", prescripteur: "Prescripteur", recruteur: "Recruteur ou employeur", autre: "Autre" };
const RYTHMES = { "14": "Toutes les 2 semaines", "30": "Tous les mois", "90": "Tous les 3 mois", "180": "Tous les 6 mois", "365": "Une fois par an" };
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const iso = (d) => d.toISOString().slice(0, 10);
const jour = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const fr = (d) => d.toLocaleDateString("fr-BE", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const auj = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const ajouter = (d, n) => new Date(d.getTime() + n * 86400000);

const liste = listeDynamique({
  conteneur: document.getElementById("contacts"), boutonAjouter: document.getElementById("ajouter"),
  max: MAX, min: 1, prefixeErreur: "err-contact", titre: (i) => `Contact ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Nom ou initiales", type: "texte" },
    { nom: "org", libelle: "Organisation ou contexte", type: "texte" },
    { nom: "type", libelle: "Type", type: "select", options: Object.entries(TYPES), defaut: "prospect" },
    { nom: "dernier", libelle: "Dernier échange", type: "date" },
    { nom: "rythme", libelle: "Relancer", type: "select", options: Object.entries(RYTHMES), defaut: "30" },
    { nom: "action", libelle: "Prochaine action", type: "texte" },
  ],
  onChange: () => recalculer(),
});
function exemple() {
  const t = auj(); const d = (n) => iso(ajouter(t, -n));
  return [
    { nom: "M. D.", org: "Afterwork réseau d’octobre", type: "prospect", dernier: d(40), rythme: "30", action: "Envoyer l’article promis sur l’IA" },
    { nom: "Claire", org: "Mentore, agence de communication", type: "mentor", dernier: d(85), rythme: "90", action: "Lui donner des nouvelles du projet" },
    { nom: "Imprimerie L.", org: "Fournisseur partenaire", type: "partenaire", dernier: d(10), rythme: "90", action: "Proposer un projet commun" },
    { nom: "K. B.", org: "Rencontré au salon", type: "client", dernier: d(16), rythme: "14", action: "Relancer le devis envoyé" },
    { nom: "Julien", org: "Ancien collègue", type: "prescripteur", dernier: d(200), rythme: "180", action: "Proposer un café" },
  ];
}
function calculer() {
  const t = auj();
  return liste.lire().map((c, i) => {
    const d = jour(c.dernier);
    if (!String(c.nom || "").trim() && !d) return null;
    const prochaine = d ? ajouter(d, Number(c.rythme) || 30) : t;
    const ecart = Math.round((prochaine - t) / 86400000);
    return { ...c, nom: String(c.nom || `Contact ${i + 1}`).trim().slice(0, 60), org: String(c.org || "").trim().slice(0, 80), action: String(c.action || "").trim().slice(0, 120), prochaine, ecart, statut: ecart < 0 ? "En retard" : ecart <= 7 ? "Cette semaine" : ecart <= 30 ? "Ce mois-ci" : "Plus tard" };
  }).filter(Boolean).sort((a, b) => a.prochaine - b.prochaine);
}
let courant = [];
function recalculer() {
  courant = calculer();
  if (!courant.length) { res.innerHTML = '<p class="note">Ajoutez au moins un contact pour voir vos relances.</p>'; annonce.textContent = ""; return; }
  const n = (s) => courant.filter((c) => c.statut === s).length;
  const h = [];
  h.push(chiffres([
    chiffre("À relancer maintenant", String(n("En retard") + n("Cette semaine")), `dont ${n("En retard")} en retard`, "chiffre--principal"),
    chiffre("Contacts suivis", String(courant.length), `${n("Ce mois-ci")} à relancer ce mois-ci`),
  ]));
  h.push(`<h3 class="resultats__titre">Vos prochaines relances</h3>`);
  h.push(tableau(["Quand", "Contact", "Type", "Action"], courant.map((c) => [`<strong>${esc(c.statut)}</strong><br>${esc(fr(c.prochaine))}`, `${esc(c.nom)}${c.org ? `<br><span class="note">${esc(c.org)}</span>` : ""}`, esc(TYPES[c.type] || "Autre"), esc(c.action || "Prendre des nouvelles")])));
  const parType = Object.entries(TYPES).map(([k, l]) => ({ libelle: l, valeur: courant.filter((c) => c.type === k).length })).filter((x) => x.valeur);
  h.push(barres(parType, (v) => `${v}`, "Votre réseau par type de contact"));
  const manques = ["mentor", "prescripteur", "partenaire"].filter((k) => !courant.some((c) => c.type === k));
  if (manques.length) h.push(`<p class="message"><strong>Piste :</strong> aucun ${manques.map((k) => TYPES[k].toLowerCase()).join(", ni ")} dans votre suivi. Un réseau équilibré aide à trouver des clients et des opportunités. <a href="../../poles/reseautage-mise-en-relation/index.html">Demander une mise en relation</a></p>`);
  h.push(`<div class="actions sans-impression"><button type="button" class="bouton bouton--trait" id="ics">Ajouter les relances à mon agenda</button><button type="button" class="bouton bouton--trait" id="csv">Exporter vers Excel (CSV)</button></div><p class="note sans-impression" id="export-etat" role="status"></p>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><p>Prochaine relance = date du dernier échange + rythme choisi. « En retard » : la date est passée. « Cette semaine » : dans les 7 jours.</p><p><strong>Confidentialité :</strong> rien n’est enregistré sur nos serveurs. Utilisez des initiales si vous le souhaitez et téléchargez le PDF ou le CSV pour garder votre suivi.</p><p class="note">Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${n("En retard") + n("Cette semaine")} contacts à relancer maintenant.`;
  const etat = (t) => { document.getElementById("export-etat").textContent = t; };
  document.getElementById("ics").addEventListener("click", () => {
    const t = auj();
    const ev = courant.map((c) => ({ date: iso(c.prochaine < t ? t : c.prochaine), titre: `Relancer ${c.nom}`, description: [c.org, c.action].filter(Boolean).join(" · "), rappelJours: 0 }));
    enregistrerFichier(`stell-contacts-relances-${iso(t)}.ics`, ics(ev, "Stell’ Contacts"), "text/calendar;charset=utf-8", etat);
  });
  document.getElementById("csv").addEventListener("click", () => {
    enregistrerFichier(`stell-contacts-${iso(auj())}.csv`, csv([["Contact", "Organisation", "Type", "Dernier échange", "Prochaine relance", "Statut", "Action"], ...courant.map((c) => [c.nom, c.org, TYPES[c.type] || "Autre", c.dernier, iso(c.prochaine), c.statut, c.action])]), "text/csv;charset=utf-8", etat);
  });
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { liste.remplir(exemple()); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; liste.remplir([]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Contacts", VERSION);
liste.remplir(exemple());
recalculer();

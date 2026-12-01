// Interface « Stell’ Action ». Rien n'est enregistré ni envoyé.
import { analyser, okr, SMART, CASES, FORMULES, VERSION_MOTEUR } from "./moteurs/action.js";
import { lireNombre, listeDynamique, chiffre, chiffres, brancherPDF, pourcent, nombre, esc, confirmerEffacement } from "./commun/ui.js";
import { telecharger, csv, ics, brancherBrouillon, texte, liste, aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const objectifs = listeDynamique({ conteneur: document.getElementById("objectifs"), boutonAjouter: document.getElementById("ajouter-objectifs"), max: 10, min: 1,
  titre: (i) => `Objectif n° ${i + 1}`, prefixeErreur: "err-objectifs", onChange: recalculer,
  champs: [{ nom: "titre", libelle: "Objectif", type: "texte" }, { nom: "methode", libelle: "Méthode", type: "select", options: [["smart", "SMART"], ["okr", "OKR"], ["libre", "Plan libre"]] }, { nom: "echeance", libelle: "Échéance", type: "date" },
    ...SMART.map(([k, l]) => ({ nom: k, libelle: `${l} ✓`, type: "case" }))] });
const taches = listeDynamique({ conteneur: document.getElementById("taches"), boutonAjouter: document.getElementById("ajouter-taches"), max: 60, min: 0,
  titre: (i) => `Tâche ${i + 1}`, prefixeErreur: "err-taches", onChange: recalculer,
  champs: [{ nom: "nom", libelle: "Tâche", type: "texte" }, { nom: "objectif", libelle: "N° d’objectif", type: "nombre", defaut: "1" }, { nom: "echeance", libelle: "Échéance", type: "date" },
    { nom: "urgent", libelle: "Urgent", type: "case" }, { nom: "important", libelle: "Important", type: "case" }, { nom: "terminee", libelle: "Terminée", type: "case" }] });
const resultats = listeDynamique({ conteneur: document.getElementById("resultats"), boutonAjouter: document.getElementById("ajouter-resultats"), max: 20, min: 0,
  titre: (i) => `Résultat clé ${i + 1}`, prefixeErreur: "err-resultats", onChange: recalculer,
  champs: [{ nom: "nom", libelle: "Résultat clé", type: "texte" }, { nom: "objectif", libelle: "N° d’objectif", type: "nombre", defaut: "1" }, { nom: "depart", libelle: "Départ", type: "nombre" }, { nom: "cible", libelle: "Cible", type: "nombre" }, { nom: "actuel", libelle: "Actuel", type: "nombre" }] });

function modele() {
  const obj = objectifs.lire(), t = taches.lire(), k = resultats.lire();
  const de = (x, i) => Number(lireNombre(x.objectif)) - 1 === i;
  return obj.map((o, i) => ({ titre: o.titre, methode: o.methode, echeance: o.echeance, smart: Object.fromEntries(SMART.map(([c]) => [c, o[c]])),
    taches: t.filter((x) => de(x, i)), resultats: k.filter((x) => de(x, i)).map((x) => ({ nom: x.nom, depart: lireNombre(x.depart), cible: lireNombre(x.cible), actuel: lireNombre(x.actuel) })) }));
}
const barre = (p) => `<progress max="1" value="${p ?? 0}" aria-hidden="true"></progress>`;

function recalculer() {
  const r = analyser(modele(), aujourdhui());
  const o = r.output;
  const orphelines = taches.lire().filter((t) => t.nom.trim() && !(lireNombre(t.objectif) >= 1 && lireNombre(t.objectif) <= objectifs.nombre())).length;
  if (!o.objectifs.length) { res.innerHTML = '<p class="note">Écrivez un premier objectif.</p>'; annonce.textContent = ""; return; }
  const h = [];
  const toutes = o.objectifs.reduce((s, x) => s + (x.taches?.total || 0), 0), faites = o.objectifs.reduce((s, x) => s + (x.taches?.faites || 0), 0);
  h.push(chiffres([chiffre("Objectifs", String(o.objectifs.length), "", "chiffre--principal"), chiffre("Tâches terminées", `${faites} / ${toutes}`, toutes ? pourcent(faites / toutes) : ""), chiffre("À faire maintenant", String(o.matrice.faire.length), "urgent et important")]));
  if (orphelines) h.push(`<p class="message message--alerte">${orphelines} tâche(s) rattachée(s) à un numéro d’objectif qui n’existe pas.</p>`);
  h.push(`<div class="document" id="document">`);
  for (const x of o.objectifs) {
    h.push(`<section class="carte-objectif"><h3>${esc(x.titre)}</h3><p class="note">${x.methode === "okr" ? "OKR" : x.methode === "smart" ? `SMART : ${x.smartCoches}/5 critères vérifiés` : "Plan libre"}${x.echeance ? ` · échéance ${new Date(x.echeance + "T00:00:00").toLocaleDateString("fr-BE")}` : ""}</p>`);
    if (x.progression != null) h.push(`<p>${barre(x.progression)} <strong>${pourcent(x.progression)}</strong> ${x.methode === "okr" && x.okrMoyen != null ? "(moyenne des résultats clés)" : `(${x.taches.faites}/${x.taches.total} tâches)`}</p>`);
    if (x.methode === "smart" && x.smartCoches < 5) h.push(`<p class="note">À préciser : ${SMART.filter(([k]) => !modele().find((m) => m.titre.trim() === x.titre)?.smart[k]).map(([, l]) => l).join(", ")}.</p>`);
    if (x.resultats.length) h.push(`<ul class="liste-simple">${x.resultats.map((k) => `<li>${esc(k.nom)} : ${k.calculable ? `${barre(k.part)} ${pourcent(k.part)}${k.depasse ? " (cible dépassée)" : ""}` : esc(k.raison)}</li>`).join("")}</ul>`);
    if (x.enRetard.length) h.push(`<p class="message message--alerte">En retard : ${x.enRetard.map(esc).join(", ")}.</p>`);
    h.push(`</section>`);
  }
  h.push(`<h3 class="resultats__titre">Matrice d’Eisenhower (tâches non terminées)</h3><div class="matrice-swot">${Object.entries(CASES).map(([k, c]) => `<section class="matrice-swot__case"><h4>${esc(c.libelle)}</h4>${o.matrice[k].length ? `<ul>${o.matrice[k].map((t) => `<li>${esc(t.tache)}</li>`).join("")}</ul>` : '<p class="note">—</p>'}</section>`).join("")}</div></div>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${faites} tâches terminées sur ${toutes}.`;
}

document.getElementById("csv").addEventListener("click", () => {
  const m = modele();
  const L = [["Objectif", "Type", "Élément", "Échéance", "Urgent", "Important", "Terminée", "Départ", "Cible", "Actuel", "Progression"]];
  for (const o of m) {
    L.push([o.titre, "Objectif", o.methode.toUpperCase(), o.echeance, "", "", "", "", "", "", ""]);
    for (const t of o.taches) L.push([o.titre, "Tâche", t.nom, t.echeance, t.urgent ? "oui" : "", t.important ? "oui" : "", t.terminee ? "oui" : "", "", "", "", ""]);
    for (const k of o.resultats) { const p = okr(k); L.push([o.titre, "Résultat clé", k.nom, "", "", "", "", k.depart, k.cible, k.actuel, p.calculable ? Math.round(p.part * 1000) / 10 + " %" : ""]); }
  }
  telecharger("plan-action.csv", csv(L), "text/csv;charset=utf-8");
});
document.getElementById("ics").addEventListener("click", () => {
  const ev = [];
  for (const o of modele()) { if (o.echeance) ev.push({ date: o.echeance, titre: `Objectif : ${o.titre}` }); for (const t of o.taches) if (t.echeance && !t.terminee) ev.push({ date: t.echeance, titre: t.nom, description: `Objectif : ${o.titre}` }); }
  if (!ev.length) { document.getElementById("brouillon-info").textContent = "Aucune échéance à exporter."; return; }
  telecharger("plan-action.ics", ics(ev, "Stell’ Action"), "text/calendar;charset=utf-8");
  document.getElementById("brouillon-info").textContent = `${ev.length} échéance(s) exportée(s) : ouvrez le fichier pour les ajouter à votre agenda.`;
});
const lire = () => ({ objectifs: objectifs.lire(), taches: taches.lire(), resultats: resultats.lire() });
const ecrire = (d) => { objectifs.remplir(d.objectifs); taches.remplir(d.taches); resultats.remplir(d.resultats); };
const propre = (x, cles, max) => liste(x, max).map((o) => Object.fromEntries(cles.map(([k, t]) => [k, t === "b" ? o?.[k] === true : texte(o?.[k], 300)])));
const nettoyer = (x) => ({ objectifs: propre(x.objectifs, [["titre"], ["methode"], ["echeance"], ...SMART.map(([k]) => [k, "b"])], 10).map((o) => ({ ...o, methode: ["smart", "okr", "libre"].includes(o.methode) ? o.methode : "smart" })),
  taches: propre(x.taches, [["nom"], ["objectif"], ["echeance"], ["urgent", "b"], ["important", "b"], ["terminee", "b"]], 60), resultats: propre(x.resultats, [["nom"], ["objectif"], ["depart"], ["cible"], ["actuel"]], 20) });
brancherBrouillon({ format: "stell-action", version: 1, nomFichier: "plan-action", lire, ecrire, nettoyer, apres: recalculer });
function exemple() {
  const j = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  ecrire({ objectifs: [{ titre: "Trouver 5 nouveaux clients d’ici trois mois (fictif)", methode: "okr", echeance: j(90) }, { titre: "Réussir l’examen de gestion", methode: "smart", echeance: j(45), specifique: true, mesurable: true, temporel: true }],
    taches: [{ nom: "Mettre à jour le site", objectif: "1", echeance: j(7), important: true }, { nom: "Relancer trois anciens clients", objectif: "1", echeance: j(2), urgent: true, important: true }, { nom: "Préparer une offre de découverte", objectif: "1", terminee: true, important: true },
      { nom: "Planifier les révisions", objectif: "2", terminee: true, important: true }, { nom: "Refaire les exercices de TVA", objectif: "2", echeance: j(10), important: true }, { nom: "Trier les mails", objectif: "2", urgent: true }],
    resultats: [{ nom: "Nouveaux clients signés", objectif: "1", depart: "0", cible: "5", actuel: "2" }, { nom: "Délai de réponse aux demandes (heures)", objectif: "1", depart: "48", cible: "12", actuel: "24" }] });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { ecrire({ objectifs: [], taches: [], resultats: [] }); recalculer(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ Action", VERSION_MOTEUR);
exemple();

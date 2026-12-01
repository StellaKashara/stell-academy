// Interface « Stell’ Project ». Suivi personnel, non comptable ; rien n'est enregistré ni envoyé.
import { analyser, lireDependances, STATUTS, PRIORITES, FORMULES, VERSION_MOTEUR, MAX_TACHES } from "./moteurs/project.js";
import { val, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, messages, tableau, brancherPDF, euros, pourcent, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { telecharger, csv, ics, brancherBrouillon, texte, liste, aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const taches = listeDynamique({ conteneur: document.getElementById("taches"), boutonAjouter: document.getElementById("ajouter-taches"), max: MAX_TACHES, min: 0,
  titre: (i) => `Tâche n° ${i + 1}`, prefixeErreur: "err-taches", onChange: recalculer,
  champs: [{ nom: "nom", libelle: "Tâche", type: "texte" }, { nom: "debut", libelle: "Début", type: "date" }, { nom: "fin", libelle: "Fin", type: "date" }, { nom: "jalon", libelle: "Jalon (étape clé)", type: "case" },
    { nom: "statut", libelle: "Statut", type: "select", options: Object.entries(STATUTS) }, { nom: "priorite", libelle: "Priorité", type: "select", options: [["normale", "Normale"], ["haute", "Haute"], ["basse", "Basse"]] },
    { nom: "etiquette", libelle: "Étiquette", type: "texte" }, { nom: "deps", libelle: "Dépend des tâches n°", type: "texte" },
    { nom: "budgetPrevu", libelle: "Budget prévu", type: "nombre", suffixe: "€" }, { nom: "budgetReel", libelle: "Budget réalisé", type: "nombre", suffixe: "€" },
    { nom: "tempsEstime", libelle: "Temps estimé", type: "nombre", suffixe: "h" }, { nom: "tempsPasse", libelle: "Temps passé", type: "nombre", suffixe: "h" }] });
const modele = () => taches.lire().map((t) => ({ ...t, deps: lireDependances(t.deps), budgetPrevu: lireNombre(t.budgetPrevu), budgetReel: lireNombre(t.budgetReel), tempsEstime: lireNombre(t.tempsEstime), tempsPasse: lireNombre(t.tempsPasse) }));
const dateFR = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("fr-BE") : "—");

function gantt(g) {
  const L = 34, H = 22, gauche = 150, largeur = 640;
  const ech = (largeur - gauche - 10) / g.duree;
  const haut = g.barres.length * L + 34;
  const p = [`<svg class="graphique gantt" viewBox="0 0 ${largeur} ${haut}" role="img" aria-label="Planning de ${g.barres.length} tâches du ${dateFR(g.debut)} au ${dateFR(g.fin)}" xmlns="http://www.w3.org/2000/svg">`];
  const pas = Math.max(1, Math.ceil(g.duree / 8));
  for (let j = 0; j <= g.duree; j += pas) {
    const x = gauche + j * ech;
    const d = new Date(Date.parse(g.debut + "T00:00:00Z") + j * 86400000);
    p.push(`<line class="graphique__grille" x1="${x}" y1="20" x2="${x}" y2="${haut}"/><text class="graphique__texte" x="${x}" y="14" text-anchor="middle">${d.getUTCDate()}/${d.getUTCMonth() + 1}</text>`);
  }
  const auj = aujourdhui();
  const dj = Math.round((Date.parse(auj + "T00:00:00Z") - Date.parse(g.debut + "T00:00:00Z")) / 86400000);
  if (dj >= 0 && dj <= g.duree) p.push(`<line class="gantt__aujourdhui" x1="${gauche + dj * ech}" y1="20" x2="${gauche + dj * ech}" y2="${haut}"/>`);
  g.barres.forEach((b, k) => {
    const y = 26 + k * L;
    const nom = `${b.numero}. ${b.nom}`;
    p.push(`<text class="graphique__texte" x="4" y="${y + H / 2 + 4}">${esc(nom.length > 22 ? nom.slice(0, 21) + "…" : nom)}</text>`);
    if (b.jalon) { const x = gauche + (b.decalage + b.duree - 0.5) * ech; p.push(`<path class="gantt__jalon gantt--${b.statut}" d="M${x} ${y} l9 ${H / 2} l-9 ${H / 2} l-9 -${H / 2}z"/>`); }
    else p.push(`<rect class="gantt__barre gantt--${b.statut}" x="${gauche + b.decalage * ech}" y="${y}" width="${Math.max(3, b.duree * ech)}" height="${H}" rx="3"/>`);
  });
  p.push("</svg>");
  return `<figure class="figure"><figcaption>Planning du ${dateFR(g.debut)} au ${dateFR(g.fin)}</figcaption>${p.join("")}</figure><ul class="legende legende--carres"><li class="g-afaire">À faire</li><li class="g-encours">En cours</li><li class="g-termine">Terminé</li><li class="legende__seuil">Aujourd’hui</li></ul>`;
}

function recalculer() {
  const t = modele();
  if (!t.length) { afficherErreurs(form, [], () => null); res.innerHTML = '<p class="note">Ajoutez une première tâche.</p>'; annonce.textContent = ""; return; }
  const r = analyser(t, aujourdhui());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c.replace(/\./g, "-"), document.getElementById("err-taches"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const h = [`<div class="document" id="document"><h3>${esc(val(form, "projet") || "Mon projet")}</h3>`];
  h.push(chiffres([chiffre("Progression", pourcent(o.progression), `${o.faites} / ${o.total} tâches`, "chiffre--principal"),
    chiffre("Budget", `${euros(o.budget.reel)} / ${euros(o.budget.prevu)}`, `écart ${euros(o.budget.ecart)}`, o.budget.ecart > 0 ? "chiffre--negatif" : ""),
    chiffre("Temps", `${nombre(o.temps.passe, 1)} h / ${nombre(o.temps.estime, 1)} h`, "passé / estimé")]));
  h.push(messages(r.warnings));
  const vue = val(form, "vue");
  if (vue === "gantt") h.push(o.gantt ? gantt(o.gantt) : '<p class="note">Ajoutez des dates pour voir le planning.</p>');
  if (vue === "kanban") h.push(`<div class="kanban">${Object.entries(STATUTS).map(([s, l]) => `<section class="kanban__colonne"><h4>${l} <span class="note">${o.parStatut[s].length}</span></h4>${o.parStatut[s].map((x) => `<article class="kanban__carte"><strong>${x.numero}. ${esc(x.nom)}</strong>${x.jalon ? ' <span class="pastille">jalon</span>' : ""}<br><span class="note">${x.fin ? `pour le ${dateFR(x.fin)}` : ""}${x.priorite === "haute" ? " · priorité haute" : ""}${x.etiquette ? ` · ${esc(x.etiquette)}` : ""}</span></article>`).join("") || '<p class="note">—</p>'}</section>`).join("")}</div>`);
  if (vue === "liste") h.push(tableau(["Tâche", "Début", "Fin", "Statut", "Priorité", "Dépend de", "Budget prévu", "Réalisé"], t.map((x, i) => [`${i + 1}. ${esc(x.nom)}${x.jalon ? " ◆" : ""}`, dateFR(x.debut), dateFR(x.fin), STATUTS[x.statut], PRIORITES[x.priorite], x.deps.map((d) => d + 1).join(", ") || "—", x.budgetPrevu != null ? euros(x.budgetPrevu) : "—", x.budgetReel != null ? euros(x.budgetReel) : "—"])));
  if (o.jalons.length) h.push(`<h3 class="resultats__titre">Jalons</h3><ul class="liste-simple">${o.jalons.map((j) => `<li>${j.atteint ? "✓" : "◆"} ${esc(j.nom)} — ${dateFR(j.date)}</li>`).join("")}</ul>`);
  h.push(`</div><details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl><p class="note">Moteur ${VERSION_MOTEUR}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Progression : ${pourcent(o.progression)}.`;
}

document.getElementById("csv").addEventListener("click", () => telecharger("projet.csv", csv([["N°", "Tâche", "Début", "Fin", "Jalon", "Statut", "Priorité", "Étiquette", "Dépend de", "Budget prévu", "Budget réalisé", "Temps estimé (h)", "Temps passé (h)"],
  ...modele().map((x, i) => [i + 1, x.nom, x.debut, x.fin, x.jalon ? "oui" : "", STATUTS[x.statut], PRIORITES[x.priorite], x.etiquette, x.deps.map((d) => d + 1).join(", "), x.budgetPrevu, x.budgetReel, x.tempsEstime, x.tempsPasse])]), "text/csv;charset=utf-8"));
document.getElementById("ics").addEventListener("click", () => {
  const ev = modele().filter((x) => x.fin && x.statut !== "termine").map((x) => ({ date: x.fin, titre: `${x.jalon ? "Jalon" : "Échéance"} : ${x.nom}`, description: val(form, "projet") }));
  if (!ev.length) { document.getElementById("brouillon-info").textContent = "Aucune échéance à exporter."; return; }
  telecharger("projet.ics", ics(ev, "Stell’ Project"), "text/calendar;charset=utf-8");
});
const CLES = ["nom", "debut", "fin", "statut", "priorite", "etiquette", "deps", "budgetPrevu", "budgetReel", "tempsEstime", "tempsPasse"];
const lire = () => ({ projet: val(form, "projet"), taches: taches.lire() });
const ecrire = (d) => { form.elements.projet.value = d.projet || ""; taches.remplir(d.taches); };
const nettoyer = (x) => ({ projet: texte(x.projet, 200), taches: liste(x.taches, MAX_TACHES).map((t) => ({ ...Object.fromEntries(CLES.map((k) => [k, texte(t?.[k], 300)])), jalon: t?.jalon === true })).map((t) => ({ ...t, statut: STATUTS[t.statut] ? t.statut : "afaire", priorite: PRIORITES[t.priorite] ? t.priorite : "normale" })) });
brancherBrouillon({ format: "stell-project", version: 1, nomFichier: "projet", lire, ecrire, nettoyer, apres: recalculer });
function exemple() {
  const j = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  ecrire({ projet: "Ouverture d’un atelier (exemple fictif)", taches: [
    { nom: "Choisir le local", debut: j(-10), fin: j(-3), statut: "termine", priorite: "haute", budgetPrevu: "0", budgetReel: "0", tempsEstime: "10", tempsPasse: "12" },
    { nom: "Aménager l’atelier", debut: j(-2), fin: j(12), statut: "encours", priorite: "haute", deps: "1", budgetPrevu: "2500", budgetReel: "1800", tempsEstime: "30", tempsPasse: "14", etiquette: "travaux" },
    { nom: "Créer les supports de communication", debut: j(0), fin: j(10), statut: "afaire", deps: "", budgetPrevu: "400", tempsEstime: "8", etiquette: "communication" },
    { nom: "Commander le matériel", debut: j(13), fin: j(18), statut: "afaire", deps: "2", budgetPrevu: "1200", tempsEstime: "4" },
    { nom: "Inauguration", debut: j(20), fin: j(20), jalon: true, statut: "afaire", priorite: "haute", deps: "2, 3, 4", budgetPrevu: "300" }] });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { if (confirmerEffacement()) exemple(); });
document.getElementById("effacer").addEventListener("click", () => { if (confirmerEffacement()) { ecrire({ projet: "", taches: [] }); recalculer(); } });
brancherPDF(document.getElementById("pdf"), "Stell’ Project", VERSION_MOTEUR);
remplirChamps(form, { vue: "gantt" });
exemple();

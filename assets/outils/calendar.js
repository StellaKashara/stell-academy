// Interface « Stell’ Calendar ». Échéances générales ; rien n'est enregistré ni envoyé.
import { selectionner, versEvenements, FORMULES, VERSION_MOTEUR, CATEGORIES, PROFILS, STATUTS, DONNEES, FUSEAU, jourSemaine } from "./moteurs/calendar.js";
import { val, afficherErreurs, chiffre, chiffres, messages, blocCalcul, brancherPDF, esc, tableau, remplirChamps } from "./commun/ui.js";
import { ics, csv, telecharger } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** Date du jour en Belgique (et non selon le fuseau de l'appareil). */
const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const dateFR = (d) => `${JOURS[jourSemaine(d)]} ${+d.slice(8)} ${MOIS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// Cases à cocher des profils et catégories
document.getElementById("profils").innerHTML = Object.entries(PROFILS).map(([k, l]) => `<label class="case"><input type="checkbox" name="profil" value="${k}"> ${esc(l)}</label>`).join("");
document.getElementById("categories").innerHTML = Object.entries(CATEGORIES).map(([k, l]) => `<label class="case"><input type="checkbox" name="categorie" value="${k}" checked> ${esc(l)}</label>`).join("");
// Mois proposés pour la vue mensuelle
const listeMois = [];
for (let d = new Date(Date.UTC(+DONNEES.debut.slice(0, 4), +DONNEES.debut.slice(5, 7) - 1, 1)); d.toISOString().slice(0, 10) <= DONNEES.fin; d.setUTCMonth(d.getUTCMonth() + 1)) listeMois.push(d.toISOString().slice(0, 7));
form.elements.mois.innerHTML = listeMois.map((m) => `<option value="${m}">${MOIS[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join("");
form.elements.depuis.min = form.elements.jusqua.min = DONNEES.debut;
form.elements.depuis.max = form.elements.jusqua.max = DONNEES.fin;

const coches = (nom) => [...form.querySelectorAll(`input[name="${nom}"]:checked`)].map((i) => i.value);
const pastille = (s) => `<span class="pastille pastille--${s}">${esc(STATUTS[s])}</span>`;
const lienSource = (e) => `<a href="${esc(e.sourceInfo.url)}" rel="noopener" target="_blank">${esc(e.sourceInfo.titre)}</a>`;

function lire() {
  return { profils: coches("profil"), categories: coches("categorie"), depuis: val(form, "depuis") || DONNEES.debut, jusqua: val(form, "jusqua") || DONNEES.fin, inclurePassees: val(form, "inclurePassees") };
}

function vueListe(o) {
  if (!o.parMois.length) return '<p class="note">Aucune échéance datée pour ces filtres et cette période.</p>';
  return o.parMois.map((g) => `<h3 class="resultats__titre">${esc(g.libelle)}</h3><ul class="echeances">${g.echeances.map((e) => `<li class="echeance${e.passee ? " echeance--passee" : ""}">
    <p class="echeance__date">${esc(dateFR(e.date))}${e.weekEnd ? " · week-end" : ""}${e.passee ? " · passée" : ""}</p>
    <p class="echeance__titre"><strong>${esc(e.titre)}</strong> ${pastille(e.statut)} <span class="pastille">${esc(CATEGORIES[e.categorie])}</span></p>
    <p class="note">${esc(e.detail)}</p>
    <p class="note">Source : ${lienSource(e)} · vérifié le ${esc(e.verifieLe.split("-").reverse().join("/"))}</p>
  </li>`).join("")}</ul>`).join("");
}

function vueMois(o, mois) {
  const a = +mois.slice(0, 4), m = +mois.slice(5, 7);
  const nbJours = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const decalage = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7; // lundi en premier
  const duMois = o.echeances.filter((e) => e.date.slice(0, 7) === mois);
  const cellules = [];
  for (let i = 0; i < decalage; i++) cellules.push("<td></td>");
  for (let j = 1; j <= nbJours; j++) {
    const d = `${mois}-${String(j).padStart(2, "0")}`;
    const n = duMois.filter((e) => e.date === d).length;
    cellules.push(`<td${n ? ' class="cal-mois__jour--echeance"' : ""}><span>${j}</span>${n ? `<span class="cal-mois__nb">${n}<span class="visuellement-cache"> échéance${n > 1 ? "s" : ""}</span></span>` : ""}</td>`);
  }
  while (cellules.length % 7) cellules.push("<td></td>");
  const lignes = [];
  for (let i = 0; i < cellules.length; i += 7) lignes.push(`<tr>${cellules.slice(i, i + 7).join("")}</tr>`);
  return `<h3 class="resultats__titre">${MOIS[m - 1]} ${a}</h3>
    <table class="cal-mois"><caption class="visuellement-cache">Calendrier de ${MOIS[m - 1]} ${a}</caption><thead><tr>${["L", "M", "M", "J", "V", "S", "D"].map((x, i) => `<th scope="col"><abbr title="${["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][i]}">${x}</abbr></th>`).join("")}</tr></thead><tbody>${lignes.join("")}</tbody></table>
    ${duMois.length ? tableau(["Date", "Échéance", "Statut"], duMois.map((e) => [esc(dateFR(e.date)), esc(e.titre), pastille(e.statut)])) : '<p class="note">Aucune échéance ce mois-ci pour ces filtres.</p>'}`;
}

function vueAnnee(o) {
  const comptes = {};
  for (const e of o.echeances) (comptes[e.date.slice(0, 7)] ||= []).push(e);
  return `<ul class="mois-grille liste-simple">${listeMois.map((m) => `<li class="cal-annee__mois"><strong>${MOIS[+m.slice(5) - 1]} ${m.slice(0, 4)}</strong><span>${(comptes[m] || []).length} échéance${(comptes[m] || []).length > 1 ? "s" : ""}</span></li>`).join("")}</ul>`;
}

let dernier = null;
function recalculer() {
  const r = selectionner(lire(), aujourdhui());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => "err-" + c);
  dernier = r.ok && !r.suspendu ? r : null;
  if (!r.ok) {
    res.innerHTML = `<p class="message message--alerte">${r.erreurs.some((e) => e.champ === "profils") ? "Cochez au moins un profil pour afficher des échéances." : "Vérifiez les filtres signalés."}</p>`;
    annonce.textContent = "Filtres à compléter.";
    return;
  }
  if (r.suspendu) { res.innerHTML = messages(r.warnings); annonce.textContent = "Calendrier suspendu."; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Échéances affichées", String(o.echeances.length), `du ${o.depuis.split("-").reverse().join("/")} au ${o.jusqua.split("-").reverse().join("/")}`, "chiffre--principal"),
    chiffre("En attente de publication", String(o.enAttente.length), "sans date devinée"),
  ]));
  h.push(messages(r.warnings));
  const vue = val(form, "vue");
  h.push(vue === "mois" ? vueMois(o, val(form, "mois")) : vue === "annee" ? vueAnnee(o) : vueListe(o));
  if (o.enAttente.length) {
    h.push(`<h3 class="resultats__titre">En attente de publication</h3><ul class="echeances">${o.enAttente.map((e) => `<li class="echeance"><p class="echeance__titre"><strong>${esc(e.titre)}</strong> ${pastille(e.statut)}</p><p class="note">${esc(e.detail)}${e.moisIndicatif ? ` Repère : ${esc(e.moisIndicatif)} ${e.annee}.` : ""}</p><p class="note">Source : ${lienSource(e)}</p></li>`).join("")}</ul>`);
  }
  h.push(blocCalcul(r, FORMULES, "échéances générales d’information ; elles ne déterminent pas vos obligations, ne tiennent pas compte de votre situation et ne remplacent pas les calendriers officiels.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `${o.echeances.length} échéances affichées.`;
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());

const info = document.getElementById("export-info");
document.getElementById("ics").addEventListener("click", () => {
  if (!dernier || !dernier.output.echeances.length) { info.textContent = "Aucune échéance datée à exporter."; return; }
  const rappel = val(form, "rappel") === "" ? null : Number(val(form, "rappel"));
  const futures = dernier.output.echeances.filter((e) => !e.passee);
  telecharger(`stell-calendar-${aujourdhui()}.ics`, ics(versEvenements(futures, rappel), "Stell’ Calendar"), "text/calendar;charset=utf-8");
  info.textContent = `${futures.length} échéance${futures.length > 1 ? "s" : ""} exportée${futures.length > 1 ? "s" : ""}. Ouvrez le fichier avec votre agenda.`;
});
document.getElementById("csv").addEventListener("click", () => {
  if (!dernier) return;
  const o = dernier.output;
  telecharger(`stell-calendar-${aujourdhui()}.csv`, csv([["Date", "Échéance", "Catégorie", "Statut", "Détail", "Source", "Vérifié le"],
    ...o.echeances.map((e) => [e.date, e.titre, CATEGORIES[e.categorie], STATUTS[e.statut], e.detail, e.sourceInfo.url, e.verifieLe]),
    ...o.enAttente.map((e) => ["", e.titre, CATEGORIES[e.categorie], STATUTS[e.statut], e.detail, e.sourceInfo.url, e.verifieLe])]), "text/csv;charset=utf-8");
});

function exemple() {
  form.querySelectorAll('input[name="profil"]').forEach((i) => { i.checked = ["independant", "tva-trimestriel"].includes(i.value); });
  form.querySelectorAll('input[name="categorie"]').forEach((i) => { i.checked = true; });
  remplirChamps(form, { depuis: "", jusqua: "", inclurePassees: false, vue: "liste", rappel: "7" });
  const m = aujourdhui().slice(0, 7);
  form.elements.mois.value = listeMois.includes(m) ? m : listeMois[0];
  recalculer();
}
document.getElementById("exemple").addEventListener("click", exemple);
brancherPDF(document.getElementById("pdf"), "Stell’ Calendar", VERSION_MOTEUR);
exemple();

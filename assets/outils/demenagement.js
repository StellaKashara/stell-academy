// Stell’ A-cademy — « Stell’ Déménagement » : rétroplanning d'un déménagement. Rien n'est enregistré ni envoyé.
import { val, chiffre, chiffres, brancherPDF, esc, confirmerEffacement, enregistrerFichier } from "./commun/ui.js";
import { ics, csv } from "./commun/export.js";

const VERSION = "demenagement 1.0.0";
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const iso = (d) => d.toISOString().slice(0, 10);
const jour = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const fr = (d) => d.toLocaleDateString("fr-BE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" });
const auj = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const ajouter = (d, n) => new Date(d.getTime() + n * 86400000);

// [jours par rapport au jour J, tâche, pour : "tous" | "logement" | "bureaux", option éventuelle]
const TACHES = [
  [-90, "Vérifier le préavis prévu dans votre bail et envoyer la résiliation (recommandé)", "tous"],
  [-90, "Fixer le budget du déménagement", "tous"],
  [-75, "Demander au moins trois devis de déménageurs", "tous"],
  [-75, "Faire le plan d’aménagement des nouveaux bureaux (postes, salles, rangements)", "bureaux"],
  [-60, "Choisir le déménageur et confirmer la date", "tous"],
  [-60, "Informer l’équipe et désigner un responsable par service", "bureaux"],
  [-60, "Prévoir le transfert ou la commande d’internet et de la téléphonie", "tous"],
  [-45, "Commander le mobilier ou le matériel manquant", "bureaux"],
  [-45, "Trier, donner ou vendre ce que vous ne gardez pas", "tous"],
  [-45, "Inscrire les enfants dans leur nouvelle école ou crèche", "logement", "enfants"],
  [-30, "Prévoir le transfert des contrats d’énergie et d’eau (relevé des compteurs le jour J)", "tous"],
  [-30, "Demander l’autorisation de stationnement pour le camion à la commune", "tous"],
  [-30, "Organiser le déménagement du matériel informatique et des sauvegardes", "bureaux", "informatique"],
  [-30, "Prévenir l’assurance (habitation ou locaux) de la nouvelle adresse", "tous"],
  [-21, "Commencer les cartons des pièces peu utilisées, en étiquetant par pièce", "tous"],
  [-21, "Commander les nouvelles cartes de visite et supports avec la nouvelle adresse", "bureaux"],
  [-14, "Activer le suivi du courrier (réexpédition par la poste)", "tous"],
  [-14, "Prévenir clients, fournisseurs et partenaires de la nouvelle adresse", "bureaux"],
  [-14, "Prévoir la garde des enfants et des animaux le jour J", "logement", "enfants"],
  [-14, "Changer l’adresse du vétérinaire et la puce d’identification de l’animal", "logement", "animaux"],
  [-7, "Confirmer l’horaire avec le déménageur et les personnes qui aident", "tous"],
  [-7, "Préparer un carton « premier jour » (papiers, chargeurs, outils, café)", "tous"],
  [-3, "Planifier l’état des lieux de sortie avec le propriétaire", "tous"],
  [-2, "Sauvegarder les données et débrancher le matériel informatique", "bureaux", "informatique"],
  [0, "Jour J : relever les compteurs, vérifier les pièces vides, remettre les clés", "tous"],
  [0, "Jour J : faire l’état des lieux d’entrée et noter les défauts (photos datées)", "tous"],
  [3, "Déclarer la nouvelle adresse à votre commune (en Belgique : dans les 8 jours ouvrables)", "logement"],
  [3, "Signaler la nouvelle adresse de l’entreprise à la Banque-Carrefour des Entreprises, via un guichet d’entreprises (en Belgique : dans les 8 jours ouvrables)", "bureaux"],
  [7, "Mettre à jour l’adresse sur le site, la fiche Google, les réseaux et les factures", "bureaux"],
  [14, "Changer l’adresse auprès de la banque, de la mutuelle et des abonnements", "logement"],
  [14, "Vérifier la récupération de la garantie locative", "tous"],
  [30, "Faire le bilan et ranger les derniers cartons", "tous"],
];
function generer() {
  const d = jour(val(form, "date"));
  const type = val(form, "type") === "bureaux" ? "bureaux" : "logement";
  const opts = { enfants: !!val(form, "enfants"), animaux: !!val(form, "animaux"), informatique: !!val(form, "informatique") };
  if (!d) return null;
  return { d, type, taches: TACHES.filter(([, , pour, opt]) => (pour === "tous" || pour === type) && (!opt || opts[opt])).map(([j, t]) => ({ j, t, date: ajouter(d, j) })) };
}
function etiquette(j) { return j === 0 ? "Jour J" : j < 0 ? `J${j}` : `J+${j}`; }
let courant = null;
function recalculer() {
  courant = generer();
  if (!courant) { res.innerHTML = '<p class="note">Indiquez la date du déménagement pour créer votre rétroplanning.</p>'; annonce.textContent = ""; return; }
  const t = auj();
  const jours = Math.round((courant.d - t) / 86400000);
  const enRetard = courant.taches.filter((x) => x.date < t && x.j < 0).length;
  const h = [];
  h.push(chiffres([
    chiffre(jours >= 0 ? "Jours avant le déménagement" : "Jours depuis le déménagement", String(Math.abs(jours)), fr(courant.d), "chiffre--principal"),
    chiffre("Tâches au programme", String(courant.taches.length), courant.type === "bureaux" ? "déménagement de bureaux" : "déménagement d’un logement"),
    chiffre("Tâches déjà dépassées", String(enRetard), enRetard ? "à faire au plus vite" : "vous êtes dans les temps"),
  ]));
  if (jours >= 0 && jours < 60) h.push(`<p class="message message--alerte"><strong>Calendrier serré :</strong> il reste moins de deux mois. Commencez par le préavis, le déménageur et internet.</p>`);
  const phases = [["Préparer (2 à 3 mois avant)", -1000, -46], ["Organiser (1 mois avant)", -45, -15], ["Les derniers jours", -14, -1], ["Le jour J", 0, 0], ["Après le déménagement", 1, 1000]];
  for (const [titre, a, b] of phases) {
    const l = courant.taches.filter((x) => x.j >= a && x.j <= b);
    if (!l.length) continue;
    h.push(`<h3 class="resultats__titre">${esc(titre)}</h3><ul class="liste-cases">${l.map((x, k) => `<li><label class="case"><input type="checkbox" name="fait-${a}-${k}"> <strong>${esc(etiquette(x.j))} · ${esc(fr(x.date))}</strong> — ${esc(x.t)}${x.date < t && x.j < 0 ? " <em>(dépassé)</em>" : ""}</label></li>`).join("")}</ul>`);
  }
  h.push(`<div class="actions sans-impression"><button type="button" class="bouton bouton--trait" id="ics">Ajouter à mon agenda</button><button type="button" class="bouton bouton--trait" id="csv">Exporter vers Excel (CSV)</button></div><p class="note sans-impression" id="export-etat" role="status"></p>`);
  h.push(`<details class="details details--ouvert-impression"><summary>À savoir</summary><p>Ce rétroplanning est un guide général. Les délais de préavis, les démarches communales et les obligations d’une entreprise dépendent de votre contrat, de votre commune et de votre situation : vérifiez-les auprès des organismes concernés.</p><p class="note">Les cases cochées ne sont pas enregistrées. Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${courant.taches.length} tâches dans votre rétroplanning.`;
  const etat = (x) => { document.getElementById("export-etat").textContent = x; };
  document.getElementById("ics").addEventListener("click", () => enregistrerFichier(`stell-demenagement-${iso(courant.d)}.ics`, ics(courant.taches.filter((x) => x.date >= t).map((x) => ({ date: iso(x.date), titre: `Déménagement : ${x.t}`, description: etiquette(x.j), rappelJours: 1 })), "Stell’ Déménagement"), "text/calendar;charset=utf-8", etat));
  document.getElementById("csv").addEventListener("click", () => enregistrerFichier(`stell-demenagement-${iso(courant.d)}.csv`, csv([["Échéance", "Date", "Tâche", "Fait"], ...courant.taches.map((x) => [etiquette(x.j), iso(x.date), x.t, ""])]), "text/csv;charset=utf-8", etat));
}
form.addEventListener("input", (e) => { if (!e.target.name?.startsWith("fait-")) recalculer(); });
form.addEventListener("change", (e) => { if (!e.target.name?.startsWith("fait-")) recalculer(); });
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { form.elements.date.value = iso(ajouter(auj(), 100)); form.elements.type.value = "bureaux"; form.elements.informatique.checked = true; form.elements.enfants.checked = false; form.elements.animaux.checked = false; recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; form.elements.date.value = ""; recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Déménagement", VERSION);
document.getElementById("exemple").click();

// Stell’ A-cademy — interface « Stell’ Temps gagné ». Rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_TACHES, FREQUENCES, NIVEAUX } from "./moteurs/temps-gagne.js";
import { val, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, barres, brancherPDF, euros, nombre, esc, confirmerEffacement } from "./commun/ui.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const heures = (h) => `${nombre(h, 1)} h`;

const liste = listeDynamique({
  conteneur: document.getElementById("taches"),
  boutonAjouter: document.getElementById("ajouter"),
  max: MAX_TACHES, min: 1, prefixeErreur: "err-tache",
  titre: (i) => `Tâche ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Tâche", type: "texte" },
    { nom: "minutes", libelle: "Durée à chaque fois", type: "nombre", suffixe: "min" },
    { nom: "fois", libelle: "Nombre de fois", type: "nombre" },
    { nom: "frequence", libelle: "Fréquence", type: "select", options: Object.entries(FREQUENCES).map(([k, [l]]) => [k, l]), defaut: "semaine" },
    { nom: "niveau", libelle: "Ce qu’on peut faire", type: "select", options: Object.entries(NIVEAUX).map(([k, [l]]) => [k, l]), defaut: "semi" },
  ],
  onChange: () => recalculer(),
});

const EXEMPLE = {
  coutHoraire: "45", semaines: "46", coutOutils: "20",
  taches: [
    { nom: "Répondre aux demandes de devis", minutes: "20", fois: "6", frequence: "semaine", niveau: "semi" },
    { nom: "Relancer les factures impayées", minutes: "15", fois: "4", frequence: "mois", niveau: "auto" },
    { nom: "Planifier les rendez-vous", minutes: "5", fois: "4", frequence: "jour", niveau: "auto" },
    { nom: "Rédiger les publications réseaux sociaux", minutes: "45", fois: "2", frequence: "semaine", niveau: "simplifier" },
    { nom: "Classer les mails et pièces jointes", minutes: "15", fois: "1", frequence: "jour", niveau: "semi" },
  ],
};

function lire() {
  return { coutHoraire: val(form, "coutHoraire"), semaines: val(form, "semaines"), coutOutils: val(form, "coutOutils"), taches: liste.lire() };
}
function ecrire(d) {
  form.elements.coutHoraire.value = d.coutHoraire; form.elements.semaines.value = d.semaines; form.elements.coutOutils.value = d.coutOutils;
  liste.remplir(d.taches);
}

function recalculer() {
  const r = calculer(lire());
  afficherErreurs(form, r.ok ? [] : r.erreurs, (c) => {
    const m = /^taches\.(\d+)\.(\w+)$/.exec(c);
    return m ? `err-tache-${m[1]}-${m[2]}` : (c === "taches" ? null : `err-${c}`);
  }, document.getElementById("erreurs"));
  if (!r.ok) { res.innerHTML = '<p class="note">Complétez vos tâches pour voir le temps que vous pourriez gagner.</p>'; annonce.textContent = ""; return; }
  const o = r.output;
  const h = [];
  h.push(chiffres([
    chiffre("Temps gagné par an", heures(o.totalGain), `soit ${nombre(o.joursGagnes, 1)} jours de 7,6 h`, "chiffre--principal"),
    chiffre("Par semaine", heures(o.heuresParSemaine), `sur ${heures(o.totalHeures)} passées aujourd’hui par an`),
    chiffre("Valeur du temps gagné", euros(o.valeurBrute), "par an, selon votre coût horaire"),
    chiffre("Après coût des outils", euros(o.valeurNette), o.coutAnnuel ? `outils : ${euros(o.coutAnnuel)} par an${o.retourMois != null ? ` · rentabilisés en ${nombre(o.retourMois, 1)} mois` : ""}` : "sans coût d’outil indiqué"),
  ]));
  h.push(barres(o.lignes.map((l) => ({ libelle: l.nom, valeur: Math.round(l.gainHeures * 10) / 10 })), (v) => heures(v), "Heures gagnées par an, par tâche"));
  h.push(`<h3 class="resultats__titre">Par où commencer</h3>`);
  h.push(tableau(["Priorité", "Tâche", "Aujourd’hui / an", "Gagné / an", "Valeur"], o.lignes.map((l, k) => [String(k + 1), esc(l.nom), heures(l.heuresAn), heures(l.gainHeures), euros(l.gainEuros)]),
    { pied: ["Total", "", heures(o.totalHeures), heures(o.totalGain), euros(o.valeurBrute)] }));
  const top = o.lignes[0];
  h.push(`<p class="message message--ok"><strong>Première piste :</strong> « ${esc(top.nom)} » représente ${heures(top.gainHeures)} à récupérer chaque année. C’est la tâche à simplifier en premier.</p>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><dl class="formules">${r.formulaIds.map((id) => `<div><dt><span class="formule">${esc(FORMULES[id].formule)}</span> <span class="formule__id">${id}</span></dt><dd>${esc(FORMULES[id].explication)}</dd></div>`).join("")}</dl>
    <p><strong>Limites :</strong> estimation indicative. Le gain réel dépend des outils choisis, du temps de mise en place et de vos habitudes.</p><p class="note">Moteur ${VERSION_MOTEUR} · calcul du ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Temps gagné : ${heures(o.totalGain)} par an.`;
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { ecrire(EXEMPLE); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; ecrire({ coutHoraire: "", semaines: "46", coutOutils: "", taches: [] }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Temps gagné", VERSION_MOTEUR);
ecrire(EXEMPLE);
recalculer();

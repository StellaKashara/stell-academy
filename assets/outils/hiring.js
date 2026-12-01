// Interface « Stell’ Hiring ». Estimation sur hypothèses ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_PROFILS, CONTRATS, REPERES, reperesDisponibles } from "./moteurs/hiring.js";
import { num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, esc, barres, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const avecReperes = reperesDisponibles(aujourdhui());
const fr = (x) => String(Math.round(x * 10000) / 100).replace(".", ",");
const resoudre = (c) => "err-" + c.replace(/\./g, "-").replace(/-brutMensuel$/, "-brutTP").replace(/-externe$/, "-externeMensuel");

const profils = listeDynamique({
  conteneur: document.getElementById("profils"), boutonAjouter: document.getElementById("ajouter"), max: MAX_PROFILS,
  titre: (i) => `Profil ${i + 1}`, prefixeErreur: "err-profils", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom du poste", type: "texte" },
    { nom: "contrat", libelle: "Contrat", type: "select", options: Object.entries(CONTRATS) },
    { nom: "brutTP", libelle: "Brut mensuel temps plein", type: "nombre", suffixe: "€" },
    { nom: "fraction", libelle: "Temps de travail", type: "nombre", suffixe: "%", defaut: "100", aide: "100 = temps plein" },
    { nom: "moisPayes", libelle: "Mois payés par an", type: "nombre", aide: "13e mois, pécule compris" },
    { nom: "tauxPatronal", libelle: "Charges patronales", type: "nombre", suffixe: "%" },
    { nom: "autresMensuels", libelle: "Autres coûts par mois", type: "nombre", suffixe: "€", aide: "assurance, secrétariat social, chèques-repas…" },
    { nom: "coutsUniques", libelle: "Coûts uniques", type: "nombre", suffixe: "€", aide: "recrutement, matériel" },
    { nom: "aidesMensuelles", libelle: "Aides hypothétiques par mois", type: "nombre", suffixe: "€" },
    { nom: "dureeMois", libelle: "Durée", type: "nombre", suffixe: "mois", defaut: "12" },
    { nom: "externeMensuel", libelle: "Prestataire externe par mois", type: "nombre", suffixe: "€", aide: "facultatif, pour comparer" },
  ],
});

function appliquerRepere(ligne) {
  const r = REPERES.contrats[ligne.querySelector('[name="contrat"]').value];
  if (!r || !avecReperes) return;
  ligne.querySelector('[name="tauxPatronal"]').value = fr(r.tauxPatronal);
  ligne.querySelector('[name="moisPayes"]').value = String(r.moisPayes).replace(".", ",");
}
form.addEventListener("change", (ev) => { if (ev.target.name === "contrat") appliquerRepere(ev.target.closest(".produit")); recalculer(); });

function lire() {
  const tc = num(form, "tauxContribution");
  return {
    tauxContribution: tc == null ? null : tc / 100,
    profils: profils.lire().map((p) => {
      const tp = f(p.brutTP), fraction = (f(p.fraction) ?? 100) / 100, ext = f(p.externeMensuel);
      return { nom: p.nom, contrat: p.contrat, brutMensuel: tp == null ? null : tp * fraction, moisPayes: f(p.moisPayes), tauxPatronal: (f(p.tauxPatronal) ?? NaN) / 100,
        autresMensuels: f(p.autresMensuels) ?? 0, coutsUniques: f(p.coutsUniques) ?? 0, aidesMensuelles: f(p.aidesMensuelles) ?? 0, dureeMois: f(p.dureeMois), externe: ext == null ? null : { mensuel: ext } };
    }),
  };
}

function recalculer() {
  const e = lire();
  if (e.profils.some((p) => p.brutMensuel == null || p.moisPayes == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez au moins le brut mensuel, les mois payés et le taux de charges de chaque profil.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-profils"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const p0 = o.profils[0];
  const h = [];
  h.push(chiffres([
    chiffre(`Coût de « ${esc(p0.nom)} »`, euros(p0.cout), `sur ${p0.dureeMois} mois · ${euros(p0.coutMensuel)} par mois`, "chiffre--principal"),
    ...(p0.caNecessaire != null ? [chiffre("Ventes supplémentaires nécessaires", euros(p0.caNecessaire), `soit ${euros(p0.caMensuel)} par mois`)] : []),
    ...(o.profils.length > 1 ? [chiffre("Total des profils", euros(o.total), `${o.profils.length} profils`)] : []),
  ]));
  h.push(messages(r.warnings));
  h.push(barres([
    { libelle: "Salaire brut", valeur: p0.salaire },
    { libelle: "Charges patronales", valeur: p0.charges, classe: "barres__barre--b" },
    { libelle: "Autres coûts", valeur: p0.autres, classe: "barres__barre--c" },
    ...(p0.aides ? [{ libelle: "Aides (hypothèse)", valeur: -p0.aides }] : []),
  ], euros, `Composition du coût de « ${p0.nom} »`));
  h.push(tableau(["Profil", "Durée", "Salaire", "Charges", "Autres", "Aides", "Coût total", "Par mois", "Ventes nécessaires", "Écart avec un prestataire"],
    o.profils.map((x) => [esc(x.nom), `${x.dureeMois} mois`, euros(x.salaire), euros(x.charges), euros(x.autres), x.aides ? "−" + euros(x.aides) : "—", euros(x.cout), euros(x.coutMensuel),
      x.caNecessaire == null ? "—" : euros(x.caNecessaire), x.ecartExterne == null ? "—" : (x.ecartExterne > 0 ? "+" : "") + euros(x.ecartExterne)])));
  h.push(`<h3 class="resultats__titre">Repères utilisés${REPERES.valide ? "" : " (à valider par un professionnel)"}</h3><ul>${[...new Set(o.profils.map((x) => x.contrat))].map((c) => `<li><strong>${esc(CONTRATS[c])}</strong> : ${esc(REPERES.contrats[c].note)}</li>`).join("")}</ul>
    <p class="note">Repères ${esc(REPERES.version)}, vérifiés le ${REPERES.verifieLe.split("-").reverse().join("/")} : ${REPERES.sources.map((s) => `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.titre)}</a>`).join(" · ")}. Pour un calcul exact, adressez-vous à un secrétariat social.</p>`);
  h.push(blocCalcul(r, FORMULES, "estimation économique sur vos hypothèses ; ce n’est ni un calcul de paie, ni une décision sur une aide, ni une qualification juridique de la relation de travail.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Coût estimé de ${p0.nom} : ${euros(p0.cout)}.`;
}

function exemple() {
  remplirChamps(form, { tauxContribution: "60" });
  const rc = (c, k, d) => (avecReperes ? fr(REPERES.contrats[c][k]) : d);
  profils.remplir([
    { nom: "Assistant(e) administratif (fictif)", contrat: "cdi", brutTP: "3000", fraction: "80", moisPayes: avecReperes ? "13,92" : "", tauxPatronal: rc("cdi", "tauxPatronal", ""), autresMensuels: "150", coutsUniques: "1200", aidesMensuelles: "", dureeMois: "12", externeMensuel: "3200" },
    { nom: "Job étudiant (fictif)", contrat: "etudiant", brutTP: "1600", fraction: "25", moisPayes: "12", tauxPatronal: rc("etudiant", "tauxPatronal", ""), autresMensuels: "", coutsUniques: "", aidesMensuelles: "", dureeMois: "2", externeMensuel: "" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; profils.remplir([{}]); remplirChamps(form, { tauxContribution: "" }); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Hiring", VERSION_MOTEUR);
exemple();

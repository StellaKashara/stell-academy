// Interface « Stell’ Budget ». Saisie manuelle uniquement ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_LIGNES, TYPES, PERIODES } from "./moteurs/budget.js";
import { val, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, barres, blocCalcul, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { brancherMonnaie } from "./commun/monnaie.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const resoudre = (c) => "err-" + c.replace(/\./g, "-");
const f = (x) => lireNombre(x);

const MODELES = {
  etudiant: [["Logement (kot)", "Logement", "besoin"], ["Courses", "Alimentation", "besoin"], ["Transport", "Transport", "besoin"], ["Téléphone et internet", "Abonnements", "besoin"], ["Cours et matériel", "Études", "besoin"], ["Sorties", "Loisirs", "envie"], ["Épargne", "Épargne", "epargne"]],
  personnel: [["Loyer ou crédit", "Logement", "besoin"], ["Énergie", "Logement", "besoin"], ["Courses", "Alimentation", "besoin"], ["Transport", "Transport", "besoin"], ["Assurances", "Assurances", "besoin"], ["Abonnements", "Abonnements", "envie"], ["Loisirs", "Loisirs", "envie"], ["Épargne", "Épargne", "epargne"]],
  familial: [["Loyer ou crédit", "Logement", "besoin"], ["Énergie", "Logement", "besoin"], ["Courses", "Alimentation", "besoin"], ["Garde et école", "Enfants", "besoin"], ["Transport", "Transport", "besoin"], ["Assurances", "Assurances", "besoin"], ["Loisirs et vacances", "Loisirs", "envie"], ["Épargne", "Épargne", "epargne"]],
  entrepreneurial: [["Loyer du local", "Locaux", "besoin"], ["Logiciels et abonnements", "Abonnements", "besoin"], ["Assurances", "Assurances", "besoin"], ["Marketing", "Marketing", "envie"], ["Déplacements", "Transport", "besoin"], ["Formation", "Formation", "envie"], ["Réserve", "Épargne", "epargne"]],
};
const AIDES = {
  classique: "Revenus moins dépenses prévues : on voit ce qui reste.",
  "503020": "Chaque dépense est classée en besoin, envie ou épargne, et comparée à sa part cible.",
  basezero: "Donnez une affectation à chaque somme : le reste à affecter doit tomber à zéro.",
  enveloppes: "Chaque catégorie est une enveloppe : comparez le réalisé au montant prévu.",
};

const revenus = listeDynamique({
  conteneur: document.getElementById("revenus"), boutonAjouter: document.getElementById("ajouter-revenu"), max: MAX_LIGNES,
  titre: (i) => `Revenu ${i + 1}`, prefixeErreur: "err-revenus", onChange: recalculer,
  champs: [{ nom: "libelle", libelle: "Libellé", type: "texte" }, { nom: "montant", libelle: "Montant", type: "nombre", suffixe: "€" }],
});
const depenses = listeDynamique({
  conteneur: document.getElementById("depenses"), boutonAjouter: document.getElementById("ajouter-depense"), max: MAX_LIGNES,
  titre: (i) => `Dépense ${i + 1}`, prefixeErreur: "err-depenses", onChange: recalculer,
  champs: [
    { nom: "libelle", libelle: "Libellé", type: "texte" },
    { nom: "categorie", libelle: "Catégorie", type: "texte" },
    { nom: "type", libelle: "Type (50/30/20)", type: "select", options: Object.entries(TYPES) },
    { nom: "prevu", libelle: "Prévu", type: "nombre", suffixe: "€" },
    { nom: "realise", libelle: "Réalisé", type: "nombre", suffixe: "€", aide: "facultatif" },
  ],
});

function lire() {
  const m = val(form, "methode");
  return {
    periode: val(form, "periode"), methode: m,
    revenus: revenus.lire().map((r) => ({ libelle: r.libelle, montant: f(r.montant) })),
    depenses: depenses.lire().map((d) => ({ libelle: d.libelle, categorie: d.categorie, type: d.type, prevu: f(d.prevu), realise: f(d.realise) })),
    parts: { besoin: (f(val(form, "part-besoin")) ?? 0) / 100, envie: (f(val(form, "part-envie")) ?? 0) / 100, epargne: (f(val(form, "part-epargne")) ?? 0) / 100 },
    objectifEpargne: f(val(form, "objectifEpargne")),
  };
}

function recalculer() {
  const m = val(form, "methode");
  form.querySelector("[data-parts]").hidden = m !== "503020";
  document.getElementById("aide-methode").textContent = AIDES[m];
  const e = lire();
  if (e.revenus.some((r) => r.montant == null) || e.depenses.some((d) => d.prevu == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez un montant pour chaque revenu et chaque dépense prévue (0 accepté).</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-depenses"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const per = PERIODES[o.periode].libelle;
  const h = [];
  const cartes = [
    chiffre("Solde prévu", euros(o.solde), `par ${per}`, "chiffre--principal"),
    chiffre("Revenus", euros(o.totalRevenus), `par ${per}`),
    chiffre("Dépenses prévues", euros(o.totalPrevu), `par ${per}`),
  ];
  if (o.totalRealise != null) cartes.push(chiffre("Dépensé à ce jour", euros(o.totalRealise), "lignes avec un réalisé"));
  if (o.methode && o.methode.type === "basezero") cartes.push(chiffre("Reste à affecter", euros(o.methode.resteAAffecter), o.methode.equilibre ? "budget équilibré" : "doit arriver à zéro", o.methode.equilibre ? "" : "chiffre--negatif"));
  if (o.epargne) cartes.push(chiffre("Objectif d’épargne", o.epargne.atteint ? "Couvert" : `Manque ${euros(o.epargne.manque)}`, `objectif ${euros(o.epargne.objectif)}`, o.epargne.atteint ? "" : "chiffre--negatif"));
  h.push(chiffres(cartes));
  h.push(messages(r.warnings));
  if (o.methode && o.methode.type === "503020") {
    h.push(`<h3 class="resultats__titre">Méthode 50/30/20</h3>`);
    h.push(tableau(["Groupe", "Part", "Cible", "Prévu", "Écart"], o.methode.groupes.map((g) => [g.libelle, pourcent(g.part), euros(g.cible), euros(g.prevu), euros(g.ecart)])));
  }
  if (o.categories.length) {
    h.push(barres(o.categories.map((c) => ({ libelle: c.categorie, valeur: c.prevu })), euros, `Répartition des dépenses prévues (par ${per})`));
    h.push(tableau(["Catégorie", "Prévu", "Part", "Réalisé", o.methode && o.methode.type === "enveloppes" ? "Reste dans l’enveloppe" : "Écart"],
      o.categories.map((c) => {
        const env = o.methode && o.methode.type === "enveloppes" ? o.methode.enveloppes.find((x) => x.categorie === c.categorie) : null;
        return [esc(c.categorie), euros(c.prevu), pourcent(c.part), c.realise == null ? "—" : euros(c.realise), env ? euros(env.reste) : (c.realise == null ? "—" : euros(c.realise - c.prevu))];
      }), { pied: ["Total", euros(o.totalPrevu), "100 %", o.totalRealise == null ? "—" : euros(o.totalRealise), ""] }));
  }
  h.push(`<p class="note">Équivalences : ${o.equivalents.map((q) => `par ${PERIODES[q.periode].libelle}, solde ${euros(q.solde)}`).join(" ; ")}.</p>`);
  h.push(blocCalcul(r, FORMULES, "outil d’organisation personnelle ; ce n’est ni une comptabilité, ni un conseil financier. Aucune donnée bancaire n’est utilisée.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Solde prévu : ${euros(o.solde)} par ${per}.`;
}

function modele() {
  const p = val(form, "profil");
  depenses.remplir(MODELES[p].map(([libelle, categorie, type]) => ({ libelle, categorie, type, prevu: "0", realise: "" })));
  recalculer();
}

function exemple() {
  remplirChamps(form, { profil: "etudiant", periode: "mois", methode: "503020", "part-besoin": "50", "part-envie": "30", "part-epargne": "20", objectifEpargne: "150" });
  revenus.remplir([{ libelle: "Job étudiant", montant: "700" }, { libelle: "Aide familiale", montant: "300" }]);
  depenses.remplir([
    { libelle: "Kot", categorie: "Logement", type: "besoin", prevu: "380", realise: "380" },
    { libelle: "Courses", categorie: "Alimentation", type: "besoin", prevu: "160", realise: "185" },
    { libelle: "Abonnement transport", categorie: "Transport", type: "besoin", prevu: "12", realise: "" },
    { libelle: "Sorties", categorie: "Loisirs", type: "envie", prevu: "120", realise: "90" },
    { libelle: "Streaming et téléphone", categorie: "Abonnements", type: "envie", prevu: "35", realise: "" },
    { libelle: "Épargne", categorie: "Épargne", type: "epargne", prevu: "150", realise: "" },
  ]);
  recalculer();
}

form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("appliquer-modele").addEventListener("click", modele);
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => {
  if (!confirmerEffacement()) return;
  revenus.remplir([{}]); depenses.remplir([{}]); remplirChamps(form, { objectifEpargne: "" }); recalculer();
});
brancherMonnaie({ outil: "budget", form: document.getElementById("form"), zone: document.querySelector(".outil"), onChange: recalculer });
brancherPDF(document.getElementById("pdf"), "Stell’ Budget", VERSION_MOTEUR);
exemple();

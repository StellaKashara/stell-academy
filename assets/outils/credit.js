// Interface « Stell’ Credit ». Simulation pédagogique ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_CREDITS } from "./moteurs/credit.js";
import { num, pct, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { brancherMonnaie } from "./commun/monnaie.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const f = (x) => lireNombre(x);
const p100 = (x) => { const n = lireNombre(x); return n == null || Number.isNaN(n) ? n : n / 100; };
const TYPES = { constantes: "Mensualités constantes", capital: "Capital constant", infine: "In fine" };

const credits = listeDynamique({
  conteneur: document.getElementById("credits"), boutonAjouter: document.getElementById("ajouter"), max: MAX_CREDITS,
  titre: (i) => `Crédit ${i + 1}`, prefixeErreur: "err-credits", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "montant", libelle: "Montant emprunté", type: "nombre", suffixe: "€" },
    { nom: "tauxAnnuel", libelle: "Taux annuel", type: "nombre", suffixe: "%" },
    { nom: "dureeMois", libelle: "Durée", type: "nombre", suffixe: "mois" },
    { nom: "type", libelle: "Remboursement", type: "select", options: Object.entries(TYPES) },
    { nom: "fraisDossier", libelle: "Frais de dossier", type: "nombre", suffixe: "€" },
    { nom: "assuranceMensuelle", libelle: "Assurance par mois", type: "nombre", suffixe: "€" },
    { nom: "autresFrais", libelle: "Autres frais", type: "nombre", suffixe: "€" },
    { nom: "revMois", libelle: "Révision du taux au mois", type: "nombre", aide: "facultatif" },
    { nom: "revTaux", libelle: "Nouveau taux", type: "nombre", suffixe: "%" },
    { nom: "antMois", libelle: "Remboursement anticipé au mois", type: "nombre", aide: "facultatif" },
    { nom: "antMontant", libelle: "Montant anticipé", type: "nombre", suffixe: "€" },
    { nom: "antIndemnite", libelle: "Indemnité", type: "nombre", suffixe: "%" },
  ],
});

function lire() {
  return {
    credits: credits.lire().map((c) => ({
      nom: c.nom, montant: f(c.montant), tauxAnnuel: p100(c.tauxAnnuel), dureeMois: f(c.dureeMois), type: c.type,
      fraisDossier: f(c.fraisDossier) ?? 0, assuranceMensuelle: f(c.assuranceMensuelle) ?? 0, autresFrais: f(c.autresFrais) ?? 0,
      revision: f(c.revMois) != null ? { mois: f(c.revMois), tauxAnnuel: p100(c.revTaux) } : null,
      anticipe: f(c.antMois) != null ? { mois: f(c.antMois), montant: f(c.antMontant), indemnite: p100(c.antIndemnite) ?? 0 } : null,
    })),
  };
}

function resoudre(champ) {
  const m = champ.match(/^credits\.(\d+)\.(revision|anticipe)$/);
  if (m) return `err-credits-${m[1]}-${m[2] === "revision" ? "revMois" : "antMois"}`;
  return "err-" + champ.replace(/\./g, "-");
}

function recalculer() {
  const e = lire();
  const rev = num(form, "revenus"), ch = num(form, "charges"), part = pct(form, "part");
  if (e.credits.some((c) => c.montant == null || c.tauxAnnuel == null || c.dureeMois == null)) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez pour chaque crédit le montant, le taux et la durée.</p>';
    annonce.textContent = "";
    return;
  }
  const c0 = e.credits[0];
  e.budget = rev != null && ch != null && part != null ? { revenus: rev, charges: ch, part, tauxAnnuel: c0.tauxAnnuel, dureeMois: c0.dureeMois } : null;
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-credits"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output;
  const p = o.credits[0];
  const h = [];
  h.push(chiffres([
    chiffre(`Mensualité · ${esc(p.nom)}`, euros(p.premiereEcheance + (p.lignes[0].assurance || 0)), p.type === "constantes" ? "assurance comprise" : "1re échéance, assurance comprise", "chiffre--principal"),
    chiffre("Coût total du crédit", euros(p.coutTotal), "intérêts, frais, assurance"),
    chiffre("Total remboursé", euros(p.totalRembourse), `sur ${p.moisReels} mois`),
    chiffre("TAEG indicatif", p.taeg == null ? "—" : pourcent(p.taeg), "calcul indicatif, voir l’offre du prêteur"),
  ]));
  h.push(messages(r.warnings));
  if (o.credits.length > 1) {
    h.push(`<h3 class="resultats__titre">Comparaison</h3>`);
    h.push(tableau(["Crédit", "Type", "1re échéance", "Coût total", "TAEG indicatif"], o.credits.map((c) => [esc(c.nom), TYPES[c.type], euros(c.premiereEcheance), euros(c.coutTotal), c.taeg == null ? "—" : pourcent(c.taeg)])));
  }
  if (o.budget) {
    h.push(`<p class="message">Selon vos chiffres, vous pourriez consacrer environ <strong>${euros(o.budget.mensualite)}</strong> par mois à un crédit, soit un capital d’environ <strong>${euros(o.budget.capital)}</strong> aux conditions du premier crédit. C’est un repère personnel, pas une décision de banque.</p>`);
  }
  for (const c of o.credits) {
    h.push(`<details class="details"><summary>Échéancier · ${esc(c.nom)}</summary>${tableau(["Mois", "Échéance", "Intérêts", "Capital", "Assurance", "Capital restant"], c.lignes.map((l) => [String(l.mois), euros(l.echeance + (l.anticipe || 0)), euros(l.interet), euros(l.capital + (l.anticipe || 0)), euros(l.assurance), euros(l.solde)]))}</details>`);
  }
  h.push(blocCalcul(r, FORMULES, "simulation pédagogique ; ce n’est ni une offre de crédit, ni une décision d’éligibilité. Le TAEG légal figure sur l’offre du prêteur.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `${p.nom} : mensualité ${euros(p.premiereEcheance)}, coût total ${euros(p.coutTotal)}.`;
}

function exemple() {
  credits.remplir([
    { nom: "Offre A", montant: "10000", tauxAnnuel: "6", dureeMois: "24", type: "constantes", fraisDossier: "150", assuranceMensuelle: "5", autresFrais: "", revMois: "", revTaux: "", antMois: "", antMontant: "", antIndemnite: "" },
    { nom: "Offre B", montant: "10000", tauxAnnuel: "5,5", dureeMois: "36", type: "constantes", fraisDossier: "250", assuranceMensuelle: "4", autresFrais: "", revMois: "", revTaux: "", antMois: "", antMontant: "", antIndemnite: "" },
  ]);
  remplirChamps(form, { revenus: "2800", charges: "1600", part: "30" });
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; credits.remplir([{}]); remplirChamps(form, { revenus: "", charges: "", part: "" }); recalculer(); });
brancherMonnaie({ outil: "credit", form: document.getElementById("form"), zone: document.querySelector(".outil"), onChange: recalculer });
brancherPDF(document.getElementById("pdf"), "Stell’ Credit", VERSION_MOTEUR);
exemple();

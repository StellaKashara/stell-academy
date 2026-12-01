// Interface « Stell’ Immo ». Simulation sur hypothèses ; rien n'est enregistré ni envoyé.
import { calculer, FORMULES, VERSION_MOTEUR, MAX_BIENS, USAGES, TYPES, REGIONS, DROITS, droitsDisponibles } from "./moteurs/immo.js";
import { num, lireNombre, listeDynamique, afficherErreurs, chiffre, chiffres, tableau, messages, blocCalcul, brancherPDF, euros, pourcent, nombre, esc, remplirChamps, confirmerEffacement } from "./commun/ui.js";
import { graphiqueDroites } from "./commun/graphique.js";
import { aujourdhui } from "./commun/export.js";

const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const jour = aujourdhui();
const f = (x) => lireNombre(x);
const pc = (x) => { const n = f(x); return n == null ? null : n / 100; };
const regional = droitsDisponibles(jour);
const MODES = [...(regional ? [["regional", "Repère régional (à valider)"]] : []), ["manuel", "Montant indiqué par le notaire"]];
const CORR = { droits: "droitsManuel", credit: "creditMontant", revente: "reventePrix" };
const resoudre = (c) => { const m = c.match(/^biens\.(\d+)\.(\w+)$/); return m ? `err-biens-${m[1]}-${CORR[m[2]] || m[2]}` : "err-" + c; };

const biens = listeDynamique({
  conteneur: document.getElementById("biens"), boutonAjouter: document.getElementById("ajouter"), max: MAX_BIENS,
  titre: (i) => `Bien ${i + 1}`, prefixeErreur: "err-biens", onChange: recalculer,
  champs: [
    { nom: "nom", libelle: "Nom", type: "texte" },
    { nom: "usage", libelle: "Usage", type: "select", options: Object.entries(USAGES) },
    { nom: "type", libelle: "Type", type: "select", options: Object.entries(TYPES) },
    { nom: "region", libelle: "Région", type: "select", options: Object.entries(REGIONS) },
    { nom: "prix", libelle: "Prix d’achat", type: "nombre", suffixe: "€" },
    { nom: "droitsMode", libelle: "Droits d’enregistrement", type: "select", options: MODES },
    { nom: "habitationPropre", libelle: "Habitation propre et unique (taux réduit ou abattement)", type: "case" },
    { nom: "droitsManuel", libelle: "Montant des droits", type: "nombre", suffixe: "€", aide: "si saisi à la main" },
    { nom: "fraisNotaire", libelle: "Frais de notaire et d’acte", type: "nombre", suffixe: "€" },
    { nom: "travaux", libelle: "Travaux initiaux", type: "nombre", suffixe: "€" },
    { nom: "creditMontant", libelle: "Crédit", type: "nombre", suffixe: "€", aide: "vide si achat comptant" },
    { nom: "creditTaux", libelle: "Taux du crédit", type: "nombre", suffixe: "%" },
    { nom: "creditAnnees", libelle: "Durée du crédit", type: "nombre", suffixe: "ans" },
    { nom: "loyerMensuel", libelle: "Loyer mensuel", type: "nombre", suffixe: "€", aide: "0 pour une résidence" },
    { nom: "indexation", libelle: "Indexation du loyer", type: "nombre", suffixe: "%/an" },
    { nom: "vacance", libelle: "Vacance locative", type: "nombre", suffixe: "%" },
    { nom: "charges", libelle: "Charges annuelles", type: "nombre", suffixe: "€", aide: "précompte immobilier, assurance, entretien…" },
    { nom: "hausseCharges", libelle: "Hausse des charges", type: "nombre", suffixe: "%/an" },
    { nom: "reventePrix", libelle: "Prix de revente hypothétique", type: "nombre", suffixe: "€", aide: "à la fin de l’horizon" },
    { nom: "reventeFrais", libelle: "Frais de revente", type: "nombre", suffixe: "%" },
  ],
});

function lire() {
  return {
    aujourdhui: jour, horizon: num(form, "horizon"),
    biens: biens.lire().map((b) => {
      const cm = f(b.creditMontant), rp = f(b.reventePrix);
      return {
        nom: b.nom, usage: b.usage, type: b.type, region: b.region, prix: f(b.prix),
        droits: { mode: b.droitsMode, montant: f(b.droitsManuel), habitationPropre: b.habitationPropre },
        fraisNotaire: f(b.fraisNotaire) ?? 0, travaux: f(b.travaux) ?? 0,
        credit: cm ? { montant: cm, taux: pc(b.creditTaux) ?? 0, annees: f(b.creditAnnees) } : null,
        loyerMensuel: f(b.loyerMensuel) ?? 0, indexation: pc(b.indexation) ?? 0, vacance: pc(b.vacance) ?? 0,
        charges: f(b.charges) ?? 0, hausseCharges: pc(b.hausseCharges) ?? 0,
        revente: rp != null ? { prix: rp, fraisPct: pc(b.reventeFrais) ?? 0 } : null,
      };
    }),
  };
}

function recalculer() {
  const e = lire();
  if (e.biens.some((b) => b.prix == null) || e.horizon == null) {
    afficherErreurs(form, [], resoudre);
    res.innerHTML = '<p class="note">Indiquez l’horizon et le prix de chaque bien.</p>';
    annonce.textContent = "";
    return;
  }
  const r = calculer(e);
  afficherErreurs(form, r.ok ? [] : r.erreurs, resoudre, document.getElementById("err-biens"));
  if (!r.ok) { res.innerHTML = '<p class="message message--alerte">Vérifiez les champs signalés : aucun résultat n’est affiché tant qu’une saisie est invalide.</p>'; annonce.textContent = "Saisie à corriger."; return; }
  const o = r.output, b = o.biens[0];
  const h = [];
  h.push(chiffres([
    chiffre(`Coût total initial — ${esc(b.nom)}`, euros(b.coutTotal), `dont droits ${euros(b.droits)} · mise de départ ${euros(b.miseInitiale)}`, "chiffre--principal"),
    ...(b.rendementBrut != null ? [chiffre("Rendement brut", pourcent(b.rendementBrut), `${euros(b.loyerAnnuel)} ÷ ${euros(b.coutTotal)}`), chiffre("Rendement net avant impôt", pourcent(b.rendementNet), "première année, ÷ coût total initial")] : []),
    chiffre("Flux de trésorerie, année 1", euros(b.fluxAn1), b.mensualite ? `mensualité ${euros(b.mensualite)}` : "sans crédit", b.fluxAn1 < 0 ? "chiffre--negatif" : ""),
    chiffre(`Bilan sur ${o.horizon} ans`, euros(b.resultatHorizon), b.revente ? "flux cumulés + revente nette − mise de départ" : "flux cumulés − mise de départ (sans revente)", b.resultatHorizon < 0 ? "chiffre--negatif" : ""),
  ]));
  h.push(messages(r.warnings));
  if (o.biens.length > 1) {
    h.push(tableau(["Bien", "Coût total", "Droits", "Rendement brut", "Rendement net", "Flux an 1", `Bilan ${o.horizon} ans`],
      o.biens.map((x) => [esc(x.nom), euros(x.coutTotal), euros(x.droits), x.rendementBrut == null ? "—" : pourcent(x.rendementBrut), x.rendementNet == null ? "—" : pourcent(x.rendementNet), euros(x.fluxAn1), euros(x.resultatHorizon)])));
  }
  const ids = ["ca", "couts", "fixes", "l4", "l5"];
  const pts = o.biens.map((x) => [[0, -x.miseInitiale], ...x.annees.map((a) => [a.annee, a.cumul])]);
  const tous = pts.flat().map((p) => p[1]);
  h.push(`<figure class="figure"><figcaption>Trésorerie cumulée (mise de départ comprise, sans revente)</figcaption>`);
  h.push(graphiqueDroites({ xMax: o.horizon, yMax: Math.max(0, ...tous), yMin: Math.min(0, ...tous), droites: o.biens.map((x, k) => ({ id: ids[k], libelle: x.nom, points: pts[k] })), intersection: null, reperes: [] },
    { titre: `Trésorerie cumulée : ${o.biens.map((x) => `${x.nom} ${euros(x.annees[x.annees.length - 1].cumul)} après ${o.horizon} ans`).join(", ")}.`, libelleX: "Années", formatX: (x) => nombre(x, 0), formatY: (y) => nombre(y, 0) }));
  h.push(`<ul class="legende">${o.biens.map((x, k) => `<li class="legende__${ids[k]}">${esc(x.nom)}</li>`).join("")}</ul></figure>`);
  h.push(`<h3 class="resultats__titre">Détail par année — ${esc(b.nom)}</h3>`);
  h.push(tableau(["Année", "Loyers encaissés", "Charges", "Crédit", "Flux", "Cumul"], b.annees.map((a) => [String(a.annee), euros(a.loyers), "−" + euros(a.charges), a.dette ? "−" + euros(a.dette) : "—", euros(a.flux), euros(a.cumul)])));
  if (b.revente) h.push(`<p class="note">Revente hypothétique après ${o.horizon} ans : ${euros(b.revente.prix)} − frais ${euros(b.revente.frais)} − capital restant dû ${euros(b.revente.solde)} = <strong>${euros(b.revente.nette)}</strong>.</p>`);
  const regs = [...new Set(o.biens.filter((x) => x.droitsMode === "regional").map((x) => x.region))];
  if (regs.length) h.push(`<h3 class="resultats__titre">Repères de droits d’enregistrement${DROITS.valide ? "" : " (à valider)"}</h3><ul>${regs.map((g) => { const d = DROITS.regions[g]; return `<li><strong>${esc(REGIONS[g])}</strong> : ${String(d.taux * 100).replace(".", ",")} % ; ${esc(d.libelleReduit)}. <a href="${esc(d.source.url)}" rel="noopener" target="_blank">${esc(d.source.titre)}</a></li>`; }).join("")}</ul><p class="note">${esc(DROITS.note)} Jeu ${esc(DROITS.version)}, vérifié le ${DROITS.verifieLe.split("-").reverse().join("/")}.</p>`);
  h.push(blocCalcul(r, FORMULES, "simulation sur vos hypothèses ; ni estimation officielle de la valeur du bien, ni calcul des droits par le notaire, ni conseil d’investissement ou fiscal.", VERSION_MOTEUR));
  res.innerHTML = h.join("\n");
  annonce.textContent = `Coût total initial : ${euros(b.coutTotal)}.`;
}
// Couleurs des lignes 4 et 5 (comme Stell’ Leasing)
const style = document.createElement("style");
style.textContent = ".legende li.legende__l4::before{border-color:var(--lien)} .legende li.legende__l5::before{border-color:var(--erreur)}";
document.head.appendChild(style);

function exemple() {
  remplirChamps(form, { horizon: "20" });
  biens.remplir([
    { nom: "Appartement à louer (fictif)", usage: "locatif", type: "residentiel", region: "wallonie", prix: "200000", droitsMode: regional ? "regional" : "manuel", habitationPropre: false, droitsManuel: regional ? "" : "25000", fraisNotaire: "3500", travaux: "10000", creditMontant: "160000", creditTaux: "3,5", creditAnnees: "20", loyerMensuel: "850", indexation: "2", vacance: "5", charges: "2200", hausseCharges: "2", reventePrix: "240000", reventeFrais: "3" },
  ]);
  recalculer();
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (ev) => ev.preventDefault());
document.getElementById("exemple").addEventListener("click", exemple);
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; biens.remplir([{}]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Immo", VERSION_MOTEUR);
exemple();

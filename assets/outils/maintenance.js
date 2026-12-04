// Stell’ A-cademy — « Stell’ Maintenance » : calendrier d'entretien des équipements. Rien n'est enregistré ni envoyé.
import { listeDynamique, chiffre, chiffres, tableau, brancherPDF, esc, euros, confirmerEffacement, enregistrerFichier } from "./commun/ui.js";
import { ics, csv } from "./commun/export.js";

const VERSION = "maintenance 1.0.0";
const FREQ = { "1": "Tous les mois", "3": "Tous les 3 mois", "6": "Tous les 6 mois", "12": "Tous les ans", "24": "Tous les 2 ans", "60": "Tous les 5 ans" };
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");
const iso = (d) => d.toISOString().slice(0, 10);
const jour = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const fr = (d) => d.toLocaleDateString("fr-BE", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const auj = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const plusMois = (d, n) => { const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)); const fin = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate(); r.setUTCDate(Math.min(d.getUTCDate(), fin)); return r; };
const nb = (x) => { const v = Number(String(x ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) && v >= 0 ? v : 0; };

const liste = listeDynamique({
  conteneur: document.getElementById("equipements"), boutonAjouter: document.getElementById("ajouter"),
  max: 30, min: 1, prefixeErreur: "err-eq", titre: (i) => `Équipement ${i + 1}`,
  champs: [
    { nom: "nom", libelle: "Équipement ou contrôle", type: "texte" },
    { nom: "freq", libelle: "Fréquence", type: "select", options: Object.entries(FREQ), defaut: "12" },
    { nom: "dernier", libelle: "Dernier entretien", type: "date" },
    { nom: "cout", libelle: "Coût par intervention", type: "nombre", suffixe: "€" },
    { nom: "presta", libelle: "Prestataire", type: "texte" },
  ],
  onChange: () => recalculer(),
});
const COURANTS = [
  { nom: "Extincteurs (contrôle)", freq: "12" }, { nom: "Chaudière (entretien)", freq: "12" }, { nom: "Climatisation (entretien)", freq: "12" },
  { nom: "Éclairage de secours (test)", freq: "6" }, { nom: "Installation électrique (contrôle)", freq: "60" }, { nom: "Trousse de secours (vérification)", freq: "6" },
  { nom: "Filtres de ventilation", freq: "6" }, { nom: "Nettoyage des vitres", freq: "3" },
];
function exemple() {
  const t = auj(); const d = (m) => iso(plusMois(t, -m));
  return [
    { nom: "Extincteurs (contrôle)", freq: "12", dernier: d(11), cout: "90", presta: "Société de sécurité" },
    { nom: "Chaudière (entretien)", freq: "12", dernier: d(13), cout: "160", presta: "Chauffagiste" },
    { nom: "Climatisation (entretien)", freq: "12", dernier: d(5), cout: "220", presta: "" },
    { nom: "Éclairage de secours (test)", freq: "6", dernier: d(4), cout: "0", presta: "En interne" },
    { nom: "Nettoyage des vitres", freq: "3", dernier: d(2), cout: "120", presta: "Société de nettoyage" },
  ];
}
let interventions = [];
function recalculer() {
  const t = auj(), fin = plusMois(t, 12);
  const eqs = liste.lire().map((e, i) => ({ ...e, nom: String(e.nom || "").trim().slice(0, 80) || `Équipement ${i + 1}`, f: Number(e.freq) || 12, d: jour(e.dernier), c: nb(e.cout), presta: String(e.presta || "").trim().slice(0, 60) })).filter((e, i) => liste.lire()[i].nom || e.d);
  if (!eqs.length) { res.innerHTML = '<p class="note">Ajoutez vos équipements pour créer votre calendrier d’entretien.</p>'; annonce.textContent = ""; return; }
  interventions = [];
  const retard = [], sansDate = [];
  for (const e of eqs) {
    if (!e.d) { sansDate.push(e); interventions.push({ e, date: t, aPlanifier: true }); continue; }
    let n = plusMois(e.d, e.f);
    if (n < t) { retard.push({ e, date: n }); interventions.push({ e, date: t, retard: true }); n = plusMois(t, e.f); }
    while (n <= fin) { interventions.push({ e, date: n }); n = plusMois(n, e.f); }
  }
  interventions.sort((a, b) => a.date - b.date);
  const budget = interventions.reduce((s, x) => s + x.e.c, 0);
  const h = [];
  h.push(chiffres([
    chiffre("Interventions sur 12 mois", String(interventions.length), `${eqs.length} équipements suivis`, "chiffre--principal"),
    chiffre("Budget d’entretien prévu", euros(budget), "sur les 12 prochains mois"),
    chiffre("En retard ou à planifier", String(retard.length + sansDate.length), retard.length ? "à programmer rapidement" : "tout est à jour"),
  ]));
  if (retard.length) h.push(`<p class="message message--alerte"><strong>En retard :</strong> ${retard.map((r) => `${esc(r.e.nom)} (prévu le ${esc(fr(r.date))})`).join(", ")}.</p>`);
  const parMois = {};
  for (const x of interventions) { const k = `${x.date.getUTCFullYear()}-${String(x.date.getUTCMonth()).padStart(2, "0")}`; (parMois[k] ||= []).push(x); }
  h.push(`<h3 class="resultats__titre">Votre calendrier d’entretien</h3>`);
  h.push(tableau(["Mois", "Intervention", "Prestataire", "Coût"], Object.keys(parMois).sort().flatMap((k) => parMois[k].map((x, j) => [j ? "" : `<strong>${MOIS[x.date.getUTCMonth()]} ${x.date.getUTCFullYear()}</strong>`, `${esc(x.e.nom)}${x.retard ? " <em>(en retard)</em>" : x.aPlanifier ? " <em>(date à fixer)</em>" : ""}`, esc(x.e.presta || "—"), x.e.c ? euros(x.e.c) : "—"])), { pied: ["Total", "", "", euros(budget)] }));
  h.push(`<div class="actions sans-impression"><label class="champ champ--court">Rappel <select id="rappel"><option value="7">7 jours avant</option><option value="14" selected>14 jours avant</option><option value="30">30 jours avant</option></select></label><button type="button" class="bouton bouton--trait" id="ics">Ajouter à mon agenda</button><button type="button" class="bouton bouton--trait" id="csv">Exporter vers Excel (CSV)</button></div><p class="note sans-impression" id="export-etat" role="status"></p>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Comment c’est calculé</summary><p>Prochaine intervention = dernier entretien + fréquence, répétée sur 12 mois. Une échéance dépassée est placée aujourd’hui, puis le rythme reprend.</p><p><strong>Important :</strong> les fréquences proposées sont indicatives. Les contrôles obligatoires (incendie, électricité, chauffage, ascenseurs…) varient selon la région, le type de bâtiment et votre activité : vérifiez-les auprès d’un organisme agréé, de votre assureur ou de votre propriétaire.</p><p class="note">Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `${interventions.length} interventions prévues, budget ${euros(budget)}.`;
  const etat = (x) => { document.getElementById("export-etat").textContent = x; };
  document.getElementById("ics").addEventListener("click", () => {
    const r = Number(document.getElementById("rappel").value);
    enregistrerFichier(`stell-maintenance-${iso(t)}.ics`, ics(interventions.map((x) => ({ date: iso(x.date), titre: `Entretien : ${x.e.nom}`, description: [x.e.presta, x.e.c ? euros(x.e.c) : ""].filter(Boolean).join(" · "), rappelJours: r })), "Stell’ Maintenance"), "text/calendar;charset=utf-8", etat);
  });
  document.getElementById("csv").addEventListener("click", () => {
    enregistrerFichier(`stell-maintenance-${iso(t)}.csv`, csv([["Date", "Intervention", "Prestataire", "Coût (€)", "Statut"], ...interventions.map((x) => [iso(x.date), x.e.nom, x.e.presta, x.e.c, x.retard ? "En retard" : x.aPlanifier ? "Date à fixer" : "Prévu"])]), "text/csv;charset=utf-8", etat);
  });
}
form.addEventListener("input", recalculer);
form.addEventListener("change", recalculer);
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("courants").addEventListener("click", () => {
  const actuels = liste.lire().filter((e) => e.nom || e.dernier);
  const noms = new Set(actuels.map((e) => e.nom));
  liste.remplir([...actuels, ...COURANTS.filter((c) => !noms.has(c.nom))].slice(0, 30)); recalculer();
});
document.getElementById("exemple").addEventListener("click", () => { liste.remplir(exemple()); recalculer(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; liste.remplir([]); recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Maintenance", VERSION);
liste.remplir(exemple());
recalculer();

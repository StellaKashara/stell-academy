// Stell’ A-cademy — moteur « Stell’ Calendar » (H4) : échéances administratives générales en Belgique.
// Information seulement : l'outil ne détermine pas les obligations d'une personne ou d'une entreprise.
// Chaque échéance porte sa source, sa date de vérification et son statut. Contenu à faire valider avant publication.

export const VERSION_MOTEUR = "calendar 1.0.0";
export const JURIDICTION = "BE";
export const FUSEAU = "Europe/Brussels";
/** Version du jeu d'échéances. Après « revueAvant », le calendrier est suspendu jusqu'à revérification. */
export const DONNEES = { version: "BE-2027.1", verifieLe: "2026-12-01", revueAvant: "2027-03-31", debut: "2026-12-01", fin: "2027-12-31" };

export const FORMULES = {
  "CA-01": { nom: "Sélection", formule: "Échéances affichées = échéances de la période ∩ profils choisis ∩ catégories choisies", explication: "Un filtre aide à s’y retrouver : il ne dit pas quelles obligations vous concernent." },
  "CA-02": { nom: "Statut d’une date", formule: "Confirmée (calendrier officiel) · Règle générale (calculée d’après la règle officielle) · En attente (pas encore publiée)", explication: "Une date « en attente » n’est jamais devinée : elle s’affichera quand l’administration l’aura publiée." },
  "CA-03": { nom: "Rappel", formule: "Rappel = date − n jours choisis", explication: "Le rappel est ajouté à votre agenda seulement si vous téléchargez le fichier calendrier." },
};

export const CATEGORIES = { tva: "TVA", social: "Cotisations sociales", impots: "Impôts sur les revenus", societe: "Société (comptes, cotisation)", employeur: "Employeur" };
export const PROFILS = {
  independant: "Indépendant (personne physique) ou dirigeant",
  societe: "Société",
  "tva-mensuel": "Assujetti TVA — déclarations mensuelles",
  "tva-trimestriel": "Assujetti TVA — déclarations trimestrielles",
  "tva-franchise": "Assujetti TVA — franchise des petites entreprises",
  employeur: "Employeur",
};
export const STATUTS = { confirme: "Confirmée", regle: "Règle générale", "en-attente": "En attente de publication" };

export const SOURCES = {
  tvaCal: { titre: "SPF Finances — Calendrier TVA", url: "https://finances.belgium.be/fr/entreprises/tva/calendrier-tva" },
  tvaPaiement: { titre: "SPF Finances — Payer la TVA", url: "https://finances.belgium.be/fr/entreprises/tva/paiement-remboursement/paiement" },
  vaIndep: { titre: "SPF Finances — Versements anticipés (indépendants)", url: "https://finances.belgium.be/fr/independants_professions_liberales/versements_anticipes" },
  vaSoc: { titre: "SPF Finances — Versements anticipés (sociétés)", url: "https://finances.belgium.be/fr/entreprises/impot_des_societes/versements_anticipes" },
  finprof: { titre: "SPF Finances — FinProf (précompte professionnel)", url: "https://finances.belgium.be/fr/E-services/FinProf" },
  inastiCotis: { titre: "INASTI — Et si je ne paie pas mes cotisations ?", url: "https://www.inasti.be/fr/faq/et-si-je-ne-paie-pas-mes-cotisations" },
  inastiSoc: { titre: "INASTI — Quand dois-je payer la cotisation à charge des sociétés ?", url: "https://www.inasti.be/fr/faq/quand-dois-je-payer-la-cotisation-charge-des-societes" },
  bnb: { titre: "Banque nationale — Quand déposer les comptes annuels ? (page en anglais)", url: "https://www.nbb.be/en/central-balance-sheet-office/preparation-and-filing/when-and-how-file/filing-deadline" },
  taxonweb: { titre: "SPF Finances — Tax-on-web", url: "https://finances.belgium.be/fr/E-services/Tax-on-web" },
};

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const de = (mois) => (/^[aeiouéèêâîôû]/i.test(mois) ? "d’" : "de ") + mois;
const iso = (a, m, j) => `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
const finDeMois = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
/** Dates jusqu'à cette limite : reprises du calendrier officiel publié (statut « confirmée »). */
const CONFIRME_JUSQUA = "2027-01-25";

function genererEcheances() {
  const L = [];
  const add = (e) => L.push({ juridiction: JURIDICTION, version: DONNEES.version, verifieLe: DONNEES.verifieLe, aVerifier: null, ...e });
  // TVA mensuelle : déclaration et paiement le 20 du mois suivant (échéances de décembre 2026 à décembre 2027).
  for (let k = 0; k < 13; k++) {
    const m = ((11 + k) % 12) + 1, a = 2026 + Math.floor((11 + k) / 12); // mois d'échéance
    const mp = m === 1 ? 12 : m - 1, ap = m === 1 ? a - 1 : a;
    const d = iso(a, m, 20);
    add({ id: `tva-m-${ap}-${mp}`, date: d, titre: `TVA : déclaration et paiement ${de(MOIS[mp - 1])} ${ap}`, categorie: "tva", profils: ["tva-mensuel"], source: "tvaCal",
      statut: d <= CONFIRME_JUSQUA ? "confirme" : "regle", detail: "Assujettis mensuels : au plus tard le 20 du mois suivant. Le relevé intracommunautaire éventuel a son propre calendrier." });
  }
  // TVA trimestrielle : le 25 du mois suivant le trimestre.
  [[2027, 1, 4, 2026], [2027, 4, 1, 2027], [2027, 7, 2, 2027], [2027, 10, 3, 2027]].forEach(([a, m, t, at]) => {
    const d = iso(a, m, 25);
    add({ id: `tva-t-${at}-${t}`, date: d, titre: `TVA : déclaration et paiement du ${t}${t === 1 ? "er" : "e"} trimestre ${at}`, categorie: "tva", profils: ["tva-trimestriel"], source: "tvaCal",
      statut: d <= CONFIRME_JUSQUA ? "confirme" : "regle", detail: "Assujettis trimestriels : au plus tard le 25 du mois suivant le trimestre." });
  });
  add({ id: "tva-listing-2026", date: "2027-03-31", titre: "TVA : listing annuel des clients assujettis (année 2026)", categorie: "tva", profils: ["tva-mensuel", "tva-trimestriel", "tva-franchise"], source: "tvaCal",
    statut: "regle", detail: "À déposer au plus tard le 31 mars pour l’année précédente, y compris un listing « néant » le cas échéant." });
  // Cotisations sociales provisoires : sur le compte de la caisse au plus tard le dernier jour du trimestre.
  [[2026, 12], [2027, 3], [2027, 6], [2027, 9], [2027, 12]].forEach(([a, m]) => {
    add({ id: `cotis-${a}-${m}`, date: iso(a, m, finDeMois(a, m)), titre: `Cotisations sociales provisoires du ${Math.ceil(m / 3)}${m <= 3 ? "er" : "e"} trimestre ${a}`, categorie: "social", profils: ["independant"], source: "inastiCotis",
      statut: "regle", detail: "Le paiement doit être sur le compte de la caisse d’assurances sociales au plus tard le dernier jour du trimestre ; sinon, une majoration s’applique." });
  });
  // Cotisation annuelle des sociétés : au plus tard le 31 décembre de l'année de cotisation (règle en vigueur depuis 2023).
  [2026, 2027].forEach((a) => add({ id: `cotis-soc-${a}`, date: iso(a, 12, 31), titre: `Cotisation annuelle des sociétés ${a}`, categorie: "societe", profils: ["societe"], source: "inastiSoc",
    statut: "regle", detail: "Au plus tard le 31 décembre de l’année de cotisation (délai particulier pour une société créée en octobre, novembre ou décembre)." }));
  // Versements anticipés indépendants, revenus 2026 (exercice d'imposition 2027) : dates publiées.
  add({ id: "va4-2026", date: "2026-12-21", titre: "Versement anticipé VA4 (revenus 2026)", categorie: "impots", profils: ["independant"], source: "vaIndep", statut: "confirme", detail: "Facultatif. Peut limiter la majoration d’impôt ou donner droit à une bonification selon les règles applicables." });
  add({ id: "va5-2026", date: "2027-02-22", titre: "Versement anticipé VA5 (revenus 2026)", categorie: "impots", profils: ["independant"], source: "vaIndep", statut: "confirme", detail: "Cinquième période, créée à partir des revenus 2026. Règles particulières : voir la source." });
  // Revenus 2027 : dates non publiées au 1er décembre 2026.
  [["va1-2027", "avril"], ["va2-2027", "juillet"], ["va3-2027", "octobre"], ["va4-2027", "décembre"]].forEach(([id, mois], k) => {
    add({ id, date: null, moisIndicatif: mois, annee: 2027, titre: `Versement anticipé VA${k + 1} (revenus 2027)`, categorie: "impots", profils: ["independant", "societe"], source: "vaIndep",
      statut: "en-attente", detail: "Les dates des versements anticipés pour les revenus 2027 ne sont pas encore publiées. Mois indiqué à titre de repère, d’après les années précédentes." });
  });
  // Déclarations d'impôt : dates fixées chaque année par le SPF Finances.
  add({ id: "ipp-2027", date: null, annee: 2027, titre: "Déclaration à l’impôt des personnes physiques (revenus 2026)", categorie: "impots", profils: ["independant"], source: "taxonweb", statut: "en-attente",
    detail: "Les dates de dépôt sont publiées chaque année par le SPF Finances. Elles diffèrent selon le mode de dépôt et l’intervention d’un mandataire." });
  add({ id: "isoc-2027", date: null, annee: 2027, titre: "Déclaration à l’impôt des sociétés (exercice d’imposition 2027)", categorie: "impots", profils: ["societe"], source: "vaSoc", statut: "en-attente",
    detail: "La date limite est publiée chaque année par le SPF Finances et dépend de la date de clôture de l’exercice." });
  // Comptes annuels (exercice clôturé le 31 décembre 2026).
  add({ id: "ag-2027", date: "2027-06-30", titre: "Assemblée générale : approbation des comptes 2026 (clôture au 31/12)", categorie: "societe", profils: ["societe"], source: "bnb", statut: "regle",
    detail: "Dans les six mois de la clôture de l’exercice. Pour une autre date de clôture, le délai se calcule à partir de celle-ci.", aVerifier: "Délai d’approbation selon la forme de société (Code des sociétés et des associations)." });
  add({ id: "bnb-2027", date: "2027-07-31", titre: "Dépôt des comptes annuels 2026 à la Banque nationale (clôture au 31/12)", categorie: "societe", profils: ["societe"], source: "bnb", statut: "regle",
    detail: "Dans les 30 jours de l’approbation et au plus tard sept mois après la clôture de l’exercice." });
  // Précompte professionnel (employeurs) : le 15 du mois suivant (mensuel).
  for (let k = 0; k < 13; k++) {
    const m = ((11 + k) % 12) + 1, a = 2026 + Math.floor((11 + k) / 12);
    if (iso(a, m, 15) < DONNEES.debut) continue;
    const mp = m === 1 ? 12 : m - 1, ap = m === 1 ? a - 1 : a;
    add({ id: `pp-${ap}-${mp}`, date: iso(a, m, 15), titre: `Précompte professionnel ${de(MOIS[mp - 1])} ${ap} (régime mensuel)`, categorie: "employeur", profils: ["employeur"], source: "finprof", statut: "regle",
      detail: "Déclaration et paiement au plus tard le 15 du mois suivant ; régime trimestriel possible sous un seuil. Souvent pris en charge par le secrétariat social.",
      aVerifier: "Échéance du 15 et seuil du régime trimestriel pour 2027." });
  }
  return L.sort((x, y) => (x.date || "9999") < (y.date || "9999") ? -1 : (x.date || "9999") > (y.date || "9999") ? 1 : x.titre.localeCompare(y.titre));
}

export const ECHEANCES = genererEcheances();

/** Jour de la semaine (0 = dimanche) d'une date ISO, sans dépendre du fuseau de l'appareil. */
export function jourSemaine(d) { return new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay(); }

/**
 * filtres : { profils:[], categories:[], depuis:'AAAA-MM-JJ', jusqua:'AAAA-MM-JJ', inclurePassees:bool, inclureEnAttente:bool }
 * aujourdhui : 'AAAA-MM-JJ' (date de l'appareil, convertie par l'interface au fuseau Europe/Brussels).
 */
export function selectionner(filtres = {}, aujourdhui) {
  const erreurs = [];
  const okDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (!okDate(aujourdhui)) erreurs.push({ champ: "aujourdhui", message: "Date du jour invalide." });
  const profils = (filtres.profils || []).filter((p) => PROFILS[p]);
  const categories = (filtres.categories && filtres.categories.length ? filtres.categories : Object.keys(CATEGORIES)).filter((c) => CATEGORIES[c]);
  if (!profils.length) erreurs.push({ champ: "profils", message: "Choisissez au moins un profil." });
  if (!categories.length) erreurs.push({ champ: "categories", message: "Choisissez au moins une catégorie." });
  const depuis = filtres.depuis || DONNEES.debut, jusqua = filtres.jusqua || DONNEES.fin;
  if (!okDate(depuis) || !okDate(jusqua) || depuis > jusqua) erreurs.push({ champ: "periode", message: "Période invalide." });
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  // Suspension : données dont la date de revue est dépassée → aucune date affichée (règle « expirée bloquée »).
  if (aujourdhui > DONNEES.revueAvant) {
    return { ok: true, engineVersion: VERSION_MOTEUR, suspendu: true,
      output: { echeances: [], enAttente: [], passees: 0, parMois: [] },
      assumptions: [], formulaIds: ["CA-02"],
      warnings: [`Calendrier suspendu : ses dates n’ont pas été revérifiées depuis le ${DONNEES.verifieLe.split("-").reverse().join("/")}. Consultez les sources officielles.`], etapes: [] };
  }
  const garde = ECHEANCES.filter((e) => e.profils.some((p) => profils.includes(p)) && categories.includes(e.categorie));
  const datees = garde.filter((e) => e.date && e.date >= depuis && e.date <= jusqua);
  const passees = datees.filter((e) => e.date < aujourdhui);
  const visibles = (filtres.inclurePassees ? datees : datees.filter((e) => e.date >= aujourdhui)).map((e) => ({
    ...e, passee: e.date < aujourdhui, weekEnd: [0, 6].includes(jourSemaine(e.date)), sourceInfo: SOURCES[e.source],
  }));
  const enAttente = filtres.inclureEnAttente === false ? [] : garde.filter((e) => !e.date).map((e) => ({ ...e, sourceInfo: SOURCES[e.source] }));
  const parMois = [];
  for (const e of visibles) {
    const k = e.date.slice(0, 7);
    let g = parMois.find((x) => x.mois === k);
    if (!g) parMois.push((g = { mois: k, libelle: `${MOIS[+k.slice(5) - 1]} ${k.slice(0, 4)}`, echeances: [] }));
    g.echeances.push(e);
  }
  const warnings = [];
  if (visibles.some((e) => e.weekEnd)) warnings.push("Certaines dates tombent un week-end : la date limite effective peut différer. Vérifiez-la sur le calendrier officiel.");
  if (enAttente.length) warnings.push(`${enAttente.length} échéance${enAttente.length > 1 ? "s ne sont" : " n’est"} pas encore publiée${enAttente.length > 1 ? "s" : ""} : aucune date n’est devinée.`);
  return {
    ok: true, engineVersion: VERSION_MOTEUR, suspendu: false,
    output: { echeances: visibles, enAttente, passees: passees.length, parMois, profils, categories, depuis, jusqua },
    assumptions: [
      "Échéances générales en Belgique : elles ne disent pas lesquelles vous concernent ni si elles s’appliquent à votre situation.",
      "Les dates sont des jours calendaires (fuseau Europe/Brussels), sans report automatique en cas de week-end ou de jour férié.",
      "Comptes annuels et assemblée générale : exercice clôturé le 31 décembre.",
      `Jeu d’échéances ${DONNEES.version}, vérifié le ${DONNEES.verifieLe.split("-").reverse().join("/")}.`,
    ],
    formulaIds: ["CA-01", "CA-02"], warnings, etapes: [],
  };
}

/** Événements pour le fichier calendrier, avec le rappel choisi (null = aucun). */
export function versEvenements(echeances, rappelJours = null) {
  return echeances.filter((e) => e.date).map((e) => ({
    date: e.date, titre: `${e.titre} (Stell’ Calendar)`, rappelJours: Number.isInteger(rappelJours) ? rappelJours : undefined,
    description: `${e.detail} Statut : ${STATUTS[e.statut]}. Source : ${SOURCES[e.source].url} (vérifié le ${e.verifieLe}). Information générale, à confirmer pour votre situation.`,
  }));
}

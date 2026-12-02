// Stell’ A-cademy — Permis de conduire : sélection des questions (cahier des charges F2, F4).
// Série adaptative : 40 % notions faibles, 25 % erreurs précédentes, 20 % nouvelles questions,
// 15 % révision des acquis. Catégories exclusives, dans cet ordre de priorité. Pondérations configurables.
// Les questions reçues ici doivent DÉJÀ être filtrées (région, catégorie, langue validée, date, statut) :
// voir questionsApplicables() dans validation.js.

export const VERSION_MOTEUR = "permis-adaptatif 1.0.0";
export const POIDS = { faibles: 0.4, erreurs: 0.25, nouvelles: 0.2, revision: 0.15 };
const ORDRE = ["faibles", "erreurs", "nouvelles", "revision"];

/** Répartit exactement n places selon des poids (méthode des plus forts restes). */
export function plusFortsRestes(n, poids) {
  const cles = Object.keys(poids).filter((k) => poids[k] > 0);
  const total = cles.reduce((s, k) => s + poids[k], 0);
  const res = Object.fromEntries(Object.keys(poids).map((k) => [k, 0]));
  if (n <= 0 || total <= 0) return res;
  const exacts = cles.map((k) => [k, (n * poids[k]) / total]);
  for (const [k, x] of exacts) res[k] = Math.floor(x);
  let reste = n - cles.reduce((s, k) => s + res[k], 0);
  // Plus grands restes d'abord ; à égalité, l'ordre de priorité décide (déterministe).
  const tri = exacts.map(([k, x]) => [k, x - Math.floor(x)]).sort((a, b) => b[1] - a[1] || cles.indexOf(a[0]) - cles.indexOf(b[0]));
  for (let i = 0; reste > 0; i = (i + 1) % tri.length, reste--) res[tri[i][0]] += 1;
  return res;
}

function melanger(liste, rng) {
  const t = [...liste];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

/** Tirage équilibré entre chapitres (un chapitre après l'autre), sans doublon ni variante proche. */
function tirerEquilibre(candidats, n, dejaPris, groupesPris, rng) {
  const parChapitre = new Map();
  for (const q of melanger(candidats, rng)) {
    if (!parChapitre.has(q.chapter)) parChapitre.set(q.chapter, []);
    parChapitre.get(q.chapter).push(q);
  }
  const chapitres = melanger([...parChapitre.keys()], rng);
  const choisis = [];
  let progres = true;
  while (choisis.length < n && progres) {
    progres = false;
    for (const c of chapitres) {
      if (choisis.length >= n) break;
      const file = parChapitre.get(c);
      while (file.length) {
        const q = file.shift();
        const groupe = q.variantGroup || q.id;
        if (dejaPris.has(q.id) || groupesPris.has(groupe)) continue;
        dejaPris.add(q.id);
        groupesPris.add(groupe);
        choisis.push(q);
        progres = true;
        break;
      }
    }
  }
  return choisis;
}

/** Catégorie exclusive d'une question selon l'historique (ordre de priorité F4). */
export function categorie(q, h) {
  if (h.notionsFaibles?.has(q.topic)) return "faibles";
  if (h.erreurs?.has(q.id)) return "erreurs";
  if (!h.vues?.has(q.id)) return "nouvelles";
  return "revision";
}

/**
 * Série adaptative de N questions.
 * @param {object[]} questions  questions applicables
 * @param {number} N
 * @param {{ notionsFaibles?:Set<string>, erreurs?:Set<string>, vues?:Set<string> }} historique
 * @param {{ poids?:object, rng?:()=>number }} options
 */
export function serieAdaptative(questions, N, historique = {}, { poids = POIDS, rng = Math.random } = {}) {
  const groupes = Object.fromEntries(ORDRE.map((k) => [k, []]));
  for (const q of questions) groupes[categorie(q, historique)].push(q);

  // Places par catégorie, puis redistribution des places impossibles entre catégories encore pourvues.
  const prises = new Set();
  const groupesPris = new Set();
  const choix = Object.fromEntries(ORDRE.map((k) => [k, []]));
  let restant = N;
  let eligibles = { ...poids };
  for (let tour = 0; tour < ORDRE.length && restant > 0; tour++) {
    const actifs = Object.fromEntries(ORDRE.map((k) => [k, groupes[k].some((q) => !prises.has(q.id) && !groupesPris.has(q.variantGroup || q.id)) ? eligibles[k] || 0 : 0]));
    if (Object.values(actifs).every((x) => x <= 0)) break;
    const quotas = plusFortsRestes(restant, actifs);
    for (const k of ORDRE) {
      if (!quotas[k]) continue;
      const tires = tirerEquilibre(groupes[k], quotas[k], prises, groupesPris, rng);
      choix[k].push(...tires);
      restant -= tires.length;
      if (tires.length < quotas[k]) eligibles = { ...eligibles, [k]: 0 }; // stock épuisé
    }
  }
  const serie = melanger(ORDRE.flatMap((k) => choix[k]), rng);
  const warnings = serie.length < N
    ? [`Seulement ${serie.length} question(s) disponible(s) : la série est plus courte (aucune question n'est inventée ni répétée).`]
    : [];
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { questions: serie, repartition: Object.fromEntries(ORDRE.map((k) => [k, choix[k].length])) },
    warnings,
    formulaIds: ["F4"],
  };
}

/** Série simple (par chapitre, notion, difficulté, aléatoire, express…) : filtre puis tirage équilibré. */
export function serieSimple(questions, N, filtre = () => true, { rng = Math.random } = {}) {
  const candidats = questions.filter(filtre);
  const serie = melanger(tirerEquilibre(candidats, N, new Set(), new Set(), rng), rng);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { questions: serie },
    warnings: serie.length < N ? [`Seulement ${serie.length} question(s) disponible(s) pour ce choix : la série est plus courte.`] : [],
  };
}

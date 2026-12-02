// Stell’ A-cademy — Permis de conduire : contrôle des questions avant publication.
// Cahier des charges E5 (données obligatoires), E7 et M4 (processus de validation), M7 (dates d'effet).
// Règle d'or : une question n'apparaît sur le site que si TOUT est complet et validé par un humain.
// Ce module est pur (sans accès au DOM ni au réseau) : il est utilisé par les tests et par l'interface.

import { controleScene } from "./scenes.js";

export const VERSION_MOTEUR = "permis-validation 1.1.0";

/** Étapes du processus (M4). Seul « published » est visible par les élèves. */
export const STATUTS = ["draft", "technical_check", "review", "approved", "published", "suspended", "archived"];

export const TYPES_V1 = ["single_choice", "multiple_choice", "true_false"]; // E3 : QCM en V1 (illustrés ou non)
export const GRAVITES = ["ordinary", "aggravated", "pending_review"];

/** Champs E5 qui doivent exister (éventuellement à null quand ils ne s'appliquent pas). */
export const CHAMPS_OBLIGATOIRES = [
  "id", "version", "country", "regions", "licenseCategory", "chapter", "subchapter", "topic",
  "language", "type", "question", "options", "explanation", "tip", "difficulty", "severity",
  "scoring", "illustration", "video", "sources", "effectiveFrom", "effectiveUntil", "verifiedOn",
  "validator", "validation", "status", "stats", "variantGroup",
];

const texte = (x) => typeof x === "string" && x.trim() !== "";
const dateISO = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

/**
 * Contrôle technique d'une question (structure et cohérence), quel que soit son statut.
 * @returns {string[]} liste des problèmes (vide si la structure est correcte)
 */
export function controleTechnique(q) {
  const p = [];
  if (!q || typeof q !== "object") return ["question absente"];
  for (const c of CHAMPS_OBLIGATOIRES) if (!(c in q)) p.push(`champ manquant : ${c} (mettre null s'il ne s'applique pas)`);
  if (!texte(q.id) || !/^[A-Z]{2,3}-[A-Z0-9]+-[A-Z0-9-]+-\d{6}$/.test(q.id)) p.push("identifiant invalide (ex. BEL-B-SIGNAL-000001)");
  if (!Number.isInteger(q.version) || q.version < 1) p.push("version invalide");
  if (!Array.isArray(q.regions) || q.regions.length === 0) p.push("au moins une région");
  if (!TYPES_V1.includes(q.type)) p.push(`type non pris en charge en V1 : ${q.type}`);
  if (!texte(q.question)) p.push("énoncé vide");
  if (!Number.isInteger(q.difficulty) || q.difficulty < 1 || q.difficulty > 5) p.push("difficulté entre 1 et 5");
  if (!GRAVITES.includes(q.severity)) p.push("gravité inconnue");
  if (!STATUTS.includes(q.status)) p.push("statut inconnu");
  const opts = Array.isArray(q.options) ? q.options : [];
  if (opts.length < 2) p.push("au moins deux réponses proposées");
  const ids = new Set();
  for (const o of opts) {
    if (!texte(o.id) || ids.has(o.id)) p.push("identifiant de réponse manquant ou en double");
    ids.add(o.id);
    if (!texte(o.text)) p.push(`réponse ${o.id} sans texte`);
    if (typeof o.isCorrect !== "boolean") p.push(`réponse ${o.id} : isCorrect doit valoir true ou false`);
  }
  const bonnes = opts.filter((o) => o.isCorrect === true).length;
  if ((q.type === "single_choice" || q.type === "true_false") && bonnes !== 1) p.push("exactement une bonne réponse attendue");
  if (q.type === "multiple_choice" && bonnes < 1) p.push("au moins une bonne réponse attendue");
  if (q.type === "true_false" && opts.length !== 2) p.push("vrai/faux : deux réponses exactement");
  if (q.illustration !== null && q.illustration !== undefined) for (const x of controleScene(q.illustration)) p.push(`illustration : ${x}`);
  if (q.effectiveFrom !== null && !dateISO(q.effectiveFrom)) p.push("date d'effet invalide");
  if (q.effectiveUntil !== null && !dateISO(q.effectiveUntil)) p.push("date de fin invalide");
  if (q.effectiveFrom && q.effectiveUntil && q.effectiveUntil <= q.effectiveFrom) p.push("date de fin avant la date d'effet");
  return p;
}

/**
 * Peut-on publier cette question ? (E5, E7, M4) — indépendant de la date du jour.
 * @returns {{ ok:boolean, raisons:string[] }}
 */
export function publiable(q) {
  const raisons = controleTechnique(q);
  if (!q || typeof q !== "object") return { ok: false, raisons };
  if (q.demo === true) raisons.push("question de démonstration : jamais publiée");
  if (q.status !== "published") raisons.push(`statut « ${q.status} » : non publié`);
  if (!Array.isArray(q.sources) || q.sources.length === 0) raisons.push("source officielle manquante (bloque la publication)");
  else for (const s of q.sources) if (!texte(s.reference) || !dateISO(s.consulteLe)) raisons.push("source incomplète (référence et date de consultation)");
  const v = q.validation || {};
  if (v.pedagogical !== true) raisons.push("validation pédagogique manquante");
  if (v.regulatory !== true) raisons.push("validation réglementaire manquante");
  if (v.linguistic !== true) raisons.push("validation linguistique manquante");
  if (!texte(q.validator)) raisons.push("validateur non indiqué");
  if (!dateISO(q.verifiedOn)) raisons.push("date de vérification manquante");
  if (!dateISO(q.effectiveFrom)) raisons.push("date d'effet manquante");
  if (q.severity === "pending_review") raisons.push("gravité encore « à vérifier »");
  if (!texte(q.explanation)) raisons.push("explication principale manquante");
  for (const o of q.options || []) if (!texte(o.explanation)) raisons.push(`explication manquante pour la réponse ${o.id}`);
  return { ok: raisons.length === 0, raisons };
}

/**
 * Filtre région / catégorie / langue / période (M7 : jamais de mélange règles actuelles / futures).
 * effectiveFrom null = pas de date de début ; effectiveUntil exclusif.
 */
export function dansPeriode(questions, { aujourdhui, region, categorie = "B", langue = "fr-BE" }) {
  return questions.filter((q) => q.regions.includes(region)
    && q.licenseCategory === categorie
    && q.language === langue
    && (q.effectiveFrom === null || q.effectiveFrom <= aujourdhui)
    && (q.effectiveUntil === null || aujourdhui < q.effectiveUntil));
}

/**
 * Questions utilisables aujourd'hui sur le site (P10 : non validées, obsolètes et autres régions exclues).
 * @param {object[]} questions
 * @param {{ aujourdhui:string, region:string, categorie?:string, langue?:string }} f
 */
export function questionsApplicables(questions, f) {
  return dansPeriode(questions.filter((q) => publiable(q).ok), f);
}

/** Correction d'une réponse (E6). reponse : id ou tableau d'ids ; null = question ignorée. */
export function corriger(q, reponse) {
  const attendues = q.options.filter((o) => o.isCorrect).map((o) => o.id).sort();
  if (reponse === null || reponse === undefined || (Array.isArray(reponse) && reponse.length === 0)) {
    return { etat: "ignoree", attendues };
  }
  const donnees = (Array.isArray(reponse) ? [...reponse] : [reponse]).sort();
  const juste = donnees.length === attendues.length && donnees.every((x, i) => x === attendues[i]);
  return { etat: juste ? "correcte" : "incorrecte", attendues, donnees };
}

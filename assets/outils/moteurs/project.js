// Stell’ A-cademy — moteur « Stell’ Project » (H10) : tâches, dépendances, jalons, Gantt, budget non comptable.
export const VERSION_MOTEUR = "project 1.0.0";
export const MAX_TACHES = 60;
export const STATUTS = { afaire: "À faire", encours: "En cours", termine: "Terminé" };
export const PRIORITES = { haute: "Haute", normale: "Normale", basse: "Basse" };

export const FORMULES = {
  "PJ-01": { nom: "Progression", formule: "Progression = tâches terminées ÷ tâches (jalons compris)", explication: "Chaque tâche compte pour une part égale." },
  "PJ-02": { nom: "Écart budgétaire", formule: "Écart = réalisé − prévu", explication: "Suivi manuel, non comptable : positif = dépassement." },
  "PJ-03": { nom: "Dépendances", formule: "Une tâche commence après la fin de chacune des tâches dont elle dépend ; aucune boucle permise", explication: "Une boucle (A attend B qui attend A) rend le planning impossible : elle est refusée." },
};

const date = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s : null);
const jours = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const ok = (x) => typeof x === "number" && Number.isFinite(x);

/** Renvoie un cycle (liste d'indices) ou null. deps : tableau d'indices pour chaque tâche. */
export function trouverCycle(deps) {
  const etat = deps.map(() => 0); // 0 non visité, 1 en cours, 2 fini
  const pile = [];
  let cycle = null;
  const visiter = (i) => {
    if (cycle) return;
    etat[i] = 1; pile.push(i);
    for (const j of deps[i] || []) {
      if (j < 0 || j >= deps.length) continue;
      if (etat[j] === 1) { cycle = pile.slice(pile.indexOf(j)).concat(j); return; }
      if (etat[j] === 0) visiter(j);
      if (cycle) return;
    }
    pile.pop(); etat[i] = 2;
  };
  for (let i = 0; i < deps.length && !cycle; i++) if (etat[i] === 0) visiter(i);
  return cycle;
}

/** Lit « 1, 3 » → [0, 2] (numéros de tâches affichés à partir de 1). */
export function lireDependances(texte) {
  return [...new Set(String(texte || "").split(/[,;\s]+/).filter(Boolean).map((x) => Number(x) - 1))];
}

/**
 * taches : [{ nom, debut, fin, jalon, statut, priorite, etiquette, deps:[indices], budgetPrevu, budgetReel, tempsEstime, tempsPasse }]
 */
export function analyser(taches, aujourdhui) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (taches.length > MAX_TACHES) err("taches", `Maximum ${MAX_TACHES} tâches.`);
  taches.forEach((t, i) => {
    if (!String(t.nom || "").trim()) err(`taches.${i}.nom`, "Donnez un nom à la tâche.");
    if (t.debut && !date(t.debut)) err(`taches.${i}.debut`, "Date invalide.");
    if (t.fin && !date(t.fin)) err(`taches.${i}.fin`, "Date invalide.");
    if (date(t.debut) && date(t.fin) && t.fin < t.debut) err(`taches.${i}.fin`, "La fin est avant le début.");
    (t.deps || []).forEach((j) => { if (!Number.isInteger(j) || j < 0 || j >= taches.length) err(`taches.${i}.deps`, `Tâche n° ${j + 1} inexistante.`); else if (j === i) err(`taches.${i}.deps`, "Une tâche ne peut pas dépendre d’elle-même."); });
    for (const k of ["budgetPrevu", "budgetReel", "tempsEstime", "tempsPasse"]) if (t[k] != null && (!ok(t[k]) || t[k] < 0)) err(`taches.${i}.${k}`, "Nombre positif (0 accepté).");
  });
  if (!erreurs.length) {
    const c = trouverCycle(taches.map((t) => t.deps || []));
    if (c) err("taches", `Dépendances en boucle : ${c.map((i) => `n° ${i + 1}`).join(" → ")}. Retirez une dépendance.`);
  }
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };

  const incoherences = [];
  taches.forEach((t, i) => (t.deps || []).forEach((j) => {
    const fin = date(taches[j].fin) || date(taches[j].debut);
    const debut = date(t.debut) || date(t.fin);
    if (fin && debut && debut < fin) incoherences.push(`« ${t.nom} » commence avant la fin de « ${taches[j].nom} », dont elle dépend.`);
  }));
  const datees = taches.map((t, i) => ({ i, debut: date(t.debut) || date(t.fin), fin: date(t.fin) || date(t.debut) })).filter((x) => x.debut);
  const debut = datees.length ? datees.reduce((m, x) => (x.debut < m ? x.debut : m), datees[0].debut) : null;
  const fin = datees.length ? datees.reduce((m, x) => (x.fin > m ? x.fin : m), datees[0].fin) : null;
  const faites = taches.filter((t) => t.statut === "termine").length;
  const somme = (k) => taches.reduce((s, t) => s + (ok(t[k]) ? t[k] : 0), 0);
  const prevu = somme("budgetPrevu"), reel = somme("budgetReel");
  const enRetard = aujourdhui ? taches.filter((t) => t.statut !== "termine" && date(t.fin) && t.fin < aujourdhui).map((t) => t.nom) : [];
  const warnings = [...incoherences];
  if (enRetard.length) warnings.push(`En retard : ${enRetard.join(", ")}.`);
  if (reel > prevu && prevu > 0) warnings.push("Le budget réalisé dépasse le budget prévu.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: {
      total: taches.length, faites, progression: taches.length ? faites / taches.length : null,
      parStatut: Object.fromEntries(Object.keys(STATUTS).map((s) => [s, taches.map((t, i) => ({ ...t, numero: i + 1 })).filter((t) => (t.statut || "afaire") === s)])),
      jalons: taches.filter((t) => t.jalon).map((t) => ({ nom: t.nom, date: date(t.fin) || date(t.debut), atteint: t.statut === "termine" })),
      gantt: debut ? { debut, fin, duree: jours(debut, fin) + 1, barres: datees.map((x) => ({ numero: x.i + 1, nom: taches[x.i].nom, decalage: jours(debut, x.debut), duree: jours(x.debut, x.fin) + 1, jalon: !!taches[x.i].jalon, statut: taches[x.i].statut || "afaire" })) } : null,
      budget: { prevu, reel, ecart: reel - prevu }, temps: { estime: somme("tempsEstime"), passe: somme("tempsPasse") }, enRetard,
    },
    warnings, formulaIds: ["PJ-01", "PJ-02", "PJ-03"],
  };
}

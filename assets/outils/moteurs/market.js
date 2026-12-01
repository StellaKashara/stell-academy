// Stell’ A-cademy — moteur « Stell’ Market » (H11) : préparation d'étude de marché et statistiques descriptives.
// Aucune donnée de marché n'est inventée : les chiffres sont ceux que l'utilisateur a collectés.
export const VERSION_MOTEUR = "market 1.0.0";

export const FORMULES = {
  "MK-01": { nom: "Fréquence", formule: "Fréquence = effectif ÷ total des répondants", explication: "Exemple : 20 réponses sur 50 → 40 %. Zéro répondant : non calculable." },
  "MK-02": { nom: "Moyenne pondérée", formule: "Moyenne = Σ valeur × effectif ÷ total", explication: "Pour une question chiffrée (note, prix acceptable…)." },
  "MK-03": { nom: "Marge d’erreur indicative", formule: "± 1,96 × √(p(1 − p) ÷ n)", explication: "Ordre de grandeur pour un échantillon aléatoire ; un sondage auprès de proches n’est pas représentatif." },
};

export const TYPES_QUESTIONS = { choix: "Choix unique", multiple: "Choix multiples", echelle: "Échelle de 1 à 5", nombre: "Nombre", ouverte: "Réponse libre" };

export const SOURCES = [
  ["Statbel — office belge de statistique", "https://statbel.fgov.be/fr", "Population, ménages, entreprises, prix, emploi en Belgique."],
  ["SPF Économie — chiffres et analyses", "https://economie.fgov.be/fr", "Données sur les entreprises, les secteurs et la consommation."],
  ["Banque nationale de Belgique — statistiques", "https://www.nbb.be/fr/statistiques", "Conjoncture, consommation, crédit, comptes nationaux."],
  ["IBSA — Institut bruxellois de statistique et d’analyse", "https://ibsa.brussels/", "Chiffres de la Région de Bruxelles-Capitale."],
  ["IWEPS — Institut wallon de l’évaluation, de la prospective et de la statistique", "https://www.iweps.be/", "Chiffres de la Wallonie."],
  ["Statistiek Vlaanderen", "https://www.vlaanderen.be/statistiek-vlaanderen", "Chiffres de la Flandre (en néerlandais)."],
  ["Eurostat", "https://ec.europa.eu/eurostat/fr/", "Statistiques européennes comparables entre pays."],
  ["Insee (France)", "https://www.insee.fr/fr/accueil", "Statistiques françaises, utiles pour un marché transfrontalier."],
];

/** Fréquences d'une question à choix : reponses [{ libelle, effectif }], total facultatif (sinon somme). */
export function frequences(reponses, totalRepondants) {
  const ok = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;
  const r = reponses.filter((x) => String(x.libelle || "").trim() || x.effectif);
  if (r.some((x) => !ok(x.effectif))) return { ok: false, message: "Effectifs positifs uniquement." };
  const somme = r.reduce((s, x) => s + x.effectif, 0);
  const total = totalRepondants ?? somme;
  if (!(total > 0)) return { ok: false, message: "Zéro répondant : non calculable." };
  if (totalRepondants != null && somme > totalRepondants) return { ok: false, message: "La somme des effectifs dépasse le nombre de répondants (si plusieurs choix sont possibles, c’est normal : indiquez « choix multiples »)." , multiple: true };
  return { ok: true, total, lignes: r.map((x) => ({ libelle: x.libelle, effectif: x.effectif, part: x.effectif / total, marge: 1.96 * Math.sqrt(((x.effectif / total) * (1 - x.effectif / total)) / total) })) };
}

/** Moyenne pondérée : valeurs [{ valeur, effectif }]. */
export function moyennePonderee(valeurs) {
  const v = valeurs.filter((x) => Number.isFinite(x.valeur) && Number.isFinite(x.effectif) && x.effectif > 0);
  const total = v.reduce((s, x) => s + x.effectif, 0);
  if (!total) return null;
  const moyenne = v.reduce((s, x) => s + x.valeur * x.effectif, 0) / total;
  const variance = v.reduce((s, x) => s + x.effectif * (x.valeur - moyenne) ** 2, 0) / total;
  return { moyenne, total, ecartType: Math.sqrt(variance), min: Math.min(...v.map((x) => x.valeur)), max: Math.max(...v.map((x) => x.valeur)) };
}

/** Questionnaire en texte simple (à copier dans un outil d'enquête ou à imprimer). */
export function questionnaireTexte(titre, intro, questions) {
  const L = [titre || "Questionnaire", ""];
  if (intro) L.push(intro, "");
  questions.filter((q) => String(q.texte || "").trim()).forEach((q, i) => {
    L.push(`${i + 1}. ${q.texte.trim()}${q.type === "multiple" ? " (plusieurs réponses possibles)" : ""}`);
    if (q.type === "choix" || q.type === "multiple") String(q.options || "").split(/[;\n]/).map((o) => o.trim()).filter(Boolean).forEach((o) => L.push(`   ☐ ${o}`));
    else if (q.type === "echelle") L.push("   1 ☐   2 ☐   3 ☐   4 ☐   5 ☐");
    else L.push("   ………………………………………………");
    L.push("");
  });
  L.push("Merci pour votre participation. Vos réponses sont anonymes.");
  return L.join("\n");
}

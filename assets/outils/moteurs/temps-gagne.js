// Stell’ A-cademy — moteur « Stell’ Temps gagné » : temps et valeur libérés en automatisant ou simplifiant des tâches répétitives.
// Module pur : aucune dépendance, aucun envoi.

export const VERSION_MOTEUR = "temps-gagne 1.0.0";
export const MAX_TACHES = 12;
export const FREQUENCES = { jour: ["par jour travaillé", 5], semaine: ["par semaine", 1], mois: ["par mois", 12 / 52] };
export const NIVEAUX = { simplifier: ["Simplifier (−30 %)", 0.3], semi: ["Semi-automatiser (−60 %)", 0.6], auto: ["Automatiser (−90 %)", 0.9] };

export const FORMULES = {
  "TG-01": { nom: "Temps actuel par an", formule: "minutes × fois × fréquence hebdomadaire × semaines ÷ 60", explication: "Une tâche « par jour » compte 5 jours par semaine ; « par mois » compte 12 ÷ 52 fois par semaine." },
  "TG-02": { nom: "Temps gagné par an", formule: "temps actuel × taux de gain", explication: "Taux indicatif : 30 % en simplifiant, 60 % en semi-automatisant, 90 % en automatisant." },
  "TG-03": { nom: "Valeur du temps gagné", formule: "heures gagnées × coût horaire − coût des outils sur 12 mois", explication: "Le coût horaire est celui que vous indiquez : votre tarif, votre coût salarial ou la valeur que vous donnez à votre temps." },
};

const nb = (x) => (typeof x === "number" ? x : Number(String(x ?? "").replace(/\s/g, "").replace(",", ".")));

/**
 * @param {{ coutHoraire, semaines, coutOutils, taches: [{ nom, frequence, fois, minutes, niveau }] }} e
 */
export function calculer(e) {
  const erreurs = [];
  const coutHoraire = nb(e.coutHoraire), semaines = nb(e.semaines), coutOutils = e.coutOutils === "" || e.coutOutils == null ? 0 : nb(e.coutOutils);
  if (!(coutHoraire >= 0 && coutHoraire <= 1000)) erreurs.push({ champ: "coutHoraire", message: "Indiquez un coût horaire entre 0 et 1 000 €." });
  if (!(semaines >= 1 && semaines <= 52)) erreurs.push({ champ: "semaines", message: "Indiquez entre 1 et 52 semaines." });
  if (!(coutOutils >= 0 && coutOutils <= 10000)) erreurs.push({ champ: "coutOutils", message: "Indiquez un coût mensuel entre 0 et 10 000 €." });
  const taches = [];
  (e.taches || []).slice(0, MAX_TACHES).forEach((t, i) => {
    const vide = !String(t.nom || "").trim() && !String(t.minutes || "").trim() && !String(t.fois || "").trim();
    if (vide) return;
    const fois = nb(t.fois), minutes = nb(t.minutes);
    if (!(fois > 0 && fois <= 500)) erreurs.push({ champ: `taches.${i}.fois`, message: "Entre 1 et 500." });
    if (!(minutes > 0 && minutes <= 600)) erreurs.push({ champ: `taches.${i}.minutes`, message: "Entre 1 et 600 minutes." });
    const freq = FREQUENCES[t.frequence] ? t.frequence : "semaine";
    const niv = NIVEAUX[t.niveau] ? t.niveau : "semi";
    taches.push({ i, nom: String(t.nom || `Tâche ${i + 1}`).trim().slice(0, 80) || `Tâche ${i + 1}`, frequence: freq, niveau: niv, fois, minutes });
  });
  if (!taches.length) erreurs.push({ champ: "taches", message: "Ajoutez au moins une tâche avec sa durée." });
  if (erreurs.length) return { ok: false, erreurs };
  const lignes = taches.map((t) => {
    const heuresAn = (t.minutes * t.fois * FREQUENCES[t.frequence][1] * semaines) / 60;
    const gain = heuresAn * NIVEAUX[t.niveau][1];
    return { ...t, heuresAn, gainHeures: gain, gainEuros: gain * coutHoraire };
  });
  const totalHeures = lignes.reduce((s, l) => s + l.heuresAn, 0);
  const totalGain = lignes.reduce((s, l) => s + l.gainHeures, 0);
  const valeurBrute = totalGain * coutHoraire;
  const coutAnnuel = coutOutils * 12;
  const classees = [...lignes].sort((a, b) => b.gainHeures - a.gainHeures);
  return {
    ok: true,
    formulaIds: ["TG-01", "TG-02", "TG-03"],
    output: {
      lignes: classees, totalHeures, totalGain, valeurBrute, coutAnnuel, valeurNette: valeurBrute - coutAnnuel,
      joursGagnes: totalGain / 7.6, heuresParSemaine: totalGain / semaines,
      retourMois: coutAnnuel > 0 && valeurBrute > 0 ? coutAnnuel / (valeurBrute / 12) : null,
    },
  };
}

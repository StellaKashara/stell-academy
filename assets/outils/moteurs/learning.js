// Stell’ A-cademy — moteur « Stell’ Learning » : planificateur de révisions. Spécification interne G3.
// Planification déterministe : priorités selon échéance, difficulté et maîtrise ; contraintes strictes de disponibilité.

export const VERSION_MOTEUR = "learning 1.0.0";
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export const FORMULES = {
  "LE-01": { nom: "Priorité", formule: "Priorité = urgence (échéance) + difficulté + (5 − maîtrise)", explication: "Plus l'échéance est proche, la matière difficile et la maîtrise faible, plus la tâche passe en premier." },
  "LE-02": { nom: "Capacité", formule: "Heures planifiées d'un jour ≤ disponibilité du jour", explication: "Aucun jour n'est surchargé : ce qui ne rentre pas est signalé comme « non planifié »." },
  "LE-03": { nom: "Progression", formule: "Progression = heures réalisées ÷ heures prévues", explication: "Calculée à partir des heures que vous cochez comme faites." },
};

const ok = (x) => typeof x === "number" && Number.isFinite(x);
const PAS = 0.5; // blocs d'une demi-heure

/** Date ISO (AAAA-MM-JJ) → jours depuis l'époque, en UTC (pas de décalage horaire). */
export function versJour(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return null;
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
}
export function versISO(jour) {
  return new Date(jour * 86400000).toISOString().slice(0, 10);
}
/** 0 = lundi … 6 = dimanche */
export function jourSemaine(jour) {
  return (new Date(jour * 86400000).getUTCDay() + 6) % 7;
}

/**
 * @param {{ debut:string, disponibilites:number[7], taches:{ nom:string, echeance:string, heures:number,
 *   difficulte:number, maitrise:number, faites?:number }[] }} e
 */
export function valider(e) {
  const erreurs = [];
  const err = (champ, message) => erreurs.push({ champ, message });
  if (versJour(e.debut) == null) err("debut", "Indiquez la date de début.");
  if (!Array.isArray(e.disponibilites) || e.disponibilites.length !== 7 || !e.disponibilites.every((h) => ok(h) && h >= 0 && h <= 24)) err("disponibilites", "Disponibilités entre 0 et 24 heures pour chaque jour.");
  else if (e.disponibilites.every((h) => h === 0)) err("disponibilites", "Indiquez au moins un jour disponible.");
  const t = e.taches || [];
  if (!t.length) err("taches", "Ajoutez au moins une révision ou une tâche.");
  t.forEach((x, i) => {
    const p = `taches.${i}.`;
    if (versJour(x.echeance) == null) err(p + "echeance", "Indiquez une échéance.");
    else if (versJour(e.debut) != null && versJour(x.echeance) < versJour(e.debut)) err(p + "echeance", "L'échéance est avant la date de début.");
    if (!ok(x.heures) || x.heures <= 0) err(p + "heures", "Durée estimée supérieure à zéro.");
    if (!ok(x.difficulte) || x.difficulte < 1 || x.difficulte > 3) err(p + "difficulte", "Difficulté de 1 à 3.");
    if (!ok(x.maitrise) || x.maitrise < 1 || x.maitrise > 5) err(p + "maitrise", "Maîtrise de 1 à 5.");
    if (x.faites != null && (!ok(x.faites) || x.faites < 0)) err(p + "faites", "Heures faites positives.");
  });
  return erreurs;
}

export function planifier(e) {
  const erreurs = valider(e);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const debut = versJour(e.debut);
  const taches = e.taches.map((t, i) => {
    const faites = Math.min(t.faites || 0, t.heures);
    return { index: i, nom: (t.nom && String(t.nom).trim()) || `Révision ${i + 1}`, echeance: versJour(t.echeance), heures: t.heures, faites, restant: t.heures - faites, difficulte: t.difficulte, maitrise: t.maitrise, planifie: 0 };
  });
  const fin = Math.max(...taches.map((t) => t.echeance));
  const jours = [];
  for (let j = debut; j <= fin; j++) {
    const capacite = e.disponibilites[jourSemaine(j)];
    const blocs = [];
    let libre = capacite;
    // Tâches encore à faire dont l'échéance n'est pas dépassée, par priorité décroissante
    const actives = () => taches.filter((t) => t.restant - t.planifie > 1e-9 && t.echeance >= j)
      .map((t) => ({ t, prio: 10 / (t.echeance - j + 1) + t.difficulte + (5 - t.maitrise) }))
      .sort((a, b) => b.prio - a.prio || a.t.echeance - b.t.echeance || a.t.index - b.t.index);
    // Répartition par blocs d'une demi-heure, au plus 2 h d'affilée sur une même tâche pour alterner
    while (libre >= PAS - 1e-9) {
      const liste = actives();
      if (!liste.length) break;
      const t = liste[0].t;
      const dejaAujourdhui = blocs.filter((b) => b.tache === t.index).reduce((s, b) => s + b.heures, 0);
      let cible = t;
      if (dejaAujourdhui >= 2 && liste.length > 1) cible = liste[1].t;
      const h = Math.min(PAS, libre, cible.restant - cible.planifie);
      const dernier = blocs[blocs.length - 1];
      if (dernier && dernier.tache === cible.index) dernier.heures += h;
      else blocs.push({ tache: cible.index, nom: cible.nom, heures: h });
      cible.planifie += h;
      libre -= h;
    }
    jours.push({ date: versISO(j), jour: JOURS[jourSemaine(j)], capacite, blocs, total: capacite - libre });
  }
  const nonPlanifie = taches.map((t) => ({ nom: t.nom, heures: Math.max(0, t.restant - t.planifie) })).filter((x) => x.heures > 1e-9);
  const heuresPrevues = taches.reduce((s, t) => s + t.heures, 0);
  const heuresFaites = taches.reduce((s, t) => s + t.faites, 0);
  const warnings = nonPlanifie.map((x) => `« ${x.nom} » : ${x.heures} h n'ont pas pu être planifiées avant l'échéance. Ajoutez des disponibilités ou revoyez la durée.`);
  return {
    ok: true,
    engineVersion: VERSION_MOTEUR,
    output: { jours, taches, nonPlanifie, heuresPrevues, heuresFaites, progression: heuresPrevues > 0 ? heuresFaites / heuresPrevues : 0 },
    assumptions: ["Les révisions sont découpées en blocs d'une demi-heure.", "Les heures déjà faites ne sont jamais replanifiées.", "Aucune révision n'est planifiée après son échéance."],
    formulaIds: ["LE-01", "LE-02", "LE-03"],
    warnings,
    etapes: [],
  };
}

/** Fichier calendrier (ICS) : un évènement par bloc, à partir d'une heure de début quotidienne. */
export function versICS(plan, heureDebut = 18) {
  const pad = (n) => String(n).padStart(2, "0");
  const lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stell’ A-cademy//Stell’ Learning//FR", "CALSCALE:GREGORIAN"];
  let n = 0;
  for (const j of plan.output.jours) {
    let minutes = heureDebut * 60;
    for (const b of j.blocs) {
      const d = j.date.replace(/-/g, "");
      const debut = `${d}T${pad(Math.floor(minutes / 60) % 24)}${pad(minutes % 60)}00`;
      minutes += Math.round(b.heures * 60);
      const fin = `${d}T${pad(Math.floor(minutes / 60) % 24)}${pad(minutes % 60)}00`;
      const texte = String(b.nom).replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, " ");
      lignes.push("BEGIN:VEVENT", `UID:stell-learning-${d}-${n++}@stell-academy`, `DTSTAMP:${d}T000000Z`, `DTSTART:${debut}`, `DTEND:${fin}`, `SUMMARY:Révision : ${texte}`, "END:VEVENT");
    }
  }
  lignes.push("END:VCALENDAR");
  return lignes.join("\r\n") + "\r\n";
}

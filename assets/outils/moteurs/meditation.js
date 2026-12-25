// Stell’ A-cademy — moteur « Stell’ Méditation » : séances guidées, découpées en étapes minutées.
// Module pur : aucune dépendance, aucun envoi. Exercice de détente, pas un soin.

export const VERSION_MOTEUR = "meditation 1.0.0";
export const DUREES = [3, 5, 10, 15];

const INSTALLATION = { titre: "S’installer", texte: "Asseyez-vous confortablement, le dos droit sans être raide, les pieds posés au sol. Fermez les yeux ou posez le regard devant vous. Laissez les épaules descendre." };
const RETOUR = { titre: "Revenir", texte: "Reprenez doucement contact avec la pièce : les bruits, le sol sous vos pieds. Bougez les doigts, étirez-vous si vous le souhaitez, puis ouvrez les yeux." };

/** Thèmes : étapes du milieu de séance, avec leur part du temps (poids). */
export const THEMES = {
  ancrage: {
    nom: "Ancrage par la respiration",
    resume: "Revenir au souffle quand les pensées s’envolent.",
    etapes: [
      { titre: "Remarquer le souffle", texte: "Portez votre attention sur la respiration, sans la changer. Sentez l’air entrer et sortir, au niveau du nez, de la poitrine ou du ventre.", poids: 2 },
      { titre: "Compter les souffles", texte: "Comptez chaque expiration, de 1 à 10, puis recommencez à 1. Si vous perdez le compte, ce n’est pas grave : reprenez simplement à 1.", poids: 3 },
      { titre: "Accueillir les pensées", texte: "Des pensées vont venir : c’est normal. Remarquez-les, comme des nuages qui passent, puis ramenez gentiment l’attention au souffle.", poids: 3 },
      { titre: "Simplement respirer", texte: "Laissez tomber le comptage. Restez avec le mouvement naturel de la respiration, instant après instant.", poids: 2 },
    ],
  },
  scan: {
    nom: "Scan corporel",
    resume: "Parcourir le corps des pieds à la tête pour relâcher les tensions.",
    etapes: [
      { titre: "Les pieds et les jambes", texte: "Portez l’attention sur vos pieds : le contact avec le sol, la chaleur, les picotements. Remontez lentement vers les chevilles, les mollets, les genoux, les cuisses.", poids: 2 },
      { titre: "Le bassin et le ventre", texte: "Sentez le poids du corps sur le siège. Observez le ventre qui se soulève et redescend avec la respiration. Laissez-le se relâcher.", poids: 2 },
      { titre: "Le dos et la poitrine", texte: "Parcourez le dos, du bas vers le haut, puis la poitrine. Là où vous sentez une tension, imaginez que l’expiration l’aide à se dénouer.", poids: 2 },
      { titre: "Les épaules, les bras, les mains", texte: "Laissez les épaules descendre. Sentez les bras, les coudes, les poignets, jusqu’au bout des doigts.", poids: 2 },
      { titre: "La nuque et le visage", texte: "Relâchez la nuque, la mâchoire, les joues, le front, le tour des yeux. Laissez le visage devenir doux.", poids: 2 },
      { titre: "Le corps tout entier", texte: "Sentez maintenant le corps dans son ensemble, qui respire, posé et tranquille.", poids: 1 },
    ],
  },
  gratitude: {
    nom: "Gratitude et bienveillance",
    resume: "Penser à ce qui va bien et envoyer de la bienveillance à soi et aux autres.",
    etapes: [
      { titre: "Trois mercis", texte: "Pensez à trois choses, même toutes petites, pour lesquelles vous êtes reconnaissant·e aujourd’hui. Prenez le temps de bien les revoir.", poids: 3 },
      { titre: "Pour vous-même", texte: "Dites-vous intérieurement : « Que je sois en paix. Que je sois en bonne santé. Que je prenne soin de moi. »", poids: 2 },
      { titre: "Pour une personne chère", texte: "Pensez à une personne que vous aimez. Souhaitez-lui intérieurement : « Que tu sois en paix. Que tu sois heureux·se. »", poids: 2 },
      { titre: "Pour tout le monde", texte: "Élargissez ce souhait à votre entourage, puis à toutes les personnes que vous croiserez aujourd’hui.", poids: 2 },
    ],
  },
  examen: {
    nom: "Avant un examen ou un rendez-vous",
    resume: "Se recentrer avant un examen, un entretien ou une réunion.",
    etapes: [
      { titre: "Ralentir", texte: "Faites trois respirations un peu plus lentes que d’habitude, en allongeant l’expiration. Sentez le corps qui se pose.", poids: 2 },
      { titre: "Accueillir le trac", texte: "Remarquez ce que vous ressentez : cœur qui bat, ventre serré… C’est l’énergie de votre corps qui se prépare. Vous n’avez pas à la chasser.", poids: 2 },
      { titre: "Ce que vous savez déjà", texte: "Rappelez-vous ce que vous avez préparé et ce que vous savez faire. Vous avez travaillé pour ce moment.", poids: 2 },
      { titre: "Vous voir réussir", texte: "Imaginez-vous entrer calmement, lire ou écouter avec attention, prendre le temps de répondre. Un point après l’autre.", poids: 2 },
      { titre: "Une intention", texte: "Choisissez une phrase simple pour vous accompagner, par exemple : « Je fais de mon mieux, une étape à la fois. »", poids: 1 },
    ],
  },
  biblique: {
    nom: "Méditation biblique",
    resume: "Méditer un verset de la Bible, lentement, dans le silence.",
    etapes: [
      { titre: "Lire le verset", texte: "Lisez lentement le verset ci-dessous, une première fois, sans chercher à l’analyser.", poids: 2, verset: true },
      { titre: "Un mot qui touche", texte: "Relisez-le. Arrêtez-vous sur le mot ou la phrase qui vous touche le plus aujourd’hui.", poids: 2, verset: true },
      { titre: "Méditer", texte: "Répétez intérieurement ce mot, au rythme de la respiration. Laissez-le résonner dans votre journée et dans votre vie.", poids: 3, verset: true },
      { titre: "Prier", texte: "Si vous le souhaitez, dites à Dieu, avec vos mots, ce que ce verset éveille en vous : un merci, une demande, une confiance.", poids: 2, verset: true },
      { titre: "Demeurer en silence", texte: "Restez simplement en silence, dans la paix de ce moment.", poids: 1, verset: true },
    ],
  },
  silence: {
    nom: "Silence",
    resume: "Un simple minuteur, avec une cloche au début et à la fin.",
    silence: true,
    etapes: [{ titre: "Silence", texte: "Méditez à votre façon. La cloche sonnera à la fin.", poids: 1 }],
  },
};

/** Durée d’accueil et de retour (en secondes) selon la durée totale. */
function bornes(total) {
  const accueil = total >= 600 ? 45 : total >= 300 ? 30 : 20;
  return { accueil, retour: accueil };
}

/** Séance : liste d’étapes { titre, texte, debut, fin } (en secondes), selon le thème et la durée (en minutes). */
export function seance(theme, minutes) {
  const t = THEMES[theme] || THEMES.ancrage;
  const m = DUREES.includes(Number(minutes)) ? Number(minutes) : 5;
  const total = m * 60;
  if (t.silence) {
    return { theme: t, minutes: m, total, etapes: [{ ...t.etapes[0], debut: 0, fin: total }] };
  }
  const { accueil, retour } = bornes(total);
  const milieu = total - accueil - retour;
  const poidsTotal = t.etapes.reduce((s, e) => s + e.poids, 0);
  const etapes = [{ ...INSTALLATION, debut: 0, fin: accueil }];
  let curseur = accueil;
  t.etapes.forEach((e, i) => {
    const fin = i === t.etapes.length - 1 ? accueil + milieu : curseur + Math.round((milieu * e.poids) / poidsTotal);
    etapes.push({ titre: e.titre, texte: e.texte, verset: Boolean(e.verset), debut: curseur, fin });
    curseur = fin;
  });
  etapes.push({ ...RETOUR, debut: curseur, fin: total });
  return { theme: t, minutes: m, total, etapes };
}

/** Où en est-on à l’instant t (secondes depuis le début) ? */
export function etapeA(s, t) {
  if (t >= s.total) return { fini: true, index: s.etapes.length - 1, etape: null, restant: 0, progression: 1 };
  const temps = Math.max(0, t);
  const index = s.etapes.findIndex((e) => temps < e.fin);
  return { fini: false, index, etape: s.etapes[index], restant: Math.ceil(s.total - temps), progression: temps / s.total };
}

/** « 4:05 » */
export function minutesSecondes(secondes) {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

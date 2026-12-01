// Stell’ A-cademy — moteur « Stell’ Launch » (H6) : étapes pour lancer une activité en Belgique.
// Information et orientation uniquement : aucun dépôt, aucun mandat, aucune décision à la place de l'utilisateur.
// Le contenu (étapes, liens officiels) est daté et doit être relu par un professionnel avant publication.

export const VERSION_MOTEUR = "launch 1.0.0";
/** Date de vérification des liens et du contenu ; au-delà de la date de revue, l'outil signale que le contenu est à revérifier. */
export const CONTENU = { verifieLe: "2026-12-01", revueAvant: "2027-06-30" };

export const FORMULES = {
  "LA-01": { nom: "Progression", formule: "Progression = étapes terminées ÷ étapes applicables", explication: "Les étapes qui ne vous concernent pas (selon votre profil, ou marquées « ne me concerne pas ») ne comptent pas." },
};

export const PHASES = {
  preparation: "1. Préparer le projet",
  choix: "2. Les choix à examiner",
  societe: "3. Si vous créez une société",
  formalites: "4. Les formalités",
  assurances: "5. Les assurances",
  lancement: "6. Le lancement",
};

export const PROFIL_DEFAUT = { forme: "personne-physique", activite: "principale", region: "bruxelles", secteur: "services", tva: "oui", personnel: false, local: false, reglementee: "ne-sais-pas", enfants: false };

export const CHOIX = {
  forme: { "personne-physique": "En personne physique (indépendant)", societe: "En société" },
  activite: { principale: "À titre principal", complementaire: "À titre complémentaire", etudiant: "Étudiant-indépendant" },
  region: { bruxelles: "Région de Bruxelles-Capitale", wallonie: "Wallonie", flandre: "Flandre" },
  secteur: { services: "Services, conseil, freelance", commerce: "Commerce", ecommerce: "Commerce en ligne", horeca: "Horeca", alimentaire: "Alimentation (hors horeca)", artisanat: "Artisanat, construction", autre: "Autre" },
  tva: { oui: "Oui", non: "Non", "ne-sais-pas": "Je ne sais pas" },
  reglementee: { oui: "Oui", non: "Non", "ne-sais-pas": "Je ne sais pas" },
};

/** Liens officiels (vérifiés le 1er décembre 2026). */
export const SOURCES = {
  spfEcoCreer: { titre: "SPF Économie — Créer son entreprise : par où commencer ?", url: "https://news.economie.fgov.be/163293-creer-son-entreprise-oui-mais-par-ou-commencer/" },
  spfEcoUbo: { titre: "SPF Économie — Enregistrement des bénéficiaires effectifs (UBO) (page en anglais)", url: "https://economie.fgov.be/en/themes/enterprises/starting-business/steps-starting-business/registration-beneficial-owners" },
  inastiAffiliation: { titre: "INASTI — S’affilier à une caisse d’assurances sociales", url: "https://www.inasti.be/fr/faq/saffilier-une-caisse-dassurances-sociales" },
  inastiObligations: { titre: "INASTI — Obligations légales pour les indépendants", url: "https://www.inasti.be/fr/obligations-legales-pour-les-independants" },
  inastiEtudiant: { titre: "INASTI — Étudiant-indépendant", url: "https://www.inasti.be/fr/etudiant-independant" },
  inastiQui: { titre: "INASTI — Qui est indépendant ?", url: "https://www.inasti.be/fr/qui-est-independant" },
  tvaDebut: { titre: "SPF Finances — TVA : début, modification et fin d’activité", url: "https://finances.belgium.be/fr/entreprises/tva/declaration/debut-fin-modification-activite" },
  tvaFranchise: { titre: "SPF Finances — Régime de la franchise de taxe pour les petites entreprises", url: "https://finances.belgium.be/fr/entreprises/tva/assujettissement-tva/regime-franchise-taxe" },
  efacture: { titre: "e-invoice (SPF Finances / BOSA) — La facture électronique structurée entre entreprises (page en anglais)", url: "https://einvoice.belgium.be/en/article/structured-electronic-invoices-between-companies-are-compulsory-2026" },
  onssPremier: { titre: "Sécurité sociale — Engager mon premier travailleur", url: "https://www.socialsecurity.be/site_fr/general/first_visit/todo/first-worker.htm" },
  afsca: { titre: "AFSCA — Agréments, autorisations et enregistrements", url: "https://www.foodweb.favv-afsca.be/professionnels/agrements/" },
  bruxelles: { titre: "hub.brussels — 1819, le service d’information des entrepreneurs bruxellois", url: "https://www.1819.brussels/" },
  wallonie: { titre: "Wallonie — Créer son entreprise", url: "https://www.wallonie.be/fr/vivre-en-wallonie/entreprendre/creer-son-entreprise" },
  flandre: { titre: "VLAIO — Agence flamande pour l’innovation et l’entrepreneuriat (en néerlandais)", url: "https://www.vlaio.be/" },
  itaa: { titre: "ITAA — Institut des conseillers fiscaux et des experts-comptables", url: "https://www.itaa.be/" },
  notaire: { titre: "Notaire.be — Fédération du notariat", url: "https://www.notaire.be/" },
};

const toujours = () => true;
const societe = (p) => p.forme === "societe";

/**
 * Étapes : { id, phase, titre, detail, si(profil), sources[], outil?, questions[], aVerifier? }
 * « aVerifier » : point à confirmer par l'expert ou le juriste (affiché comme tel dans le dossier de relecture).
 */
export const ETAPES = [
  { id: "projet", phase: "preparation", si: toujours, titre: "Décrire le projet",
    detail: "Ce que vous vendez, à qui, à quel prix et comment vous trouverez vos clients.",
    outils: ["entrepreneur", "canvas", "market"], sources: [], questions: [] },
  { id: "budget", phase: "preparation", si: toujours, titre: "Estimer le budget de départ et la trésorerie",
    detail: "Dépenses de lancement, réserve pour les premiers mois, financement. Prévoir aussi les cotisations sociales et les impôts à venir.",
    outils: ["start", "cash-flow", "business-plan"], sources: [], questions: ["Quelles dépenses de lancement oublie-t-on le plus souvent dans mon secteur ?"] },
  { id: "acces", phase: "preparation", si: toujours, titre: "Vérifier les conditions d’accès à l’activité",
    detail: "Certaines activités sont réglementées (compétences professionnelles, autorisation, diplôme). Les règles sont régionales et ont changé récemment : vérifiez-les auprès d’un guichet d’entreprises ou du service régional.",
    regional: true, sources: ["spfEcoCreer"], aVerifier: "Règles d’accès à la profession et connaissances de gestion de base : différences entre régions et changements récents.",
    questions: ["Mon activité est-elle réglementée dans ma région ? Quelles preuves dois-je fournir ?"] },
  { id: "forme", phase: "choix", si: toujours, titre: "Examiner : personne physique ou société",
    detail: "Responsabilité, formalités, coûts, fiscalité : les différences sont importantes. Ce choix se prépare avec un comptable et, pour une société, un notaire. L’outil ne fait pas ce choix pour vous.",
    outils: ["status"], sources: ["itaa", "notaire"],
    questions: ["Quelles sont, dans ma situation, les conséquences d’exercer en personne physique ou en société ?", "Quels coûts de création et de fonctionnement prévoir pour chaque forme ?"] },
  { id: "statut-social", phase: "choix", si: toujours, titre: "Situer votre statut social : principal, complémentaire ou étudiant-indépendant",
    detail: "Les cotisations sociales et les droits ne sont pas les mêmes selon le statut. La caisse d’assurances sociales peut vous l’expliquer.",
    outils: ["social"], sources: ["inastiQui", "inastiEtudiant"],
    questions: ["Quelles cotisations provisoires vais-je payer la première année, et comment seront-elles régularisées ?"] },
  { id: "tva-regime", phase: "choix", si: (p) => p.tva !== "non", titre: "Comprendre votre situation TVA",
    detail: "Selon l’activité et le chiffre d’affaires, plusieurs régimes existent (dont la franchise pour les petites entreprises). Certaines activités sont exemptées. Le choix se fait avec un comptable.",
    outils: ["tva"], sources: ["tvaFranchise"],
    questions: ["Mon activité est-elle soumise à la TVA ? Le régime de la franchise est-il possible et intéressant pour moi ?"] },
  { id: "compte", phase: "choix", si: toujours, titre: "Ouvrir un compte bancaire pour l’activité",
    detail: "Un compte séparé facilite la gestion et la comptabilité. Demandez à votre comptable s’il est obligatoire dans votre cas.",
    sources: ["spfEcoCreer"], aVerifier: "Caractère obligatoire d’un compte professionnel distinct pour une personne physique.",
    questions: ["Un compte distinct est-il obligatoire pour moi ?"] },
  { id: "plan-financier", phase: "societe", si: (p) => societe(p), titre: "Préparer les statuts et, pour une SRL, SA ou SC, le plan financier",
    detail: "Pour ces sociétés, l’acte de constitution passe par un notaire et un plan financier est exigé par la loi. Il se prépare avec un professionnel. Stell’ Business Plan est un document de travail, pas ce plan financier.",
    outils: ["business-plan"], sources: ["notaire", "spfEcoCreer"], aVerifier: "Formes de société concernées par l’acte notarié et le plan financier (Code des sociétés et des associations).",
    questions: ["Quel capital ou quels apports prévoir ? Qui prépare le plan financier ?"] },
  { id: "ubo", phase: "societe", si: (p) => societe(p), titre: "Inscrire les bénéficiaires effectifs (registre UBO)",
    detail: "Après la constitution, la société inscrit ses bénéficiaires effectifs au registre UBO, dans un délai court (environ un mois), puis le tient à jour.",
    sources: ["spfEcoUbo"], aVerifier: "Délai d’inscription au registre UBO (un mois / 30 jours selon les sources).",
    questions: ["Qui s’occupe de l’inscription au registre UBO et de sa mise à jour ?"] },
  { id: "bce", phase: "formalites", si: toujours, titre: "S’inscrire à la Banque-Carrefour des Entreprises",
    detail: "L’inscription se fait auprès d’un guichet d’entreprises agréé (service payant) ; vous recevez un numéro d’entreprise. Pour une société, après le dépôt de l’acte.",
    sources: ["spfEcoCreer"], questions: [] },
  { id: "tva", phase: "formalites", si: (p) => p.tva !== "non", titre: "Activer le numéro de TVA, si votre activité y est soumise",
    detail: "La demande se fait en ligne avant le début de l’activité, vous-même, par un comptable ou par le guichet d’entreprises.",
    sources: ["tvaDebut"], questions: [] },
  { id: "caisse", phase: "formalites", si: toujours, titre: "S’affilier à une caisse d’assurances sociales",
    detail: "Obligatoire au plus tard au début de l’activité, auprès de la caisse de votre choix. Une affiliation tardive peut entraîner une amende. Une société doit aussi s’y affilier.",
    sources: ["inastiAffiliation", "inastiObligations"], aVerifier: "Affiliation de la société elle-même (cotisation annuelle des sociétés).",
    questions: [] },
  { id: "mutuelle", phase: "formalites", si: toujours, titre: "Prévenir votre mutualité",
    detail: "Signalez votre nouveau statut à votre mutualité, en même temps que l’affiliation à la caisse.",
    sources: ["inastiAffiliation"], questions: [] },
  { id: "allocations", phase: "formalites", si: (p) => p.enfants, titre: "Prévenir la caisse d’allocations familiales",
    detail: "Si vous percevez des allocations familiales, signalez votre changement de statut.",
    sources: [], aVerifier: "Démarche et organisme compétent (régional) à préciser.", questions: [] },
  { id: "afsca", phase: "formalites", si: (p) => p.secteur === "horeca" || p.secteur === "alimentaire", titre: "Demander l’enregistrement, l’autorisation ou l’agrément de l’AFSCA",
    detail: "Toute activité alimentaire doit être connue de l’AFSCA avant de démarrer. Selon le risque, une simple notification suffit ou une autorisation est nécessaire.",
    sources: ["afsca"], questions: ["Quel régime AFSCA s’applique à mon activité ?"] },
  { id: "autorisations", phase: "formalites", si: (p) => p.reglementee !== "non" || p.local || p.secteur === "horeca", titre: "Vérifier les autres autorisations",
    detail: "Selon l’activité et le lieu : accès à la profession, permis d’urbanisme ou d’environnement, règles communales, licence pour certaines boissons… Renseignez-vous auprès de la commune et du service régional.",
    regional: true, sources: [], aVerifier: "Liste indicative des autorisations à citer.",
    questions: ["Quelles autorisations faut-il pour ce local et cette activité ?"] },
  { id: "employeur", phase: "formalites", si: (p) => p.personnel, titre: "Si vous engagez du personnel : devenir employeur",
    detail: "Déclaration Dimona avant le premier jour de travail, identification à l’ONSS, assurance accidents du travail obligatoire dès le premier jour. Un secrétariat social peut s’en charger.",
    outils: ["hiring"], sources: ["onssPremier"], questions: ["Quel est le coût total de l’engagement, et quelles aides pourraient exister ?"] },
  { id: "rc-pro", phase: "assurances", si: toujours, titre: "Examiner la responsabilité civile professionnelle",
    detail: "Obligatoire pour certaines professions, utile pour beaucoup d’autres. À examiner avec un intermédiaire en assurances.",
    sources: [], aVerifier: "Professions pour lesquelles la RC professionnelle est obligatoire.", questions: ["Quels risques mon activité fait-elle courir à mes clients ?"] },
  { id: "local-assurance", phase: "assurances", si: (p) => p.local, titre: "Assurer le local et le matériel",
    detail: "Incendie, vol, dégâts : vérifiez ce que couvre le bail et ce qui reste à votre charge.",
    sources: [], questions: [] },
  { id: "revenu", phase: "assurances", si: (p) => p.activite === "principale", titre: "Se renseigner sur la protection en cas de maladie",
    detail: "En cas d’incapacité, un indépendant a des droits limités. Renseignez-vous auprès de votre mutualité et d’un intermédiaire en assurances. L’outil ne recommande aucun produit.",
    sources: ["inastiObligations"], questions: ["Que se passe-t-il si je tombe malade pendant plusieurs semaines ?"] },
  { id: "comptable", phase: "lancement", si: toujours, titre: "Organiser la comptabilité et choisir un comptable",
    detail: "Factures, pièces justificatives, déclarations : un expert-comptable ou conseiller fiscal certifié ITAA peut vous accompagner.",
    sources: ["itaa"], questions: ["Que dois-je conserver, et comment vous transmettre mes pièces ?"] },
  { id: "efacture", phase: "lancement", si: (p) => p.tva !== "non", titre: "Préparer la facturation électronique",
    detail: "Depuis le 1er janvier 2026, les factures entre entreprises assujetties à la TVA en Belgique doivent en principe être électroniques et structurées (réseau Peppol). Un PDF par courriel ne suffit plus. Les factures aux particuliers ne sont pas concernées.",
    sources: ["efacture"], aVerifier: "Champ d’application exact et exceptions de l’obligation de facturation électronique.",
    questions: ["Quel logiciel de facturation me conseillez-vous pour Peppol ?"] },
  { id: "mentions", phase: "lancement", si: toujours, titre: "Afficher les mentions obligatoires",
    detail: "Numéro d’entreprise et autres mentions sur les factures, le site, les courriels et les documents commerciaux.",
    sources: ["spfEcoCreer"], aVerifier: "Liste des mentions obligatoires à citer.", questions: ["Mes conditions générales et mon site sont-ils en règle ?"] },
  { id: "echeances", phase: "lancement", si: toujours, titre: "Noter les échéances administratives",
    detail: "TVA, cotisations sociales, impôts : repérez les dates générales, puis faites confirmer celles qui vous concernent.",
    outils: ["calendar"], sources: [], questions: ["Quelles échéances me concernent, et qui s’en occupe ?"] },
  { id: "reserve", phase: "lancement", si: toujours, titre: "Mettre de côté pour les cotisations et les impôts",
    detail: "Les cotisations sont régularisées plus tard et l’impôt arrive après l’année de revenus : une réserve évite les mauvaises surprises.",
    outils: ["social", "cash-flow"], sources: [], questions: ["Quel montant mettre de côté chaque mois dans ma situation ?"] },
];

const ok = (x, liste) => Object.prototype.hasOwnProperty.call(liste, x);

export function validerProfil(p) {
  const erreurs = [];
  for (const k of ["forme", "activite", "region", "secteur", "tva", "reglementee"]) if (!ok(p[k], CHOIX[k])) erreurs.push({ champ: k, message: "Choisissez une réponse." });
  if (p.forme === "societe" && p.activite === "etudiant") erreurs.push({ champ: "activite", message: "Le statut d’étudiant-indépendant concerne une personne physique : vérifiez votre choix." });
  return erreurs;
}

/** Lien régional correspondant au profil. */
export function sourceRegionale(region) {
  return { bruxelles: "bruxelles", wallonie: "wallonie", flandre: "flandre" }[region];
}

/**
 * etat : { [idEtape]: { fait:boolean, nonApplicable:boolean, note:string } }
 * aujourdhui : 'AAAA-MM-JJ' (pour signaler un contenu dont la date de revue est dépassée).
 */
export function analyser(profil, etat = {}, aujourdhui = null) {
  const p = { ...PROFIL_DEFAUT, ...profil };
  const erreurs = validerProfil(p);
  if (erreurs.length) return { ok: false, engineVersion: VERSION_MOTEUR, erreurs };
  const reg = sourceRegionale(p.region);
  const etapes = ETAPES.map((e) => {
    const profilOk = !!e.si(p);
    const s = etat[e.id] || {};
    const nonApplicable = !profilOk || !!s.nonApplicable;
    return {
      id: e.id, phase: e.phase, titre: e.titre, detail: e.detail, outils: e.outils || [],
      sources: [...e.sources, ...(e.regional ? [reg] : [])].map((k) => ({ cle: k, ...SOURCES[k] })),
      questions: e.questions, aVerifier: e.aVerifier || null,
      horsProfil: !profilOk, nonApplicable, fait: !nonApplicable && !!s.fait, note: typeof s.note === "string" ? s.note : "",
    };
  });
  const applicables = etapes.filter((e) => !e.nonApplicable);
  const faites = applicables.filter((e) => e.fait);
  const parPhase = Object.keys(PHASES).map((k) => {
    const a = applicables.filter((e) => e.phase === k);
    return { phase: k, libelle: PHASES[k], applicables: a.length, faites: a.filter((e) => e.fait).length };
  }).filter((x) => x.applicables > 0);
  const questions = applicables.filter((e) => !e.fait).flatMap((e) => e.questions.map((q) => ({ etape: e.titre, question: q })));
  const warnings = [];
  if (aujourdhui && aujourdhui > CONTENU.revueAvant) warnings.push("Le contenu de cet outil n’a pas été revérifié depuis plus de six mois : les démarches ont pu changer.");
  if (p.reglementee === "ne-sais-pas") warnings.push("Vous ne savez pas si votre activité est réglementée : c’est la première chose à vérifier auprès d’un guichet d’entreprises.");
  if (p.tva === "ne-sais-pas") warnings.push("Votre situation TVA est à clarifier avec un comptable avant de commencer.");
  return {
    ok: true, engineVersion: VERSION_MOTEUR,
    output: {
      profil: p, etapes, parPhase,
      applicables: applicables.length, faites: faites.length,
      progression: applicables.length ? faites.length / applicables.length : null,
      prochaines: applicables.filter((e) => !e.fait).slice(0, 3).map((e) => e.titre),
      questions,
    },
    assumptions: [
      "Les étapes affichées dépendent du profil que vous choisissez ; elles sont générales et ne déterminent pas vos obligations.",
      "L’ordre est indicatif : certaines démarches se font en parallèle.",
      `Liens et contenu vérifiés le ${CONTENU.verifieLe.split("-").reverse().join("/")} ; les démarches peuvent changer.`,
      "Stell’ A-cademy n’effectue aucune démarche à votre place et ne reçoit aucun mandat.",
    ],
    formulaIds: ["LA-01"], warnings, etapes: [],
  };
}

// Stell’ A-cademy — « Stell’ Prompt » : construire une demande claire pour une IA. Rien n'est envoyé : la demande se copie.
import { val, brancherPDF, esc, confirmerEffacement } from "./commun/ui.js";

const VERSION = "prompt 1.0.0";
const form = document.getElementById("form");
const res = document.getElementById("res");
const annonce = document.getElementById("annonce");

const FORMATS = { libre: "un texte rédigé", puces: "une liste à puces", tableau: "un tableau", email: "un e-mail prêt à envoyer", etapes: "un plan en étapes numérotées", resume: "un résumé en 5 points clés", quiz: "un quiz de questions avec les réponses à la fin" };
const TONS = { neutre: "neutre", professionnel: "professionnel", chaleureux: "chaleureux et bienveillant", pedagogique: "simple et pédagogique, sans jargon", convaincant: "convaincant" };
const LONGUEURS = { court: "court (environ 100 mots)", moyen: "moyen (environ 300 mots)", long: "détaillé" };

const MODELES = {
  etudes: [
    { id: "fiche", nom: "Créer une fiche de révision", role: "un professeur patient qui aide un étudiant à réviser", tache: "Transforme le cours ci-dessous en fiche de révision claire, avec les définitions et les idées clés.", contexte: "Je suis étudiant(e) en [année et filière]. Examen le [date]. Voici mon cours : [coller le cours]", public: "moi, pour réviser", format: "puces", ton: "pedagogique", longueur: "moyen", contraintes: "Utilise uniquement les informations du cours. Signale ce qui n’est pas clair." },
    { id: "quiz", nom: "Préparer un quiz d’entraînement", role: "un examinateur bienveillant", tache: "Crée 10 questions pour vérifier que j’ai compris ce chapitre, du plus simple au plus difficile.", contexte: "Chapitre : [titre]. Contenu : [coller le texte]", public: "moi, pour m’entraîner", format: "quiz", ton: "pedagogique", longueur: "moyen", contraintes: "Donne les réponses à la fin seulement, avec une courte explication." },
    { id: "planning", nom: "Organiser mon planning de blocus", role: "un coach en méthodes de travail", tache: "Propose-moi un planning de révision réaliste jusqu’à mes examens.", contexte: "Examens : [matières et dates]. Je peux étudier [heures] par jour. Mes points faibles : [matières].", public: "moi", format: "tableau", ton: "chaleureux", longueur: "moyen", contraintes: "Prévois des pauses et une journée de rattrapage par semaine." },
  ],
  independant: [
    { id: "client", nom: "Répondre à un client mécontent", role: "un conseiller en relation client", tache: "Rédige une réponse à ce message de client mécontent.", contexte: "Mon activité : [métier]. Message du client : [coller le message, sans données personnelles]. Ce que je peux proposer : [geste commercial ou solution].", public: "mon client", format: "email", ton: "professionnel", longueur: "court", contraintes: "Reconnais le problème, propose une solution concrète, ne fais pas de promesse que je n’ai pas validée." },
    { id: "linkedin", nom: "Écrire une publication LinkedIn", role: "un spécialiste de la communication pour indépendants", tache: "Écris une publication LinkedIn pour présenter mon offre.", contexte: "Mon offre : [description]. Ma clientèle : [cible]. Ce qui me différencie : [atouts].", public: "des clients potentiels", format: "libre", ton: "convaincant", longueur: "court", contraintes: "Une accroche forte, 3 bénéfices concrets, un appel à l’action. Pas plus de 3 émojis." },
    { id: "offre", nom: "Décrire une offre de service", role: "un rédacteur commercial", tache: "Rédige la description de mon offre pour mon site internet.", contexte: "Service : [nom]. Pour qui : [cible]. Déroulement : [étapes]. Durée et prix : [infos].", public: "des visiteurs de mon site", format: "puces", ton: "professionnel", longueur: "moyen", contraintes: "Phrases courtes, vocabulaire simple, termine par une question pour inciter à me contacter." },
  ],
  entreprise: [
    { id: "cr", nom: "Rédiger un compte rendu de réunion", role: "un assistant de direction rigoureux", tache: "Transforme mes notes en compte rendu de réunion structuré.", contexte: "Réunion du [date] sur [sujet]. Participants : [fonctions, sans noms si sensible]. Mes notes : [coller].", public: "l’équipe", format: "puces", ton: "professionnel", longueur: "moyen", contraintes: "Sépare décisions, actions (qui, quoi, quand) et points ouverts." },
    { id: "procedure", nom: "Écrire une procédure interne", role: "un responsable qualité", tache: "Rédige une procédure claire pour [tâche].", contexte: "Contexte de l’entreprise : [secteur, taille]. Étapes actuelles : [décrire]. Outils utilisés : [outils].", public: "les nouveaux collaborateurs", format: "etapes", ton: "pedagogique", longueur: "moyen", contraintes: "Une action par étape, avec les points de contrôle et les erreurs fréquentes." },
    { id: "annonce", nom: "Rédiger une annonce de recrutement", role: "un recruteur expérimenté", tache: "Rédige une offre d’emploi attractive pour le poste de [poste].", contexte: "Entreprise : [présentation]. Missions : [liste]. Profil recherché : [compétences]. Conditions : [contrat, lieu].", public: "des candidats", format: "libre", ton: "chaleureux", longueur: "moyen", contraintes: "Langage inclusif, missions concrètes, pas de jargon interne." },
  ],
  perso: [
    { id: "lettre", nom: "Écrire un courrier administratif", role: "un écrivain public", tache: "Rédige un courrier pour [demande : résiliation, réclamation…].", contexte: "Destinataire : [organisme]. Situation : [décrire sans numéro de client ni données sensibles].", public: "l’organisme", format: "email", ton: "professionnel", longueur: "court", contraintes: "Formules de politesse belges, laisse des [crochets] pour mes coordonnées." },
    { id: "repas", nom: "Planifier les repas de la semaine", role: "un conseiller en organisation familiale", tache: "Propose un menu pour 7 jours et la liste de courses.", contexte: "Nous sommes [nombre] personnes. Budget : [montant]. Contraintes : [goûts, allergies].", public: "ma famille", format: "tableau", ton: "chaleureux", longueur: "moyen", contraintes: "Recettes simples, moins de 30 minutes, réutilise les restes." },
  ],
};
const PROFILS = { etudes: "Études", independant: "Activité indépendante", entreprise: "Entreprise", perso: "Vie quotidienne" };

const selProfil = form.elements.profil, selModele = form.elements.modele;
function remplirModeles() {
  selModele.innerHTML = `<option value="">Partir de zéro</option>` + MODELES[selProfil.value].map((m) => `<option value="${m.id}">${esc(m.nom)}</option>`).join("");
}
function appliquerModele() {
  const m = MODELES[selProfil.value].find((x) => x.id === selModele.value);
  for (const k of ["role", "tache", "contexte", "public", "contraintes"]) form.elements[k].value = m ? m[k] : "";
  form.elements.format.value = m ? m.format : "libre";
  form.elements.ton.value = m ? m.ton : "neutre";
  form.elements.longueur.value = m ? m.longueur : "moyen";
  recalculer();
}

function construire(d) {
  const L = [];
  if (d.role) L.push(`Tu es ${d.role}.`);
  if (d.tache) L.push(`Ta tâche : ${d.tache}`);
  if (d.contexte) L.push(`Contexte : ${d.contexte}`);
  if (d.public) L.push(`Le résultat s’adresse à : ${d.public}.`);
  L.push(`Présente le résultat sous la forme d’${FORMATS[d.format]}, avec un ton ${TONS[d.ton]}, et une longueur ${LONGUEURS[d.longueur]}.`);
  if (d.contraintes) L.push(`Contraintes : ${d.contraintes}`);
  if (d.exemple) L.push(`Exemple du style attendu : ${d.exemple}`);
  if (d.questions) L.push("Avant de répondre, pose-moi les questions nécessaires si des informations importantes manquent.");
  if (d.incertitudes) L.push("Signale clairement ce dont tu n’es pas sûr et ce que je dois vérifier.");
  L.push("Réponds en français.");
  return L;
}

function recalculer() {
  const d = {};
  for (const k of ["role", "tache", "contexte", "public", "contraintes", "exemple"]) d[k] = String(val(form, k) || "").trim().slice(0, 3000);
  d.format = FORMATS[val(form, "format")] ? val(form, "format") : "libre";
  d.ton = TONS[val(form, "ton")] ? val(form, "ton") : "neutre";
  d.longueur = LONGUEURS[val(form, "longueur")] ? val(form, "longueur") : "moyen";
  d.questions = !!val(form, "questions"); d.incertitudes = !!val(form, "incertitudes");
  if (d.tache.length < 5) { res.innerHTML = '<p class="note">Décrivez au moins la tâche à confier à l’IA, ou choisissez un modèle.</p>'; annonce.textContent = ""; return; }
  const criteres = [
    ["Rôle donné à l’IA", !!d.role, "Dites à l’IA quel expert elle doit jouer : elle adaptera son vocabulaire et sa méthode."],
    ["Tâche précise", d.tache.length >= 25, "Décrivez la tâche avec un verbe d’action et l’objectif attendu."],
    ["Contexte", d.contexte.length >= 20, "Ajoutez du contexte : votre situation, le sujet, les informations utiles."],
    ["Destinataire", !!d.public, "Précisez pour qui est le résultat : l’IA adaptera le niveau et le ton."],
    ["Format, ton et longueur", true, ""],
    ["Contraintes", !!d.contraintes, "Ajoutez vos règles : ce qu’il faut éviter, inclure ou respecter."],
    ["Vérification", d.incertitudes || d.questions, "Demandez à l’IA de poser des questions ou de signaler ses incertitudes."],
  ];
  const ok = criteres.filter((c) => c[1]).length, total = criteres.length;
  const lignes = construire(d);
  const sensible = /\b(\d{2}[.\-/ ]?\d{2}[.\-/ ]?\d{2}[-. ]?\d{3}[.\-/ ]?\d{2}|BE\d{2}[ ]?\d{4}|[\w.+-]+@[\w-]+\.[\w.]+|\+?32 ?\d)/i.test(Object.values(d).join(" "));
  const h = [];
  h.push(`<dl class="chiffres"><div class="chiffre chiffre--principal"><dt>Qualité de la demande</dt><dd><span class="chiffre__valeur">${ok} / ${total}</span><span class="chiffre__detail">${ok >= 6 ? "demande complète" : ok >= 4 ? "bonne base, à préciser" : "à compléter"}</span></dd></div><div class="chiffre"><dt>Profil</dt><dd><span class="chiffre__valeur">${esc(PROFILS[selProfil.value])}</span></dd></div></dl>`);
  h.push(`<h3 class="resultats__titre">Votre demande, prête à copier</h3><div class="prompt-resultat" id="prompt-texte">${lignes.map((l) => `<p>${esc(l)}</p>`).join("")}</div>`);
  h.push(`<div class="actions sans-impression"><button type="button" class="bouton bouton--plein" id="copier">Copier la demande</button></div><p class="note sans-impression" id="copie-etat" role="status"></p>`);
  if (sensible) h.push(`<p class="message message--alerte"><strong>Attention :</strong> votre demande semble contenir une donnée personnelle (e-mail, numéro, compte bancaire…). Retirez-la avant de l’envoyer à une IA grand public.</p>`);
  const manque = criteres.filter((c) => !c[1]);
  if (manque.length) h.push(`<h3 class="resultats__titre">Pour l’améliorer</h3><ul class="liste-cases">${manque.map((c) => `<li><strong>${esc(c[0])}</strong> : ${esc(c[2])}</li>`).join("")}</ul>`);
  h.push(`<details class="details details--ouvert-impression"><summary>Les bons réflexes après la réponse</summary><ul><li>Relisez et vérifiez les chiffres, les dates et les sources.</li><li>Demandez une amélioration précise : « plus court », « plus simple », « ajoute un exemple ».</li><li>Gardez vos meilleures demandes comme modèles.</li><li>Ne collez jamais de données personnelles ou confidentielles dans un outil grand public.</li></ul><p class="note">Outil ${VERSION} · ${new Date().toLocaleDateString("fr-BE")}</p></details>`);
  res.innerHTML = h.join("\n");
  annonce.textContent = `Qualité de la demande : ${ok} sur ${total}.`;
  document.getElementById("copier").addEventListener("click", () => copier(lignes.join("\n\n")));
}
function copier(texte) {
  const etat = document.getElementById("copie-etat");
  const secours = () => {
    const zone = document.getElementById("prompt-texte");
    const r = document.createRange(); r.selectNodeContents(zone);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    etat.textContent = "Le texte est sélectionné : utilisez Copier (Ctrl+C ou appui long).";
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(() => { etat.textContent = "Demande copiée. Collez-la dans l’IA de votre choix."; }, secours);
  else secours();
}

selProfil.addEventListener("change", () => { remplirModeles(); appliquerModele(); });
selModele.addEventListener("change", appliquerModele);
form.addEventListener("input", (e) => { if (e.target !== selModele && e.target !== selProfil) recalculer(); });
form.addEventListener("change", (e) => { if (e.target !== selModele && e.target !== selProfil) recalculer(); });
form.addEventListener("submit", (e) => e.preventDefault());
document.getElementById("exemple").addEventListener("click", () => { selProfil.value = "independant"; remplirModeles(); selModele.value = "client"; appliquerModele(); });
document.getElementById("effacer").addEventListener("click", () => { if (!confirmerEffacement()) return; selModele.value = ""; appliquerModele(); form.elements.questions.checked = false; form.elements.incertitudes.checked = false; recalculer(); });
brancherPDF(document.getElementById("pdf"), "Stell’ Prompt", VERSION);
document.getElementById("exemple").click();

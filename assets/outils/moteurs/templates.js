// Stell’ A-cademy — moteur « Stell’ Templates » (H8) : modèles pédagogiques à télécharger, avec exemple fictif.
// Aucun modèle de déclaration fiscale, de comptes annuels ni de document officiel à déposer.
import { csv, word } from "../commun/export.js";

export const VERSION_MOTEUR = "templates 1.0.0";
export const CATEGORIES = { entrepreneuriat: "Entrepreneuriat", organisation: "Organisation", formation: "Formation", budget: "Gestion budgétaire", communication: "Communication" };
export const FORMATS = { word: "Word", excel: "Excel (CSV)" };

const e = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const tableHTML = (entetes, lignes) => `<table><tr>${entetes.map((h) => `<th>${e(h)}</th>`).join("")}</tr>${lignes.map((l) => `<tr>${l.map((c) => `<td>${e(c)}</td>`).join("")}</tr>`).join("")}</table>`;
const doc = (titre, sections, pied = "Modèle pédagogique Stell’ A-cademy — à adapter à votre situation.") =>
  word(titre, `<h1>${e(titre)}</h1>${sections.map(([h, c]) => `<h2>${e(h)}</h2>${c}`).join("")}<p><em>${e(pied)}</em></p>`);
const vide = (n) => Array.from({ length: n }, () => "");

/** Chaque modèle : version vierge et exemple fictif complété. */
export const MODELES = [
  { id: "budget-mensuel", nom: "Budget mensuel", categorie: "budget", niveau: "Débutant", format: "excel", publics: "Particuliers, étudiants",
    notice: "Notez vos rentrées et vos dépenses prévues, puis le réel en fin de mois. L’écart montre où ajuster.",
    generer: (ex) => csv([["Poste", "Type", "Prévu (€)", "Réel (€)", "Écart (€)"], ...(ex ? [["Salaire ou revenus", "Rentrée", 1800, 1800, 0], ["Loyer", "Dépense", 750, 750, 0], ["Courses", "Dépense", 300, 342, 42], ["Transport", "Dépense", 80, 65, -15], ["Épargne", "Dépense", 150, 150, 0]] : [["", "Rentrée", "", "", ""], ["", "Dépense", "", "", ""]])]) },
  { id: "tresorerie", nom: "Plan de trésorerie sur 12 mois", categorie: "budget", niveau: "Intermédiaire", format: "excel", publics: "Indépendants, entreprises",
    notice: "Une ligne par recette ou dépense, une colonne par mois. Le solde de fin de mois devient le solde de départ du mois suivant.",
    generer: (ex) => { const mois = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
      return csv([["Poste", ...mois], ...(ex ? [["Solde de départ", 2000, ...vide(11)], ["Ventes encaissées", ...Array(12).fill(3000)], ["Loyer", ...Array(12).fill(-800)], ["Fournitures", ...Array(12).fill(-400)], ["Assurances", -600, ...vide(11)]] : [["Solde de départ", ...vide(12)], ["Recettes", ...vide(12)], ["Dépenses", ...vide(12)], ["Solde de fin de mois", ...vide(12)]])]); } },
  { id: "persona", nom: "Fiche profil client (persona)", categorie: "communication", niveau: "Débutant", format: "word", publics: "Entrepreneurs, étudiants",
    notice: "Décrivez un client type imaginaire mais réaliste, à partir de ce que vous savez vraiment de vos clients.",
    generer: (ex) => doc("Fiche profil client", [["Identité", ex ? "<p>Sophie, 38 ans, indépendante dans le bien-être, vit à Namur (personnage fictif).</p>" : "<p>Prénom, âge, situation, lieu :</p>"], ["Besoins et objectifs", ex ? "<p>Trouver plus de clients sans y passer ses soirées.</p>" : "<p>&nbsp;</p>"], ["Freins", ex ? "<p>Budget serré, peu de temps, méfiance envers les offres trop chères.</p>" : "<p>&nbsp;</p>"], ["Où la trouver", ex ? "<p>Groupes professionnels en ligne, salons locaux.</p>" : "<p>&nbsp;</p>"], ["Message qui lui parle", ex ? "<p>« Deux heures par semaine suffisent pour une communication régulière. »</p>" : "<p>&nbsp;</p>"]]) },
  { id: "planning-semaine", nom: "Planning de la semaine", categorie: "organisation", niveau: "Débutant", format: "word", publics: "Tous",
    notice: "Bloquez d’abord les tâches importantes, puis remplissez le reste. Gardez des moments libres pour l’imprévu.",
    generer: (ex) => doc("Planning de la semaine", [["Semaine du …", tableHTML(["Moment", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"], ex ? [["Matin", "Prospection", "Rendez-vous clients", "Production", "Production", "Administratif"], ["Après-midi", "Production", "Production", "Formation", "Rendez-vous", "Bilan de la semaine"]] : [["Matin", ...vide(5)], ["Après-midi", ...vide(5)], ["Soir", ...vide(5)]])], ["Les 3 priorités de la semaine", ex ? "<ol><li>Envoyer deux devis</li><li>Terminer le site</li><li>Préparer l’atelier de jeudi</li></ol>" : "<ol><li></li><li></li><li></li></ol>"]]) },
  { id: "checklist-lancement", nom: "Liste de préparation du lancement", categorie: "entrepreneuriat", niveau: "Débutant", format: "word", publics: "Futurs indépendants",
    notice: "Une liste de points à vérifier, à adapter avec votre guichet d’entreprises et vos conseillers. Elle ne remplace aucune démarche officielle.",
    generer: (ex) => doc("Liste de préparation du lancement", [["Le projet", "<ul><li>☐ Offre décrite en une phrase</li><li>☐ Clients cibles identifiés</li><li>☐ Prix testés auprès de quelques personnes</li></ul>"], ["L’argent", "<ul><li>☐ Budget de lancement estimé</li><li>☐ Réserve pour les premiers mois</li><li>☐ Rendez-vous pris avec un comptable</li></ul>"], ["Les démarches à vérifier", "<ul><li>☐ Rendez-vous avec un guichet d’entreprises</li><li>☐ Questions sur le statut préparées pour un professionnel</li><li>☐ Assurances à examiner</li></ul>"], ["Notes", ex ? "<p>Exemple fictif : rendez-vous comptable le 12, guichet le 15.</p>" : "<p>&nbsp;</p>"]]) },
  { id: "objectif-smart", nom: "Fiche objectif SMART", categorie: "formation", niveau: "Débutant", format: "word", publics: "Étudiants, tous",
    notice: "Formulez un objectif, puis vérifiez chacune des cinq lettres.",
    generer: (ex) => doc("Fiche objectif SMART", [["Mon objectif", ex ? "<p>Réussir l’examen de comptabilité de juin avec au moins 14/20.</p>" : "<p>&nbsp;</p>"], ["Vérification", tableHTML(["Critère", "Ma réponse"], [["Spécifique", ex ? "Examen de comptabilité" : ""], ["Mesurable", ex ? "14/20 minimum" : ""], ["Atteignable", ex ? "12/20 au dernier test, 6 semaines de révision" : ""], ["Pertinent", ex ? "Matière clé de mon année" : ""], ["Temporel", ex ? "Session de juin" : ""]])], ["Premières actions", ex ? "<ol><li>Planifier les révisions (Stell’ Learning)</li><li>Refaire les exercices ratés</li></ol>" : "<ol><li></li><li></li></ol>"]]) },
  { id: "compte-rendu", nom: "Compte rendu de réunion", categorie: "organisation", niveau: "Débutant", format: "word", publics: "Entreprises, associations",
    notice: "Notez les décisions et les actions, avec qui fait quoi et pour quand.",
    generer: (ex) => doc("Compte rendu de réunion", [["Informations", tableHTML(["Date", "Participants", "Objet"], [ex ? ["2 décembre", "Équipe projet (fictive)", "Lancement de l’atelier"] : vide(3)])], ["Décisions", ex ? "<ul><li>L’atelier aura lieu un jeudi sur deux.</li></ul>" : "<ul><li></li></ul>"], ["Actions", tableHTML(["Action", "Qui", "Pour quand"], ex ? [["Réserver la salle", "Léa", "5 décembre"], ["Préparer l’affiche", "Tom", "8 décembre"]] : [vide(3), vide(3)])]]) },
  { id: "calendrier-editorial", nom: "Calendrier éditorial", categorie: "communication", niveau: "Intermédiaire", format: "excel", publics: "Indépendants, entreprises",
    notice: "Planifiez vos publications : date, canal, sujet, format, statut.",
    generer: (ex) => csv([["Date", "Canal", "Sujet", "Format", "Statut"], ...(ex ? [["2026-12-07", "Réseau social", "Coulisses de l’atelier", "Photo", "Prévu"], ["2026-12-10", "Lettre d’information", "Offre de fin d’année", "Texte", "À écrire"], ["2026-12-14", "Site", "Témoignage (à demander)", "Article", "Idée"]] : [vide(5), vide(5)])]) },
  { id: "suivi-revisions", nom: "Suivi de révisions", categorie: "formation", niveau: "Débutant", format: "excel", publics: "Étudiants",
    notice: "Une ligne par chapitre : date de révision, niveau de maîtrise de 1 à 5, prochaine révision.",
    generer: (ex) => csv([["Matière", "Chapitre", "Date de révision", "Maîtrise (1-5)", "Prochaine révision"], ...(ex ? [["Comptabilité", "Bilan", "2026-12-01", 3, "2026-12-04"], ["Comptabilité", "TVA (exercices)", "2026-12-02", 2, "2026-12-03"]] : [vide(5), vide(5)])]) },
];

export function filtrer(recherche, { categorie, format } = {}) {
  const n = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const q = n(recherche).trim();
  return MODELES.filter((m) => (!categorie || m.categorie === categorie) && (!format || m.format === format) && (!q || n([m.nom, m.notice, m.publics].join(" ")).includes(q)));
}

export function fichier(id, exemple) {
  const m = MODELES.find((x) => x.id === id);
  if (!m) return null;
  return { nom: `${m.id}${exemple ? "-exemple" : ""}.${m.format === "word" ? "doc" : "csv"}`, type: m.format === "word" ? "application/msword" : "text/csv;charset=utf-8", contenu: m.generer(!!exemple) };
}

// Pages d’outils : « Enregistrer dans mon espace » et reprise d’une simulation enregistrée (?reprendre=ID).
// Sans compte, l’outil reste entièrement utilisable ; le bouton invite seulement à se connecter.
import { estConfigure } from "./config.js";
import { messageErreur } from "./logique.js";
import { serviceSupabase, serviceDemo } from "./service.js";
import { capturer, restituer } from "./saisies.js";

const reglages = document.querySelector("[data-sauvegarde]");
const apercu = reglages?.dataset.apercu === "1";
const outil = reglages?.dataset.outil || "";
const nomOutil = reglages?.dataset.nom || "Simulation";
const racine = reglages?.dataset.racine || "../../";
const lienEspace = (suite = "") => `${racine}mon-espace/${apercu ? "index.html" : ""}${suite}`;

export { capturer, restituer };

/** Les chiffres clés affichés (pour l’aperçu dans « Mes simulations »). */
function resumer() {
  return [...document.querySelectorAll("#res .chiffre")].slice(0, 4).map((c) => [
    c.querySelector("dt")?.textContent.trim().slice(0, 80) || "",
    c.querySelector(".chiffre__valeur")?.textContent.trim().slice(0, 40) || "",
  ]);
}

function ui() {
  const pdf = document.getElementById("pdf");
  const actions = pdf?.parentElement || document.querySelector(".outil__actions");
  if (!actions) return null;
  const bouton = Object.assign(document.createElement("button"), {
    type: "button", className: "bouton bouton--trait", textContent: "Enregistrer dans mon espace",
  });
  bouton.dataset.sauvegardeUi = "";
  const note = document.createElement("p");
  note.className = "note sauvegarde__note";
  note.setAttribute("role", "status");
  note.hidden = true;
  if (pdf) pdf.after(bouton); else actions.append(bouton);
  actions.after(note);
  return { bouton, note };
}

function dire(note, ...morceaux) {
  note.replaceChildren(...morceaux.map((m) => (typeof m === "string" ? document.createTextNode(m) : m)));
  note.hidden = false;
}
function lien(texte, href) { return Object.assign(document.createElement("a"), { textContent: texte, href }); }

/** « Poser une question sur ma simulation » : garde les résultats affichés, puis ouvre la messagerie. */
export const CLE_QUESTION = "stell-question-simulation";
function poserQuestion(evenement) {
  evenement.preventDefault();
  try {
    localStorage.setItem(CLE_QUESTION, JSON.stringify({ outil, nom: nomOutil, resume: resumer(), donnees: capturer(), ts: Date.now() }));
  } catch { /* sans stockage : la question part sans les chiffres */ }
  window.location.href = lienEspace(`?question=simulation&outil=${encodeURIComponent(nomOutil)}#messages`);
}

async function demarrer() {
  if (!outil || (!estConfigure() && !apercu)) return;
  document.querySelectorAll("[data-poser-question]").forEach((a) => a.addEventListener("click", poserQuestion));
  const elements = ui();
  if (!elements) return;
  const question = Object.assign(document.createElement("a"), {
    href: lienEspace(`?question=simulation&outil=${encodeURIComponent(nomOutil)}#messages`),
    className: "bouton bouton--trait", textContent: "Poser une question sur ma simulation",
  });
  question.addEventListener("click", poserQuestion);
  elements.bouton.after(question);
  const service = apercu || !estConfigure() ? serviceDemo([], { racine }) : await serviceSupabase();

  elements.bouton.addEventListener("click", async () => {
    const { bouton, note } = elements;
    if (!(await service.utilisateur())) {
      dire(note, "Connectez-vous (compte gratuit) pour retrouver cette simulation plus tard : ",
        lien("se connecter ou créer mon compte", lienEspace()), ". Pensez à revenir l’enregistrer ensuite.");
      return;
    }
    bouton.disabled = true;
    try {
      const date = new Date().toLocaleDateString("fr-BE", { day: "numeric", month: "long", year: "numeric" });
      await service.enregistrerSimulation({ outil, titre: `${nomOutil} · ${date}`, resume: resumer(), donnees: capturer() });
      dire(note, "Enregistré dans votre espace. ", lien("Voir mes simulations", lienEspace("#simulations")));
    } catch (e) {
      dire(note, messageErreur(e));
    } finally {
      bouton.disabled = false;
    }
  });

  const id = new URLSearchParams(window.location.search).get("reprendre");
  if (id) {
    try {
      const sim = await service.simulation(id);
      if (sim && sim.outil === outil) {
        restituer(sim.donnees);
        dire(elements.note, `Simulation reprise : « ${sim.titre} ». Modifiez vos chiffres, puis enregistrez à nouveau si besoin.`);
      } else {
        dire(elements.note, "Cette simulation est introuvable (supprimée, ou enregistrée avec un autre compte).");
      }
    } catch (e) {
      dire(elements.note, messageErreur(e));
    }
  }
}

demarrer().catch(() => { /* l’outil reste utilisable sans l’espace membre */ });

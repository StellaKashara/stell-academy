// Tableaux de sessions : affiche les places restantes quand la base est branchée.
import { estConfigure } from "./config.js";
import { libellePlaces } from "./logique.js";
import { client } from "./service.js";

async function afficherPlaces() {
  const cibles = document.querySelectorAll("[data-places]");
  if (!cibles.length || !estConfigure()) return;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc("places_restantes");
    if (error || !Array.isArray(data)) return;
    const parSession = Object.fromEntries(data.map((l) => [l.session_id, l.restantes]));
    cibles.forEach((el) => {
      const id = el.dataset.places;
      if (!(id in parSession)) return;
      const restantes = parSession[id];
      el.textContent = libellePlaces(restantes);
      el.classList.toggle("tableau__places--complet", restantes <= 0);
      const lien = document.querySelector(`[data-session="${CSS.escape(id)}"]`);
      if (lien && restantes <= 0) {
        lien.setAttribute("aria-disabled", "true");
        lien.firstChild.textContent = "Complet — nous écrire";
        lien.href = lien.href.replace(/mon-espace\/(index\.html)?\?inscription=.*/, "contact/");
      }
    });
  } catch {
    // Sans réseau ou sans base : le tableau reste utilisable tel quel.
  }
}

afficherPlaces();

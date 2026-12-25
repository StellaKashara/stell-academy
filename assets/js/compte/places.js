// Tableaux de sessions des pages pôles : quand la base est branchée, les dates, lieux, prix et places
// viennent de la base (modifiables dans l’espace admin). Sans réseau, le tableau écrit dans la page reste affiché.
import { estConfigure } from "./config.js";
import { libellePlaces, celluleDate, cellulePrix } from "./logique.js";
import { client, normaliser } from "./service.js";

function h(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) if (valeur != null) el.setAttribute(cle, valeur);
  for (const enfant of enfants.flat()) {
    if (enfant == null || enfant === false) continue;
    el.append(enfant instanceof Node ? enfant : document.createTextNode(String(enfant)));
  }
  return el;
}

function ligne(s, restantes, lienInscription, aConfirmer = false) {
  const d = celluleDate(s);
  const p = cellulePrix(s);
  if (aConfirmer) {
    // Dates pas encore fixées : pas d’inscription, on propose d’être prévenu/e.
    return h("tr", {},
      h("td", { class: "tableau__date" }, d.jour, h("br"), h("span", { class: "note" }, `${String(s.date).slice(0, 4)} · date à confirmer`)),
      h("td", {}, h("strong", {}, s.titre)),
      h("td", {}, s.format),
      h("td", {}, s.lieu || "À confirmer"),
      h("td", {}, p.prix, p.details ? [h("br"), h("span", { class: "note" }, p.details)] : null),
      h("td", { class: "tableau__action" },
        h("a", { href: lienInscription.contact }, "Être prévenu/e", h("span", { class: "visuellement-cache" }, ` de la date de « ${s.titre} »`), " →")));
  }
  const complet = restantes != null && restantes <= 0;
  const action = complet
    ? h("a", { href: lienInscription.contact, "aria-disabled": "true" }, "Complet — nous écrire")
    : h("a", { href: lienInscription.session(s.id) }, "S’inscrire", h("span", { class: "visuellement-cache" }, ` à « ${s.titre} »`), " →");
  return h("tr", {},
    h("td", { class: "tableau__date" }, d.jour, h("br"), h("span", { class: "note" }, d.detail)),
    h("td", {}, h("strong", {}, s.titre)),
    h("td", {}, s.format),
    h("td", {}, s.lieu || "Lieu communiqué bientôt"),
    h("td", {}, p.prix, p.details ? [h("br"), h("span", { class: "note" }, p.details)] : null),
    h("td", { class: "tableau__action" }, action,
      h("span", { class: `tableau__places${complet ? " tableau__places--complet" : ""}` }, libellePlaces(restantes))));
}

async function actualiser() {
  const tableaux = document.querySelectorAll("[data-sessions-pole]");
  if (!tableaux.length || !estConfigure()) return;
  try {
    const sb = await client();
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const [sessions, places] = await Promise.all([
      sb.from("sessions").select("*").eq("publiee", true).gte("jour", aujourdhui).order("jour"),
      sb.rpc("places_restantes"),
    ]);
    if (sessions.error || !Array.isArray(sessions.data)) return;
    const restantes = places.error || !Array.isArray(places.data)
      ? {} : Object.fromEntries(places.data.map((l) => [l.session_id, l.restantes]));
    const toutes = sessions.data.map(normaliser);
    tableaux.forEach((zone) => {
      const pole = Number(zone.dataset.sessionsPole);
      const racine = zone.dataset.racine || "../../";
      const fin = zone.dataset.apercu === "1" ? "index.html" : "";
      const liens = {
        session: (id) => `${racine}mon-espace/${fin}?inscription=${encodeURIComponent(id)}`,
        contact: `${racine}contact/${fin}`,
      };
      const aConfirmer = zone.dataset.datesAConfirmer === "1";
      const lignes = toutes.filter((s) => s.pole === pole).map((s) => ligne(s, restantes[s.id], liens, aConfirmer));
      const corps = zone.querySelector("tbody");
      if (!corps) return;
      if (lignes.length) corps.replaceChildren(...lignes);
      else zone.replaceWith(h("p", { class: "note" }, "Les prochaines dates seront annoncées ici."));
    });
  } catch {
    // Sans réseau ou sans base : le tableau écrit dans la page reste utilisable.
  }
}

actualiser();

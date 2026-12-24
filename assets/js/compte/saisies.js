// Saisies d’une page d’outil : photographie et remise en place (sauvegarde, question, retour de paiement).

export function zone() { return document.querySelector("main"); }
function listes() { return [...zone().querySelectorAll("[data-liste]")]; }

/** Photographie des saisies de la page (champs simples + lignes des listes). */
export function capturer() {
  const blocs = listes();
  const champs = [];
  zone().querySelectorAll("input[name], select[name], textarea[name]").forEach((el) => {
    if (blocs.some((b) => b.contains(el)) || el.closest("[data-sauvegarde-ui], .recherche, [data-form-connexion]")) return;
    if (["file", "button", "submit", "hidden", "password", "reset"].includes(el.type)) return;
    if (el.type === "checkbox" || el.type === "radio") champs.push([el.name, el.value, el.checked]);
    else champs.push([el.name, String(el.value).slice(0, 5000)]);
  });
  return { champs, listes: blocs.map((b) => (b.stellListe ? b.stellListe.lire() : null)) };
}

/** Remet les saisies en place, puis prévient l’outil pour qu’il recalcule. */
export function restituer(donnees) {
  const blocs = listes();
  (donnees.listes || []).forEach((lignes, i) => {
    if (Array.isArray(lignes) && blocs[i]?.stellListe) blocs[i].stellListe.remplir(lignes);
  });
  const vus = {};
  for (const [nom, valeur, coche] of donnees.champs || []) {
    if (typeof nom !== "string") continue;
    const candidats = [...zone().querySelectorAll(`[name="${CSS.escape(nom)}"]`)]
      .filter((el) => !blocs.some((b) => b.contains(el)));
    if (!candidats.length) continue;
    const premier = candidats[0];
    if (premier.type === "radio") {
      const cible = candidats.find((el) => el.value === valeur);
      if (cible && coche) cible.checked = true;
      continue;
    }
    const n = vus[nom] = (vus[nom] ?? -1) + 1;
    const el = candidats[n];
    if (!el) continue;
    if (el.type === "checkbox") el.checked = Boolean(coche);
    else el.value = valeur;
  }
  zone().querySelectorAll("form").forEach((f) => {
    f.dispatchEvent(new Event("input", { bubbles: true }));
    f.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

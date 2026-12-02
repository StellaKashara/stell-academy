// Carrefour illustré (cahier des charges H3) : feu de A, météo, piéton, trajectoires.
// Les explications citent uniquement des articles lus dans les textes officiels.
// « Une combinaison graphique ne devient pas automatiquement une question valide » : cette page n'est pas un exercice noté.
import { aujourdhui } from "./stockage.js";
import { appliquerAffichage } from "./commun.js";

appliquerAffichage();
const form = document.getElementById("scene-reglages");
const NOUVEAU = aujourdhui() >= "2027-06-01";
const REF = NOUVEAU
  ? { droite: "Code de la voie publique, art. 11, § 2", feux: "Code de la voie publique, art. 57, § 2", pietonFeu: "Code de la voie publique, art. 11, § 3, 5°", pieton: "Code de la voie publique, art. 11, § 3, 5°", brouillard: "Code de la voie publique, art. 44, § 4" }
  : { droite: "code de la route, art. 12.3.1", feux: "code de la route, art. 61.1 (identique dans les trois régions)", pietonFeu: "code de la route, art. 40.4.1", pieton: "code de la route, art. 40.4.2", brouillard: "code de la route, art. 30.1" };

function svg(r) {
  const brume = r.meteo === "brouillard" ? '<rect width="400" height="400" fill="#E8E4DE" opacity=".55"/>' : "";
  const pluie = r.meteo === "pluie" ? Array.from({ length: 60 }, (_, k) => `<line x1="${(k * 47) % 400}" y1="${(k * 83) % 400}" x2="${(k * 47) % 400 - 6}" y2="${(k * 83) % 400 + 14}" stroke="#7FA3C4" stroke-width="2" opacity=".7"/>`).join("") : "";
  const feuCouleur = { rouge: "#C0392B", vert: "#2E8B57" }[r.feu];
  const feu = r.feu === "aucun" ? "" : `<g aria-hidden="true"><rect x="232" y="268" width="22" height="50" rx="4" fill="#2E211A"/><circle cx="243" cy="282" r="7" fill="${r.feu === "rouge" ? feuCouleur : "#5a4a40"}"/><circle cx="243" cy="304" r="7" fill="${r.feu === "vert" ? feuCouleur : "#5a4a40"}"/></g>`;
  const pieton = r.pieton ? '<g aria-hidden="true"><rect x="160" y="246" width="80" height="20" fill="url(#zebra)"/><circle cx="214" cy="244" r="7" fill="#6B4A36"/><rect x="209" y="251" width="10" height="18" rx="3" fill="#6B4A36"/></g>' : "";
  const traj = r.trajectoires ? '<path d="M180 330 V 120" stroke="#1F5FA8" stroke-width="3" stroke-dasharray="8 6" fill="none" marker-end="url(#fl)"/><path d="M330 180 H 70" stroke="#C26A1B" stroke-width="3" stroke-dasharray="8 6" fill="none" marker-end="url(#fl2)"/>' : "";
  return `<svg viewBox="0 0 400 400" role="img" aria-label="Carrefour en croix : voiture A au sud, voiture B à l’est${r.feu !== "aucun" ? ", feu " + r.feu + " pour A" : ""}${r.pieton ? ", un piéton traverse devant A" : ""}, météo ${r.meteo}">
  <defs><pattern id="zebra" width="10" height="20" patternUnits="userSpaceOnUse"><rect width="5" height="20" fill="#fff"/></pattern>
  <marker id="fl" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1F5FA8"/></marker>
  <marker id="fl2" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#C26A1B"/></marker></defs>
  <rect width="400" height="400" fill="#9DB58A"/>
  <rect x="150" y="0" width="100" height="400" fill="#6E6A66"/><rect x="0" y="150" width="400" height="100" fill="#6E6A66"/>
  <path d="M200 0 V150 M200 250 V400 M0 200 H150 M250 200 H400" stroke="#F3EFE8" stroke-width="3" stroke-dasharray="14 12"/>
  ${pieton}${traj}
  <g aria-hidden="true"><rect x="163" y="300" width="34" height="58" rx="7" fill="#1F5FA8"/><text x="180" y="335" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">A</text></g>
  <g aria-hidden="true"><rect x="290" y="163" width="58" height="34" rx="7" fill="#C26A1B"/><text x="319" y="187" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">B</text></g>
  ${feu}${pluie}${brume}</svg>`;
}

function regle(r) {
  const p = [];
  if (r.feu === "aucun") {
    p.push(`<p><strong>Pas de feu, pas de panneau, pas d’agent : priorité de droite.</strong> B arrive par la droite de A. A doit lui céder ${NOUVEAU ? "la priorité" : "le passage"}.</p><p class="note">Source : ${REF.droite}.</p>`);
  } else if (r.feu === "rouge") {
    p.push(`<p><strong>Feu rouge pour A.</strong> Le feu rouge interdit de franchir la ligne d’arrêt (ou, s’il n’y en a pas, le feu lui-même) : A s’arrête.</p><p class="note">Source : ${REF.feux}.</p>`);
  } else {
    p.push(`<p><strong>Feu vert pour A.</strong> Le feu vert autorise A à franchir le feu. Il reste prudent et laisse les piétons déjà engagés terminer leur traversée.</p><p class="note">Sources : ${REF.feux} ; ${REF.pietonFeu}.</p>`);
  }
  if (r.pieton) {
    p.push(r.feu === "aucun"
      ? `<p><strong>Piéton sur le passage.</strong> Sans feu ni agent, A approche du passage à allure modérée et cède ${NOUVEAU ? "la priorité" : "le passage"} au piéton engagé ou sur le point de s’engager.</p><p class="note">Source : ${REF.pieton}.</p>`
      : `<p><strong>Piéton sur le passage.</strong> Aux feux, même quand c’est vert pour lui, le conducteur laisse le piéton régulièrement engagé terminer sa traversée.</p><p class="note">Source : ${REF.pietonFeu}.</p>`);
  }
  if (r.meteo !== "clair") {
    const condition = NOUVEAU
      ? "en cas de brouillard, de neige ou de fortes précipitations réduisant la visibilité à moins de 100 m environ"
      : "en cas de brouillard ou de neige réduisant la visibilité à moins de 100 m environ, ainsi qu’en cas de forte pluie";
    p.push(`<p><strong>${r.meteo === "pluie" ? "Forte pluie" : "Brouillard"}.</strong> Si le véhicule en est muni, le feu de brouillard arrière doit être utilisé ${condition}. La vitesse doit toujours rester adaptée à la visibilité.</p><p class="note">Source : ${REF.brouillard}.</p>`);
  }
  p.push(`<p class="note">Règles ${NOUVEAU ? "du Code de la voie publique (à partir du 1er juin 2027)" : "actuelles (jusqu’au 31 mai 2027)"}. <a href="../lecons/priorites/">Revoir la leçon sur les priorités</a>.</p>`);
  return p.join("");
}

function maj() {
  const r = { feu: form.elements.feu.value, meteo: form.elements.meteo.value, pieton: form.elements.pieton.checked, trajectoires: form.elements.trajectoires.checked };
  document.getElementById("scene").innerHTML = svg(r);
  document.getElementById("explication").innerHTML = regle(r);
}
form.addEventListener("change", maj);
form.addEventListener("reset", () => setTimeout(maj, 0));
maj();

// Stell’ A-cademy — télécharger la méditation du jour en image (PNG), dessinée dans le navigateur. Rien n’est envoyé.
const L = 1080;              // largeur de l’image
const M = 90;                // marge
const C = { fond: "#FBF7F1", texte: "#2E211A", doux: "#5E4636", lien: "#6B4A36", vert: "#E6EDE1", vertBord: "#A3BC97", rose: "#F3E6DB", filet: "#E2D6C4" };
const TITRE = '"Bodoni Moda", Didot, Georgia, serif';
const TEXTE = 'Manrope, "Helvetica Neue", Arial, sans-serif';

function lignes(ctx, texte, largeur) {
  const mots = texte.split(/ +/); // les espaces insécables restent dans le mot
  const res = [];
  let ligne = "";
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (ctx.measureText(essai).width > largeur && ligne) { res.push(ligne); ligne = mot; } else ligne = essai;
  }
  if (ligne) res.push(ligne);
  return res;
}

/** Dessine la méditation ; renvoie la hauteur utilisée (appel à blanc possible avec dessiner = false). */
const typo = (x) => x.replace(/« /g, "«\u00a0").replace(/ (»|:|;|\?|!)/g, "\u00a0$1");

function dessiner(ctx, t0, dessiner = true) {
  const t = { ...t0, titre: typo(t0.titre), situation: typo(t0.situation), regard: typo(t0.regard), lecon: typo(t0.lecon) };
  let y = M;
  const largeur = L - 2 * M;
  const texte = (police, couleur, contenu, x, interligne, maxL) => {
    ctx.font = police; ctx.fillStyle = couleur;
    const ls = lignes(ctx, contenu, maxL);
    for (const l of ls) { if (dessiner) ctx.fillText(l, x, y); y += interligne; }
  };
  ctx.textBaseline = "top";
  // En-tête : thème + signature
  ctx.font = `700 26px ${TEXTE}`;
  const theme = t.theme.toUpperCase();
  ctx.letterSpacing = "4px";
  if (dessiner) { ctx.fillStyle = C.lien; ctx.fillText(theme, M, y); ctx.fillRect(M, y + 40, Math.min(ctx.measureText(theme).width, largeur * 0.6), 3); }
  ctx.letterSpacing = "0px";
  ctx.font = `italic 34px ${TITRE}`;
  if (dessiner) { ctx.fillStyle = C.texte; ctx.textAlign = "right"; ctx.fillText("by Stella K.", L - M, y - 4); ctx.textAlign = "left"; }
  y += 90;
  texte(`400 58px ${TITRE}`, C.texte, t.titre, M, 70, largeur);
  y += 26;
  texte(`italic 400 32px ${TEXTE}`, C.texte, t.situation, M, 52, largeur);
  y += 34;
  // Encadrés « Un autre regard » et « À retenir »
  for (const [titre, corps, fond, bord, poids] of [["UN AUTRE REGARD", t.regard, C.vert, C.vertBord, 400], ["À RETENIR", t.lecon, C.rose, C.lien, 700]]) {
    const debut = y;
    ctx.font = `${poids} 31px ${TEXTE}`;
    const n = lignes(ctx, corps, largeur - 80).length;
    const h = 40 + 44 + n * 50 + 34;
    if (dessiner) { ctx.fillStyle = fond; ctx.fillRect(M, debut, largeur, h); ctx.fillStyle = bord; ctx.fillRect(M, debut, 6, h); }
    y = debut + 40;
    ctx.letterSpacing = "4px";
    texte(`700 22px ${TEXTE}`, C.texte, titre, M + 44, 44, largeur);
    ctx.letterSpacing = "0px";
    texte(`${poids} 31px ${TEXTE}`, C.texte, corps, M + 44, 50, largeur - 80);
    y = debut + h + 30;
  }
  // Pied
  y += 10;
  if (dessiner) { ctx.fillStyle = C.filet; ctx.fillRect(M, y, largeur, 2); }
  y += 26;
  if (dessiner) {
    ctx.font = `400 34px ${TITRE}`; ctx.fillStyle = C.texte; ctx.fillText("Stell’\u00a0A-cademy", M, y);
    ctx.font = `500 24px ${TEXTE}`; ctx.fillStyle = C.doux; ctx.textAlign = "right"; ctx.fillText("stellacademy.com", L - M, y + 8); ctx.textAlign = "left";
  }
  return y + 50 + M;
}

const nomFichier = (t) => "meditation-" + t.theme.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/^(la |le |les |l’|l')/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".png";

/** Crée l’image et la propose : partage (iPhone, iPad : « Enregistrer l’image ») ou téléchargement. */
export async function telechargerMeditation(t) {
  try { await document.fonts?.ready; } catch { /* polices de secours */ }
  const canvas = document.createElement("canvas");
  const mesure = canvas.getContext("2d");
  const hauteur = Math.ceil(dessiner(mesure, t, false));
  canvas.width = L; canvas.height = hauteur;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = C.fond; ctx.fillRect(0, 0, L, hauteur);
  dessiner(ctx, t, true);
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  const nom = nomFichier(t);
  const fichier = new File([blob], nom, { type: "image/png" });
  const url = URL.createObjectURL(blob);
  // Téléphone et tablette : l’image s’affiche, puis un toucher l’enregistre dans Photos (Apple n’autorise pas un site
  // à écrire dans la galerie sans ce geste). Ordinateur : téléchargement direct.
  if ("ontouchend" in document || navigator.maxTouchPoints > 0) { afficherImage(url, fichier, t); return; }
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function afficherImage(url, fichier, t) {
  const fenetre = document.createElement("dialog");
  fenetre.className = "image-meditation";
  fenetre.setAttribute("aria-label", "Votre méditation en image");
  const partage = navigator.canShare?.({ files: [fichier] });
  fenetre.innerHTML = `<div class="image-meditation__boite">
      <img src="${url}" alt="Méditation : ${t.theme.replace(/"/g, "&quot;")}">
      ${partage ? `<button type="button" class="bouton bouton--plein" data-enregistrer>Enregistrer dans Photos</button>
      <p class="note">Touchez le bouton, puis «&nbsp;Enregistrer l’image&nbsp;».</p>`
        : `<p class="note">Appuyez longuement sur l’image, puis «&nbsp;Enregistrer dans Photos&nbsp;».</p>`}
      <button type="button" class="bouton bouton--trait" data-fermer>Fermer</button>
    </div>`;
  document.body.append(fenetre);
  const fermer = () => { fenetre.close(); fenetre.remove(); URL.revokeObjectURL(url); };
  fenetre.querySelector("[data-fermer]").addEventListener("click", fermer);
  fenetre.addEventListener("cancel", fermer);
  fenetre.querySelector("[data-enregistrer]")?.addEventListener("click", async () => {
    // Appel immédiat dans le toucher : Safari ouvre alors le menu de partage (« Enregistrer l’image » → Photos).
    try { await navigator.share({ files: [fichier] }); fermer(); } catch { /* menu fermé : l’image reste affichée */ }
  });
  fenetre.showModal();
}

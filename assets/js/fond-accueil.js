// Stell’ A-cademy — fond animé du haut de la page d’accueil.
// Trois styles : « lueurs » (taches de lumière floues), « lignes » (fines lignes ondulantes), « poussiere » (points dorés).
// Mouvement lent et discret ; immobile si l’appareil demande de réduire les animations ; arrêté quand la page est cachée.
const section = document.querySelector("[data-fond-anime]");
const fond = section?.querySelector(".hero__fond");
const STYLES = { lueurs: "Lueurs dorées", lignes: "Lignes fines", poussiere: "Poussière d’or" };
const reduire = window.matchMedia("(prefers-reduced-motion: reduce)");
let arreter = () => {};

function lueurs() {
  fond.innerHTML = '<span class="lueur lueur--1"></span><span class="lueur lueur--2"></span><span class="lueur lueur--3"></span><span class="lueur lueur--4"></span>';
}

function lignes() {
  // Chaque ligne est deux fois plus large que l’écran et glisse de la moitié : la vague boucle sans à-coup.
  const vague = (y, amp, n) => {
    let d = `M0 ${y}`;
    const pas = 2400 / n;
    for (let i = 0; i < n; i++) d += ` q${pas / 4} ${-amp} ${pas / 2} 0 t${pas / 2} 0`;
    return d;
  };
  const traits = [
    [120, 26, 6, 38, 0.32], [210, 40, 4, 52, 0.22], [300, 18, 8, 30, 0.28], [390, 34, 4, 64, 0.18], [470, 22, 6, 44, 0.24],
  ].map(([y, amp, n, duree, op], i) =>
    `<path class="ligne" style="--duree:${duree}s;--sens:${i % 2 ? "reverse" : "normal"};opacity:${op}" d="${vague(y, amp, n)}"/>`).join("");
  fond.innerHTML = `<svg class="lignes" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" focusable="false">${traits}</svg>`;
}

function poussiere() {
  const toile = document.createElement("canvas");
  toile.className = "poussiere";
  fond.replaceChildren(toile);
  const ctx = toile.getContext("2d");
  let l = 0, h = 0, points = [], boucle = 0, derniere = 0;
  const taille = () => {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    l = fond.clientWidth; h = fond.clientHeight;
    toile.width = l * r; toile.height = h * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
    const nb = Math.round(Math.min(90, (l * h) / 9000));
    points = Array.from({ length: nb }, () => nouveau(true));
  };
  const nouveau = (partout) => ({
    x: Math.random() * l, y: partout ? Math.random() * h : h + 10,
    r: 0.6 + Math.random() * 1.8, v: 6 + Math.random() * 14, phase: Math.random() * Math.PI * 2, derive: (Math.random() - 0.5) * 8,
  });
  const dessiner = (t) => {
    const dt = derniere ? Math.min(0.05, (t - derniere) / 1000) : 0;
    derniere = t;
    ctx.clearRect(0, 0, l, h);
    for (const p of points) {
      if (!reduire.matches) { p.y -= p.v * dt; p.x += p.derive * dt; }
      if (p.y < -10) Object.assign(p, nouveau(false));
      const eclat = 0.35 + 0.35 * Math.sin(t / 900 + p.phase);
      ctx.beginPath();
      ctx.fillStyle = `rgba(232, 201, 177, ${eclat})`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduire.matches) boucle = requestAnimationFrame(dessiner);
  };
  const visibilite = () => {
    cancelAnimationFrame(boucle);
    if (!document.hidden) { derniere = 0; boucle = requestAnimationFrame(dessiner); }
  };
  const surTaille = () => { taille(); if (reduire.matches) dessiner(0); };
  taille();
  boucle = requestAnimationFrame(dessiner);
  window.addEventListener("resize", surTaille);
  document.addEventListener("visibilitychange", visibilite);
  arreter = () => {
    cancelAnimationFrame(boucle);
    window.removeEventListener("resize", surTaille);
    document.removeEventListener("visibilitychange", visibilite);
  };
}

function appliquer(style) {
  if (!STYLES[style]) style = "lueurs";
  arreter(); arreter = () => {};
  section.dataset.style = style;
  ({ lueurs, lignes, poussiere })[style]();
  for (const b of section.querySelectorAll("[data-choix-fond]")) b.setAttribute("aria-pressed", String(b.dataset.choixFond === style));
}

if (section && fond) {
  let style = section.dataset.style;
  try { style = new URLSearchParams(location.search).get("fond") || style; } catch { /* rien */ }
  // Aperçu privé : petit sélecteur pour comparer les trois styles (absent du site public).
  if (section.dataset.apercu === "1") {
    const choix = document.createElement("div");
    choix.className = "choix-fond";
    choix.setAttribute("role", "group");
    choix.setAttribute("aria-label", "Comparer les fonds animés");
    choix.innerHTML = '<span>Fond :</span>' + Object.entries(STYLES)
      .map(([k, v]) => `<button type="button" data-choix-fond="${k}" aria-pressed="false">${v}</button>`).join("");
    choix.addEventListener("click", (e) => { const b = e.target.closest("[data-choix-fond]"); if (b) appliquer(b.dataset.choixFond); });
    section.append(choix);
  }
  appliquer(style);
}

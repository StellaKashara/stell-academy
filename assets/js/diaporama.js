// Accueil : les photos de l’arrière-plan se succèdent en fondu, avec un léger zoom (CSS).
// Rien ne bouge si l'appareil demande de réduire les animations.
(() => {
  const imgs = [...document.querySelectorAll(".diaporama img")];
  if (imgs.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let i = 0, minuteur = null;
  const suivante = () => {
    imgs[i].classList.remove("actif");
    i = (i + 1) % imgs.length;
    imgs[i].classList.add("actif");
  };
  const demarrer = () => { if (!minuteur) minuteur = setInterval(suivante, 6000); };
  const arreter = () => { clearInterval(minuteur); minuteur = null; };
  document.addEventListener("visibilitychange", () => (document.hidden ? arreter() : demarrer()));
  demarrer();
})();

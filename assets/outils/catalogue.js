// Stell’ A-cademy — filtres du catalogue « Simulateurs & Outils » (recherche, catégorie, profil).
document.addEventListener("DOMContentLoaded", function () {
  var form = document.querySelector("[data-filtres]");
  if (!form) return;
  var cartes = Array.prototype.slice.call(document.querySelectorAll(".carte-outil"));
  var sections = Array.prototype.slice.call(document.querySelectorAll("[data-categorie-section]"));
  var compte = document.querySelector("[data-filtres-compte]");
  var vide = document.querySelector("[data-filtres-vide]");
  function normaliser(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function filtrer() {
    var q = normaliser(form.elements.q.value).trim();
    var cat = form.elements.categorie.value;
    var pub = form.elements.public.value;
    var vus = {};
    cartes.forEach(function (c) {
      var ok = (!cat || c.dataset.categorie === cat) &&
        (!pub || c.dataset.publics.split(" ").indexOf(pub) !== -1 || c.dataset.publics.indexOf(pub) !== -1) &&
        (!q || q.split(/\s+/).every(function (mot) { return normaliser(c.dataset.texte).indexOf(mot) !== -1; }));
      c.hidden = !ok;
      if (ok) vus[c.dataset.slug || c.dataset.texte] = true;
    });
    sections.forEach(function (s) {
      s.hidden = !s.querySelector(".carte-outil:not([hidden])");
    });
    var n = Object.keys(vus).length; // un outil présent dans une rubrique et dans sa catégorie ne compte qu'une fois
    compte.textContent = n + (n > 1 ? " outils" : " outil");
    vide.hidden = n !== 0;
  }
  form.addEventListener("input", filtrer);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  filtrer();
});

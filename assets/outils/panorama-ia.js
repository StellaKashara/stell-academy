// Stell’ A-cademy — filtres du « Stell’ Panorama IA » (besoin, gratuit, éditeur européen).
const form = document.querySelector("[data-panorama]");
const boutons = [...form.querySelectorAll("[data-besoin]")];
const sections = [...document.querySelectorAll("[data-besoin-section]")];
const compte = document.querySelector("[data-panorama-compte]");
let besoin = "";
function filtrer() {
  const gratuit = form.elements.gratuit.checked, europe = form.elements.europe.checked;
  let n = 0;
  sections.forEach((s) => {
    let visibles = 0;
    s.querySelectorAll(".ia-carte").forEach((c) => {
      const ok = (!gratuit || c.dataset.gratuit !== "non") && (!europe || c.dataset.europe === "1");
      c.hidden = !ok; if (ok) visibles++;
    });
    s.hidden = (besoin && s.dataset.besoinSection !== besoin) || !visibles;
    if (!s.hidden) n += visibles;
  });
  boutons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.besoin === besoin ? "true" : "false"));
  compte.textContent = n + (n > 1 ? " outils" : " outil");
}
boutons.forEach((b) => b.addEventListener("click", () => { besoin = b.dataset.besoin; filtrer(); }));
form.addEventListener("change", filtrer);
// Lien direct vers un besoin (ex. …/panorama-ia/index.html#traduire)
const ancre = decodeURIComponent(location.hash.slice(1));
if (sections.some((s) => s.dataset.besoinSection === ancre)) { besoin = ancre; }
filtrer();
if (besoin) document.getElementById(besoin)?.scrollIntoView();

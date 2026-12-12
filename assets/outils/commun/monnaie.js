// Stell’ A-cademy — choix de la monnaie dans les simulateurs de budget (vie quotidienne).
// Aucune conversion : la personne saisit ses montants dans sa monnaie, seul l'affichage change.
// Le choix (un code de trois lettres, aucun montant) est gardé sur l'appareil, un par simulateur.
import { definirMonnaie, monnaieActive, symboleMonnaie, adapterMonnaie } from "./format.js";

/** Monnaies en circulation (ISO 4217), sans les codes techniques ni les monnaies remplacées. */
export const MONNAIES = ("AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG").split(" ");

/** Les plus utilisées par le public du site, en tête de liste. */
export const POPULAIRES = ["EUR", "USD", "GBP", "CHF", "CAD", "XOF", "XAF", "CDF", "MAD", "DZD", "TND", "RWF", "BIF"];

// Pays et mots courants, pour trouver une monnaie en tapant le nom de son pays.
const PAYS = {
  EUR: "Belgique France Luxembourg Pays-Bas Allemagne Espagne Italie Portugal Europe zone euro",
  USD: "États-Unis Amérique USA", GBP: "Royaume-Uni Angleterre", CHF: "Suisse", CAD: "Canada Québec",
  XOF: "Sénégal Côte d'Ivoire Mali Burkina Faso Bénin Togo Niger Guinée-Bissau UEMOA",
  XAF: "Cameroun Gabon Congo Brazzaville Tchad Centrafrique Guinée équatoriale CEMAC",
  CDF: "RDC République démocratique du Congo Kinshasa", MAD: "Maroc", DZD: "Algérie", TND: "Tunisie",
  RWF: "Rwanda", BIF: "Burundi", GNF: "Guinée Conakry", HTG: "Haïti", KMF: "Comores", MGA: "Madagascar",
  MUR: "Maurice", DJF: "Djibouti", MRU: "Mauritanie", TRY: "Turquie", NGN: "Nigeria", GHS: "Ghana",
  KES: "Kenya", UGX: "Ouganda", TZS: "Tanzanie", AOA: "Angola", ETB: "Éthiopie", ZAR: "Afrique du Sud",
  EGP: "Égypte", LBP: "Liban", SYP: "Syrie", IQD: "Irak", AFN: "Afghanistan", PKR: "Pakistan",
  INR: "Inde", CNY: "Chine", JPY: "Japon", VND: "Vietnam", PHP: "Philippines", BRL: "Brésil",
  RON: "Roumanie", PLN: "Pologne", ALL: "Albanie", MKD: "Macédoine du Nord", RSD: "Serbie",
  BAM: "Bosnie", UAH: "Ukraine", RUB: "Russie", XPF: "Polynésie française Nouvelle-Calédonie",
  CVE: "Cap-Vert", STN: "Sao Tomé", SCR: "Seychelles", SDG: "Soudan", SSP: "Soudan du Sud", SOS: "Somalie",
  ERN: "Érythrée", LYD: "Libye", GMD: "Gambie", SLE: "Sierra Leone", LRD: "Liberia", MZN: "Mozambique",
  ZMW: "Zambie", MWK: "Malawi", AED: "Émirats arabes unis Dubaï", SAR: "Arabie saoudite", QAR: "Qatar",
  ILS: "Israël", JOD: "Jordanie", AMD: "Arménie", GEL: "Géorgie", DOP: "République dominicaine",
  MXN: "Mexique", COP: "Colombie", PEN: "Pérou", AUD: "Australie", NZD: "Nouvelle-Zélande", NOK: "Norvège",
  SEK: "Suède", DKK: "Danemark", CZK: "Tchéquie", HUF: "Hongrie", ISK: "Islande", MDL: "Moldavie",
};

let noms = null;
try { noms = new Intl.DisplayNames(["fr"], { type: "currency" }); } catch { noms = null; }

/** Nom de la monnaie en français, avec une majuscule (« Franc CFA (BCEAO) »). */
export function nomMonnaie(code) {
  let n = "";
  try { n = noms ? noms.of(code) : ""; } catch { n = ""; }
  if (!n || n === code) return code;
  return n.charAt(0).toUpperCase() + n.slice(1);
}

const sansAccents = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Monnaies qui correspondent à une recherche (nom, code ou pays), triées par nom. */
export function chercherMonnaies(recherche = "") {
  const q = sansAccents(recherche);
  const tri = (a, b) => nomMonnaie(a).localeCompare(nomMonnaie(b), "fr");
  const liste = MONNAIES.filter((c) => !q || sansAccents(`${c} ${nomMonnaie(c)} ${PAYS[c] || ""}`).includes(q));
  return liste.sort(tri);
}

const cle = (outil) => `stell-monnaie:${outil}`;

/** Monnaie gardée pour ce simulateur (euro si rien n'est gardé). */
export function monnaieGardee(outil) {
  try {
    const c = localStorage.getItem(cle(outil));
    return c && MONNAIES.includes(c) ? c : "EUR";
  } catch { return "EUR"; }
}

function garder(outil, code) {
  try {
    if (code === "EUR") localStorage.removeItem(cle(outil));
    else localStorage.setItem(cle(outil), code);
  } catch { /* navigation privée : le choix vaut pour cette visite */ }
}

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const option = (c, choisi) => `<option value="${c}"${c === choisi ? " selected" : ""}>${esc(nomMonnaie(c))} · ${c}</option>`;

/**
 * Ajoute le choix de la monnaie en tête du formulaire et adapte les symboles € de la zone de l'outil.
 * À appeler avant le premier calcul.
 * @param {{ outil: string, form: HTMLFormElement, zone: Element, onChange: () => void }} options
 */
export function brancherMonnaie({ outil, form, zone, onChange }) {
  definirMonnaie(monnaieGardee(outil));

  const bloc = document.createElement("div");
  bloc.className = "monnaie";
  bloc.innerHTML = `
    <label class="champ monnaie__choix">Monnaie
      <select id="monnaie-choix" aria-describedby="monnaie-aide"></select></label>
    <label class="champ monnaie__recherche">Chercher une monnaie ou un pays
      <input type="search" id="monnaie-recherche" autocomplete="off" placeholder="ex. Congo, dollar, dirham"></label>
    <p class="champ__aide monnaie__aide" id="monnaie-aide">Saisissez vos montants dans votre monnaie : aucune conversion n’est faite.</p>`;
  const titre = form.querySelector(".outil__titre");
  if (titre) titre.after(bloc); else form.prepend(bloc);

  const select = bloc.querySelector("select");
  const recherche = bloc.querySelector("input");

  function remplir() {
    const q = recherche.value;
    const choisi = monnaieActive();
    const trouvees = chercherMonnaies(q);
    let html = "";
    if (!q.trim()) {
      html += `<optgroup label="Les plus utilisées">${POPULAIRES.map((c) => option(c, choisi)).join("")}</optgroup>`;
      html += `<optgroup label="Toutes les monnaies (A à Z)">${trouvees.filter((c) => !POPULAIRES.includes(c)).map((c) => option(c, choisi)).join("")}</optgroup>`;
    } else {
      // La monnaie choisie reste dans la liste, pour ne pas changer de choix sans le vouloir.
      const liste = trouvees.includes(choisi) ? trouvees : [choisi, ...trouvees];
      html = liste.map((c) => option(c, choisi)).join("");
      if (!trouvees.length) html += `<option disabled>Aucune monnaie trouvée</option>`;
    }
    select.innerHTML = html;
  }

  // Les symboles € écrits dans la page (unités des champs, messages) suivent la monnaie choisie.
  const originaux = new WeakMap();
  function adapterNoeud(n) {
    if (!originaux.has(n)) {
      if (!n.nodeValue.includes("€")) return;
      originaux.set(n, n.nodeValue);
    }
    const voulu = adapterMonnaie(originaux.get(n));
    if (n.nodeValue !== voulu) n.nodeValue = voulu;
  }
  function adapterSous(racine) {
    if (racine.nodeType === Node.TEXT_NODE) { adapterNoeud(racine); return; }
    if (racine.nodeType !== Node.ELEMENT_NODE || bloc.contains(racine)) return;
    const it = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = it.nextNode(); n; n = it.nextNode()) if (!bloc.contains(n)) adapterNoeud(n);
  }
  new MutationObserver((liste) => liste.forEach((m) => m.addedNodes.forEach(adapterSous)))
    .observe(zone, { childList: true, subtree: true });

  function changer(code) {
    definirMonnaie(code);
    garder(outil, monnaieActive());
    adapterSous(zone);
    onChange();
  }

  recherche.addEventListener("input", (ev) => {
    ev.stopPropagation();
    remplir();
    // Une seule monnaie trouvée : elle est choisie directement.
    const vraies = [...select.options].filter((o) => !o.disabled);
    if (recherche.value.trim() && vraies.length && chercherMonnaies(recherche.value).length === 1) {
      const seule = chercherMonnaies(recherche.value)[0];
      if (seule !== monnaieActive()) { select.value = seule; changer(seule); }
    }
  });
  recherche.addEventListener("change", (ev) => ev.stopPropagation());
  select.addEventListener("input", (ev) => ev.stopPropagation());
  select.addEventListener("change", (ev) => {
    ev.stopPropagation();
    if (select.value && select.value !== monnaieActive()) changer(select.value);
  });

  remplir();
  adapterSous(zone);
  return { symbole: () => symboleMonnaie(), code: () => monnaieActive() };
}

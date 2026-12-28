// Stell’A-cademy — petits comportements du site. Sans JavaScript, tout reste lisible et utilisable.
document.addEventListener("DOMContentLoaded", function () {
  // 1. Menu repliable sur petit écran
  var bouton = document.querySelector(".menu-bouton");
  var menu = document.getElementById("menu");
  if (bouton && menu) {
    bouton.addEventListener("click", function () {
      var ouvert = menu.classList.toggle("est-ouvert");
      bouton.setAttribute("aria-expanded", ouvert ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("est-ouvert")) {
        menu.classList.remove("est-ouvert");
        bouton.setAttribute("aria-expanded", "false");
        bouton.focus();
      }
    });
  }

  // 2. Sélecteur de pôles (accueil) : un bouton = un panneau
  var boutons = document.querySelectorAll("[data-selecteur] button[aria-controls]");
  if (boutons.length) {
    var choisir = function (actif) {
      boutons.forEach(function (b) {
        var on = b === actif;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
      });
    };
    boutons.forEach(function (b) {
      b.addEventListener("click", function () { choisir(b); });
    });
    choisir(boutons[0]);
  }

  // 3. Formulaires de demande
  document.querySelectorAll("[data-formulaire]").forEach(function (bloc) {
    var form = bloc.querySelector("form");
    var merci = bloc.querySelector(".formulaire__merci");
    var erreur = bloc.querySelector(".formulaire__erreur");
    var apercu = bloc.querySelector(".formulaire__apercu");

    // Pôle présélectionné depuis un lien « …/contact/?pole=3 »
    var pole = new URLSearchParams(window.location.search).get("pole");
    if (pole) {
      var radio = form.querySelector('input[name="pole"][value="' + pole.replace(/[^a-z0-9]/gi, "") + '"]');
      if (radio) radio.checked = true;
    }
    // Simulateur d'origine depuis un lien « …/consultation-decouverte/?outil=Stell’ Budget »
    var outil = new URLSearchParams(window.location.search).get("outil");
    var zoneMessage = form.querySelector('textarea[name="message"]');
    // Besoin de mise en relation depuis un lien « …/contact/?besoin=un mentor »
    var besoin = new URLSearchParams(window.location.search).get("besoin");
    if (besoin && zoneMessage && !zoneMessage.value) {
      zoneMessage.value = "Demande de mise en relation : je cherche " + besoin.slice(0, 80) + ".\nMa situation (activité, études, entreprise) : \nCe que je recherche précisément : \nMes disponibilités : ";
    }
    // Rendez-vous demandé depuis l'espace membre : « …/contact/?sujet=Faire le point sur mon orientation »
    var sujet = new URLSearchParams(window.location.search).get("sujet");
    if (sujet && zoneMessage && !zoneMessage.value) {
      zoneMessage.value = "Je souhaite un rendez-vous : " + sujet.slice(0, 100) + ".\nMa situation en quelques mots : \nMes disponibilités : ";
    }
    // Inscription à une session depuis l'espace membre pas encore ouvert : « …/contact/?session=… »
    var sessionDemandee = new URLSearchParams(window.location.search).get("session");
    if (sessionDemandee && zoneMessage && !zoneMessage.value) {
      zoneMessage.value = "Je souhaite m’inscrire à la session « " + sessionDemandee.slice(0, 100) + " ».\nMon profil (étudiant, indépendant, entreprise…) : \nMon téléphone (facultatif) : ";
    }
    // Aide sur un outil : « …/contact/?aide=montrer&outil=Stell’ Budget » (montrer, comparer, simulation)
    var aide = new URLSearchParams(window.location.search).get("aide");
    var champOutil = form.querySelector('input[name="outil"]');
    if (outil && champOutil) champOutil.value = outil.slice(0, 120);
    if (aide && outil && zoneMessage && !zoneMessage.value) {
      var nomOutil = "« " + outil.slice(0, 80) + " »";
      var detail = (new URLSearchParams(window.location.search).get("detail") || "").slice(0, 600);
      zoneMessage.value = aide === "comparer"
        ? "J’hésite entre deux résultats avec l’outil " + nomOutil + " et j’aimerais de l’aide pour les comparer.\nMes deux options : \nMes questions : "
        : aide === "simulation"
          ? "J’ai une question sur ma simulation enregistrée avec l’outil " + nomOutil + "." + (detail ? "\nRésumé : " + detail : "") + "\nMa question : "
          : "J’aimerais qu’on me montre comment utiliser l’outil " + nomOutil + ".\nCe que je cherche à calculer : \nMes disponibilités (visio ou téléphone) : ";
      outil = null;
    }
    if (outil && zoneMessage && !zoneMessage.value) {
      zoneMessage.value = "Demande de rendez-vous avec un expert pour relire et expliquer mes résultats du simulateur « " + outil.slice(0, 80) + " ».\nMes questions : \nMes disponibilités : ";
    }

    var afficherMerci = function (estApercu) {
      form.hidden = true;
      apercu.hidden = !estApercu;
      merci.hidden = false;
      merci.focus();
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      erreur.hidden = true;
      var envoi = form.querySelector('button[type="submit"]');
      var donnees = new FormData(form);
      // Champ piège invisible : les robots le remplissent, les personnes non.
      if (donnees.get("site_web")) { afficherMerci(false); return; }
      var racineScript = document.querySelector('script[src*="assets/js/site.js"]');
      var urlConfig = racineScript ? new URL("compte/config.js", racineScript.src).href : null;
      envoi.disabled = true;
      (urlConfig ? import(urlConfig) : Promise.reject(new Error("config")))
        .then(function (config) {
          if (!config.estConfigure()) return "apercu";
          var texte = function (nom, max) { var v = String(donnees.get(nom) || "").trim(); return v ? v.slice(0, max) : null; };
          var ligne = {
            sorte: champOutil && champOutil.value ? "outil" : (form.dataset.sorte || "contact"),
            pole: texte("pole", 10), nom: texte("nom", 120), email: texte("email", 200),
            activite: texte("activite", 200), message: texte("message", 5000), outil: texte("outil", 120),
            page: window.location.pathname.slice(0, 200)
          };
          return fetch(config.SUPABASE_URL + "/rest/v1/demandes", {
            method: "POST",
            headers: {
              apikey: config.SUPABASE_CLE_PUBLIQUE,
              "Content-Type": "application/json", Prefer: "return=minimal"
            },
            body: JSON.stringify(ligne)
          }).then(function (r) { if (!r.ok) throw new Error("envoi"); return "envoye"; });
        })
        .then(function (resultat) {
          if (resultat === "envoye") form.reset();
          afficherMerci(resultat === "apercu");
        })
        .catch(function () { erreur.hidden = false; })
        .then(function () { envoi.disabled = false; });
    });

    bloc.querySelector("[data-nouvelle-demande]").addEventListener("click", function () {
      merci.hidden = true;
      form.hidden = false;
      form.querySelector("input:not([type=hidden]), textarea").focus();
    });
  });
});

// Recherche dans tout le site : un bouton dans l'en-tête ouvre une fenêtre de recherche.
// L'index (assets/recherche.json) liste chaque page : titre, rubrique, description, intertitres et texte.
(function () {
  var script = document.currentScript;
  var base = script ? new URL("../../", script.src) : new URL("./", location.href);
  var entete = document.querySelector(".entete__inner");
  if (!entete) return;

  var sansAccent = function (t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ").toLowerCase(); };
  var index = null, chargement = null;
  var charger = function () {
    if (index) return Promise.resolve(index);
    if (!chargement) chargement = fetch(new URL("assets/recherche.json", base)).then(function (r) { return r.json(); }).then(function (d) {
      index = d.map(function (p) {
        return { p: p, t: sansAccent(p.t + " " + p.s), d: sansAccent(p.d), h: sansAccent(p.h.join(" ")), x: sansAccent(p.x) };
      });
      return index;
    });
    return chargement;
  };

  var lancer = function () {
    // Bouton dans l'en-tête (toujours visible, à côté du menu sur téléphone)
    var actions = document.createElement("div");
    actions.className = "entete__actions";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recherche-bouton";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Rechercher</span>';
    actions.appendChild(btn);
    var menuBouton = entete.querySelector(".menu-bouton");
    if (menuBouton) actions.appendChild(menuBouton);
    entete.appendChild(actions);
    // Sur grand écran, une loupe dans le menu, juste après « Contact »
    var btn2 = btn.cloneNode(true);
    btn2.classList.add("recherche-bouton--menu");
    var nav = entete.querySelector(".menu");
    if (nav) nav.appendChild(btn2);

    // Téléphone et tablette : « Se connecter » (ou « Mon espace » si déjà connecté/e) visible sans ouvrir le menu
    var lienCompte = entete.querySelector(".menu__compte");
    if (lienCompte) {
      var connecte = false;
      try {
        for (var k = 0; k < localStorage.length; k++) {
          var cle = localStorage.key(k) || "";
          if (/^sb-.*-auth-token$/.test(cle) && localStorage.getItem(cle)) connecte = true;
        }
      } catch (e) { /* navigation privée */ }
      var connexion = document.createElement("a");
      connexion.className = "connexion-bouton";
      connexion.href = lienCompte.getAttribute("href");
      connexion.innerHTML = lienCompte.querySelector("svg").outerHTML + "<span>" + (connecte ? "Mon espace" : "Se connecter") + "</span>";
      // Même mot partout (ordinateur, menu) : « Se connecter » tant que la personne n'est pas connectée
      var texteCompte = lienCompte.querySelector("span");
      if (texteCompte && !connecte) texteCompte.textContent = "Se connecter";
      actions.appendChild(connexion);
    }

    // Touche lune/soleil : mode clair ou sombre pour ce site seulement (choix gardé sur l'appareil)
    var racineHtml = document.documentElement;
    var sombreAppareil = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    var estSombre = function () {
      return racineHtml.dataset.theme ? racineHtml.dataset.theme === "dark" : !!(sombreAppareil && sombreAppareil.matches);
    };
    var LUNE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
    var SOLEIL = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    var touches = [];
    var majTouches = function () {
      var sombre = estSombre();
      touches.forEach(function (b) {
        b.innerHTML = sombre ? SOLEIL : LUNE;
        b.setAttribute("aria-label", sombre ? "Passer en mode clair" : "Passer en mode sombre");
        b.title = sombre ? "Mode clair" : "Mode sombre";
      });
    };
    var basculer = function () {
      var theme = estSombre() ? "light" : "dark";
      racineHtml.dataset.theme = theme;
      try { localStorage.setItem("stell-theme", theme); } catch (e) { /* navigation privée */ }
      majTouches();
    };
    [actions, nav].forEach(function (lieu, i) {
      if (!lieu) return;
      var t = document.createElement("button");
      t.type = "button";
      t.className = "theme-bouton" + (i ? " theme-bouton--menu" : "");
      t.addEventListener("click", basculer);
      touches.push(t);
      if (i) lieu.appendChild(t); else lieu.insertBefore(t, lieu.firstChild);
    });
    majTouches();
    if (sombreAppareil && sombreAppareil.addEventListener) sombreAppareil.addEventListener("change", majTouches);
    // Grand écran : la touche se place juste à gauche de « Mon espace », en haut à droite
    var compte = entete.querySelector(".menu__compte");
    var placer = function () {
      var t = entete.querySelector(".theme-bouton--menu");
      if (t && compte) t.style.right = (compte.offsetWidth + 10) + "px";
    };
    placer();
    window.addEventListener("resize", placer);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placer);

    // Fenêtre de recherche
    var fond = document.createElement("div");
    fond.className = "recherche";
    fond.hidden = true;
    fond.innerHTML =
      '<div class="recherche__panneau" role="dialog" aria-modal="true" aria-labelledby="recherche-titre">' +
        '<div class="recherche__tete">' +
          '<label id="recherche-titre" class="recherche__titre" for="recherche-champ">Rechercher sur le site</label>' +
          '<button type="button" class="recherche__fermer" aria-label="Fermer la recherche">✕</button>' +
        '</div>' +
        '<input id="recherche-champ" class="recherche__champ" type="search" autocomplete="off" placeholder="Ex. budget, TVA, coaching, priorités…">' +
        '<p class="recherche__etat" role="status" aria-live="polite"></p>' +
        '<ul class="recherche__resultats"></ul>' +
      '</div>';
    document.body.appendChild(fond);
    var champ = fond.querySelector(".recherche__champ");
    var etat = fond.querySelector(".recherche__etat");
    var liste = fond.querySelector(".recherche__resultats");
    var fermer = fond.querySelector(".recherche__fermer");

    var extrait = function (texte, mots) {
      var bas = sansAccent(texte), pos = -1;
      for (var i = 0; i < mots.length && pos < 0; i++) pos = bas.indexOf(mots[i]);
      if (pos < 0) return texte.slice(0, 140) + (texte.length > 140 ? "…" : "");
      var debut = Math.max(0, pos - 60);
      return (debut ? "…" : "") + texte.slice(debut, debut + 170).trim() + "…";
    };

    var afficher = function () {
      var q = sansAccent(champ.value).trim();
      liste.textContent = "";
      if (q.length < 2) { etat.textContent = "Tapez au moins 2 lettres."; return; }
      var mots = q.split(/\s+/).filter(function (m) { return m.length > 1; });
      charger().then(function (pages) {
        var res = [];
        pages.forEach(function (e) {
          var score = 0;
          for (var i = 0; i < mots.length; i++) {
            var m = mots[i], s = 0;
            if (e.t.indexOf(m) >= 0) s += 12;
            if (e.h.indexOf(m) >= 0) s += 5;
            if (e.d.indexOf(m) >= 0) s += 4;
            if (e.x.indexOf(m) >= 0) s += 1;
            if (!s) return;
            score += s;
          }
          res.push({ e: e, s: score });
        });
        res.sort(function (a, b) { return b.s - a.s; });
        etat.textContent = res.length ? res.length + (res.length > 1 ? " pages trouvées" : " page trouvée") : "Aucun résultat. Essayez un autre mot.";
        res.slice(0, 15).forEach(function (r) {
          var p = r.e.p;
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.className = "recherche__lien";
          a.href = new URL(p.u, base).href;
          var rub = document.createElement("span"); rub.className = "recherche__rubrique"; rub.textContent = p.r;
          var tit = document.createElement("span"); tit.className = "recherche__nom"; tit.textContent = p.t + (p.s ? " — " + p.s : "");
          var ext = document.createElement("span"); ext.className = "recherche__extrait"; ext.textContent = extrait(p.d && sansAccent(p.d).indexOf(mots[0]) >= 0 ? p.d : (p.x || p.d), mots);
          a.appendChild(rub); a.appendChild(tit); a.appendChild(ext);
          li.appendChild(a); liste.appendChild(li);
        });
      }).catch(function () { etat.textContent = "La recherche n’a pas pu se charger. Réessayez dans un instant."; });
    };

    var minuterie;
    champ.addEventListener("input", function () { clearTimeout(minuterie); minuterie = setTimeout(afficher, 150); });
    var ouvrir = function () {
      fond.hidden = false; document.documentElement.classList.add("recherche-ouverte");
      charger().catch(function () {});
      setTimeout(function () { champ.focus(); champ.select(); }, 30);
    };
    var refermer = function () { fond.hidden = true; document.documentElement.classList.remove("recherche-ouverte"); dernier.focus(); };
    var dernier = btn;
    [btn, btn2].forEach(function (b) { b.addEventListener("click", function () { dernier = b; ouvrir(); }); });
    fermer.addEventListener("click", refermer);
    fond.addEventListener("click", function (e) { if (e.target === fond) refermer(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !fond.hidden) refermer();
      if (e.key === "/" && fond.hidden && !/input|textarea|select/i.test((e.target.tagName || ""))) { e.preventDefault(); ouvrir(); }
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();

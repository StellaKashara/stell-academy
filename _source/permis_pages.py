"""Pages générées de la rubrique « Permis de conduire – Théorie » :
- une leçon par chapitre (gabarit D2 du cahier des charges, limité aux rubriques qu'on peut sourcer) ;
- la bibliothèque des panneaux.
Tout le contenu vient des questions PUBLIÉES et de leurs extraits de textes officiels : rien n'est inventé."""
import html
import json
import pathlib
import re

e = lambda t: html.escape(str(t), quote=True)
NOMS_REGIONS = {"BRU": "Bruxelles", "WAL": "Wallonie", "VLG": "Flandre"}
FAMILLES = {"A": "Signaux de danger", "B": "Signaux de priorité", "C": "Signaux d’interdiction", "D": "Signaux d’obligation",
            "E": "Arrêt et stationnement", "F": "Signaux d’indication", "R": "Signaux à réglementation particulière"}
IMAGES = json.loads((pathlib.Path(__file__).parent / "permis" / "panneaux-images.json").read_text(encoding="utf-8"))
CREDIT_IMAGES = "Images des panneaux : modèles officiels belges, reproductions publiées sur Wikimedia Commons (via le paquet libre @road-signs/be). Une image n’est montrée que pour la période où son dessin correspond à la signification officielle."


def image_panneau(code, ep, taille=96, classe=""):
    """Image officielle d'un panneau pour une époque (« actuelles » ou « 2027 »), si la correspondance a été vérifiée."""
    f = IMAGES["cvp" if ep == "2027" else "1975"].get(code)
    return f'<img class="{classe}" src="{{{{racine}}}}assets/permis/panneaux/{f}.svg" alt="Signal {e(code)}" width="{taille}" height="{taille}" loading="lazy">' if f else ""


def code_signal(q):
    m = re.search(r"\bsignal ([A-F]\d{1,2}[a-d]?)\b", q["question"])
    return m.group(1) if m else None


EPOQUES = [("actuelles", "Règles actuelles", "jusqu’au 31 mai 2027"), ("2027", "Nouveau Code de la voie publique", "à partir du 1er juin 2027")]


def epoque(q):
    return "2027" if q.get("effectiveFrom") == "2027-06-01" else "actuelles"


def regions(q):
    r = q["regions"]
    return "" if len(r) == 3 else '<span class="badge-test badge-test--revue">' + " · ".join(NOMS_REGIONS[x] for x in r) + "</span> "


def hero(titre, surtitre, chapeau, ariane):
    fil = "".join(f'<li><a href="{{{{racine}}}}{lien}">{e(nom)}</a></li>' for nom, lien in ariane)
    return f'''<section class="sombre hero hero--page" aria-labelledby="titre-page">
  <div class="conteneur">
    <nav class="fil-ariane" aria-label="Fil d’Ariane"><ol><li><a href="{{{{racine}}}}">Accueil</a></li>{fil}<li aria-current="page">{e(titre)}</li></ol></nav>
    <div class="hero__grille hero__grille--bas">
      <div class="hero__texte"><p class="surtitre">{e(surtitre)}</p><h1 id="titre-page" class="titre-outil">{e(titre)}</h1></div>
      <div class="empile"><p class="chapeau">{e(chapeau)}</p></div>
    </div>
  </div>
</section>'''


AVERT = ('<p class="avertissement" role="note"><strong>Exercices préparatoires.</strong> Ces contenus t’aident à te préparer : '
         'vérifie-les toujours avec une personne agréée (auto-école ou formateur agréé). Ils ne remplacent pas l’examen officiel ni les formations obligatoires.</p>')


def lecon(chapitre, questions):
    """Page leçon d'un chapitre, à partir des questions publiées de ce chapitre."""
    blocs = []
    for cle, titre, periode in EPOQUES:
        qs = [q for q in questions if epoque(q) == cle]
        if not qs:
            continue
        vues, cartes = set(), []
        for q in qs:
            if q["explanation"] in vues:
                continue
            vues.add(q["explanation"])
            s = q["sources"][0]
            img = "" if q.get("illustration") else image_panneau(code_signal(q), cle) if code_signal(q) else ""
            corps = f'''<h3>{regions(q)}{e(q["tip"] or "")}</h3>
        <p>{e(q["explanation"])}</p>
        <details><summary>Ce que dit le texte officiel</summary><blockquote>{e(s["extrait"])}</blockquote></details>
        <p class="note">Source : {e(s["reference"])} · consultée le {e(s["consulteLe"])}</p>'''
            cartes.append(f'<article class="lecon-regle lecon-regle--panneau">{img}<div>{corps}</div></article>' if img else f'<article class="lecon-regle">{corps}</article>')
        # Situations dessinées : une par variante, avec la bonne réponse (dessin produit dans le navigateur par scenes.js)
        dessins, groupes = [], set()
        for q in qs:
            if not q.get("illustration") or q["variantGroup"] in groupes:
                continue
            groupes.add(q["variantGroup"])
            bonne = " · ".join(o["text"] for o in q["options"] if o["isCorrect"])
            dessins.append(f'''<figure class="lecon-scene">
        <div class="permis-scene" data-scene="{e(json.dumps(q["illustration"], ensure_ascii=False))}"><p class="note">{e(q["illustration"]["description"])}</p></div>
        <figcaption><p>{e(q["question"])}</p><p><strong>Réponse :</strong> {e(bonne)}</p><p class="note">{e(q["explanation"])}</p></figcaption>
      </figure>''')
        if dessins:
            cartes.append(f'<h3 class="lecon-scenes__titre">Situations dessinées</h3><div class="lecon-scenes">{"".join(dessins)}</div>')
        blocs.append(f'''<section class="lecon-epoque" aria-labelledby="ep-{cle}">
      <h2 id="ep-{cle}" class="outil__titre">{titre} <span class="note">({periode})</span></h2>
      {"".join(cartes)}
    </section>''')
    nb = len(questions)
    contenu = f'''{hero(chapitre["titre"], f"Permis de conduire – Théorie · Leçon {chapitre['numero']} · Version de test", chapitre["contenu"], [("Permis de conduire – Théorie", "permis/"), ("Leçons", "permis/lecons/")])}

<section class="bloc outil-bloc" aria-label="Leçon">
  <div class="conteneur">
    {AVERT}
    <div class="outil__resultats" id="lecon">
      <div class="impression-entete" aria-hidden="true"><p class="impression-entete__nom">Stell’&nbsp;A-cademy · Permis de conduire – Théorie · {e(chapitre["titre"])}</p><p data-impression-date></p></div>
      <p class="note">Les règles ci-dessous sont résumées à partir des textes officiels cités. Elles valent pour les trois régions, sauf mention contraire. Le code de la route change le 1er juin 2027 : les deux versions sont présentées.</p>
      {"".join(blocs)}
    </div>
    <div class="actions sans-impression">
      <a class="bouton bouton--plein" href="{{{{racine}}}}permis/entrainement/?chapitre={chapitre["slug"]}">S’entraîner sur ce chapitre ({nb} question{"s" if nb > 1 else ""})</a>
      <button type="button" class="bouton bouton--trait" id="pdf">Télécharger la fiche PDF</button>
      <button type="button" class="bouton bouton--trait" id="imprimer">Imprimer</button>
    </div>
    <p class="note sans-impression">Sur iPad ou iPhone, le menu « Partager » s’ouvre : choisis « Enregistrer dans Fichiers ».</p>
  </div>
</section>
<script type="module">
  import {{ brancherPDF }} from "{{{{racine}}}}assets/outils/commun/ui.js";
  import {{ dessinerScene }} from "{{{{racine}}}}assets/permis/moteurs/scenes.js";
  import {{ preparerImagesPDF }} from "{{{{racine}}}}assets/outils/commun/pdf.js";
  for (const el of document.querySelectorAll("[data-scene]")) {{ try {{ const svg = dessinerScene(JSON.parse(el.dataset.scene)); if (svg) el.innerHTML = svg; }} catch (x) {{}} }}
  preparerImagesPDF(document.getElementById("lecon"), [{{ selecteur: ".lecon-scene .permis-scene", largeur: 190, px: 640 }}, {{ selecteur: ".lecon-regle--panneau > img", largeur: 44, px: 200 }}]);
  brancherPDF(document.getElementById("pdf"), {json.dumps("Permis – " + chapitre["titre"], ensure_ascii=False)}, "permis", {{ zones: ["lecon"], entete: ["Fiche de révision – Permis de conduire – Théorie", "Exercices préparatoires, à vérifier avec une personne agréée."] }});
</script>'''
    return {"chemin": f"permis/lecons/{chapitre['slug']}/", "titre": f"{chapitre['titre']} — Leçon — Permis de conduire – Théorie — Stell’ A-cademy",
            "description": f"Leçon « {chapitre['titre']} » pour la théorie du permis B en Belgique : règles résumées, extraits des textes officiels et exercices.",
            "menu": "permis", "contenu": contenu}


def index_lecons(chapitres, questions):
    items = []
    for c in chapitres:
        n = sum(1 for q in questions if q["chapter"] == c["slug"])
        lien = f'<a href="{{{{racine}}}}permis/lecons/{c["slug"]}/"><strong>{e(c["titre"])}</strong></a>' if n else f'<strong>{e(c["titre"])}</strong>'
        etat = f"{n} question{'s' if n > 1 else ''}" if n else "En préparation"
        items.append(f'<li class="chapitre-permis"><span class="chapitre-permis__num" aria-hidden="true">{c["numero"]:02d}</span>'
                     f'<span class="chapitre-permis__texte">{lien}<span>{e(c["contenu"])}</span></span><span class="chapitre-permis__etat">{etat}</span></li>')
    contenu = f'''{hero("Leçons", "Permis de conduire – Théorie · Version de test", "Les règles de chaque chapitre, expliquées simplement, avec le texte officiel et une fiche à télécharger.", [("Permis de conduire – Théorie", "permis/")])}
<section class="bloc" aria-label="Chapitres"><div class="conteneur">{AVERT}<ol class="chapitres-permis">{"".join(items)}</ol></div></section>'''
    return {"chemin": "permis/lecons/", "titre": "Leçons — Permis de conduire – Théorie — Stell’ A-cademy",
            "description": "Les leçons de la théorie du permis B en Belgique, chapitre par chapitre.", "menu": "permis", "contenu": contenu}


def panneaux(questions):
    """Bibliothèque des panneaux, à partir des questions « Que signifie le signal X ? »."""
    trouves = {}
    for q in questions:
        m = re.search(r"\bsignal ([A-Z]\d+[a-z]?)\b", q["question"])
        if not m or "signifie" not in q["question"]:
            continue
        bonne = next(o["text"] for o in q["options"] if o["isCorrect"])
        cle = (epoque(q), m.group(1))
        trouves.setdefault(cle, (bonne, q["sources"][0]["reference"]))
    blocs = []
    for ep, titre, periode in EPOQUES:
        codes = sorted([c for (x, c) in trouves if x == ep], key=lambda c: (c[0], int(re.sub(r"\D", "", c) or 0), c))
        if not codes:
            continue
        par_famille = {}
        for c in codes:
            par_famille.setdefault(c[0], []).append(c)
        sections = []
        for fam, cs in par_famille.items():
            lignes = "".join(f'<li class="panneau" data-texte="{e((c + " " + trouves[(ep, c)][0]).lower())}" data-pdf-texte="{e(c + " — " + trouves[(ep, c)][0])}">{image_panneau(c, ep, 56, "panneau__img")}<span class="panneau__code">{e(c)}</span>'
                             f'<span>{e(trouves[(ep, c)][0])}<br><span class="note">{e(trouves[(ep, c)][1])}</span></span></li>' for c in cs)
            sections.append(f'<h3>{FAMILLES.get(fam, fam)}</h3><ul class="panneaux">{lignes}</ul>')
        blocs.append(f'<section class="lecon-epoque"><h2 class="outil__titre">{titre} <span class="note">({periode})</span></h2>{"".join(sections)}</section>')
    contenu = f'''{hero("Bibliothèque des panneaux", "Permis de conduire – Théorie · Version de test", "La signification officielle des panneaux, par famille, avec la source de chaque définition.", [("Permis de conduire – Théorie", "permis/")])}
<section class="bloc outil-bloc" aria-label="Panneaux"><div class="conteneur">
  {AVERT}
  <p class="note">Les codes (B1, C43…) sont ceux des textes officiels. {CREDIT_IMAGES} Certains panneaux changent de numéro ou de sens le 1er juin 2027 : vérifie toujours la période.</p>
  <label class="champ">Rechercher un panneau <input type="search" id="recherche-panneau" placeholder="Code ou mot (ex. C43, stationnement)" autocomplete="off"></label>
  <p class="note" id="compte-panneaux" role="status"></p>
  <div class="actions sans-impression">
    <button type="button" class="bouton bouton--trait" id="pdf">Télécharger la fiche PDF des panneaux</button>
    <button type="button" class="bouton bouton--trait" id="imprimer">Imprimer</button>
  </div>
  <p class="note sans-impression">La fiche reprend les panneaux affichés : utilise la recherche pour faire une fiche plus courte (par exemple « C » ou « stationnement »). Sur iPad ou iPhone, choisis « Enregistrer dans Fichiers ».</p>
  <div class="outil__resultats" id="biblio">
    <div class="impression-entete" aria-hidden="true"><p class="impression-entete__nom">Stell’&nbsp;A-cademy · Permis de conduire – Théorie · Panneaux</p><p data-impression-date></p></div>
    {"".join(blocs)}
    <p class="note">{CREDIT_IMAGES}</p>
  </div>
  <div class="actions"><a class="bouton bouton--plein" href="{{{{racine}}}}permis/entrainement/?chapitre=signalisation">S’entraîner sur les panneaux</a></div>
</div></section>
<script type="module">
  import {{ brancherPDF }} from "{{{{racine}}}}assets/outils/commun/ui.js";
  import {{ preparerImagesPDF }} from "{{{{racine}}}}assets/outils/commun/pdf.js";
  brancherPDF(document.getElementById("pdf"), "Permis – Panneaux", "permis", {{ zones: ["biblio"], entete: ["Fiche de révision des panneaux – Permis de conduire – Théorie", "Exercices préparatoires, à vérifier avec une personne agréée."] }});
  preparerImagesPDF(document.getElementById("biblio"), [{{ selecteur: "li.panneau > img", largeur: 34, px: 160 }}]);
</script>
<script>
  (function () {{
    var champ = document.getElementById("recherche-panneau"), items = document.querySelectorAll(".panneau"), compte = document.getElementById("compte-panneaux");
    function filtrer() {{
      var t = champ.value.trim().toLowerCase(), n = 0;
      items.forEach(function (li) {{ var ok = !t || li.dataset.texte.indexOf(t) !== -1; li.hidden = !ok; if (ok) n++; }});
      compte.textContent = n + " panneau" + (n > 1 ? "x" : "") + " affiché" + (n > 1 ? "s" : "") + ".";
    }}
    champ.addEventListener("input", filtrer); filtrer();
  }})();
</script>'''
    return {"chemin": "permis/panneaux/", "titre": "Bibliothèque des panneaux — Permis de conduire – Théorie — Stell’ A-cademy",
            "description": "La signification officielle des panneaux routiers belges, par famille, avec leurs sources.", "menu": "permis", "contenu": contenu}

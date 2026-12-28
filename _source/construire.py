#!/usr/bin/env python3
"""Construit les pages du site Stell’ A-cademy.

Chaque page est décrite dans _source/pages/*.html :
    chemin: poles/formation-coaching/
    titre: Titre de l'onglet
    description: Description pour les moteurs de recherche
    menu: poles
    ---
    (contenu HTML de la page)

Le gabarit commun (menu, pied de page) est dans _source/gabarit.html.
Dans les contenus :
    {{racine}}            -> chemin relatif vers la racine du site
    [[numéro BCE]]        -> emplacement signalé « À COMPLÉTER »
    {{photo:06}}          -> photo n°06 de la banque d'images (voir PHOTOS ci-dessous).
                             Tant que le fichier images/06-....webp n'existe pas, un bloc
                             de couleur avec une étiquette le remplace. Mots ajoutés après
                             le numéro = classes CSS ; « hero » = chargement immédiat.
    {{autres-poles:3}}    -> liens vers les cinq autres pôles (ici : sauf le pôle 3)
    {{formulaire:contact}} -> formulaire de demande (contact, devis ou consultation)
    {{actualites}}        -> actualités, lues dans _source/actualites.json
    {{partenaires}}       -> partenaires, lus dans _source/partenaires.json
    {{catalogue-outils}}  -> catalogue « Simulateurs & Outils » (registre _source/outils.json)
    {{outils-lies:3}}     -> outils liés au pôle 3 (rien si aucun outil publié)
    {{avertissement-outil}} -> avertissement pédagogique standard des outils
    {{illustration:slug}} -> illustration d'un outil (_source/illustrations.py)
    {{cartes-outils-modeles}} -> cartes d’outils allégées (cachées), recopiées par Mon espace
    {{outils-visibles}}   -> liste JSON des outils visibles {slug: nom} (liens entre outils)
    {{menu-permis}}       -> lien de menu « Permis de conduire » (seulement si la rubrique est visible)
    {{permis-donnees}}    -> données de la rubrique Permis (référentiel + questions PUBLIABLES uniquement)
    {{permis-chapitres}}  -> liste des 20 chapitres de la rubrique Permis

Une page dont l'en-tête contient « rubrique: permis » n'est construite que si la rubrique est
visible (statut dans _source/permis/referentiel.json).

Utilisation :
    python3 _source/construire.py              # écrit le site à la racine du dépôt
    python3 _source/construire.py --apercu DIR # copie d'aperçu (liens vers index.html)

Le dossier _source n'est pas publié par GitHub Pages (dossier commençant par « _ »).
"""
from illustrations import illustration
import permis_pages
from choisir import pictogramme_quiz  # chemin ajouté par permis_pages
import html as html_mod
import hashlib
import json
import pathlib
import re
import shutil
import sys

SOURCE = pathlib.Path(__file__).resolve().parent
RACINE_DEPOT = SOURCE.parent


# Banque d'images : numéro -> (fichier, description de la photo prévue, couleur d'attente)
PHOTOS = {
    "01": ("01-entrepreneure-bureau", "Entrepreneure à son bureau, lumière du matin", "Une entrepreneure souriante, en blazer beige, réfléchit à son bureau devant son ordinateur portable.", "#D9B9A0"),
    "02": ("02-atelier-groupe", "Atelier en petit groupe", "Un formateur anime un atelier devant un petit groupe attentif réuni autour d’une table.", "#E8DCCB"),
    "03": ("03-tete-a-tete-cafe", "Tête-à-tête autour d’un café", "Deux femmes travaillent ensemble autour d’un carnet ouvert, une tasse de café sur la table.", "#C9AE97"),
    "04": ("04-mise-en-relation", "Mise en relation", "Trois professionnels échangent leurs cartes de visite lors d’un événement de réseautage.", "#A88B74"),
    "05": ("05-flat-lay-communication", "Communication", "Vue du dessus d’un carnet, d’un smartphone, d’un nuancier beige et d’un stylo doré sur fond de lin.", "#F1E7DA"),
    "06": ("06-prise-de-parole", "Prise de parole", "Une intervenante s’adresse à un petit public, vue de trois-quarts.", "#B89A82"),
    "07": ("07-mains-planning", "Rendez-vous de travail", "Une conseillère présente des documents à deux personnes autour d’un bureau.", "#DCC6B2"),
    "08": ("08-ordinateur-strategie", "Ordinateur et stratégie", "Ordinateur portable ouvert, tasse et documents posés sur un bureau épuré.", "#E5D3C1"),
    "09": ("09-ombres-plantes", "Ombres et plantes", "Ombre de feuillage sur un mur beige.", "#EADFD0"),
    "10": ("10-portrait-fondatrice", "Portrait de la fondatrice", "Portrait de la fondatrice de Stell’ A-cademy, assise, sur fond crème.", "#6B4A36"),
    "11": ("11-texture-lin", "Texture lin", "Gros plan d’une texture de lin beige.", "#F3ECE1"),
    "12": ("12-details-bureau", "Détails de bureau", "Tasse en céramique, fleurs séchées et livres empilés sur un bureau.", "#CFB59E"),
    # Photos des pôles (décembre 2026). Champs facultatifs : format, largeur, hauteur.
    "13": ("pole-1-formation-coaching", "Pôle 1 · Formation", "Une formatrice accompagne deux étudiants qui prennent des notes autour d’une table de travail.", "#E8DCCB", "webp", 1619, 971),
    "15": ("pole-3-comptabilite", "Pôle 3 · Comptabilité", "Calculatrice, tableaux chiffrés, graphiques et carnet posés sur un bureau, à côté d’un ordinateur portable.", "#DCC6B2", "webp", 1619, 971),
    "16": ("pole-4-project-facility", "Pôle 4 · Facility", "Une gestionnaire en tailleur, tablette en main, parcourt des bureaux aménagés.", "#C9AE97", "webp", 1619, 971),
    "17": ("pole-5-image-creativite", "Pôle 5 · Créativité", "Nuancier rose et brun, tablette affichant une palette de couleurs, planches d’inspiration et appareil photo sur un bureau.", "#F1E7DA", "webp", 1619, 971),
    "19": ("pole-2-reseautage-conference", "Pôle 2 · Réseautage", "Des professionnels échangent autour d’une table haute lors d’une conférence de networking.", "#A88B74", "webp", 1672, 941),
    "20": ("pole-6-digitalisation-ia", "Pôle 6 · Digitalisation & IA", "Un intervenant présente des outils d’intelligence artificielle et de réseaux sociaux sur un grand écran, devant une équipe en réunion.", "#E5D3C1", "webp", 1672, 941),
    # Illustration provisoire du portrait (à remplacer par la vraie photo de la fondatrice).
    "21": ("portrait-illustration", "Illustration provisoire", "Illustration provisoire : deux sœurs noires aux cheveux bouclés en chignon, en blazer, côte à côte devant une arche.", "#6B4A36", "svg", 800, 1000),
}

# Les 6 pôles : numéro -> (adresse, nom)
POLES = {
    1: ("poles/formation-coaching/", "Formation &amp; Coaching"),
    2: ("poles/reseautage-mise-en-relation/", "Réseautage &amp; Mise en relation"),
    3: ("poles/comptabilite-fiscalite-entrepreneuriat/", "Comptabilité, Fiscalité &amp; Entrepreneuriat"),
    4: ("poles/project-facility-management/", "Project &amp; Facility Management"),
    5: ("poles/image-creativite/", "Image &amp; Créativité"),
    6: ("poles/innovation-intelligence-artificielle/", "Digitalisation &amp; Intelligence Artificielle"),
}

# Les formulaires (contact, devis, consultation) enregistrent les demandes dans la base Supabase
# (table « demandes », _source/supabase/admin.sql) ; elles se lisent dans l’espace admin.
# Sans base branchée (aperçu), le formulaire affiche seulement un message d’aperçu.

FORMULAIRES = {
    "contact": ("Quel pôle vous intéresse ?", "Votre message", "Envoyer ma demande", "Nouveau message depuis le site"),
    "devis": ("Pour quel pôle souhaitez-vous un devis ?", "Décrivez votre besoin (quoi, pour quand, en quelle quantité)", "Demander mon devis", "Demande de devis depuis le site"),
    "consultation": ("Sur quel sujet souhaitez-vous faire le point ?", "Vos disponibilités et ce que vous aimeriez aborder", "Demander ma consultation", "Demande de consultation découverte"),
}


def photo(m):
    numero, reste = m.group(1), m.group(2).split()
    fichier, titre, alt, ton, *taille = PHOTOS[numero]
    ext, largeur, hauteur = (taille + ["webp", 1672, 941][len(taille):])[:3]
    classes = " ".join(c for c in reste if c != "hero")
    chargement = "eager" if "hero" in reste else "lazy"
    chemin = RACINE_DEPOT / "images" / f"{fichier}.{ext}"
    if chemin.exists():
        dedans = (f'<img src="{{{{racine}}}}images/{fichier}.{ext}" alt="{alt}" '
                  f'width="{largeur}" height="{hauteur}" loading="{chargement}" decoding="async">')
        return f'<div class="photo {classes}">{dedans}</div>'
    return (f'<div class="photo photo--attente {classes}" style="--ton:{ton}" role="img" aria-label="{alt}" '
            f'data-fichier="images/{fichier}.webp"><span class="photo__etiquette" aria-hidden="true">'
            f'Photo {numero} · {titre}</span></div>')


def autres_poles(m):
    actuel = int(m.group(1))
    liens = []
    for numero, (adresse, nom) in POLES.items():
        if numero == actuel:
            continue
        liens.append(f'<li><a class="pole-lien" href="{{{{racine}}}}{adresse}"><span>'
                     f'<span class="numero">0{numero}</span> <strong>{nom}</strong></span>'
                     f'<span aria-hidden="true">→</span></a></li>')
    return '<ul class="pole-liens">\n' + "\n".join(liens) + "\n</ul>"


def formulaire(m):
    sorte = m.group(1)
    legende, libelle_message, bouton, sujet = FORMULAIRES[sorte]
    choix = [(str(n), nom) for n, (_, nom) in POLES.items()] + [("autre", "Je ne sais pas encore")]
    cases = "\n".join(
        f'<label class="choix"><input type="radio" name="pole" value="{valeur}"'
        f'{" checked" if valeur == "autre" else ""}><span>{nom}</span></label>'
        for valeur, nom in choix
    )
    return f'''<div class="formulaire-carte" id="rendez-vous" data-formulaire>
  <form class="formulaire" action="#" method="post" data-sorte="{sorte}">
    <input type="hidden" name="outil" value="">
    <label class="visuellement-cache" aria-hidden="true">Ne pas remplir <input type="text" name="site_web" tabindex="-1" autocomplete="off"></label>
    <fieldset class="formulaire__poles">
      <legend>{legende}</legend>
      <div class="choix-grille">
{cases}
      </div>
    </fieldset>
    <div class="champs-duo">
      <label class="champ">Prénom et nom
        <input type="text" name="nom" autocomplete="name" required>
      </label>
      <label class="champ">E-mail
        <input type="email" name="email" autocomplete="email" required>
      </label>
    </div>
    <label class="champ">Votre activité <span class="champ__aide">(facultatif)</span>
      <input type="text" name="activite" autocomplete="organization-title">
    </label>
    <label class="champ">{libelle_message}
      <textarea name="message" rows="5" required></textarea>
    </label>
    <div class="formulaire__pied">
      <p class="formulaire__note">Vos données servent uniquement à vous recontacter. <a href="{{{{racine}}}}confidentialite/">Confidentialité</a></p>
      <button class="bouton bouton--plein" type="submit">{bouton}</button>
    </div>
    <p class="formulaire__erreur" role="alert" hidden>L’envoi n’a pas fonctionné. Réessayez dans un instant ou écrivez-nous directement par e-mail.</p>
  </form>
  <div class="formulaire__merci" tabindex="-1" hidden>
    <span class="formulaire__merci-mot">Merci.</span>
    <h2>Votre demande est bien envoyée.</h2>
    <p>Nous revenons vers vous sous 48&nbsp;heures ouvrables pour convenir d’un rendez-vous.</p>
    <p class="formulaire__apercu" hidden>Aperçu : le formulaire n’est pas encore relié à une boîte e-mail, rien n’a été envoyé.</p>
    <button class="bouton bouton--trait" type="button" data-nouvelle-demande>Envoyer une autre demande</button>
  </div>
</div>'''


MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]


def date_fr(iso):
    annee, mois, jour = (int(x) for x in iso.split("-"))
    return f"{'1er' if jour == 1 else jour} {MOIS[mois - 1]} {annee}"


def e(texte):
    return html_mod.escape(texte, quote=True)


def etiquette_pole(numero):
    _, nom = POLES[int(numero)]
    return f'<p class="etiquette-pole etiquette-pole--{numero}">Pôle 0{numero} · {nom}</p>'


def actualites(_m):
    donnees = json.loads((SOURCE / "actualites.json").read_text(encoding="utf-8"))
    blocs = []
    nouvelles = donnees.get("nos_nouvelles", [])
    if nouvelles:
        cartes = []
        for n in nouvelles:
            lien = (f'<a class="lien-fleche" href="{e(n["lien"])}">En savoir plus</a>' if n.get("lien") else "")
            cartes.append(f'''<article class="actu actu--maison">
        <p class="actu__meta"><time datetime="{n["date"]}">{date_fr(n["date"])}</time></p>
        <h3>{e(n["titre"])}</h3>
        <p>{e(n["texte"])}</p>
        {lien}
      </article>''')
        blocs.append('''<section class="bloc sombre" aria-labelledby="titre-nos-nouvelles">
  <div class="conteneur">
    <h2 id="titre-nos-nouvelles">Les nouvelles <em>de Stell’ A-cademy.</em></h2>
    <div class="actus">
      ''' + "\n      ".join(cartes) + '''
    </div>
  </div>
</section>''')
    semaines = donnees.get("semaines", [])
    if not semaines:
        blocs.append('''<section class="bloc"><div class="conteneur"><p class="en-preparation">Les premières actualités arrivent bientôt.</p></div></section>''')
    for i, s in enumerate(semaines):
        cartes = []
        for a in sorted(s["articles"], key=lambda a: a["pole"]):
            cartes.append(f'''<article class="actu">
        {etiquette_pole(a["pole"])}
        <h3>{e(a["titre"])}</h3>
        <p class="actu__meta"><time datetime="{a["date"]}">{date_fr(a["date"])}</time> · {e(a["source"])}</p>
        <p>{e(a["resume"])}</p>
        <a class="lien-fleche" href="{e(a["url"])}" target="_blank" rel="noopener">Lire la source<span class="visuellement-cache"> (nouvel onglet)</span></a>
      </article>''')
        fond = " beige" if i % 2 else ""
        blocs.append(f'''<section class="bloc{fond}" aria-labelledby="semaine-{s["semaine"]}">
  <div class="conteneur">
    <div class="tete">
      <h2 id="semaine-{s["semaine"]}">{"Cette semaine" if i == 0 else "Semaine du " + date_fr(s["semaine"])}</h2>
      <p>Semaine du {date_fr(s["semaine"])}</p>
    </div>
    <div class="actus">
      ''' + "\n      ".join(cartes) + '''
    </div>
  </div>
</section>''')
    return "\n\n".join(blocs)


def partenaires(_m):
    liste = json.loads((SOURCE / "partenaires.json").read_text(encoding="utf-8"))
    cartes = []
    if not liste:
        for _ in range(3):
            cartes.append('''<article class="partenaire">
        <div class="partenaire__logo partenaire__logo--attente" aria-hidden="true">Logo</div>
        <div class="partenaire__poles"><p class="etiquette-pole">[[pôle lié]]</p></div>
        <h2>[[nom du partenaire]]</h2>
        <p>[[2 ou 3 phrases sur ce que fait ce partenaire]]</p>
        <p>[[lien du site]]</p>
      </article>''')
    for p in liste:
        logo = (f'<img src="{{{{racine}}}}images/partenaires/{e(p["logo"])}" alt="Logo de {e(p["nom"])}" loading="lazy" decoding="async">'
                if p.get("logo") else '<span aria-hidden="true">Logo</span>')
        # Plusieurs liens possibles : « liens » = [{"texte": "Voir le site", "url": "…"}, …] (ancien champ « site » accepté)
        liens_p = p.get("liens") or ([{"texte": p.get("lien_texte", "Voir le site"), "url": p["site"]}] if p.get("site") else [])
        lien = ('<div class="partenaire__liens">' + "".join(
            f'<a class="lien-fleche" href="{e(l["url"])}" target="_blank" rel="noopener">{e(l["texte"])}<span class="visuellement-cache"> — {e(p["nom"])} (nouvel onglet)</span></a>'
            for l in liens_p) + "</div>") if liens_p else ""
        poles = "\n        ".join(etiquette_pole(n) for n in p.get("poles", []))
        cartes.append(f'''<article class="partenaire">
        <div class="partenaire__logo">{logo}</div>
        <div class="partenaire__poles">{poles}</div>
        <h2>{e(p["nom"])}</h2>
        <p>{e(p["presentation"])}{(f'<span class="partenaire__adresse">{e(p["adresse"])}</span>' if p.get("adresse") else "")}</p>
        {lien}
      </article>''')
    return '<div class="partenaires">\n      ' + "\n      ".join(cartes) + "\n    </div>"


# En mode aperçu privé, les outils « en relecture » sont aussi construits (jamais sur le site public).
MODE_APERCU = False


def registre_outils():
    donnees = json.loads((SOURCE / "outils.json").read_text(encoding="utf-8"))
    statuts = set(donnees["statuts_publies"]) | (set(donnees.get("statuts_apercu", [])) if MODE_APERCU else set())
    visibles = [o for o in donnees["outils"] if o["statut"] in statuts]
    return donnees, visibles


def outil_visible(slug):
    return any(o["slug"] == slug for o in registre_outils()[1])


def nom_court(o):
    """Nom sans le préfixe « Stell’ » : dans les listes, « Stell’ » s’affiche en petit au-dessus (signature)."""
    return o["nom"].removeprefix("Stell’ ").removeprefix("Stell' ")


def nom_signe(o):
    """« STELL’ » en petites capitales au-dessus, puis le nom de l’outil (lu « Stell’ Budget » par les lecteurs d’écran)."""
    court = nom_court(o)
    if court == o["nom"]:
        return e(o["nom"])
    return f'<span class="marque-outil">Stell’</span> {e(court)}'


def nom_signe_ligne(o):
    """Variante sur une seule ligne (en-tête d’impression) : « STELL’ » en petites capitales devant le nom."""
    court = nom_court(o)
    if court == o["nom"]:
        return e(o["nom"])
    return f'<span class="marque-outil marque-outil--ligne">Stell’</span> {e(court)}'


_PRIX_OUTILS = None

def prix_outil(slug):
    """Prix d’un simulateur, lu dans assets/js/outils-offres.js (source unique de la grille) ; None si inconnu."""
    global _PRIX_OUTILS
    if _PRIX_OUTILS is None:
        texte = (pathlib.Path(__file__).resolve().parent.parent / "assets/js/outils-offres.js").read_text(encoding="utf-8")
        niveaux = {n: float(p) for n, p in re.findall(r'(\w+): \{ nom: "[^"]*", prix: ([\d.]+) \}', texte)}
        bloc = texte[texte.index("OUTILS_PAR_NIVEAU"):texte.index("export const PASS")]
        _PRIX_OUTILS = {}
        for n, liste in re.findall(r'(\w+): \[([^\]]*)\]', bloc):
            for s in re.findall(r'"([a-z0-9-]+)"', liste):
                _PRIX_OUTILS[s] = niveaux[n]
    return _PRIX_OUTILS.get(slug)


def pastille_prix(o):
    """Prix bien visible sur la carte d’un outil : « 4,99 € · ou inclus dans le pass », ou « Gratuit »."""
    prix = prix_outil(o["slug"])
    if not prix:
        return f'<p class="prix-pastille prix-pastille--gratuit">{e(o["acces"])}</p>'
    montant = f"{prix:.2f}".replace(".", ",") + f"{NBSP}€"
    return f'<p class="prix-pastille"><strong>{montant}</strong><span class="prix-pastille__pass"> · ou inclus dans le pass</span></p>'


def note_acces(o):
    if prix_outil(o["slug"]):
        return "Saisie gratuite · résultats payants · calcul sur votre appareil."
    return "Gratuit · sans compte · calcul sur votre appareil, rien n’est envoyé ni enregistré."


def carte_outil(o, categories, categorie_filtre=None):
    badge = {"test": '<span class="badge-test">Version de test</span>',
             "revue": '<span class="badge-test badge-test--revue">En relecture · aperçu privé</span>'}.get(o["statut"], "")
    poles = " ".join(f"pole-{n}" for n in o["poles"])
    return f'''<li class="carte-outil" data-slug="{o["slug"]}" data-categorie="{categorie_filtre or o["categorie"]}" data-publics="{e(" ".join(o["publics"]))}" data-poles="{poles}" data-texte="{e((o["nom"] + " " + o["accroche"] + " " + o["description"] + " " + o["mots_cles"]).lower())}">
        <p class="carte-outil__cat">{e(categories[o["categorie"]])} {badge}</p>
        <div class="carte-outil__tete">{illustration(o["slug"])}<h3><a href="{{{{racine}}}}outils/{o["slug"]}/">{nom_signe(o)}</a></h3></div>
        <p class="carte-outil__accroche">{e(o["accroche"])}</p>
        <p>{e(o["description"])}</p>
        {pastille_prix(o)}
        <p class="carte-outil__meta">{e(o["niveau"])} · {e(", ".join(o["publics"]))}</p>
      </li>'''


_VERSIONS = {}


def versionner_fichiers(html):
    """Ajoute « ?v=… » (empreinte du contenu) aux feuilles de style et scripts du site :
    après une mise à jour, les navigateurs chargent tout de suite la nouvelle version au lieu de leur copie gardée."""
    racine = SOURCE.parent

    def remplacer(m):
        attr, debut, chemin = m.group(1), m.group(2), m.group(3)
        if chemin not in _VERSIONS:
            fichier = racine / chemin
            _VERSIONS[chemin] = hashlib.sha256(fichier.read_bytes()).hexdigest()[:10] if fichier.is_file() else ""
        v = _VERSIONS[chemin]
        return f'{attr}="{debut}{chemin}?v={v}"' if v else m.group(0)

    return re.sub(r'(href|src)="((?:\./|(?:\.\./)*))(assets/[^"?#]+\.(?:css|js))"', remplacer, html)


def carte_outil_courte(o, categories):
    """Carte d’outil allégée (Mon espace) : rubrique, illustration, nom et accroche."""
    return f'''<li class="carte-outil carte-outil--courte" data-slug="{o["slug"]}">
        <p class="carte-outil__cat">{e(categories[o["categorie"]])}</p>
        <div class="carte-outil__tete">{illustration(o["slug"])}<h3><a href="{{{{racine}}}}outils/{o["slug"]}/">{nom_signe(o)}</a></h3></div>
        <p class="carte-outil__accroche">{e(o["accroche"])}</p>
      </li>'''


def catalogue_outils(_m):
    donnees, visibles = registre_outils()
    categories = donnees["categories"]
    rubriques = donnees.get("rubriques", {})
    options = "".join(f'<option value="{k}">{e(r["nom"])}</option>' for k, r in rubriques.items())
    # Une catégorie qui porte le même nom qu’une rubrique (bien-être) n’est affichée qu’une fois : dans la rubrique.
    options += "".join(f'<option value="{k}">{e(v)}</option>' for k, v in categories.items() if k not in rubriques)
    publics = sorted({p for o in visibles for p in o["publics"]})
    options_publics = "".join(f'<option value="{e(p)}">{e(p)}</option>' for p in publics)
    sections = []
    for cle, r in rubriques.items():
        outils = [o for o in visibles if cle in o.get("rubriques", [])]
        if not outils:
            continue
        cartes = "\n      ".join(carte_outil(o, categories, cle) for o in outils)
        sections.append(f'''<section class="catalogue__categorie catalogue__categorie--rubrique" data-categorie-section="{cle}" aria-labelledby="cat-{cle}">
    <h2 id="cat-{cle}" class="catalogue__titre">{e(r["nom"])}</h2>
    <p class="catalogue__intro">{e(r["intro"])}</p>
    <ul class="cartes-outils">
      {cartes}
    </ul>
  </section>''')
    for cle, libelle in categories.items():
        outils = [o for o in visibles if o["categorie"] == cle]
        if not outils or cle in rubriques:
            continue
        cartes = "\n      ".join(carte_outil(o, categories) for o in outils)
        sections.append(f'''<section class="catalogue__categorie" data-categorie-section="{cle}" aria-labelledby="cat-{cle}">
    <h2 id="cat-{cle}" class="catalogue__titre">{e(libelle)}</h2>
    <ul class="cartes-outils">
      {cartes}
    </ul>
  </section>''')
    return f'''<form class="filtres" role="search" aria-label="Rechercher un outil" data-filtres>
    <label class="champ">Rechercher
      <input type="search" name="q" placeholder="Nom, objectif, mot-clé…" autocomplete="off">
    </label>
    <label class="champ">Catégorie
      <select name="categorie"><option value="">Toutes</option>{options}</select>
    </label>
    <label class="champ">Profil
      <select name="public"><option value="">Tous</option>{options_publics}</select>
    </label>
  </form>
  <p class="filtres__compte" role="status" data-filtres-compte></p>
  {"".join(sections)}
  <p class="filtres__vide" data-filtres-vide hidden>Aucun outil ne correspond à votre recherche pour le moment.</p>'''


def outils_lies(m):
    numero = int(m.group(1))
    donnees, visibles = registre_outils()
    lies = [o for o in visibles if numero in o["poles"]]
    if not lies:
        return ""
    cartes = "\n      ".join(carte_outil(o, donnees["categories"]) for o in lies)
    return f'''<section class="bloc" aria-labelledby="titre-outils-lies">
  <div class="conteneur">
    <div class="tete">
      <h2 id="titre-outils-lies">Outils <em>liés.</em></h2>
      <p>Des simulateurs pédagogiques pour avancer par vous-même : saisie gratuite, résultats inclus dans le pass.</p>
    </div>
    <ul class="cartes-outils">
      {cartes}
    </ul>
  </div>
</section>'''


def outils_choisis(m):
    """{{outils-choisis:slug1,slug2 beige|phrase d’intro facultative}} : sélection d'outils (dans cet ordre) pour une page de pôle."""
    slugs, beige = m.group(1).split(","), bool(m.group(2))
    morceaux = (m.group(3) or "").split("|")
    intro = morceaux[0].strip() or "Des outils pédagogiques pour avancer par vous-même, à votre rythme."
    titre = (morceaux[1].strip() if len(morceaux) > 1 else "") or "Outils <em>liés.</em>"
    ident = "titre-outils-" + re.sub(r"[^a-z]+", "-", html_mod.unescape(re.sub(r"<[^>]+>", "", titre)).lower()
        .translate(str.maketrans("éèêàâîôûç", "eeeaaiouc"))).strip("-")
    donnees, visibles = registre_outils()
    par_slug = {o["slug"]: o for o in visibles}
    cartes = "\n      ".join(carte_outil(par_slug[s], donnees["categories"]) for s in slugs if s in par_slug)
    if not cartes:
        return ""
    ident = "titre-outils-lies" if titre == "Outils <em>liés.</em>" else ident
    return f'''<section class="bloc{" beige" if beige else ""}" aria-labelledby="{ident}">
  <div class="conteneur">
    <div class="tete">
      <h2 id="{ident}">{titre}</h2>
      <p>{intro}</p>
    </div>
    <ul class="cartes-outils">
      {cartes}
    </ul>
  </div>
</section>'''


def carte_expert(o):
    """Proposition de rendez-vous avec un expert, au-dessus des résultats d'un outil."""
    from urllib.parse import urlencode
    requete = e(urlencode({"pole": o["poles"][0], "outil": o["nom"]}))
    aide = lambda sorte: e(urlencode({"question": sorte, "outil": o["nom"]}))
    return f'''<aside class="expert-carte sans-impression" aria-labelledby="titre-expert">
          <p class="surtitre">Une question sur vos résultats&nbsp;?</p>
          <h3 id="titre-expert">Besoin d’aide pour lire vos résultats&nbsp;?</h3>
          <p>Un expert de Stell’\u00a0A-cademy relit avec vous votre simulation, vous explique vos résultats et répond à vos questions. <span class="note">Rendez-vous payant&nbsp;: le tarif vous est communiqué avant de confirmer.</span></p>
          <div class="actions">
            <a class="bouton bouton--plein" href="{{{{racine}}}}contact/?{requete}#rendez-vous">Prendre rendez-vous avec un expert</a>
            <a class="bouton bouton--trait" href="{{{{racine}}}}mon-espace/?{aide("simulation")}#messages" data-poser-question>Poser une question sur ma simulation</a>
          </div>
          <p class="expert-carte__aide">Votre question part avec vos résultats&nbsp;; la réponse, gratuite, arrive par écrit dans votre espace sous 48&nbsp;heures ouvrables. Pas encore de résultat&nbsp;? <a href="{{{{racine}}}}mon-espace/?{aide("montrer")}#messages">Qu’on m’explique comment utiliser cet outil</a></p>
        </aside>'''


AVERTISSEMENT_BIEN_ETRE = '''<p class="avertissement avertissement--doux" role="note"><strong>Outil de bien-être, pas un soin.</strong> Il ne remplace pas un professionnel de santé. Si vous n’allez pas bien, parlez-en à quelqu’un&nbsp;: Télé-Accueil au <a href="tel:107">107</a> (gratuit, anonyme, 24&nbsp;h/24), ou le <a href="tel:112">112</a> en cas de danger. Vos réponses restent sur votre appareil.</p>'''

AVERTISSEMENT_OUTIL = '''<p class="avertissement" role="note"><strong>Outil pédagogique et informatif.</strong> Résultats indicatifs fondés sur les hypothèses saisies ; ils ne constituent ni certification, ni avis professionnel personnalisé. Stell’\u00a0A-cademy n’exécute pas de missions réservées. Consultez un professionnel habilité pour votre situation.</p>'''


def outil_par_slug(slug):
    donnees, _ = registre_outils()
    for o in donnees["outils"]:
        if o["slug"] == slug:
            return o, donnees["categories"]
    raise KeyError(slug)


def outil_hero(m):
    o, categories = outil_par_slug(m.group(1))
    nom = e(o["nom"])  # espace normale : le titre peut passer à la ligne sur téléphone
    test = {"test": " · Version de test", "revue": " · En relecture (aperçu privé)"}.get(o["statut"], "")
    return f'''<section class="sombre hero hero--page" aria-labelledby="titre-outil">
  <div class="conteneur">
    <nav class="fil-ariane" aria-label="Fil d’Ariane">
      <ol>
        <li><a href="{{{{racine}}}}">Accueil</a></li>
        <li><a href="{{{{racine}}}}outils/">Simulateurs &amp; Outils</a></li>
        <li aria-current="page">{e(nom_court(o))}</li>
      </ol>
    </nav>
    <div class="hero__grille hero__grille--bas">
      <div class="hero__texte">
        {illustration(o["slug"])}
        <p class="surtitre">{e(categories[o["categorie"]])}{test}</p>
        <h1 id="titre-outil" class="titre-outil">{nom_signe(o)}</h1>
      </div>
      <div class="empile">
        <p class="chapeau">{e(o.get("chapeau", o["description"]))}</p>
        <p class="note">{note_acces(o)}</p>
      </div>
    </div>
  </div>
</section>'''


def outil_resultats(m):
    o, _ = outil_par_slug(m.group(1))
    nom = e(o["nom"]).replace("’ ", "’\u00a0")
    pole = o["poles"][0]
    return f'''<div class="outil__resultats" aria-labelledby="titre-resultats">
        <div class="impression-entete" aria-hidden="true">
          <p class="impression-entete__nom">Stell’\u00a0A-cademy · {nom_signe_ligne(o)}</p>
          <p data-impression-date></p>
        </div>
        {"" if o.get("type") == "bien-etre" else carte_expert(o)}
        <h2 id="titre-resultats" class="outil__titre">{e(o.get("titre_resultats", "Résultats"))}</h2>
        <p class="visuellement-cache" role="status" aria-live="polite" id="annonce"></p>
        <div id="res"><p class="note">Les résultats s’affichent ici dès que vos {e(o.get("saisie", "hypothèses"))} sont complètes.</p></div>
        {AVERTISSEMENT_BIEN_ETRE if o.get("type") == "bien-etre" else AVERTISSEMENT_OUTIL}
        <div class="actions outil__actions sans-impression">
          <button type="button" class="bouton bouton--plein" id="pdf">Télécharger le PDF</button>
          <button type="button" class="bouton bouton--trait" id="imprimer">Imprimer</button>
          <a class="bouton bouton--trait" href="{{{{racine}}}}contact/?pole={pole}">Signaler une erreur</a>
        </div>
        <p class="note sans-impression">Le PDF est créé sur votre appareil : rien n’est envoyé. Sur iPad ou iPhone, le menu « Partager » s’ouvre : choisissez « Enregistrer dans Fichiers ».</p>
      </div>'''


OUTIL_APPEL = '''<section class="sombre appel" aria-labelledby="titre-appel">
  <div class="conteneur">
    <div>
      <h2 id="titre-appel">Besoin d’un regard<br><em>sur vos chiffres&nbsp;?</em></h2>
      <p>Faisons le point ensemble lors d’une consultation découverte gratuite.</p>
    </div>
    <div class="actions">
      <a class="bouton bouton--nude" href="{{racine}}consultation-decouverte/">Prendre un rendez-vous</a>
      <a class="bouton bouton--trait" href="{{racine}}outils/">Voir tous les outils</a>
    </div>
  </div>
</section>'''


# ---------- Rubrique « Permis de conduire – Théorie » ----------
PERMIS = SOURCE / "permis"


def permis_referentiel():
    return json.loads((PERMIS / "referentiel.json").read_text(encoding="utf-8"))


def permis_visible():
    r = permis_referentiel()["rubrique"]
    statuts = set(r["statuts_publies"]) | (set(r["statuts_apercu"]) if MODE_APERCU else set())
    return r["statut"] in statuts


def question_publiable(q):
    """Filtre de sécurité côté construction (le contrôle complet est dans
    assets/permis/moteurs/validation.js et vérifié par tests/permis.test.js)."""
    v = q.get("validation") or {}
    return bool(q.get("status") == "published" and q.get("demo") is not True and q.get("sources")
                and q.get("validator") and q.get("verifiedOn") and q.get("effectiveFrom")
                and v.get("pedagogical") is True and v.get("regulatory") is True and v.get("linguistic") is True)


def permis_questions():
    toutes = []
    for f in sorted((PERMIS / "questions").glob("*.json")):
        toutes += json.loads(f.read_text(encoding="utf-8"))["questions"]
    publiables = [q for q in toutes if question_publiable(q)]
    # Aperçu privé uniquement : les questions de démonstration (fictives) servent à tester l'affichage.
    demo = [q for q in toutes if q.get("demo") is True] if MODE_APERCU else []
    return publiables, demo


def permis_relecture():
    """Aperçu privé uniquement : questions relues, en attente de validation par une personne agréée.
    Elles restent HORS du dépôt public : dossier indiqué par la variable d'environnement PERMIS_RELECTURE."""
    import os
    dossier = os.environ.get("PERMIS_RELECTURE")
    if not MODE_APERCU or not dossier:
        return []
    qs = []
    for f in sorted(pathlib.Path(dossier).glob("*.json")):
        qs += [q for q in json.loads(f.read_text(encoding="utf-8"))["questions"] if q.get("status") == "review"]
    return qs


def permis_image_quiz(q):
    """Ajoute à une question l'image du sujet pour les exercices et examens (choisie sur l'énoncé seul, pour ne jamais trahir la réponse).
    Ordre côté navigateur : situation dessinée, panneau officiel, puis cette image."""
    if q.get("illustration"):
        return q
    q = dict(q)
    if q["chapter"] == "signalisation":
        m = re.search(r"\b([A-FMRZ]\d{1,2}[a-d]?)\b", q["question"])
        q["plaque"] = m.group(1) if m else "?"
    else:
        q["picto"] = pictogramme_quiz(q)
    return q


def permis_donnees(_m):
    ref = permis_referentiel()
    profils = json.loads((PERMIS / "profils-examen.json").read_text(encoding="utf-8"))["profils"]
    publiables, demo = permis_questions()
    donnees = {
        "version": ref["version"],
        "regions": ref["regions"],
        "chapitres": [{k: c[k] for k in ("numero", "slug", "titre", "contenu")} for c in ref["chapitres"]],
        "profils": profils,
        "questions": [permis_image_quiz(q) for q in publiables],
        "relecture": permis_relecture(),
        "demo": demo,
        "apercu": MODE_APERCU,
        "panneauxImages": {k: v for k, v in json.loads((PERMIS / "panneaux-images.json").read_text(encoding="utf-8")).items() if not k.startswith("_")},
    }
    texte = json.dumps(donnees, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="permis-donnees">{texte}</script>'


def permis_chapitres(_m):
    ref = permis_referentiel()
    publiables, _ = permis_questions()
    items = []
    for c in ref["chapitres"]:
        n = sum(1 for q in publiables if q["chapter"] == c["slug"])
        etat = f"{n} question{'s' if n > 1 else ''}" if n else "En préparation"
        items.append(
            f'<li class="chapitre-permis"><span class="chapitre-permis__num" aria-hidden="true">{c["numero"]:02d}</span>'
            f'<span class="chapitre-permis__texte">{(f'<a href="{{{{racine}}}}permis/lecons/{c["slug"]}/"><strong>{e(c["titre"])}</strong></a>' if n else f'<strong>{e(c["titre"])}</strong>')}<span>{e(c["contenu"])}</span></span>'
            f'<span class="chapitre-permis__etat">{etat}</span></li>')
    return '<ol class="chapitres-permis">\n      ' + "\n      ".join(items) + "\n    </ol>"


def menu_permis():
    if not permis_visible():
        return ""
    return '\n        <li><a href="{{racine}}permis/"{{actif:permis}}>Permis de conduire</a></li>'


def lire_page(fichier):
    texte = fichier.read_text(encoding="utf-8")
    entete, contenu = texte.split("\n---\n", 1)
    infos = {}
    for ligne in entete.strip().splitlines():
        cle, valeur = ligne.split(":", 1)
        infos[cle.strip()] = valeur.strip()
    infos["contenu"] = contenu
    return infos



# --- Sessions (ateliers, rencontres) : source unique _source/sessions.json ---------------------------
JOURS_COURTS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."]
NBSP = " "


def registre_sessions():
    return json.loads((SOURCE / "sessions.json").read_text(encoding="utf-8"))["sessions"]


def poles_dates_a_confirmer():
    return set(json.loads((SOURCE / "sessions.json").read_text(encoding="utf-8")).get("poles_dates_a_confirmer", []))


def heure_fr(h):
    hh, mm = h.split(":")
    return f"{int(hh)}{NBSP}h" + (f"{NBSP}{mm}" if mm != "00" else "")


def prix_fr(n):
    return "Gratuit" if n == 0 else f"{n:g}{NBSP}€".replace(".", ",")


def prix_session(s):
    extras = []
    if s.get("prix_etudiant") is not None:
        extras.append(f"étudiants&nbsp;: {prix_fr(s['prix_etudiant'])}")
    if s.get("prix_membre") is not None:
        extras.append("gratuit pour les membres" if s["prix_membre"] == 0 else f"membres&nbsp;: {prix_fr(s['prix_membre'])}")
    note = f'<br><span class="note">{" · ".join(extras)}</span>' if extras else ""
    return prix_fr(s["prix"]) + note


def sessions_tableau(m):
    """{{sessions:N}} : tableau des prochaines sessions d'un pôle, avec inscription par l'espace membre."""
    import datetime
    pole = int(m.group(1))
    etiquette = "titre-rencontres" if pole == 2 else "titre-sessions"
    a_confirmer = pole in poles_dates_a_confirmer()
    lignes = []
    for s in sorted((x for x in registre_sessions() if x["pole"] == pole), key=lambda x: x["date"]):
        j = datetime.date.fromisoformat(s["date"])
        horaire = f"{heure_fr(s['debut'])} – {heure_fr(s['fin'])}" if s.get("debut") else "sur rendez-vous"
        jour = "1er" if j.day == 1 else str(j.day)
        lieu = e(s["lieu"]) if s.get("lieu") else "[[lieu de la rencontre]]"
        date = f"{JOURS_COURTS[j.weekday()]}{NBSP}{jour}{NBSP}{MOIS[j.month - 1]}"
        if a_confirmer:
            lignes.append(
                "          <tr>\n"
                f'            <td class="tableau__date">{date}<br><span class="note">{j.year} · date à confirmer</span></td>\n'
                f'            <td><strong>{e(s["titre"])}</strong></td>\n'
                f'            <td>{e(s["format"])}</td>\n'
                f'            <td>{e(s["lieu"]) if s.get("lieu") else "À confirmer"}</td>\n'
                f"            <td>{prix_session(s)}</td>\n"
                f'            <td class="tableau__action"><a href="{{{{racine}}}}contact/">Être prévenu/e<span class="visuellement-cache"> de la date de « {e(s["titre"])} »</span> →</a></td>\n'
                "          </tr>"
            )
            continue
        lignes.append(
            "          <tr>\n"
            f'            <td class="tableau__date">{date}<br><span class="note">{j.year} · {horaire}</span></td>\n'
            f'            <td><strong>{e(s["titre"])}</strong></td>\n'
            f'            <td>{e(s["format"])}</td>\n'
            f"            <td>{lieu}</td>\n"
            f"            <td>{prix_session(s)}</td>\n"
            f'            <td class="tableau__action"><a href="{{{{racine}}}}mon-espace/?inscription={s["id"]}" data-session="{s["id"]}">S’inscrire<span class="visuellement-cache"> à « {e(s["titre"])} »</span> →</a><span class="tableau__places" data-places="{s["id"]}"></span></td>\n'
            "          </tr>"
        )
    if not lignes:
        return '<p class="note">Les prochaines dates seront annoncées ici.</p>'
    theme = "Rencontre" if pole == 2 else "Thème"
    return (
        f'<div class="tableau-defile" tabindex="0" role="region" aria-labelledby="{etiquette}" data-sessions-pole="{pole}"{' data-dates-a-confirmer="1"' if a_confirmer else ''} data-racine="{{{{racine}}}}" data-apercu="{{{{mode-apercu}}}}">\n'
        '      <table class="tableau tableau--sessions">\n'
        "        <thead>\n"
        f'          <tr><th scope="col">Date</th><th scope="col">{theme}</th><th scope="col">Format</th><th scope="col">Lieu</th><th scope="col">Prix</th><th scope="col"><span class="visuellement-cache">Inscription</span></th></tr>\n'
        "        </thead>\n        <tbody>\n" + "\n".join(lignes) + "\n        </tbody>\n      </table>\n    </div>\n"
        + ('    <p class="note sessions__note">Prix sans TVA (régime de la franchise). Les dates seront annoncées ici : écrivez-nous pour être prévenu/e dès qu’elles sont fixées.</p>\n'
           if a_confirmer else
           '    <p class="note sessions__note">Prix sans TVA (régime de la franchise). L’inscription se fait avec un compte gratuit, créé en une minute avec votre e-mail.</p>\n')
        +
        '    <script type="module" src="{{racine}}assets/js/compte/places.js"></script>'
    )


def sessions_donnees():
    return f'<script type="application/json" id="sessions-donnees">{json.dumps(registre_sessions(), ensure_ascii=False)}</script>'

def emplacements(html):
    return re.sub(
        r"\[\[(.+?)\]\]",
        r'<span class="a-completer">[À COMPLÉTER : \1]</span>',
        html,
    )


def construire_page(gabarit, page):
    chemin = page["chemin"].strip("/")
    profondeur = 0 if not chemin else chemin.count("/") + 1
    racine = "../" * profondeur or "./"
    html = gabarit.replace("{{menu-permis}}", menu_permis())
    contenu = page["contenu"].strip()
    trouve = re.search(r"\{\{outil-hero:([a-z0-9-]+)\}\}", contenu)
    slug_outil = page.get("outil") or (trouve.group(1) if trouve else None)
    if slug_outil:
        # « Enregistrer dans mon espace » (actif seulement quand l'espace membre est branché, ou en aperçu)
        nom_outil = e(outil_par_slug(slug_outil)[0]["nom"])
        contenu += (f'\n<div hidden data-sauvegarde data-outil="{slug_outil}" data-nom="{nom_outil}" '
                    'data-racine="{{racine}}" data-apercu="{{mode-apercu}}"></div>\n'
                    '<script type="module" src="{{racine}}assets/js/compte/sauvegarde.js"></script>\n'
                    '<script type="module" src="{{racine}}assets/js/compte/acces-outils.js"></script>')

    if slug_outil and outil_par_slug(slug_outil)[0].get("categorie") == "compta-fiscalite":
        # Simulateurs fiscaux et sociaux encore en préparation : même annonce que le Permis.
        contenu = ('<div class="annonce-permis" role="note"><div class="conteneur"><p><strong>En cours de préparation.</strong> '
                   'Les simulateurs fiscaux et sociaux seront prêts à partir du <strong>15&nbsp;janvier&nbsp;2027</strong>. '
                   'En attendant, vous pouvez déjà découvrir celui-ci.</p></div></div>\n'
                   + contenu)
    if chemin == "permis" or chemin.startswith("permis/"):
        # Rubrique Permis encore en préparation : annonce tout en haut de chaque page.
        contenu = ('<div class="annonce-permis" role="note"><div class="conteneur"><p><strong>En cours de préparation.</strong> '
                   'Tout le Permis de conduire – Théorie sera disponible à partir du <strong>15&nbsp;janvier&nbsp;2027</strong>. '
                   'En attendant, tu peux déjà t’exercer avec les leçons et les questions en ligne.</p></div></div>\n'
                   + contenu)
    html = html.replace("{{contenu}}", contenu)
    if "{{permis-donnees}}" in html:
        html = html.replace("{{permis-donnees}}", permis_donnees(None))
    if "{{permis-chapitres}}" in html:
        html = html.replace("{{permis-chapitres}}", permis_chapitres(None))
    html = re.sub(r"\{\{formulaire:([a-z]+)\}\}", formulaire, html)
    html = re.sub(r"\{\{sessions:(\d)\}\}", sessions_tableau, html)
    if "{{droits-etudiants}}" in html:
        droits = json.loads((SOURCE / "droits-etudiants.json").read_text(encoding="utf-8"))
        droits.pop("_lisezmoi", None)
        html = html.replace("{{droits-etudiants}}", f'<script type="application/json" id="droits-etudiants">{json.dumps(droits, ensure_ascii=False)}</script>')
    if "{{sessions-donnees}}" in html:
        html = html.replace("{{sessions-donnees}}", sessions_donnees())
    html = html.replace("{{mode-apercu}}", "1" if MODE_APERCU else "")
    html = re.sub(r"\{\{actualites\}\}", actualites, html)
    html = re.sub(r"\{\{partenaires\}\}", partenaires, html)
    html = re.sub(r"\{\{catalogue-outils\}\}", catalogue_outils, html)
    html = re.sub(r"\{\{outils-lies:(\d)\}\}", outils_lies, html)
    html = re.sub(r"\{\{outils-choisis:([a-z,-]+)( beige)?(?:\|([^}]*))?\}\}", outils_choisis, html)
    html = re.sub(r"\{\{carte-expert:([a-z-]+)\}\}", lambda m: carte_expert(outil_par_slug(m.group(1))[0]), html)
    html = re.sub(r"\{\{outil-hero:([a-z-]+)\}\}", outil_hero, html)
    html = re.sub(r"\{\{illustration:([a-z-]+)\}\}", lambda m: illustration(m.group(1)), html)
    html = re.sub(r"\{\{outil-resultats:([a-z-]+)\}\}", outil_resultats, html)
    html = html.replace("{{outil-appel}}", OUTIL_APPEL)
    if "{{cartes-outils-modeles}}" in html:
        donnees_o, visibles_o = registre_outils()
        cartes = "".join(carte_outil_courte(o, donnees_o["categories"]) for o in visibles_o)
        html = html.replace("{{cartes-outils-modeles}}", f'<template id="cartes-outils-modeles"><ul>{cartes}</ul></template>')
    if "{{outils-visibles}}" in html:
        visibles = {o["slug"]: o["nom"] for o in registre_outils()[1]}
        html = html.replace("{{outils-visibles}}", f'<script type="application/json" id="outils-visibles">{json.dumps(visibles, ensure_ascii=False)}</script>')
    html = html.replace("{{avertissement-outil}}", AVERTISSEMENT_OUTIL)
    html = html.replace("{{avertissement-bien-etre}}", AVERTISSEMENT_BIEN_ETRE)
    html = re.sub(r"\{\{photo:(\d\d)([^}]*)\}\}", photo, html)
    html = re.sub(r"\{\{autres-poles:(\d)\}\}", autres_poles, html)
    if page.get("robots") == "noindex":
        html = html.replace("<meta name=\"description\"", "<meta name=\"robots\" content=\"noindex, nofollow\">\n<meta name=\"description\"", 1)
    elif not MODE_APERCU:
        # Adresse officielle de la page, pour les moteurs de recherche
        html = html.replace("<meta name=\"description\"", f'<link rel="canonical" href="{adresse_publique(chemin)}">\n<meta name="description"', 1)
    html = html.replace("{{titre}}", page["titre"])
    html = html.replace("{{description}}", page["description"])
    menu = page.get("menu", "")
    html = re.sub(
        r"\{\{actif:([a-z-]+)\}\}",
        lambda m: ' aria-current="page"' if m.group(1) == menu else "",
        html,
    )
    html = html.replace("{{racine}}", racine)
    html = emplacements(html)
    return chemin, html


SITE_PUBLIC = "https://stellacademy.com"


def adresse_publique(chemin):
    """Adresse complète d’une page sur le nom de domaine (« outils/budget » → https://stellacademy.com/outils/budget/)."""
    return f"{SITE_PUBLIC}/{chemin}/" if chemin else f"{SITE_PUBLIC}/"


def ecrire_plan_du_site(sortie, chemins):
    """sitemap.xml (pages publiques) et robots.txt (l’espace admin reste hors des moteurs de recherche)."""
    lignes = "".join(f"  <url><loc>{adresse_publique(c)}</loc></url>\n" for c in sorted(set(chemins)))
    (sortie / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{lignes}</urlset>\n', encoding="utf-8")
    (sortie / "robots.txt").write_text(
        f"User-agent: *\nDisallow: /admin/\n\nSitemap: {SITE_PUBLIC}/sitemap.xml\n", encoding="utf-8")
    print("écrit sitemap.xml et robots.txt")


def vers_apercu(html, est_accueil):
    # Liens « dossier/ » -> « dossier/index.html » (l'aperçu ne devine pas index.html)
    def corriger(m):
        attr, url = m.group(1), m.group(2)
        if url.startswith(("http", "mailto:", "tel:", "#")):
            return m.group(0)
        base, ancre = (url.split("#", 1) + [""])[:2]
        base, requete = (base.split("?", 1) + [""])[:2]
        if base.endswith("/"):
            base += "index.html"
        return f'{attr}="{base}{"?" + requete if requete else ""}{"#" + ancre if ancre else ""}"'

    html = re.sub(r'(href)="([^"]*)"', corriger, html)
    if est_accueil:
        html = re.sub(r"<!doctype html>\s*|</?html[^>]*>\s*|</?head>\s*|</?body>\s*", "", html, flags=re.I)
    return html


# ---------- Index de la recherche du site (assets/recherche.json) ----------
RUBRIQUES = [("poles/", "Nos 6 pôles"), ("outils/", "Simulateurs & outils"), ("permis/", "Permis de conduire"),
             ("actualites/", "Actualités"), ("services-phares/", "Services phares"), ("a-propos/", "À propos"),
             ("contact/", "Contact"), ("consultation-decouverte/", "Prendre rendez-vous"),
             ("demander-un-devis/", "Devis"), ("nos-partenaires/", "Partenaires")]


def construire_index_recherche(sortie, pages, apercu):
    """Une entrée par page : titre, rubrique, description, intertitres et début du texte (lu par assets/js/site.js)."""
    from html.parser import HTMLParser

    class Lecteur(HTMLParser):
        def __init__(self):
            super().__init__()
            self.ignore, self.dans_main, self.texte, self.titres, self.courant = 0, False, [], [], None

        def handle_starttag(self, tag, attrs):
            if tag == "main":
                self.dans_main = True
            if tag in ("script", "style", "noscript", "svg", "nav"):
                self.ignore += 1
            if tag in ("h2", "h3", "h4"):
                self.courant = []

        def handle_endtag(self, tag):
            if tag == "main":
                self.dans_main = False
            if tag in ("script", "style", "noscript", "svg", "nav"):
                self.ignore = max(0, self.ignore - 1)
            if tag in ("h2", "h3", "h4") and self.courant is not None:
                self.titres.append(" ".join(self.courant).strip())
                self.courant = None

        def handle_data(self, data):
            if self.ignore or not self.dans_main:
                return
            d = " ".join(data.split())
            if d:
                if self.courant is not None:
                    self.courant.append(d)
                self.texte.append(d)

    entrees = []
    for chemin in sorted(pages):
        html = (sortie / chemin / "index.html").read_text(encoding="utf-8") if chemin else (sortie / "index.html").read_text(encoding="utf-8")
        lecteur = Lecteur()
        lecteur.feed(html)
        titre_onglet = html_mod.unescape(re.search(r"<title>([^<]*)", html).group(1)).replace("\u00a0", " ").strip()
        titre_onglet = re.sub(r"\s+—\s+Stell’ A-cademy$", "", titre_onglet)
        morceaux = ["Accueil"] if not chemin else titre_onglet.split(" — ")
        sous = " — ".join(morceaux[1:])
        desc = re.search(r'<meta name="description" content="([^"]*)"', html)
        prefixe = chemin + "/" if chemin else ""
        rubrique = next((r for debut, r in RUBRIQUES if prefixe.startswith(debut)), "Accueil" if not chemin else "Informations")
        long_texte = 8000 if prefixe.startswith(("actualites/", "outils/panorama-ia/", "poles/")) else 2500
        entrees.append({
            "u": prefixe + ("index.html" if apercu else ""),
            "t": morceaux[0], "s": "" if sous.startswith("Stell’ A-cademy") else sous, "r": rubrique,
            "d": html_mod.unescape(desc.group(1)) if desc else "",
            "h": [t for t in lecteur.titres if t][:40],
            "x": " ".join(lecteur.texte)[:long_texte],
        })
    (sortie / "assets" / "recherche.json").write_text(json.dumps(entrees, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("écrit assets/recherche.json :", len(entrees), "pages")


def main():
    apercu = None
    if len(sys.argv) == 3 and sys.argv[1] == "--apercu":
        apercu = pathlib.Path(sys.argv[2]).resolve()
    gabarit = (SOURCE / "gabarit.html").read_text(encoding="utf-8")
    sortie = apercu or RACINE_DEPOT
    if apercu:
        shutil.rmtree(apercu, ignore_errors=True)
        shutil.copytree(RACINE_DEPOT / "assets", apercu / "assets")
        if (RACINE_DEPOT / "images").exists():
            shutil.copytree(RACINE_DEPOT / "images", apercu / "images")
    global MODE_APERCU
    MODE_APERCU = apercu is not None
    construites = []
    for fichier in sorted((SOURCE / "pages").glob("*.html")):
        page = lire_page(fichier)
        if page.get("outil") and not outil_visible(page["outil"]):
            continue  # outil non publié (brouillon, relecture…)
        if page.get("rubrique") == "permis" and not permis_visible():
            continue  # rubrique Permis pas encore visible
        chemin, html = construire_page(gabarit, page)
        if apercu:
            html = vers_apercu(html, est_accueil=(chemin == ""))
        if not apercu:
            html = versionner_fichiers(html)
        cible = sortie / chemin / "index.html" if chemin else sortie / "index.html"
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_text(html, encoding="utf-8")
        if page.get("robots") != "noindex":
            construites.append(chemin)  # les pages « noindex » (espace admin) restent hors de la recherche
        print("écrit", cible.relative_to(sortie))
    # Pages générées de la rubrique Permis (leçons, panneaux) à partir des questions publiées
    if permis_visible():
        ref = permis_referentiel()
        publiees, _ = permis_questions()
        pages = [permis_pages.index_lecons(ref["chapitres"], publiees), permis_pages.panneaux(publiees)]
        pages += [permis_pages.lecon(c, [q for q in publiees if q["chapter"] == c["slug"]])
                  for c in ref["chapitres"] if any(q["chapter"] == c["slug"] for q in publiees)]
        for page in pages:
            chemin, html = construire_page(gabarit, page)
            if apercu:
                html = vers_apercu(html, est_accueil=False)
            cible = sortie / chemin / "index.html"
            cible.parent.mkdir(parents=True, exist_ok=True)
            cible.write_text(html, encoding="utf-8")
            construites.append(chemin)
            print("écrit", cible.relative_to(sortie))
    construire_index_recherche(sortie, construites, apercu is not None)
    if not apercu:
        ecrire_plan_du_site(sortie, construites)


if __name__ == "__main__":
    main()
